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
A public Bangladesh COD-AB dataset (administrative levels 0–3; 8 divisions, 64 districts and 507 level-3 units in the catalogue description) is listed by HDX/OCHA and BBS. Confirm the current download, metadata, geometry validity and license before bundling:
- https://data.humdata.org/dataset/cod-ab-bgd

## Phase 2 acceptance criteria
- Dataset catalogue is committed with source metadata.
- At least one genuine, correctly attributed base geographic layer is rendered.
- Monthly solar and wind data are represented separately from annual averages.
- River geometry and DEM use compatible coordinate reference systems.
- No fabricated measurements are included.
- Each layer exposes source, units, date range, resolution and limitations.
