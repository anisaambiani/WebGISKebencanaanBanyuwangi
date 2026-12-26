(() => {
  "use strict";

  const cfg = window.GIS_CONFIG;
  const map = L.map("map", { zoomControl: true })
    .setView(cfg.map.initialCenter, cfg.map.initialZoom);

  const baseKeys = Object.keys(cfg.basemaps);
  let baseIndex = 0;
  let boundaryLayer = null;
  let gpsMarker = null;
  let gpsCircle = null;
  let watchId = null;

  const loaded = new Map();
  const loading = document.getElementById("loading");
  const layerList = document.getElementById("layerList");
  const panelTitle = document.getElementById("panelTitle");
  const dataStatus = document.getElementById("dataStatus");
  const regionStatus = document.getElementById("regionStatus");
  const rightPanel = document.getElementById("rightPanel");

  const groups = {
    hazard: {
      title: "Jenis Bencana",
      ids: ["flood", "flashflood", "landslide", "earthquake", "tsunami",
            "volcano", "weather", "drought", "coastal", "fire", "liquefaction"]
    },
    vulnerability: { title: "Jenis Kerentanan", ids: ["vulnerability"] },
    capacity: { title: "Indikator Kapasitas", ids: ["capacity"] },
    risk: { title: "Tingkat Risiko", ids: ["risk"] },
    historical: { title: "Data Historis Bencana", ids: ["history"] }
  };

  const layerById = id => cfg.layers.find(x => x.id === id);
  const baseLayer = key => L.tileLayer(cfg.basemaps[key].url, {
    attribution: cfg.basemaps[key].attribution,
    maxZoom: 20
  });

  let currentBase = baseLayer(baseKeys[baseIndex]).addTo(map);

  function setLoading(on) {
    loading.classList.toggle("hidden", !on);
  }

  function toast(msg) {
    const el = document.getElementById("gpsToast");
    el.textContent = msg;
    el.classList.remove("hidden");
    setTimeout(() => el.classList.add("hidden"), 4500);
  }

  function updateStatus() {
    const visible = [...loaded.entries()]
      .filter(([id, obj]) => obj.layer && map.hasLayer(obj.layer))
      .map(([id]) => layerById(id)?.name)
      .filter(Boolean);

    dataStatus.innerHTML = visible.length
      ? visible.map(n => `• ${escapeHtml(n)}`).join("<br>")
      : "Belum ada layer tematik yang aktif.";
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  /*
   * Warna klasifikasi banjir dibaca dari atribut Kelas.
   * Pencarian nama kolom tidak peka huruf besar/kecil dan spasi.
   */
  const FLOOD_CLASS_COLORS = {
    tinggi: "#e31a1c",
    sedang: "#edf500",
    rendah: "#33a02c"
  };

  function getAttributeValue(properties, fieldName) {
    if (!properties) return undefined;

    // Utamakan nama kolom yang ditentukan, lalu cocokkan tanpa membedakan kapital.
    if (Object.prototype.hasOwnProperty.call(properties, fieldName)) {
      return properties[fieldName];
    }

    const wanted = String(fieldName).trim().toLowerCase();
    const actualKey = Object.keys(properties).find(
      key => key.trim().toLowerCase() === wanted
    );

    return actualKey ? properties[actualKey] : undefined;
  }

  function getFloodClassColor(feature, layer) {
    const fieldName = layer.classField || "Kelas";
    const rawValue = getAttributeValue(feature?.properties, fieldName);
    const className = String(rawValue ?? "").trim().toLowerCase();

    return FLOOD_CLASS_COLORS[className] || "#9E9E9E";
  }

  function featureStyle(layer, feature) {
    // Khusus layer banjir: warna berdasarkan atribut Kelas.
    const fillColor = layer.id === "flood"
      ? getFloodClassColor(feature, layer)
      : (layer.color || "#3478bd");

    return {
      stroke: false,       // Hilangkan outline/garis tepi poligon.
      weight: 0,
      opacity: 0,
      color: fillColor,
      fill: true,
      fillColor: fillColor,
      fillOpacity: layer.fillOpacity ?? 0.70
    };
  }

  function popupFor(feature) {
    const props = feature.properties || {};
    const rows = Object.entries(props).slice(0, 12)
      .map(([k, v]) =>
        `<tr><th>${escapeHtml(k)}</th><td>${escapeHtml(v ?? "")}</td></tr>`
      ).join("");

    return `<div class="feature-popup">
      <b>${escapeHtml(props.nama || props.NAMA || props.name || "Informasi objek")}</b>
      <table>${rows}</table>
    </div>`;
  }

  // Normalisasi hasil shpjs: mendukung ZIP berisi satu atau beberapa SHP.
  function normalizeShpResult(result) {
    if (result?.type === "FeatureCollection") return result;

    if (Array.isArray(result)) {
      return {
        type: "FeatureCollection",
        features: result.flatMap(item => item?.features || [])
      };
    }

    // shpjs dapat mengembalikan object berisi FeatureCollection per nama layer.
    if (result && typeof result === "object") {
      if (Array.isArray(result.features)) {
        return { type: "FeatureCollection", features: result.features };
      }

      const collections = Object.values(result)
        .filter(value => value && value.type === "FeatureCollection");

      if (collections.length) {
        return {
          type: "FeatureCollection",
          features: collections.flatMap(collection => collection.features || [])
        };
      }
    }

    throw new Error("Struktur hasil Shapefile tidak dikenali. Periksa isi ZIP.");
  }

  async function fetchVector(layer) {
    const response = await fetch(layer.url);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${layer.url}`);
    }

    let geojson;

    if (layer.type === "shpzip") {
      const buffer = await response.arrayBuffer();
      const shpResult = await shp(buffer);
      geojson = normalizeShpResult(shpResult);
    } else {
      geojson = await response.json();
    }

    const leafletLayer = L.geoJSON(geojson, {
      // Leaflet mengirimkan setiap feature ke featureStyle.
      style: feature => featureStyle(layer, feature),

      pointToLayer: (feature, latlng) => L.circleMarker(latlng, {
        radius: 6,
        stroke: false,
        weight: 0,
        fillColor: layer.color || "#3478bd",
        fillOpacity: 0.95
      }),

      onEachFeature: (feature, featureLayer) => {
        featureLayer.bindPopup(popupFor(feature));
      }
    });

    const count = geojson.features?.length ?? 0;
    console.info(`[SIG] Layer "${layer.name}" berhasil dibaca: ${count} fitur.`);
    return leafletLayer;
  }

  async function fetchCog(layer) {
    const response = await fetch(layer.url);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${layer.url}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const raster = await parseGeoraster(arrayBuffer);

    return new GeoRasterLayer({
      georaster: raster,
      opacity: 0.68,
      resolution: 256,
      pixelValuesToColorFn: values => {
        const v = values && values[0];
        if (v === null || v === undefined || Number.isNaN(v)) return null;
        if (v <= 1) return "#4caf68";
        if (v <= 2) return "#f6b928";
        return "#e64b3c";
      }
    });
  }

  async function ensureLayer(layer) {
    if (loaded.has(layer.id)) return loaded.get(layer.id).layer;

    setLoading(true);
    try {
      const leafletLayer = layer.type === "cog"
        ? await fetchCog(layer)
        : await fetchVector(layer);

      loaded.set(layer.id, { layer: leafletLayer });
      return leafletLayer;
    } finally {
      setLoading(false);
    }
  }

  async function toggleLayer(id, checked) {
    const def = layerById(id);
    if (!def) return;

    try {
      const leafletLayer = await ensureLayer(def);

      if (checked) {
        leafletLayer.addTo(map);
        if (id === "admin") boundaryLayer = leafletLayer;
      } else {
        map.removeLayer(leafletLayer);
      }

      if (
        id === "admin" && checked &&
        cfg.map.fitBoundary &&
        leafletLayer.getBounds &&
        leafletLayer.getBounds().isValid()
      ) {
        map.fitBounds(leafletLayer.getBounds(), { padding: [20, 20] });
      }

      updateStatus();
    } catch (err) {
      console.error(`[SIG] Gagal memuat layer ${def.name}:`, err);
      toast(`Gagal memuat ${def.name}: ${err.message}. Periksa path dan format data.`);
      const checkbox = document.querySelector(`[data-layer="${id}"]`);
      if (checkbox) checkbox.checked = false;
    }
  }

  function renderLayerList(groupKey) {
    const group = groups[groupKey] || groups.hazard;
    panelTitle.textContent = group.title;
    layerList.innerHTML = "";

    group.ids.forEach(id => {
      const def = layerById(id);
      if (!def) return;

      const row = document.createElement("label");
      row.className = "layer-row";
      row.innerHTML = `
        <input type="checkbox" data-layer="${id}" ${def.visible ? "checked" : ""}>
        <span class="layer-symbol" style="color:${def.color || "#4a86bb"}">${def.symbol || "▧"}</span>
        <span class="layer-name">${escapeHtml(def.name)}</span>
      `;

      const checkbox = row.querySelector("input");
      checkbox.addEventListener("change", e => toggleLayer(id, e.target.checked));
      layerList.appendChild(row);
    });

    if (groupKey === "hazard") {
      const admin = layerById("admin");
      if (admin) {
        const isChecked = loaded.has("admin") &&
          map.hasLayer(loaded.get("admin").layer);

        const row = document.createElement("label");
        row.className = "layer-row";
        row.innerHTML = `
          <input type="checkbox" data-layer="admin" ${isChecked ? "checked" : ""}>
          <span class="layer-symbol">▦</span>
          <span class="layer-name">${escapeHtml(admin.name)}</span>
        `;

        row.querySelector("input")
          .addEventListener("change", e => toggleLayer("admin", e.target.checked));
        layerList.appendChild(row);
      }
    }
  }

  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".nav-item")
        .forEach(item => item.classList.remove("active"));

      btn.classList.add("active");
      renderLayerList(btn.dataset.panel);
      document.getElementById("sidebar").classList.remove("open");
    });
  });

  renderLayerList("hazard");

  // Batas administrasi otomatis dimuat bila tersedia.
  (async () => {
    const admin = layerById("admin");
    if (!admin) return;

    try {
      const leafletLayer = await ensureLayer(admin);
      leafletLayer.addTo(map);
      boundaryLayer = leafletLayer;

      const bounds = leafletLayer.getBounds();
      if (bounds && bounds.isValid()) {
        map.fitBounds(bounds, { padding: [18, 18] });
        regionStatus.textContent = "Batas administrasi berhasil dimuat.";
      } else {
        regionStatus.textContent = "Batas dimuat, geometri tidak memiliki bounds.";
      }

      updateStatus();
      renderLayerList(document.querySelector(".nav-item.active").dataset.panel);
    } catch (err) {
      regionStatus.textContent =
        "Batas belum tersedia. Periksa konfigurasi path batas administrasi.";
      console.warn(err);
    }
  })();

  map.on("mousemove", e => {
    document.getElementById("coordStatus").textContent =
      `Koordinat: ${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`;
  });

  document.getElementById("homeBtn").addEventListener("click", () => {
    if (boundaryLayer && boundaryLayer.getBounds().isValid()) {
      map.fitBounds(boundaryLayer.getBounds(), { padding: [18, 18] });
    } else {
      map.setView(cfg.map.initialCenter, cfg.map.initialZoom);
    }
  });

  document.getElementById("baseBtn").addEventListener("click", () => {
    map.removeLayer(currentBase);
    baseIndex = (baseIndex + 1) % baseKeys.length;
    currentBase = baseLayer(baseKeys[baseIndex]).addTo(map);
    toast(`Peta dasar: ${cfg.basemaps[baseKeys[baseIndex]].name}`);
  });

  document.getElementById("layersBtn").addEventListener("click", () =>
    rightPanel.classList.toggle("collapsed")
  );
  document.getElementById("collapsePanel").addEventListener("click", () =>
    rightPanel.classList.toggle("collapsed")
  );
  document.getElementById("mobileMenuBtn").addEventListener("click", () =>
    document.getElementById("sidebar").classList.toggle("open")
  );

  // Pencarian koordinat "lat, lng" atau nama lokasi melalui Nominatim.
  document.getElementById("searchForm").addEventListener("submit", async e => {
    e.preventDefault();
    const query = document.getElementById("searchInput").value.trim();
    if (!query) return;

    const nums = query.split(/[,\s]+/).map(Number);
    if (
      nums.length >= 2 &&
      Number.isFinite(nums[0]) && Number.isFinite(nums[1]) &&
      Math.abs(nums[0]) <= 90 && Math.abs(nums[1]) <= 180
    ) {
      map.setView([nums[0], nums[1]], 15);
      L.marker([nums[0], nums[1]]).addTo(map)
        .bindPopup("Lokasi pencarian").openPopup();
      return;
    }

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`
      );
      const result = await response.json();
      if (!result.length) return toast("Lokasi tidak ditemukan.");

      const place = result[0];
      map.setView([+place.lat, +place.lon], 15);
      L.marker([+place.lat, +place.lon]).addTo(map)
        .bindPopup(escapeHtml(place.display_name)).openPopup();
    } catch (err) {
      toast("Pencarian lokasi gagal. Periksa koneksi internet.");
    }
  });

  // GPS realtime menggunakan Geolocation API browser.
  function startGPS() {
    if (!("geolocation" in navigator)) {
      toast("Browser tidak mendukung GPS.");
      return;
    }

    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
      document.getElementById("gpsStatus").textContent = "GPS: dihentikan";
      toast("Pelacakan GPS dihentikan.");
      return;
    }

    watchId = navigator.geolocation.watchPosition(pos => {
      const { latitude, longitude, accuracy } = pos.coords;
      const latlng = [latitude, longitude];

      if (!gpsMarker) {
        gpsMarker = L.marker(latlng).addTo(map).bindPopup("Lokasi Anda");
        gpsCircle = L.circle(latlng, {
          radius: accuracy, color: "#1689e8", fillOpacity: 0.12, weight: 1
        }).addTo(map);
      } else {
        gpsMarker.setLatLng(latlng);
        gpsCircle.setLatLng(latlng).setRadius(accuracy);
      }

      map.setView(latlng, Math.max(map.getZoom(), 15));
      document.getElementById("gpsStatus").textContent =
        `GPS: aktif · akurasi ±${Math.round(accuracy)} m`;
      toast(`Lokasi diperbarui. Akurasi sekitar ${Math.round(accuracy)} meter.`);
    }, err => {
      const messages = {
        1: "Izin lokasi ditolak.",
        2: "Lokasi tidak tersedia.",
        3: "Waktu permintaan lokasi habis."
      };
      toast(`GPS: ${messages[err.code] || err.message}`);
      document.getElementById("gpsStatus").textContent = "GPS: gagal";

      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
      }
    }, {
      enableHighAccuracy: true,
      maximumAge: 3000,
      timeout: 15000
    });

    document.getElementById("gpsStatus").textContent = "GPS: meminta izin…";
  }

  document.getElementById("locateBtn").addEventListener("click", startGPS);
})();
