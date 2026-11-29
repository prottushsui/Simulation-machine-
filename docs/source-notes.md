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
