/*
  KONFIGURASI DATA
  Semua path relatif terhadap index.html dan harus disajikan oleh server lokal.
  Shapefile: simpan sebagai ZIP berisi .shp, .shx, .dbf, dan .prj.
  GeoJSON: gunakan file .geojson/.json.
  Raster: gunakan GeoTIFF COG (.tif) yang dapat diakses melalui HTTP range request.
*/
window.GIS_CONFIG = {
  map: {
    // Ganti ke koordinat pusat wilayah Anda jika belum ada batas administrasi.
    initialCenter: [-8.2, 114.3],
    initialZoom: 10,
    fitBoundary: true
  },
  basemaps: {
    satellite: {
      name: "Citra Satelit",
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      attribution: "Tiles © Esri"
    },
    osm: {
      name: "OpenStreetMap",
      url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      attribution: "© OpenStreetMap contributors"
    },
    terrain: {
      name: "Topografi",
      url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
      attribution: "© OpenTopoMap"
    }
  },
  /*
    Ubah path di bawah sesuai nama file Anda.
    Untuk layer shapefile, gunakan ZIP shapefile di folder data/vektor.
    enabled:true akan mencoba memuat layer saat dashboard dibuka.
  */
  layers: [
    { id:"admin", group:"Batas Administrasi", name:"Batas Administrasi", type:"geojson", url:"data/vektor/batas_administrasi.geojson", visible:true, style:{color:"#ffe16b",weight:2,fillOpacity:0.02} },

    { id:"flood", group:"hazard", name:"Banjir", type:"shpzip", url:"data/vektor/BahayaBanjirBandang.ggeojson", visible:false, symbol:"≈", color:"#269bd5" },
    { id:"flashflood", group:"hazard", name:"Banjir Bandang", type:"shpzip", url:"data/vektor/banjir_bandang.zip", visible:false, symbol:"≋", color:"#1688c5" },
    { id:"landslide", group:"hazard", name:"Tanah Longsor", type:"geojson", url:"data/vektor/tanah_longsor.geojson", visible:false, symbol:"▲", color:"#936344" },
    { id:"earthquake", group:"hazard", name:"Gempa Bumi", type:"geojson", url:"data/vektor/gempa_bumi.geojson", visible:false, symbol:"⌁", color:"#d85b55" },
    { id:"tsunami", group:"hazard", name:"Tsunami", type:"geojson", url:"data/vektor/tsunami.geojson", visible:false, symbol:"≈", color:"#268dbd" },
    { id:"volcano", group:"hazard", name:"Letusan Gunung Api", type:"geojson", url:"data/vektor/letusan_gunung_api.geojson", visible:false, symbol:"♨", color:"#e44b43" },
    { id:"weather", group:"hazard", name:"Cuaca Ekstrem", type:"geojson", url:"data/vektor/cuaca_ekstrem.geojson", visible:false, symbol:"☂", color:"#426d91" },
    { id:"drought", group:"hazard", name:"Kekeringan", type:"cog", url:"data/raster/kekeringan_cog.tif", visible:false, symbol:"☀", color:"#e3ae20" },
    { id:"coastal", group:"hazard", name:"Gelombang Ekstrem & Abrasi", type:"geojson", url:"data/vektor/abrasi.geojson", visible:false, symbol:"≋", color:"#3995b5" },
    { id:"fire", group:"hazard", name:"Kebakaran Hutan dan Lahan", type:"geojson", url:"data/vektor/karhutla.geojson", visible:false, symbol:"♨", color:"#ef8732" },
    { id:"liquefaction", group:"hazard", name:"Likuefaksi", type:"cog", url:"data/raster/likuefaksi_cog.tif", visible:false, symbol:"▤", color:"#4c9b91" },

    { id:"vulnerability", group:"vulnerability", name:"Kerentanan Total", type:"cog", url:"data/raster/kerentanan_cog.tif", visible:false, symbol:"▧", color:"#b45c8d" },
    { id:"capacity", group:"capacity", name:"Kapasitas", type:"cog", url:"data/raster/kapasitas_cog.tif", visible:false, symbol:"⬟", color:"#3c9b72" },
    { id:"risk", group:"risk", name:"Risiko Bencana", type:"cog", url:"data/raster/risiko_cog.tif", visible:false, symbol:"▥", color:"#d95b45" },
    { id:"history", group:"historical", name:"Kejadian Historis Bencana", type:"geojson", url:"data/vektor/historis_bencana.geojson", visible:false, symbol:"●", color:"#ed762c" }
  ]
};
