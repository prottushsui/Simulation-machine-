# Phase 2 — raster and hydrology ingestion design

Research checked 2026-11-29. This document chooses an ingestion strategy; it does not claim these datasets have been downloaded or integrated.

## Design constraint: keep the browser light

Do not ship country-scale 10 m or 30 m rasters as browser-side GeoJSON or large JavaScript arrays.

Use this pipeline instead:

1. Download only the Bangladesh-intersecting tiles or continental source package on a maintainer/deployment machine.
2. Clip to the study boundary and reproject only when a downstream calculation requires it.
3. Preserve an untouched source copy and record checksum, source version, license, CRS, nodata and processing history.
4. Create analysis-ready Cloud-Optimized GeoTIFFs (COGs) with overviews for raster variables.
5. Generate lower-resolution preview tiles for the interactive map. Keep map display resolution separate from analysis resolution.
6. Cache tile and API responses. Avoid recalculating a national raster for every browser visitor.
7. Run point profiles and small scenario windows on demand; use precomputed summaries for national-scale screening.

The map should request only visible layers and current viewport tiles. The browser should not download an entire national raster just because a layer checkbox is enabled.

## Land cover — preferred source: ESA WorldCover 2021 v200

- Global 10 m land-cover map with 11 classes.
- Delivered as Cloud-Optimized GeoTIFF tiles in EPSG:4326; the source product is a large global collection.
- CC BY 4.0; required attribution: © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium.
- Overall validation accuracy reported by ESA is 76.7%; class-specific performance varies.
- Use for land-cover screening (built-up, cropland, tree cover, wetlands, mangroves, permanent water), not parcel-level legal land classification.
- Do not compare 2020 v100 and 2021 v200 as a pure change series: ESA warns that algorithm differences affect apparent change.

Source and access: https://esa-worldcover.org/en/data-access

## Elevation — preferred source: Copernicus DEM GLO-30

- Global 30 m Digital Surface Model, not a bare-earth terrain model.
- Acquired mainly during 2011–2015; includes buildings and vegetation effects.
- Free global GLO-30/GLO-90 access is documented by Copernicus Data Space.
- For floodplain and dam-screening work, explain the distinction between DSM and bare-earth DEM. Flat deltaic terrain is especially sensitive to vertical error and datum mismatch.
- Do not derive engineering-grade river gradients, dam heights or flood levels directly from this global DSM.

Source: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM

## River network — preferred candidate: HydroRIVERS / HydroSHEDS

- Use HydroRIVERS for a consistent continental river-network base and HydroBASINS for upstream catchment context.
- Clip the Asia source to Bangladesh and a modest buffer; do not render the complete continental network.
- Treat mapped river lines as network geometry, not measured discharge or navigability.
- River reach attributes can support initial screening, but dam or tidal feasibility requires gauge data, seasonal flow, environmental flow, sediment, fish migration, salinity and floodplain context.
- Confirm the current product version, exact HydroRIVERS resolution/threshold and license before downloading or redistributing.

Source: https://www.hydrosheds.org/

## River observations — Bangladesh Water Development Board

Prefer observed station discharge and water-level time series wherever access and reuse terms permit. Keep station metadata and time series separate. Each station series should include station ID, coordinates, river name, variable, units, datum where relevant, timestamps, quality flags, missingness and source period.

A mapped river without a corresponding observed flow series must remain a geometry-only layer; it must not receive an invented flow rate.

## First processing outputs

- landcover-preview: simplified class raster for map display; preserve source classes.
- elevation-preview: hillshade or elevation colour ramp for display, plus a separate COG for calculations.
- river-network: clipped HydroRIVERS line features with source attributes retained.
- catchments: HydroBASINS polygons linked to river reach identifiers where possible.
- hydrology-stations: point features plus a separate station-series API.

## Quality gates before enabling a layer

- Verify the source file opens and its CRS/extent overlap Bangladesh.
- Check nodata, units, class codes and vertical/horizontal datum.
- Compare clipped extent with the current boundary layer.
- Record a checksum and source version.
- Inspect representative locations in QGIS or an equivalent GIS.
- Add attribution to both the map and export metadata.
- Only then change a layer from PLANNED to LIVE.

## FAO AQUASTAT Rivers 2026 — reproducible vector ingestion

