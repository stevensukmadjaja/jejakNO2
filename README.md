# Jejak NO₂

A GIS dashboard comparing nitrogen dioxide (NO₂) levels in Greater Jakarta before, during, and after the COVID-19 pandemic.

**Live demo:** https://jejakno2.vercel.app/

## Features

- Yearly map, two-year comparison, four-map view, and 3D intensity
- Mean values for each city and regency
- NO₂ profile along an A–B transect
- Analysis of high-concentration areas
- Recommendations and references
- Downloadable data (Excel) and Google Earth Engine script

## Key Results

Greater Jakarta averages, 1 July to 30 September:

| Year | Period             | Mean (µmol/m²) | Area ≥100 µmol/m² (km²) |
|------|--------------------|----------------|-------------------------|
| 2019 | Before pandemic    | 63             | 1,164                   |
| 2020 | Restriction (PSBB) | 53             | 353                     |
| 2025 | After recovery     | 61             | 886                     |
| 2026 | Latest             | 82             | 2,067                   |

## Data and Methods

- Source: Sentinel-5P TROPOMI (`COPERNICUS/S5P/OFFL/L3_NO2`)
- Processing: Google Earth Engine, see `skrip_GEE_NO2.txt`
- Boundaries: [geoBoundaries](https://www.geoboundaries.org/) (ADM2)

The values shown are tropospheric column NO₂ observed by satellite, not ground-level concentrations. They therefore cannot be compared directly with the WHO guideline (µg/m³).

## Author

Nickholas Steven Sukmadjaja, for a Geographical Information System course.

The Hanken Grotesk font is licensed under the SIL Open Font License (`OFL.txt`).

## Contributions

The research material, initial Earth Engine script, design direction, and revisions were provided by the author. Claude (Anthropic) assisted in developing the code, logo, and written content.
