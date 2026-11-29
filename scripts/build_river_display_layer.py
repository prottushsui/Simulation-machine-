#!/usr/bin/env python3
"""Create a lightweight display-only river GeoJSON from the full FAO extract.

The source extract is never modified. Lines are simplified with an iterative
Douglas-Peucker algorithm using a local equirectangular metres approximation.
This output is for map rendering, not hydrological measurements or topology work.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

DEFAULT_FIELDS = [
    "hyriv_id", "next_down", "length_km", "ord_flow",
    "dis_av_cms", "cls_a", "cls_b", "cls_c", "cls_d", "cls_e",
    "smooth_50", "smooth_100", "smooth_200",
]


def point_segment_distance_sq(point, start, end, cos_lat: float) -> float:
    """Squared local-metre distance from a lon/lat point to a segment."""
    px = (point[0] - start[0]) * 111_320.0 * cos_lat
    py = (point[1] - start[1]) * 110_574.0
    ax = (start[0] - start[0]) * 111_320.0 * cos_lat
    ay = (start[1] - start[1]) * 110_574.0
    bx = (end[0] - start[0]) * 111_320.0 * cos_lat
    by = (end[1] - start[1]) * 110_574.0
    dx, dy = bx - ax, by - ay
    denom = dx * dx + dy * dy
    if denom == 0:
        return px * px + py * py
    t = max(0.0, min(1.0, (px * dx + py * dy) / denom))
    qx, qy = t * dx, t * dy
    return (px - qx) ** 2 + (py - qy) ** 2


def simplify_line(coords: list, tolerance_m: float) -> list:
    if len(coords) <= 2:
        return coords
    mean_lat = sum(float(p[1]) for p in coords) / len(coords)
    cos_lat = max(0.01, abs(math.cos(math.radians(mean_lat))))
    keep = {0, len(coords) - 1}
    stack = [(0, len(coords) - 1)]
    tolerance_sq = tolerance_m * tolerance_m
    while stack:
        first, last = stack.pop()
        max_dist = -1.0
        max_index = None
        for index in range(first + 1, last):
            dist = point_segment_distance_sq(coords[index], coords[first], coords[last], cos_lat)
            if dist > max_dist:
                max_dist, max_index = dist, index
        if max_index is not None and max_dist > tolerance_sq:
            keep.add(max_index)
            stack.append((first, max_index))
            stack.append((max_index, last))
    return [coords[i] for i in sorted(keep)]


def simplify_geometry(geometry: dict, tolerance_m: float) -> dict:
    kind = geometry.get("type")
    coordinates = geometry.get("coordinates")
    if kind == "LineString":
        return {"type": kind, "coordinates": simplify_line(coordinates, tolerance_m)}
    if kind == "MultiLineString":
        return {
            "type": kind,
            "coordinates": [simplify_line(line, tolerance_m) for line in coordinates],
        }
    raise ValueError(f"Unsupported river geometry type: {kind!r}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", default="public/data/generated/fao-rivers-bangladesh.geojson")
    parser.add_argument("--output", default="public/data/generated/fao-rivers-bangladesh-display.geojson")
    parser.add_argument("--tolerance-m", type=float, default=60.0)
    parser.add_argument("--fields", default=",".join(DEFAULT_FIELDS),
                        help="Comma-separated source properties to retain in the display copy")
    args = parser.parse_args()
    if not (0 < args.tolerance_m <= 5000):
        parser.error("--tolerance-m must be greater than 0 and at most 5000 metres")

    source_path, output_path = Path(args.input), Path(args.output)
    if not source_path.is_file():
        raise FileNotFoundError(f"Input river extract not found: {source_path}")
    source_bytes = source_path.read_bytes()
    source_hash = hashlib.sha256(source_bytes).hexdigest()
    source = json.loads(source_bytes)
    if source.get("type") != "FeatureCollection" or not isinstance(source.get("features"), list):
        raise ValueError("Input is not a GeoJSON FeatureCollection")

    requested_fields = [field.strip() for field in args.fields.split(",") if field.strip()]
    output_features = []
    original_vertices = simplified_vertices = 0
    geometry_types = set()
    for feature in source["features"]:
        geometry = feature.get("geometry") or {}
        simplified = simplify_geometry(geometry, args.tolerance_m)
        geometry_types.add(simplified["type"])
        if simplified["type"] == "LineString":
            original_vertices += len(geometry["coordinates"])
            simplified_vertices += len(simplified["coordinates"])
        else:
            original_vertices += sum(len(line) for line in geometry["coordinates"])
            simplified_vertices += sum(len(line) for line in simplified["coordinates"])
        properties = feature.get("properties") or {}
        output_features.append({
            "type": "Feature",
            "id": feature.get("id"),
            "geometry": simplified,
            "properties": {key: properties[key] for key in requested_fields if key in properties},
        })

    output_collection = {
        "type": "FeatureCollection",
        "name": "FAO AQUASTAT Rivers 2026 — simplified display layer",
        "features": output_features,
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_bytes = (json.dumps(output_collection, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
    output_path.write_bytes(output_bytes)
    output_hash = hashlib.sha256(output_bytes).hexdigest()
    reduction = 1 - simplified_vertices / original_vertices if original_vertices else 0.0
    manifest = {
        "product": "Simplified display-only river GeoJSON",
        "source_file": str(source_path),
        "source_sha256": source_hash,
        "output_file": str(output_path),
        "output_sha256": output_hash,
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "source_dataset": "FAO AQUASTAT Rivers (Global - edition 2026)",
        "license": "CC BY 4.0",
        "required_attribution": "River network: FAO AQUASTAT, Rivers (Global - edition 2026), CC BY 4.0",
        "simplification": {
            "algorithm": "iterative Douglas-Peucker",
            "tolerance_metres": args.tolerance_m,
            "distance_approximation": "local equirectangular lon/lat approximation",
            "original_coordinate_pairs": original_vertices,
            "display_coordinate_pairs": simplified_vertices,
            "vertex_reduction_fraction": round(reduction, 6),
        },
        "features": len(output_features),
        "geometry_types": sorted(geometry_types),
        "properties_retained": requested_fields,
        "limitations": [
            "Display geometry is simplified and must not be used for network topology or reach-length calculations.",
            "Local equirectangular distance is an approximation, not a geodesic algorithm.",
            "This product does not add observed discharge or validate flow-regime classes.",
        ],
    }
    manifest_path = output_path.with_suffix(".manifest.json")
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {len(output_features):,} display features to {output_path}")
    print(f"Vertices: {original_vertices:,} -> {simplified_vertices:,} ({reduction:.1%} reduction)")
    print(f"Manifest: {manifest_path}")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        import sys
        print(f"ERROR: {exc}", file=sys.stderr)
        raise SystemExit(1)
