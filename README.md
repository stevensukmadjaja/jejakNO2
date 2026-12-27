# Jejak NO₂

Dashboard GIS untuk membandingkan kadar nitrogen dioksida (NO₂) di Jabodetabek sebelum, selama, dan setelah pandemi COVID-19.

**Demo:** https://stevensukmadjaja.github.io/gis-no2-jabodetabek/

## Fitur

- Peta per tahun, perbandingan dua tahun, empat peta sekaligus, dan intensitas 3D
- Nilai rata-rata per kota/kabupaten
- Grafik NO₂ sepanjang lintasan A–B
- Analisis luas wilayah berkadar tinggi
- Rekomendasi dan daftar pustaka
- Unduhan data (Excel) dan skrip Google Earth Engine

## Hasil Utama

Rata-rata Jabodetabek, periode 1 Juli–30 September:

| Tahun | Kondisi        | Rata-rata (µmol/m²) | Luas ≥100 µmol/m² (km²) |
|-------|----------------|---------------------|-------------------------|
| 2019  | Sebelum pandemi | 63                 | 1.164                   |
| 2020  | Masa PSBB      | 53                  | 353                     |
| 2025  | Setelah pulih  | 61                  | 886                     |
| 2026  | Kondisi terkini | 82                 | 2.067                   |

## Data dan Metode

- Sumber: Sentinel-5P TROPOMI (`COPERNICUS/S5P/OFFL/L3_NO2`)
- Pengolahan: Google Earth Engine, lihat `skrip_GEE_NO2.txt`
- Batas wilayah: [geoBoundaries](https://www.geoboundaries.org/) (ADM2)

Nilai yang ditampilkan adalah kadar NO₂ pada kolom troposfer hasil pengamatan satelit, bukan konsentrasi di permukaan tanah. Karena itu, nilainya tidak dapat dibandingkan langsung dengan pedoman WHO (µg/m³).

## Teknologi

HTML, CSS, dan JavaScript tanpa framework. Peta digambar dengan Canvas, grafik dengan SVG.

## Menjalankan di Komputer

```bash
python -m http.server
```

Lalu buka http://localhost:8000. Membuka `index.html` langsung dari folder tidak akan memuat data.

## Struktur Berkas

| Berkas                  | Isi                          |
|-------------------------|------------------------------|
| `index.html`            | Halaman utama                |
| `style.css`             | Tampilan                     |
| `main.js`               | Peta, grafik, dan interaksi  |
| `data.json`             | Data NO₂ dan batas wilayah   |
| `skrip_GEE_NO2.txt`     | Skrip Google Earth Engine    |
| `NO2_Jabodetabek.xlsx`  | Rata-rata dan luas per wilayah |

## Pembuat

Nickholas Steven Sukmadjaja, tugas mata kuliah Geographical Information System.

Font Hanken Grotesk menggunakan lisensi SIL Open Font License (`OFL.txt`).
