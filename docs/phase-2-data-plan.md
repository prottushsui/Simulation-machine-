# Phase 2 — Bangladesh data foundation

## First live integration: NASA POWER point climatology

The application now has a server-side adapter at `/api/power?lat={latitude}&lon={longitude}`.

It requests monthly NASA POWER data for 2001–2020 at a selected point and calculates a 20-year mean for each calendar month for:
- ALLSKY_SFC_SW_DWN — all-sky surface shortwave downward radiation.
- WS10M — wind speed at 10 metres.
- T2M — 2-metre air temperature.
- PRECTOTCORR — corrected precipitation.

Source and API documentation:
- https://power.larc.nasa.gov/
- https://power.larc.nasa.gov/docs/services/api/temporal/monthly/

This is a gridded satellite/reanalysis-derived estimate, not a local ground-station observation. It is useful for exploratory screening, not bankable energy-yield assessment. It does not replace hub-height wind data, turbine power curves, on-site measurements or detailed solar PV modelling.

The endpoint restricts coordinates to the Bangladesh study-area bounding box and caches successful responses for 24 hours.

## Integrated land-cover visualization: ESA WorldCover 2021 v200

The map has an optional WMS overlay using the official Terrascope service and layer `WORLDCOVER_2021_MAP`. This is a visualization service: ESA explicitly warns that WMS imagery is not suitable for analytical pixel-value extraction. For analysis, download the relevant COG tiles, preserve their categorical class codes and process them locally/server-side. The 2021 product has 11 classes, 10 m source resolution and 76.7% reported overall validation accuracy. License is CC BY 4.0; use ESA's required attribution in maps and exports.

Sources:
- https://esa-worldcover.org/en/data-access
- https://titiler.terrascope.be/wms

## Priority layers
1. Administrative boundaries and coastlines.
2. River network and catchment boundaries.
3. Elevation / digital elevation model.
4. Land cover and protected-area context.
5. Monthly solar climatology.
6. Monthly wind climatology at multiple heights.
7. Monthly meteorological baseline (temperature, precipitation, cloud cover).
8. River discharge time series where public and licensed data can be obtained.
9. Tide gauge and tidal-current observations or validated model products.

## Candidate sources to evaluate
- NASA POWER: https://power.larc.nasa.gov/
- Copernicus Climate Data Store / ERA5: https://cds.climate.copernicus.eu/
- Global Solar Atlas: https://globalsolaratlas.info/
- Global Wind Atlas: https://globalwindatlas.info/
- HydroSHEDS: https://www.hydrosheds.org/
- ESA WorldCover: https://esa-worldcover.org/
- Copernicus DEM: https://dataspace.copernicus.eu/
- Bangladesh Water Development Board: https://www.bwdb.gov.bd/
- Bangladesh Meteorological Department: https://bmd.gov.bd/
- Bangladesh NSDI: https://new.nsdi.gov.bd/

## Hydrology access notes
BWDB's public hydrology portal exposes discharge and water-level station listings. Its discharge availability page includes stations on the Sangu and Matamuhuri, among others. Historical series access and reuse terms must be checked station by station:
- https://hydrology.bwdb.gov.bd/index.php?pagetitle=discharge
- https://hydrology.bwdb.gov.bd/index.php?pagetitle=water_level_data_view
- https://api.ffwc.gov.bd/

## Administrative boundaries
The map now requests division (ADM1) and district (ADM2) GeoJSON from the geoBoundaries gbOpen API through cached server routes. The API metadata supplies the boundary year, unit count, source URL and license at request time. The client fetches a layer only when it is enabled. This avoids bundling a large geometry file in the initial application payload.
- https://www.geoboundaries.org/
- ADM1 endpoint: https://www.geoboundaries.org/api/current/gbOpen/BGD/ADM1/
- ADM2 endpoint: https://www.geoboundaries.org/api/current/gbOpen/BGD/ADM2/

HDX/OCHA's Bangladesh COD-AB remains a higher-detail candidate for later upazila and city-corporation boundaries (8 divisions, 64 districts and 507 level-3 units in its catalogue description). Its package and reuse terms should be reviewed before replacing or supplementing the current source:
- https://data.humdata.org/dataset/cod-ab-bgd

## Phase 2 acceptance criteria
- Dataset catalogue is committed with source metadata.
- Genuine division and district boundary layers are available through cached server endpoints; validate API responses and map rendering in a production build before calling them runtime-verified.
- Monthly solar and wind data are represented separately from annual averages.
- Land-cover WMS is labelled visualization-only; analysis must use source COGs and class codes.
- River geometry and DEM use compatible coordinate reference systems.
- No fabricated measurements are included.
- Each layer exposes source, units, date range, resolution and limitations.

## New river-network candidate: FAO AQUASTAT Rivers 2026
The FAO AQUASTAT catalogue lists a global river-network dataset derived from HydroRIVERS with an added perennial/intermittent flow-regime classification (1–6). The catalogue also lists a `river_networkWMS` resource and CC BY 4.0 licensing. This should be evaluated before downloading and processing the older HydroRIVERS Asia package. The classification is an indicator derived from HydroATLAS climatic, hydrological and network attributes; it is not measured monthly discharge. Verify the actual WMS endpoint, layer name, supported protocols, feature attributes, service limits and attribution before adding it to the application. Keep WMS use for visualization; use the underlying vector download for attribute analysis and local clipping.

Catalogue: https://data.fao.org/catalog/dataset/e22667af-3977-4e9f-b58b-67fb91b0fa87

## FAO river-network WMS — map overlay enabled
The FAO catalogue's river_networkWMS resource was inspected. Its WMS 1.3.0 GetCapabilities response advertises `https://data.apps.fao.org/map/gsrv/gsrv1/aquamaps/ows`, queryable layer `river_network`, EPSG:3857 / EPSG:4326 / CRS:84, and PNG map output. The application now exposes this as an optional river-network visualization layer, off by default, with CC BY 4.0 attribution. This is a cartographic overlay, not yet a feature-level analysis layer: map rendering, GetFeatureInfo, and the presence of the 2026 flow-regime classification in returned feature attributes still require runtime verification. Do not derive monthly discharge or seasonal flow values from the WMS image.
