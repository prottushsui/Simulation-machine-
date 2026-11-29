#!/usr/bin/env python3
"""Build a monthly GloFAS discharge climatology GeoJSON from local GRIB files.

Install: python -m pip install "xarray" "cfgrib" "eccodes" "numpy"
Input: data/glofas/glofas_discharge_YYYY_MM.grib
Output: data/glofas/processed/glofas-monthly-climatology.geojson + manifest
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path

import cfgrib
import numpy as np


FILE_RE = re.compile(r"glofas_discharge_(\d{4})_(\d{2})\.grib$")
SOURCE = "https://ewds.climate.copernicus.eu/datasets/cems-glofas-historical"
DOI = "10.24381/cds.a4fdd6b9"


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def open_discharge(path: Path):
    errors = []
    for ds in cfgrib.open_datasets(str(path), backend_kwargs={"indexpath": ""}):
        candidates = []
        for name, variable in ds.data_vars.items():
            label = " ".join(str(variable.attrs.get(k, "")) for k in
                             ("long_name", "standard_name", "shortName", "GRIB_name")).lower()
            if any(term in label for term in ("discharge", "river flow", "dis24")) or name.lower() in {"dis24", "q"}:
                candidates.append(name)
        if candidates:
            return ds, candidates[0]
        errors.append(list(ds.data_vars))
    raise RuntimeError(f"No discharge variable found in {path.name}; variables seen: {errors}")


def time_dimension(ds) -> str:
    for name in ("valid_time", "time"):
        if name in ds.coords and name in ds.dims and ds.sizes[name] > 1:
            return name
    for name, coord in ds.coords.items():
        if name in ds.dims and ds.sizes[name] > 1 and np.issubdtype(coord.dtype, np.datetime64):
            return name
    raise RuntimeError("Could not identify the daily time dimension in this GRIB file.")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=Path("data/glofas"))
    parser.add_argument("--output", type=Path, default=Path("data/glofas/processed/glofas-monthly-climatology.geojson"))
    parser.add_argument("--min-valid-days", type=int, default=1,
                        help="Minimum pooled daily values per cell and calendar month.")
    args = parser.parse_args()
    if args.min_valid_days < 1:
        raise SystemExit("--min-valid-days must be at least 1.")
    files = [p for p in sorted(args.input.glob("glofas_discharge_*.grib")) if FILE_RE.fullmatch(p.name)]
    if not files:
        raise SystemExit(f"No matching GRIB files found in {args.input}")

    sums = counts = latitudes = longitudes = None
    years_by_month = {m: set() for m in range(1, 13)}
    input_hashes = []
    for path in files:
        match = FILE_RE.fullmatch(path.name)
        year, month = int(match.group(1)), int(match.group(2))
        print(f"Reading {path.name}")
        ds, variable_name = open_discharge(path)
        try:
            variable = ds[variable_name]
            tdim = time_dimension(ds)
            lat_name = next((n for n in ("latitude", "lat") if n in ds.coords), None)
            lon_name = next((n for n in ("longitude", "lon") if n in ds.coords), None)
            if not lat_name or not lon_name:
                raise RuntimeError(f"Missing latitude/longitude coordinates in {path.name}")
            data = variable.transpose(tdim, lat_name, lon_name).values.astype("float64")
            if data.ndim != 3:
                raise RuntimeError(f"Expected time × latitude × longitude, got {data.shape} in {path.name}")
            data = np.where(np.isfinite(data) & (data >= 0), data, np.nan)
            lat = np.asarray(ds[lat_name].values)
            lon = np.asarray(ds[lon_name].values)
            if sums is None:
                shape = data.shape[1:]
                sums = [np.zeros(shape, dtype="float64") for _ in range(12)]
                counts = [np.zeros(shape, dtype="uint32") for _ in range(12)]
                latitudes, longitudes = lat, lon
            elif data.shape[1:] != sums[0].shape or not np.allclose(lat, latitudes) or not np.allclose(lon, longitudes):
                raise RuntimeError(f"Grid mismatch in {path.name}; do not combine unlike grids or product versions.")
            valid = np.isfinite(data)
            sums[month - 1] += np.nansum(data, axis=0)
            counts[month - 1] += valid.sum(axis=0).astype("uint32")
            years_by_month[month].add(year)
            input_hashes.append({"file": path.name, "sha256": file_sha256(path)})
        finally:
            ds.close()

    features = []
    assert sums is not None and counts is not None and latitudes is not None and longitudes is not None
    for iy, lat in enumerate(latitudes):
        for ix, lon in enumerate(longitudes):
            properties = {}
            any_valid = False
            for month in range(1, 13):
                n = int(counts[month - 1][iy, ix])
                value = float(sums[month - 1][iy, ix] / n) if n else None
                if n >= args.min_valid_days and value is not None:
                    any_valid = True
                    properties[f"q{month:02d}"] = round(value, 3)
                else:
                    properties[f"q{month:02d}"] = None
                properties[f"n{month:02d}"] = n
            if any_valid:
                features.append({
                    "type": "Feature",
                    "geometry": {"type": "Point", "coordinates": [round(float(lon), 5), round(float(lat), 5)]},
                    "properties": properties
                })
    if len(features) > 50000:
        raise RuntimeError(f"Refusing to write {len(features)} grid points; inspect the requested area.")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps({"type": "FeatureCollection", "features": features},
                                      separators=(",", ":")), encoding="utf-8")
    manifest = {
        "dataset": "cems-glofas-historical",
        "source": SOURCE,
        "doi": DOI,
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "data_class": "modelled daily mean river discharge reanalysis; not gauge observation",
        "units": "m3 s-1",
        "statistic": "arithmetic mean of valid daily discharge values for each calendar month, pooled across input years",
        "years_by_calendar_month": {f"{m:02d}": sorted(years) for m, years in years_by_month.items() if years},
        "minimum_valid_days": args.min_valid_days,
        "grid_points": len(features),
        "files": input_hashes,
        "output": args.output.name,
        "limitations": [
            "Grid-cell discharge is model output, not a direct gauge measurement.",
            "Monthly means pool only the years actually present for each calendar month.",
            "Different GloFAS system versions must not be mixed.",
            "This is a screening layer, not engineering-grade hydrological evidence."
        ]
    }
    args.output.with_suffix(".manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(features):,} grid cells to {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
