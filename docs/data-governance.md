# Dataset governance

Every imported layer must have a machine-readable record containing:

- dataset_id and human-readable title
- original publisher and source URL
- license and attribution requirements
- variable name and units
- spatial coverage, CRS, resolution and grid geometry
- temporal coverage, time step and climatological period
- retrieval date and source version
- transformations, resampling and quality-control steps
- known limitations and appropriate use
- whether values are observations, reanalysis, satellite estimates or derived model outputs

Never silently interpolate missing data. Never label annual averages as year-round availability. Keep monthly and seasonal variability where source data permits.

## Output classes
1. Observed: directly reported measurements.
2. Reanalysis / satellite estimate: model-assisted gridded products.
3. Derived: computed from documented inputs.
4. Scenario: hypothetical output generated from user-controlled assumptions.

Every map legend and export must identify the output class.