The FAO AQUAMAPS host advertises a WFS 2.0.0 feature service at `https://data.apps.fao.org/map/gsrv/gsrv1/aquamaps/wfs`. The `GetCapabilities` document lists feature type `aquamaps:river_network`, GeoJSON (`application/json`), zipped shapefile (`SHAPE-ZIP`) and CSV output, with result paging. This supports a country-clipped vector workflow.

Run from the repository root (Python 3.10+; standard library only):

```bash
python scripts/download_fao_rivers.py
```

The default request covers 19.5–27.5°N and 87.5–93.5°E, a modest Bangladesh buffer that retains some cross-border reaches. It writes:

- `public/data/generated/fao-rivers-bangladesh.geojson`
- `public/data/generated/fao-rivers-bangladesh.manifest.json`

Generated files are git-ignored to avoid committing bulky data or changing the source data silently. The manifest records retrieval time, WFS feature type, bbox, number of features, property names, license, attribution and SHA-256 checksum. The script uses WFS 2.0 pagination and has a 200,000-feature safety cap. If the service changes or rejects axis order, the script fails explicitly; do not silently fall back to a global download.

**Before analytical use:** inspect `properties_present` and representative feature records; verify the flow-regime field coding against the HydRiver Phase 4 report; check feature counts and geometries in QGIS; confirm the downloaded CRS and coordinate order; inspect cross-border connectivity. Do not interpret `DIS_AV_CMS` as a current flow or the classifier as a monthly hydrograph. Join BWDB station time series separately for observed seasonal discharge.


## Seasonal hydrology — BWDB observations and GloFAS reanalysis

Research checked 2026-11-29. The application now includes a small, explicitly labelled BWDB discharge-station metadata layer. It does not contain measured discharge values.

### BWDB station metadata

Official BWDB data-availability page: https://hydrology.bwdb.gov.bd/index.php?pagetitle=discharge

A starter subset of three discharge stations is recorded in `public/data/bwdb-discharge-stations.json`. The coordinates, river names and availability date ranges are transcribed from the official BWDB surface-water discharge availability table. The station layer is for locating candidate gauge records and checking period coverage only.

Important access limitation: BWDB's published data-rate page lists observed discharge at BDT 40 per record, monthly discharge at BDT 40 per record, and annual highest/lowest/mean values at BDT 300 per year. These are published rates, not confirmation of an open bulk-download API. Confirm current rates, permission, and reuse terms with BWDB before acquiring data. A date range does not mean every date has an observation; missing years and within-year gaps must be checked.

The station layer must never display a hydrograph until the corresponding BWDB values have actually been obtained and quality-checked. Each acquired series must retain station ID, timestamp, value, unit, measurement method, quality flag, source file, missingness and any datum information.

### GloFAS historical river discharge

Preferred complementary model product: Copernicus Emergency Management Service, GloFAS historical reanalysis, DOI 10.24381/cds.a4fdd6b9.

- Global daily modelled river discharge at 0.05° resolution (about 5 km), with historical coverage beginning 1979.
- LISFLOOD hydrological model forced by ERA5 meteorological reanalysis.
- Available in GRIB2 and NetCDF; current EWDS documentation describes v5.0 and v4.0.
- It is modelled reanalysis, not gauge observation. Use it to screen seasonal patterns and fill geographic context, not to replace BWDB validation.
- EWDS API request structure changed in July 2026. Implement downloads against current documentation, not an old CDS API example.
- Keep consolidated and intermediate products separate. Do not merge model versions without a documented harmonization step.

Sources:
- https://ewds.climate.copernicus.eu/datasets/cems-glofas-historical
- https://www.ecmwf.int/en/forecasts/datasets/river-discharge-and-related-historical-data-global-flood-awareness-system

### Planned seasonal processing

For every station or river-grid cell, derive monthly climatology only after data acquisition:
1. Preserve daily series and quality flags.
2. Calculate monthly mean, median, 10th/90th percentile and valid-day count for each calendar month.
3. Calculate seasonal summaries using an explicit Bangladesh seasonal calendar; preserve month-level values rather than collapsing everything to annual mean.
4. Report baseline period and completeness threshold for each statistic.
5. Compare BWDB observations against GloFAS at matched locations and dates; report bias and correlation before using GloFAS for screening.
6. Keep tidal stations separate from non-tidal discharge series unless the tidal measurement method and statistic are compatible.
7. Do not infer hydropower generation from discharge alone. Later screening also needs head, environmental flow, sediment, fish passage, salinity and operational constraints.

