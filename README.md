# Dashboard Sistem Informasi Geospasial Kebencanaan

Dashboard web GIS sederhana berbasis Leaflet. Data dibaca dari folder proyek di komputer/server lokal, bukan melalui formulir upload.

## Fitur
- Peta dasar citra satelit Esri, OpenStreetMap, dan topografi.
- Batas administrasi sebagai area kerja (otomatis zoom ke batas).
- Kelompok peta Bahaya, Kerentanan, Kapasitas, Risiko, dan Historis.
- Sumber data vektor GeoJSON dan Shapefile ZIP.
- Sumber data raster GeoTIFF/COG.
- Pencarian koordinat atau nama lokasi.
- GPS realtime dengan `navigator.geolocation.watchPosition`.
- Path data diatur terpusat pada `js/config.js`.

## Struktur folder
```text
SIG_Kebencanaan_Dashboard/
├── index.html
├── README.md
├── start_server.bat
├── css/
│   └── styles.css
├── js/
│   ├── config.js
│   └── app.js
└── data/
    ├── vektor/
    │   ├── batas_administrasi.geojson
    │   ├── banjir.zip
    │   ├── banjir_bandang.zip
    │   ├── tanah_longsor.geojson
    │   ├── ... (file vektor lainnya)
    └── raster/
        ├── kekeringan_cog.tif
        ├── kerentanan_cog.tif
        ├── kapasitas_cog.tif
        └── risiko_cog.tif
```

## Menjalankan di Windows
1. Ekstrak ZIP proyek.
2. Salin data Anda ke folder `data/vektor` atau `data/raster`.
3. Buka `js/config.js`, ubah nama/path file agar sama dengan data Anda.
4. Klik dua kali `start_server.bat`.
5. Buka alamat `http://localhost:8000` di browser.

Alternatif: buka terminal pada folder proyek lalu jalankan:
```bash
python -m http.server 8000
```
Kemudian buka `http://localhost:8000`.

Jangan membuka `index.html` langsung dengan skema `file://`; browser akan membatasi `fetch()` untuk membaca data lokal.

## Cara menambahkan SHP dari folder
Shapefile perlu terdiri dari pasangan `.shp`, `.shx`, `.dbf` dan sebaiknya `.prj`. Untuk loader browser yang disertakan, kompres seluruh komponen satu layer menjadi satu ZIP, misalnya:
`data/vektor/banjir.zip`

Contoh isi ZIP:
```text
banjir.shp
banjir.shx
banjir.dbf
banjir.prj
```
Tidak ada proses upload. Aplikasi mengambil file ZIP langsung dari path lokal yang disajikan server. Jika SHP Anda sudah berupa ZIP, cukup salin ke folder yang sesuai.

## Cara menambahkan GeoJSON
Salin file `.geojson` ke `data/vektor`, lalu ubah `url` layer di `js/config.js`. GeoJSON harus menggunakan koordinat geografis WGS84 (EPSG:4326) untuk tampilan Leaflet yang benar. Jika data masih UTM/proyeksi lain, reproyeksikan terlebih dahulu ke EPSG:4326.

## Cara menambahkan raster COG
Salin COG `.tif` ke `data/raster`, lalu ubah `url` layer di `js/config.js`. Raster harus berkoordinat geografis yang dikenali georaster (umumnya EPSG:4326 atau proyeksi yang didukung). COG sebaiknya memiliki internal tiling dan overviews. Untuk server web produksi, pastikan server mendukung HTTP byte-range requests (`Accept-Ranges: bytes`) agar COG efisien. Python HTTP Server cocok untuk uji coba, tetapi bukan server produksi.

## Mengubah path data
Buka `js/config.js`. Setiap layer memiliki:
- `id`: identitas unik.
- `group`: kelompok menu.
- `name`: nama yang tampil.
- `type`: `geojson`, `shpzip`, atau `cog`.
- `url`: path relatif terhadap `index.html`.
- `visible`: status awal.

Contoh:
```js
{ id:"banjir_kecamatan", group:"hazard", name:"Bahaya Banjir Kecamatan",
  type:"shpzip", url:"data/vektor/banjir_kecamatan.zip",
  visible:false, color:"#268bd2", symbol:"≈" }
```

## Catatan penting / batasan versi awal
- File data contoh tidak disertakan; folder `data` perlu diisi dengan data wilayah Anda.
- Path SHP dipanggil dari folder proyek melalui URL lokal; browser tidak dapat membaca direktori arbitrer di luar folder yang disajikan server tanpa izin/pemilihan folder pengguna.
- COG dirender dengan skema warna kelas awal: nilai <=1 rendah, <=2 sedang, dan >2 tinggi. Sesuaikan `pixelValuesToColorFn` pada `js/app.js` dengan nilai NoData, rentang, band, dan klasifikasi raster yang sebenarnya.
- GPS realtime memerlukan izin pengguna dan secure context. `localhost` dianggap aman oleh browser modern; untuk akses dari perangkat lain gunakan HTTPS.
- Pencarian nama tempat memakai layanan Nominatim/OpenStreetMap dan memerlukan internet.
- Pustaka Leaflet, shpjs, dan georaster dimuat dari CDN; penggunaan pertama memerlukan internet.
- Ini merupakan kerangka dashboard teknis, bukan sistem peringatan dini atau penetapan resmi tingkat risiko. Validasi CRS, atribut, klasifikasi, dan metadata sumber data sebelum analisis.
