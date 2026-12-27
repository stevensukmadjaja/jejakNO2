# Jejak NO₂

A GIS dashboard comparing nitrogen dioxide (NO₂) levels in Greater Jakarta before, during, and after the COVID-19 pandemic.

**Live demo:** https://jejakno2.vercel.app/

## Findings

Mean NO₂ from 1 July to 30 September:

| Year | Mean (µmol/m²) | Area ≥100 µmol/m² (km²) |
|------|----------------|-------------------------|
| 2019 | 63             | 1,164                   |
| 2020 | 53             | 353                     |
| 2025 | 61             | 886                     |
| 2026 | 82             | 2,067                   |

## Data

Sentinel-5P TROPOMI, processed in Google Earth Engine ([script](skrip_GEE_NO2.txt)). Boundaries from [geoBoundaries](https://www.geoboundaries.org/).
These are satellite column measurements, not ground-level concentrations.

## Author
Nickholas Steven Sukmadjaja, for a Geographical Information System course.
