#!/usr/bin/env python3
"""Download FAO AQUASTAT Rivers 2026 features intersecting Bangladesh.

Uses the public FAO WFS 2.0.0 endpoint and Python's standard library only.
Output is a GeoJSON FeatureCollection plus a provenance manifest.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

WFS_URL = "https://data.apps.fao.org/map/gsrv/gsrv1/aquamaps/wfs"
TYPE_NAME = "aquamaps:river_network"
SOURCE_PAGE = "https://data.fao.org/catalog/dataset/e22667af-3977-4e9f-b58b-67fb91b0fa87"
LICENSE = "CC BY 4.0"
# WFS 2.0 / EPSG:4326 uses latitude,longitude axis order in BBOX.
# The buffer intentionally includes upstream cross-border reaches.
DEFAULT_BBOX = (19.5, 87.5, 27.5, 93.5)  # min lat, min lon, max lat, max lon
USER_AGENT = "BangladeshClimateScenarioSimulator/0.1 (research data ingestion)"


def request_json(params: dict[str, str], retries: int = 4) -> dict:
    url = WFS_URL + "?" + urllib.parse.urlencode(params)
    last_error: Exception | None = None
    for attempt in range(retries):
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/geo+json, application/json"})
        try:
            with urllib.request.urlopen(req, timeout=120) as response:
                body = response.read()
            try:
                data = json.loads(body)
            except json.JSONDecodeError as exc:
                preview = body[:500].decode("utf-8", "replace")
                raise RuntimeError(f"FAO returned a non-JSON response: {preview}") from exc
            if not isinstance(data, dict) or "features" not in data:
                raise RuntimeError(f"Unexpected WFS response structure: {str(data)[:500]}")
            return data
        except (urllib.error.URLError, TimeoutError, RuntimeError) as exc:
            last_error = exc
            if attempt + 1 < retries:
                time.sleep(min(2 ** attempt, 12))
    raise RuntimeError(f"WFS request failed after {retries} attempts: {last_error}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", default="public/data/generated/fao-rivers-bangladesh.geojson")
    parser.add_argument("--page-size", type=int, default=2000)
    parser.add_argument("--max-features", type=int, default=200000, help="Safety cap; raise only after reviewing the source response.")
    parser.add_argument("--min-lat", type=float, default=DEFAULT_BBOX[0])
    parser.add_argument("--min-lon", type=float, default=DEFAULT_BBOX[1])
    parser.add_argument("--max-lat", type=float, default=DEFAULT_BBOX[2])
    parser.add_argument("--max-lon", type=float, default=DEFAULT_BBOX[3])
    args = parser.parse_args()

    if not (0 < args.page_size <= 10000):
        parser.error("--page-size must be between 1 and 10000")
    if args.max_features < 1:
        parser.error("--max-features must be positive")
    if not (-90 <= args.min_lat < args.max_lat <= 90 and -180 <= args.min_lon < args.max_lon <= 180):
        parser.error("Invalid bounding box coordinates")

    # WFS 2.0 EPSG:4326 axis order is latitude, longitude.
    bbox = ",".join(str(v) for v in (args.min_lat, args.min_lon, args.max_lat, args.max_lon)) + ",urn:ogc:def:crs:EPSG::4326"
    features: list[dict] = []
    start_index = 0
    number_matched: int | str | None = None

    while True:
        params = {
            "SERVICE": "WFS",
            "VERSION": "2.0.0",
            "REQUEST": "GetFeature",
            "TYPENAMES": TYPE_NAME,
            "OUTPUTFORMAT": "application/json",
            "SRSNAME": "urn:ogc:def:crs:EPSG::4326",
            "BBOX": bbox,
            "COUNT": str(args.page_size),
            "STARTINDEX": str(start_index),
            # The FAO GeoServer layer has no default natural-order key. Explicit
            # sorting is required for reliable WFS paging; field names are lowercase.
            "SORTBY": "hyriv_id",
        }
        payload = request_json(params)
        batch = payload.get("features", [])
        if not isinstance(batch, list):
            raise RuntimeError("WFS 'features' member is not an array")
        if number_matched is None:
            number_matched = payload.get("numberMatched")
        if not batch:
            break

        for feature in batch:
            if not isinstance(feature, dict) or not feature.get("geometry"):
                continue
            features.append(feature)
            if len(features) >= args.max_features:
                print(f"Safety cap reached ({args.max_features:,}); stopping pagination.", file=sys.stderr)
                break
        print(f"Retrieved {len(features):,} usable features so far (page began at {start_index:,}).", file=sys.stderr)

        if len(features) >= args.max_features or len(batch) < args.page_size:
            break
        start_index += len(batch)
        if isinstance(number_matched, int) and start_index >= number_matched:
            break

    if not features:
        raise RuntimeError("The WFS returned no usable river geometries for this bounding box.")

    collection = {
        "type": "FeatureCollection",
        "name": "FAO AQUASTAT Rivers 2026 — Bangladesh and buffer",
        "crs": {"type": "name", "properties": {"name": "urn:ogc:def:crs:EPSG::4326"}},
        "features": features,
    }
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    encoded = (json.dumps(collection, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
    output.write_bytes(encoded)
    checksum = hashlib.sha256(encoded).hexdigest()

    property_names = sorted({key for feature in features for key in (feature.get("properties") or {}).keys()})
    manifest = {
        "dataset": "FAO AQUASTAT Rivers (Global - edition 2026)",
        "source_catalogue": SOURCE_PAGE,
        "service": WFS_URL,
        "feature_type": TYPE_NAME,
        "wfs_version": "2.0.0",
        "retrieved_utc": datetime.now(timezone.utc).isoformat(),
        "license": LICENSE,
        "required_attribution": "River network: FAO AQUASTAT, Rivers (Global - edition 2026), CC BY 4.0",
        "bbox_epsg4326_axis_order_lat_lon": [args.min_lat, args.min_lon, args.max_lat, args.max_lon],
        "number_matched_reported_by_service": number_matched,
        "features_written": len(features),
        "properties_present": property_names,
        "output": str(output),
        "sha256": checksum,
        "limitations": [
            "The flow-regime classification is derived from HydroATLAS indicators; it is not a measured monthly hydrograph.",
            "Long-term average discharge is not current or seasonal station discharge.",
            "The spatial buffer includes cross-border reaches; do not interpret the clipped file as a complete transboundary basin network.",
            "A successful download does not establish local positional accuracy or engineering suitability."
        ],
    }
    manifest_path = output.with_suffix(".manifest.json")
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {len(features):,} features to {output}")
    print(f"SHA-256: {checksum}")
    print(f"Manifest: {manifest_path}")
    print("Inspect properties_present before assigning meanings to source fields.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        raise SystemExit(1)
