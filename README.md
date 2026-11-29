# Climate Scenario Simulator

A Bangladesh-first, map-based environmental and renewable-energy scenario laboratory.

## Current build

- Interactive Bangladesh-centred map with click-to-select coordinates.
- Administrative division boundaries (geoBoundaries ADM1; 2015 vintage; CC0 1.0).
- District boundaries (geoBoundaries ADM2; 2020 vintage; CC BY 3.0 IGO).
- Optional ESA WorldCover 2021 v200 land-cover WMS overlay (visualization only; not an analytical raster download).
- Optional FAO AQUASTAT Rivers (Global - edition 2026) WMS overlay for visualization.
- Reproducible WFS 2.0 downloader for a Bangladesh-plus-buffer river GeoJSON and provenance manifest (`python scripts/download_fao_rivers.py`; Python standard library only).
- Structural river-extract validator (`python scripts/validate_fao_rivers.py`) reporting geometry, coordinate, attribute-coverage, duplicate-ID and numeric-range diagnostics; it does not validate hydrological correctness.
- Lightweight display-layer generator (`python scripts/build_river_display_layer.py`) creates a separate simplified GeoJSON and manifest while preserving the full source extract unchanged.
- Viewport-filtered FAO WFS river API (`/api/rivers?bbox=west,south,east,north`) that requests only the visible extent, caches responses for 15 minutes, and caps each response at 2,000 reaches. The interactive attribute layer activates at zoom level 9 or closer; the browser never downloads the complete national extract.
- Boundary data is fetched through server-side routes and cached; map geometry is requested only when a layer is enabled.
- Location selection can request NASA POWER monthly point climatology (2001–2020) for solar radiation, 10 m wind speed, temperature and precipitation.
- BWDB surface-water discharge station layer includes a small starter set of station metadata only; no measured discharge series is bundled. No paid BWDB records are required for the free GloFAS route.\n- Seasonal hydrology source plan now distinguishes BWDB observations from Copernicus GloFAS modelled daily discharge reanalysis (0.05° grid, 1979 onward). GloFAS data have not yet been downloaded or integrated.
- Scenario setup shell for solar, wind, hydro, tidal and nature-based interventions.

**Verification status:** Source code and endpoints have been committed, and the geoBoundaries metadata endpoints were inspected. A live FAO WFS one-feature sample has been retrieved; explicit `SORTBY=hyriv_id` is required by the service and is now included in the downloader. The bulk download, validator, local production build and live application/API smoke tests have not yet succeeded in this environment. The viewport WFS API and client integration are source-committed. The upstream FAO service was live-tested for a Dhaka-area viewport: 782 reaches returned from 782 matched, with MultiLineString geometries and expected reach attributes. A 50-feature Bangladesh-plus-buffer page also confirmed stable pagination using SORTBY=hyriv_id, with 68,382 matches reported. The deployed Next.js route and browser map have not yet been smoke-tested; requests with more than 2,000 matches are truncated to the first sorted page. Treat map/API runtime behavior as unverified until those checks are run.

**Data integrity notice:** The boundary vintages differ (ADM1 2015, ADM2 2020). The WorldCover WMS is for visualization only; its RGB map tiles cannot be used as pixel-level analytical values. Solar/wind resource map layers, DEM, full local river extract download/runtime validation (the bulk downloader and validator are committed but have not yet been run against the complete extract), BWDB time-series acquisition/joins, GloFAS ingestion, seasonal flow maps, and intervention models are not yet implemented. The BWDB data-rate page lists fees for observed and monthly discharge records; confirm current access terms before acquisition. No fabricated resource measurements or simulated impacts should be presented as observations.

## Run locally

Requires Node.js 20.9+.

```bash
npm install
npm run dev
```

For a production check:

```bash
npm run build
npm start
```

## Planned phases

1. Geographic foundation.
2. Verified Bangladesh datasets and provenance catalogue.
3. Lightweight scenario engine with cached/server-side calculations.
4. Visual baseline-versus-scenario map layers.
5. Hydrology, tidal and environmental impact screening models.
6. Reproducible research exports and validation.

## Model integrity

Every dataset must record its source, license, units, spatial resolution, temporal coverage, processing steps and limitations. Distinguish observations, derived estimates and hypothetical scenario outputs.


### Free seasonal hydrology data

A free-account GloFAS EWDS downloader is available at `scripts/download_glofas.py`. Start with one month:

```bash
python -m pip install "cdsapi>=0.7.7"
python scripts/download_glofas.py --start-year 2020 --end-year 2020 --months 6
```

Requires a free EWDS account, accepted CEMS-FLOODS dataset terms and local `~/.cdsapirc` configuration. No paid data, API or hosted compute is required. See `docs/raster-and-hydro-ingestion.md` for the zero-cash workflow and interpretation limitations. Raw data are saved locally under `data/glofas/` and should not be committed.


### Process downloaded GloFAS data locally

Install the open-source GRIB processing dependencies and build a monthly grid preview:

```bash
python -m pip install "xarray" "cfgrib" "eccodes" "numpy"
python scripts/process_glofas.py --input data/glofas
```

This produces a monthly mean GeoJSON preview and provenance manifest under `data/glofas/processed/`. It is a local processing output and is not yet wired into the deployed map. The raw and processed files are Git-ignored. See `docs/raster-and-hydro-ingestion.md` for the method and limitations.
