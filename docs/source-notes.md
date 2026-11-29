# Phase 2 source notes

Research checked 2026-11-29.

## NASA POWER
The monthly/annual API supports point and regional requests, JSON/CSV and monthly time-series data. Its documentation describes satellite-derived solar radiation and meteorological parameters from assimilation/reanalysis products. Regional requests have parameter limitations, so point queries are used for the first adapter.
Source: https://power.larc.nasa.gov/docs/services/api/temporal/monthly/

## Bangladesh Water Development Board
The public discharge availability page lists station metadata including river, district, coordinates and available date range. Current search results showed stations on the Matamuhuri and Sangu; this is a strong lead for future hydrology work. It does not mean all raw time-series data are openly downloadable or licensed for redistribution.
Source: https://hydrology.bwdb.gov.bd/index.php?pagetitle=discharge

## Bangladesh NSDI
The national spatial data infrastructure portal exposes dataset discovery categories including boundary, climate, water, transport, population and elevation-related resources. Review individual dataset metadata and access conditions before ingestion.
Source: https://new.nsdi.gov.bd/

## Bangladesh solar measurements
A World Bank dataset catalogue lists a Bangladesh Feni solar measurement station dataset with one-minute averaged solar radiation, temperature, pressure and wind measurements, licensed CC BY 4.0 according to its metadata. Check the latest resource files and quality-control notes before using it for calibration.
Source: https://datacatalog.worldbank.org/search/dataset/0038950/bangladesh-solar-radiation-measurement-data

## Administrative boundaries
The application now uses geoBoundaries gbOpen metadata and GeoJSON endpoints for ADM1 divisions and ADM2 districts. Boundary metadata is requested server-side and cached for 24 hours; the client loads geometry only when the corresponding map layer is enabled. The live metadata currently reports ADM1 vintage 2015 (CC0 1.0) and ADM2 vintage 2020 (CC BY 3.0 IGO), so these are not a single synchronized boundary vintage. Runtime behavior and geometry validity still require a production-build/API test.
Sources: https://www.geoboundaries.org/api/current/gbOpen/BGD/ADM1/ and https://www.geoboundaries.org/api/current/gbOpen/BGD/ADM2/

HDX/OCHA's Bangladesh COD-AB dataset remains the candidate source for a future ADM3 upazila/city-corporation layer. Its catalogue describes 8 divisions, 64 districts and 507 level-3 units. Check package version, geometry validity and attribution terms before ingestion.
Source: https://data.humdata.org/dataset/cod-ab-bgd

## Data policy
Treat all source descriptions as leads until each downloaded artifact is inspected. Store exact retrieval date, version, license, checksum, CRS, units, temporal coverage, processing history and limitations.

## ESA WorldCover 2021 land-cover visualization
The application has an optional map overlay using the official Terrascope WMS endpoint and layer `WORLDCOVER_2021_MAP`. ESA identifies WMS as suitable for visualization/cartographic products, not analytical pixel-value extraction. For analytical use, download the relevant 10 m COG tiles, retain the categorical class codes, and process them as raster data. The 2021 v200 product reports 76.7% overall validation accuracy and is licensed CC BY 4.0. Required map attribution is recorded in the application and dataset catalogue.
Sources: https://esa-worldcover.org/en/data-access and https://titiler.terrascope.be/wms

## HydroRIVERS candidate for river geometry
HydroRIVERS v1 provides a continental Asia river-network package (103 MB geodatabase or 91 MB shapefile). It represents reaches with catchments of at least 10 km² and/or average flow of at least 0.1 m³/s, and includes mostly geometric attributes plus a long-term average discharge estimate. That estimate is not a measured station time series and must not be presented as current or seasonal discharge. The Asia package is the preferred next source for clipping to Bangladesh and a buffer before simplifying for map display. Download attempted from this environment but did not complete; no river geometry has been bundled or enabled.
Source: https://www.hydrosheds.org/products/hydrorivers

