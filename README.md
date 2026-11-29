# Climate Scenario Simulator

A Bangladesh-first, map-based environmental and renewable-energy scenario laboratory.

## Current build — Phase 1 foundation
- Interactive Bangladesh-centred map.
- Geographic layer-control interface for solar, wind, rivers, elevation, land cover and ecological sensitivity.
- Location selection and coordinate display.
- Scenario setup shell.
- Responsive interface.

**Data integrity notice:** Layer controls are interface placeholders until verified datasets are connected. The application must not display fabricated resource measurements or present hypothetical outputs as observations.

## Run locally
Requires Node.js 20.9+.

```bash
npm install
npm run dev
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
