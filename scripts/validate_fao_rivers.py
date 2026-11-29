#!/usr/bin/env python3
"""Validate a downloaded FAO AQUASTAT river GeoJSON without third-party packages.

This is a structural/data-quality check, not a hydrological validation. It deliberately
reports source property names and numeric ranges without assigning undocumented meanings.
"""
from __future__ import annotations

import argparse
import json
import math
import statistics
import sys
from collections import Counter
from pathlib import Path
from typing import Any


def walk_positions(value: Any):
    """Yield coordinate pairs from arbitrarily nested GeoJSON coordinate arrays."""
    if not isinstance(value, list):
        return
    if len(value) >= 2 and all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in value[:2]):
        yield value[0], value[1]
        return
    for child in value:
        yield from walk_positions(child)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("geojson", nargs="?", default="public/data/generated/fao-rivers-bangladesh.geojson")
    parser.add_argument("--id-field", default="HYRIV_ID", help="Candidate reach identifier; reported only if present")
    parser.add_argument("--json", action="store_true", help="Emit machine-readable JSON")
    args = parser.parse_args()

    path = Path(args.geojson)
    if not path.is_file():
        raise FileNotFoundError(f"GeoJSON not found: {path}. Run scripts/download_fao_rivers.py first.")

    with path.open(encoding="utf-8") as handle:
        data = json.load(handle)

    if not isinstance(data, dict) or data.get("type") != "FeatureCollection":
        raise ValueError("Root object is not a GeoJSON FeatureCollection.")
    features = data.get("features")
    if not isinstance(features, list) or not features:
        raise ValueError("FeatureCollection has no features.")

    geometry_types: Counter[str] = Counter()
    property_counts: Counter[str] = Counter()
    property_values: dict[str, list[Any]] = {}
    id_values: list[Any] = []
    invalid_features = 0
    empty_geometries = 0
    coordinate_count = 0
    invalid_coordinates = 0
    lon_values: list[float] = []
    lat_values: list[float] = []

    for feature in features:
        if not isinstance(feature, dict) or feature.get("type") != "Feature":
            invalid_features += 1
            continue
        geometry = feature.get("geometry")
        if not isinstance(geometry, dict) or not geometry.get("type") or geometry.get("coordinates") is None:
            empty_geometries += 1
        else:
            geometry_types[str(geometry["type"])] += 1
            for lon, lat in walk_positions(geometry.get("coordinates")):
                coordinate_count += 1
                if not (math.isfinite(lon) and math.isfinite(lat) and -180 <= lon <= 180 and -90 <= lat <= 90):
                    invalid_coordinates += 1
                    continue
                lon_values.append(float(lon))
                lat_values.append(float(lat))

        props = feature.get("properties")
        if isinstance(props, dict):
            for key, value in props.items():
                if value is not None:
                    property_counts[key] += 1
                if value is not None and isinstance(value, (int, float)) and not isinstance(value, bool):
                    property_values.setdefault(key, []).append(value)
            if args.id_field in props and props[args.id_field] is not None:
                id_values.append(props[args.id_field])

    duplicate_ids = len(id_values) - len(set(map(str, id_values)))
    numeric_summary = {}
    for key, values in sorted(property_values.items()):
        finite = [float(v) for v in values if math.isfinite(float(v))]
        if finite:
            numeric_summary[key] = {
                "count": len(finite),
                "min": min(finite),
                "median": statistics.median(finite),
                "max": max(finite),
            }

    report = {
        "file": str(path),
        "feature_count": len(features),
        "invalid_feature_records": invalid_features,
        "empty_or_missing_geometries": empty_geometries,
        "geometry_types": dict(sorted(geometry_types.items())),
        "coordinate_pairs_checked": coordinate_count,
        "invalid_coordinate_pairs": invalid_coordinates,
        "coordinate_extent_lon_lat": {
            "min_lon": min(lon_values) if lon_values else None,
            "max_lon": max(lon_values) if lon_values else None,
            "min_lat": min(lat_values) if lat_values else None,
            "max_lat": max(lat_values) if lat_values else None,
        },
        "property_coverage": {
            key: {"features_with_value": count, "coverage_fraction": count / len(features)}
            for key, count in sorted(property_counts.items())
        },
        "candidate_id_field": args.id_field,
        "candidate_id_values": len(id_values),
        "duplicate_candidate_ids": duplicate_ids,
        "numeric_property_summary": numeric_summary,
        "declared_crs": (data.get("crs") or {}).get("properties", {}).get("name"),
        "warnings": [
            "Coordinate range checks cannot detect a valid-looking latitude/longitude axis swap.",
            "Numeric ranges are descriptive only; field units and categorical code meanings require source documentation.",
            "Structural validity does not verify river topology, positional accuracy, or hydrological correctness."
        ],
    }

    if args.json:
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        print(f"File: {path}")
        print(f"Features: {len(features):,}")
        print(f"Geometry types: {dict(geometry_types)}")
        print(f"Coordinate pairs: {coordinate_count:,}; invalid: {invalid_coordinates:,}")
        print(f"Empty geometries: {empty_geometries:,}; malformed feature records: {invalid_features:,}")
        print(f"Extent (lon/lat): {report['coordinate_extent_lon_lat']}")
        print(f"{args.id_field}: {len(id_values):,} populated; duplicate IDs: {duplicate_ids:,}")
        print("Property coverage:")
        for key, item in report["property_coverage"].items():
            print(f"  {key}: {item['features_with_value']:,}/{len(features):,} ({item['coverage_fraction']:.1%})")
        print("Numeric ranges (descriptive only):")
        for key, item in numeric_summary.items():
            print(f"  {key}: min={item['min']}, median={item['median']}, max={item['max']} (n={item['count']})")
        print("Warnings:")
        for warning in report["warnings"]:
            print(f"  - {warning}")

    hard_failures = invalid_features or empty_geometries or invalid_coordinates or not coordinate_count
    return 1 if hard_failures else 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        raise SystemExit(2)