## FAO AQUASTAT Rivers (Global - edition 2026)
FAO published a 2026 global river-network edition derived from HydroRIVERS. It adds a perennial/intermittent flow-regime classification (coded 1–6) based on HydroATLAS upstream aridity, minimum monthly discharge and flow-order indicators, with topology smoothing. It also exposes reach IDs/connectivity, flow order, length, upstream distance, upstream area, local catchment area and long-term average discharge. The catalogue lists CC BY 4.0 and a `river_networkWMS` resource. This is a stronger candidate than plain HydroRIVERS for exploratory river mapping, but the flow-regime class is model-derived, not a direct gauge observation or monthly hydrograph. The WMS overlay is now wired into the map for visualization; a separate WFS feature service has also been verified and a local Bangladesh ingestion script committed. The downloaded vector data and exact field coding remain unverified until the script is run successfully.
Sources: https://data.fao.org/catalog/dataset/e22667af-3977-4e9f-b58b-67fb91b0fa87 and https://www.hydrosheds.org/products/hydrorivers

## FAO AQUASTAT Rivers 2026 — WMS service verification
The FAO catalogue's `river_networkWMS` resource resolves to `https://data.apps.fao.org/map/gsrv/gsrv1/aquamaps/wms`; its WMS 1.3.0 GetCapabilities response advertises the operational OWS endpoint `https://data.apps.fao.org/map/gsrv/gsrv1/aquamaps/ows` and a queryable layer named `river_network`. The service advertises EPSG:3857, EPSG:4326 and CRS:84, plus PNG map output and GetFeatureInfo formats. This confirms the endpoint and layer identifier from service metadata. The map image, feature-info response, and correspondence of every rendered feature to the 2026 dataset's new flow-regime attributes have not yet been runtime-validated. Therefore the app enables this as a visual river-network overlay only; do not label the WMS as an analytical flow-regime layer until the data attributes are verified. Dataset license is CC BY 4.0. Required attribution in app: `River network: FAO AQUASTAT, Rivers (Global - edition 2026), CC BY 4.0`.
Sources: https://data.fao.org/catalog/dataset/e22667af-3977-4e9f-b58b-67fb91b0fa87 and https://data.apps.fao.org/map/gsrv/gsrv1/aquamaps/ows?SERVICE=WMS&REQUEST=GetCapabilities&VERSION=1.3.0

## FAO AQUASTAT Rivers 2026 — feature-download service verified
Beyond the WMS used for cartographic display, the same FAO geospatial host exposes a WFS 2.0.0 service at `https://data.apps.fao.org/map/gsrv/gsrv1/aquamaps/wfs`. Its GetCapabilities response advertises feature type `aquamaps:river_network`, `GetFeature` output formats including `application/json`, `SHAPE-ZIP` and CSV, and result paging. This is the preferred path for local analysis rather than trying to extract features from WMS images. A reproducible Python standard-library downloader is committed at `scripts/download_fao_rivers.py`; it requests a Bangladesh bounding box plus buffer, paginates results and writes a GeoJSON FeatureCollection and SHA-256 provenance manifest. A live one-feature `GetFeature` request was subsequently retrieved and confirmed the service returns GeoJSON. The first request failed because the service has no default natural-order key; `SORTBY=hyriv_id` resolves this, and the downloader now supplies that explicit sort for stable paging. The bulk downloader has not yet been executed end-to-end locally, so full pagination, output writing and validator results remain unverified. The sample uses lowercase property names, including `fid`, `hyriv_id`, `next_down`, `length_km`, `catch_skm`, `upland_skm`, `dis_av_cms`, `ord_flow`, `dis_m3_pmn` and `ari_ix_uav`.

The HydRiver Phase 4 technical report (28 May 2026) describes a binary perennial/intermittent classifier applied to RiverATLAS reaches. It uses upstream aridity (`ari_ix_uav`), minimum monthly discharge (`dis_m3_pmn`) and flow order (`ORD_FLOW`), with network-topology smoothing. The retrieved WFS sample exposes five candidate fields `cls_a` through `cls_e` and three smoothed fields `smooth_50`, `smooth_100` and `smooth_200`; the sample values are `P` or `I`. This does not match the catalogue's 1–6 summary at face value. Do not assume the meaning of the A–E variants, smoothing distances or catalogue codes until the data dictionary/report mapping is reconciled. The classifier is a derived indicator, not a measured monthly time series. Preserve all original fields and record any later recoding separately.
Sources: https://data.apps.fao.org/map/gsrv/gsrv1/aquamaps/wfs?SERVICE=WFS&REQUEST=GetCapabilities&VERSION=2.0.0 and https://data.apps.fao.org/catalog/dataset/adb5975d-a973-4cfc-8e87-9e90f4e329dd/resource/e1eb7a00-d4ea-42b1-9e10-0506130e93c1/download/hydriver_phase4_technical_report.pdf