### Current implementation boundary

- BWDB station availability layer: implemented for three verified stations.
- BWDB observed time series: not acquired; published data access may incur fees.
- GloFAS historical data: selected as the gridded modelled-flow source; no NetCDF/GRIB extract has been downloaded or integrated yet.
- Seasonal charts, spatial flow rasters and dam/tidal scenario calculations: not implemented.


## Zero-cash hydrology path

Do not purchase BWDB discharge records for this project. BWDB station locations and availability ranges may be used to identify where public observations could later be requested, but no paid series are required for the next implementation step.

### Free modelled flow data: GloFAS EWDS

GloFAS historical discharge is openly available through the Copernicus Early Warning Data Store under the CEMS-FLOODS dataset licence. A free ECMWF/EWDS account and acceptance of the dataset terms are required; this is not a paid subscription. The portal offers GRIB2 and experimental NetCDF-4, daily discharge at 0.05° resolution, and historical coverage from 1979. Use operational v4.0 for reproducible work unless deliberately testing pre-operational v5.0.

Official source: https://ewds.climate.copernicus.eu/datasets/cems-glofas-historical

The EWDS API changed in July 2026. Current requests use `year`, `month`, `day`, the mandatory `timespan` field, and `average_river_discharge_in_the_last_24_hours`. Do not reuse older examples with `hyear`, `hmonth`, `hday` or the old discharge variable name.

### Local download (no paid cloud service)

1. Create a free account at EWDS and accept the CEMS-FLOODS licence for this dataset.
2. Follow the current API setup instructions in the EWDS user profile to create `~/.cdsapirc`. Do not commit credentials.
3. Install the free Python client: `python -m pip install "cdsapi>=0.7.7"`.
4. Start with a small request: `python scripts/download_glofas.py --start-year 2020 --end-year 2020 --months 6`.
5. After verifying the file, expand to more months/years. The default script downloads one year; it loops one month at a time to keep requests manageable.
6. Keep downloaded GRIB files and manifests under local `data/glofas/`; do not commit large raw files to GitHub.

The downloader records the request, product version, checksum, timestamp and limitations beside every file. It defaults to the operational v4.0 consolidated daily mean discharge product and Bangladesh-plus-buffer bounding box.

### Interpretation guardrails

GloFAS is LISFLOOD modelled discharge forced by ERA5, not measured discharge. Use it for exploratory seasonal patterns and broad spatial screening. Compare it with BWDB gauge observations only where the station data are lawfully and freely available. Never label model output as observed flow. Before making a dam or tidal-energy suitability claim, account for environmental flow, sediment, fish migration, floodplain connectivity, salinity and tidal backwater effects.

### Zero-cash scope

- No paid BWDB record purchases.
- No paid APIs, hosted compute or commercial map tiles required by this ingestion workflow.
- The user runs the download locally on their own computer; data volume and processing time depend on the selected period.
- The app currently has no GloFAS raster/time-series visualization. This script is the reproducible free-data acquisition stage, not a finished hydrology map.


### Local GloFAS monthly grid processing

After downloading one or more years, install the free local processing stack:

```bash
python -m pip install "xarray" "cfgrib" "eccodes" "numpy"
python scripts/process_glofas.py --input data/glofas
```

The processor reads monthly GRIB files, pools valid daily discharge values by calendar month and grid cell, and writes a compact point-GeoJSON preview plus a manifest under `data/glofas/processed/`. Each point has `q01`–`q12` monthly mean discharge values (m³/s) and `n01`–`n12` valid-day counts. Null means no usable values. The manifest records input checksums, years represented for each month, method and limitations.

A single-month download can only populate that calendar month's field. To create a 12-month climatology, download the same chosen baseline years for all 12 months. Use one GloFAS system version throughout. The processor refuses grid mismatches and outputs above 50,000 grid points.

This is a local analysis output, not yet a deployed map layer. Raw GRIB files and derived GeoJSON remain ignored by Git so the repository does not absorb large research data. App integration and deployment packaging are separate steps after inspecting the generated extent, feature count and valid-day counts.
