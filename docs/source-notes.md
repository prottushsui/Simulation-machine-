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
HDX/OCHA lists Bangladesh administrative boundaries through levels 0–3, with 8 divisions, 64 districts and 507 level-3 features in the catalogue description. Validate the current package and its attribution requirements before adding the geometry to the application.
Source: https://data.humdata.org/dataset/cod-ab-bgd

## Data policy
Treat all source descriptions as leads until each downloaded artifact is inspected. Store exact retrieval date, version, license, checksum, CRS, units, temporal coverage, processing history and limitations.
