# Phase 2 — Bangladesh data foundation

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

These are candidate sources, not confirmation that every dataset is freely downloadable, complete for Bangladesh, or suitable for the intended analysis. Validate access, license, spatial/temporal resolution and methodology before ingestion.

## Phase 2 acceptance criteria
- Dataset catalogue is committed with source metadata.
- At least one genuine, correctly attributed base geographic layer is rendered.
- Monthly solar and wind data are represented separately from annual averages.
- River geometry and DEM use compatible coordinate reference systems.
- No fabricated measurements are included.
- Each layer exposes source, units, date range, resolution and limitations.
