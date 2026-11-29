# Bangladesh division boundary layer

The first live thematic geography layer is the national first-level administrative boundary set (ADM1: divisions).

## Source

- Provider: geoBoundaries, gbOpen collection
- Country: Bangladesh (BGD)
- Administrative level: ADM1
- Feature count reported by source metadata: 8
- Boundary year represented: 2015
- License reported by source: CC0 1.0 Universal
- Metadata endpoint: https://www.geoboundaries.org/api/current/gbOpen/BGD/ADM1/
- Geometry: the simplified GeoJSON URL returned by that metadata endpoint

## Application integration

The `/api/boundaries/divisions` route retrieves the current metadata record, then requests the simplified GeoJSON geometry. Both requests use a 24-hour Next.js revalidation window. The map only requests this endpoint when the user enables the Administrative divisions layer.

This is a visualization boundary layer, not a survey-grade cadastral boundary. The source-reported reference year is 2015. Do not use it for property boundaries, legal jurisdiction decisions, or fine-scale infrastructure siting.

## Performance

- Use simplified geometry for national overview rendering.
- Keep detailed district/upazila geometry as a separate zoom-dependent layer if added later.
- Do not ship full-resolution national geometry or large raster grids directly to the browser.
- Any future raster layers should use tiled delivery or precomputed summaries.

## Verification status

The integration is committed in source control. The live API route and browser rendering still require a successful deployment/build check before they can be called runtime-verified.
