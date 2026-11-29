#!/usr/bin/env python3
"""Download free GloFAS historical discharge subsets through the Copernicus EWDS API.

Requires a free ECMWF/EWDS account, accepted CEMS-FLOODS dataset terms, and
a local ~/.cdsapirc configured from the current EWDS API instructions.
No paid service or cloud compute is used.
"""
from __future__ import annotations

import argparse
import calendar
import hashlib
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

DATASET = "cems-glofas-historical"
AREA = [27.5, 87.5, 19.5, 93.5]  # north, west, south, east; Bangladesh + buffer
SOURCE = "https://ewds.climate.copernicus.eu/datasets/cems-glofas-historical"
DOI = "10.24381/cds.a4fdd6b9"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--start-year", type=int, default=2020)
    parser.add_argument("--end-year", type=int, default=2020)
    parser.add_argument("--months", default="1-12", help="e.g. 1-12 or 6,7,8")
    parser.add_argument("--version", choices=("version_4_0", "version_5_0"), default="version_4_0",
                        help="Use operational v4 by default; v5 is pre-operational.")
    parser.add_argument("--output", type=Path, default=Path("data/glofas"))
    parser.add_argument("--pause", type=float, default=2.0)
    return parser.parse_args()


def parse_months(value: str) -> list[str]:
    if "-" in value:
        first, last = (int(part) for part in value.split("-", 1))
        months = list(range(first, last + 1))
    else:
        months = [int(part.strip()) for part in value.split(",") if part.strip()]
    if not months or any(month < 1 or month > 12 for month in months):
        raise ValueError("Months must be between 1 and 12.")
    return [f"{month:02d}" for month in sorted(set(months))]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> int:
    args = parse_args()
    if args.start_year < 1979 or args.end_year > datetime.now(timezone.utc).year or args.start_year > args.end_year:
        raise SystemExit("Choose years from 1979 through the current year, with start <= end.")
    months = parse_months(args.months)

    try:
        import cdsapi
    except ImportError:
        raise SystemExit("Install the free client with: python -m pip install cdsapi")

    if not Path.home().joinpath(".cdsapirc").exists():
        raise SystemExit("Missing ~/.cdsapirc. Create a free EWDS account, accept the dataset licence, and copy the current API setup from your EWDS profile.")

    args.output.mkdir(parents=True, exist_ok=True)
    client = cdsapi.Client()

    for year in range(args.start_year, args.end_year + 1):
        for month in months:
            days = [f"{day:02d}" for day in range(1, calendar.monthrange(year, int(month))[1] + 1)]
            target = args.output / f"glofas_discharge_{year}_{month}.grib"
            manifest = target.with_suffix(".manifest.json")
            if target.exists() and target.stat().st_size > 0 and manifest.exists():
                print(f"SKIP existing {target}")
                continue

            request = {
                "system_version": args.version,
                "hydrological_model": "lisflood",
                "product_type": "consolidated",
                "timespan": "time_mean",
                "variable": "average_river_discharge_in_the_last_24_hours",
                "year": str(year),
                "month": month,
                "day": days,
                "area": AREA,
                "data_format": "grib",
                "download_format": "unarchived",
            }
            temporary = target.with_suffix(".grib.part")
            print(f"Requesting {year}-{month} for Bangladesh bbox → {target}")
            try:
                client.retrieve(DATASET, request, str(temporary))
                if not temporary.exists() or temporary.stat().st_size == 0:
                    raise RuntimeError("EWDS returned no output file.")
                temporary.replace(target)
                record = {
                    "dataset": DATASET,
                    "source": SOURCE,
                    "doi": DOI,
                    "retrieved_utc": datetime.now(timezone.utc).isoformat(),
                    "system_version": args.version,
                    "hydrological_model": "lisflood",
                    "product_type": "consolidated",
                    "variable": "average_river_discharge_in_the_last_24_hours",
                    "timespan": "time_mean",
                    "year": year,
                    "month": month,
                    "area_north_west_south_east": AREA,
                    "format": "GRIB",
                    "file": target.name,
                    "bytes": target.stat().st_size,
                    "sha256": sha256(target),
                    "data_class": "modelled daily river discharge reanalysis; not gauge observation",
                    "license": "CEMS-FLOODS datasets licence; user must accept current terms before retrieval",
                    "limitations": [
                        "GloFAS is LISFLOOD model output forced by ERA5 meteorological reanalysis.",
                        "Grid cells are not direct measurements at a river gauge.",
                        "Check product version and valid data coverage before comparing years.",
                        "A bounding-box subset can still be large; request one month first."
                    ]
                }
                manifest.write_text(json.dumps(record, indent=2) + "\\n", encoding="utf-8")
                print(f"Saved {target} ({target.stat().st_size:,} bytes)")
            except Exception:
                if temporary.exists():
                    temporary.unlink()
                raise
            time.sleep(max(0, args.pause))
    return 0


if __name__ == "__main__":
    sys.exit(main())
