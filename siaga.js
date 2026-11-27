"use strict";
const $ = (s) => document.querySelector(s);
const T = {
  rs: { l: "Rumah sakit", k: "R", n: "119" },
  pol: { l: "Polisi", k: "P", n: "110" },
  dam: { l: "Pemadam", k: "D", n: "113" },
};
const OUT_OF_AREA_M = 30000; // batas peringatan di luar area cakupan DIY (30 km)
let P = {
    lat: -7.7713, // default awal: sekitar area kampus UGM / Sleman-Jogja
    lng: 110.3775,
    acc: null,
    live: false,
    fix: false, // sudah pernah dapat posisi GPS asli
    at: 0, // waktu posisi GPS terakhir (ms)
    manual: false, // lokasi dipilih manual / simulasi kampus
    msg: "Mencari sinyal GPS",
  },
  F = "all",
  SEL = null,
  POI = [],
  SOS = null,
  CT = [],
  status = "loading",
  err = "",
  reqId = 0,
  routeId = 0,
  userPick = false,
  pickMode = false;
try {
  CT = JSON.parse(localStorage.getItem("siaga_ct") || "[]");
} catch (e) {}
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const rad = (d) => (d * Math.PI) / 180;
const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
const hav = (a, b, c, d) => {
  const x = rad(c - a),
    y = rad(d - b),
    h =
      Math.sin(x / 2) ** 2 +
      Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(y / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
};
const brg = (a, b, c, d) => {
  const y = Math.sin(rad(d - b)) * Math.cos(rad(c)),
    x =
      Math.cos(rad(a)) * Math.sin(rad(c)) -
      Math.sin(rad(a)) * Math.cos(rad(c)) * Math.cos(rad(d - b));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
};
const dir = (b) =>
  [
    "utara",
    "timur laut",
    "timur",
    "tenggara",
    "selatan",
    "barat daya",
    "barat",
    "barat laut",
  ][Math.round(b / 45) % 8];
const fp = (m) =>
  m < 1000
    ? [String(Math.round(m)), "m"]
    : [(m / 1000).toFixed(1).replace(".", ","), "km"];
const fd = (m) => fp(m).join(" ");
// p.rr = hasil rute jalan OSRM {d: jarak m, t: detik}; belum ada = perkiraan sementara
const eff = (p) => (p.rr ? p.rr.d : p.d * 1.3);
const cmpPoi = (a, b) => {
  const d = eff(a) - eff(b);
  if (Math.abs(d) > 1) return d;
  return (a.rr ? a.rr.t : a.d) - (b.rr ? b.rr.t : b.d);
};
const mins = (p) =>
  p.rr
    ? Math.max(1, Math.round(p.rr.t / 60))
    : Math.max(1, Math.round((p.d * 1.35) / 500));
const tel = (p) => {
  p = p.replace(/\D/g, "");
  return p.startsWith("0") ? "62" + p.slice(1) : p;
};
const hasPos = () => P.live || P.manual || P.fix;
const nearestStraight = () =>
  POI.reduce((min, p) => (p.d < min ? p.d : min), Infinity);
const outOfArea = () =>
  hasPos() && POI.length > 0 && nearestStraight() > OUT_OF_AREA_M;
const ft = async (u, ms) => {
  const c = new AbortController(),
    k = setTimeout(() => c.abort(), ms);
  try {
    return await fetch(u, { signal: c.signal });
  } finally {
    clearTimeout(k);
  }
};
/* map */
const map = L.map("map", { zoomControl: false }).setView([P.lat, P.lng], 13);
L.control.zoom({ position: "bottomright" }).addTo(map);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "© OpenStreetMap",
}).addTo(map);
const me = L.marker([P.lat, P.lng], {
  icon: L.divIcon({
    className: "",
    html: '<div class="me"></div>',
    iconSize: [18, 18],
  }),
  zIndexOffset: 900,
  keyboard: false,
  interactive: false,
}).addTo(map);
const accC = L.circle([P.lat, P.lng], {
  radius: 0,
  color: "#e11d48",
  weight: 1,
  fillOpacity: 0.08,
  interactive: false,
}).addTo(map);
const mk = L.layerGroup().addTo(map);
let rl = null;
const vis = () => POI.filter((p) => F === "all" || p.t === F);
const cur = () => POI.find((p) => p.id === SEL) || null;
function pins() {
  mk.clearLayers();
  vis().forEach((p) => {
    const m = L.marker([p.lat, p.lng], {
      title: p.name,
      alt: p.name,
      icon: L.divIcon({
        className: "",
        html: `<div class="pin p-${p.t} ${p.id === SEL ? "sel" : ""}">${T[p.t].k}</div>`,
        iconSize: [28, 28],
      }),
    }).addTo(mk);
    m.on("click", () => {
      userPick = true;
      pick(p.id, true);
    });
  });
}
/* data & routing */
function rec() {
  POI.forEach((p) => {
    p.d = hav(P.lat, P.lng, p.lat, p.lng);
    p.b = brg(P.lat, P.lng, p.lat, p.lng);
  });
  POI.sort(cmpPoi);
}
async function loadData() {
  status = "loading";
  err = "";
  renderAll();
  try {
    const res = await fetch("data.json");
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const list = Array.isArray(data) ? data : data.facilities || [];
    if (data.updated) $("#du").textContent = "diperbarui " + data.updated;
    POI = list.filter((p) => T[p.t] && p.lat != null && p.lng != null);
    status = "ready";
    refreshLocations(false);
  } catch (e) {
    POI = [];
    status = "error";
    err =
      "Gagal memuat data.json. Jalankan lewat server lokal (python3 -m http.server 8000) atau HTTPS.";
    renderAll();
  }
}
async function loadTable(id) {
  const list = POI.slice(0, 40);
  if (!list.length) return;
  const cs = [[P.lng, P.lat], ...list.map((p) => [p.lng, p.lat])]
    .map((c) => c.join(","))
    .join(";");
  try {
    const r = await ft(
      `https://router.project-osrm.org/table/v1/driving/${cs}?sources=0&annotations=distance,duration`,
      12000,
    );
    if (!r.ok) throw new Error("HTTP " + r.status);
    const o = await r.json();
    if (id !== reqId) return;
    list.forEach((p, i) => {
      const d = o.distances && o.distances[0] && o.distances[0][i + 1],
        t = o.durations && o.durations[0] && o.durations[0][i + 1];
      if (d != null && t != null) p.rr = { d, t };
    });
  } catch (e) {
    return;
  }
  rec();
  if (!userPick) {
    const f = SOS ? sosTarget() : vis()[0];
    if (f && f.id !== SEL) {
      pick(f.id, !!SOS);
      return;
    }
  }
  renderFocus();
  renderList();
  pins();
  renderContacts();
}
function refreshLocations(fit) {
  if (status !== "ready") return;
  const id = ++reqId;
  POI.forEach((p) => {
    p.rr = null;
    p.rt = null;
    p.rtErr = false;
  });
  rec();
  if (!userPick || !cur() || !vis().some((p) => p.id === SEL)) {
    const f = SOS ? sosTarget() : vis()[0];
    SEL = f ? f.id : null;
  }
  renderAll();
  const s = cur();
  if (s) route(s, fit);
  loadTable(id);
}
async function route(p, fit) {
  const id = ++routeId;
  if (rl) {
    map.removeLayer(rl);
    rl = null;
  }
  if (!p.rt && !p.rtErr) {
    try {
      const r = await ft(
        `https://router.project-osrm.org/route/v1/driving/${P.lng},${P.lat};${p.lng},${p.lat}?overview=full&geometries=geojson&alternatives=true`,
        12000,
      );
      if (!r.ok) throw new Error("HTTP " + r.status);
      const routes = (await r.json()).routes || [];
      if (!routes.length) throw new Error("No route");
      const o = routes.reduce((best, item) =>
        item.distance < best.distance ? item : best,
      );
      p.rt = { d: o.distance, t: o.duration, g: o.geometry };
      p.rr = { d: o.distance, t: o.duration };
      rec();
    } catch (e) {
      p.rtErr = true;
    }
  }
  if (id !== routeId || SEL !== p.id) return;
  rl = (
    p.rt
      ? L.geoJSON(p.rt.g, {
          style: { color: "#e11d48", weight: 5, opacity: 0.92 },
        })
      : L.polyline(
          [
            [P.lat, P.lng],
            [p.lat, p.lng],
          ],
          { color: "#e11d48", weight: 4, dashArray: "8 8" },
        )
  ).addTo(map);
  if (fit) map.fitBounds(rl.getBounds(), { padding: [60, 60] });
  renderFocus();
  renderList();
  renderContacts();
}
function pick(id, fit) {
  SEL = id;
  const p = cur();
  if (p) p.rtErr = false;
  renderFocus();
  renderList();
  pins();
  if (p) route(p, fit);
}
/* render */
function ago() {
  const s = Math.round((Date.now() - P.at) / 1000);
  return s < 90 ? s + " detik" : Math.round(s / 60) + " menit";
}
function renderGps() {
  $("#gd").className = "gd" + (P.live ? " on" : P.manual ? " sim" : "");
  $("#gs").textContent = P.live
    ? "GPS aktif (±" + Math.round(P.acc) + " m)"
    : P.manual
      ? P.msg || "Titik simulasi di peta"
      : P.fix
        ? "GPS hilang (" + ago() + " lalu)"
        : P.msg;
}
function renderFocus() {
  const el = $("#fc"),
    s = cur();
  if (status === "loading") {
    el.innerHTML =
      '<div class="sk tall"></div><div class="sk w50"></div><div class="sk big"></div>';
    return;
  }
  if (status === "error") {
    el.innerHTML = `<p class="msg">${esc(err)}</p><button class="btn" type="button" data-act="retry">Muat ulang data</button>`;
    return;
  }
  if (!s) {
    el.innerHTML = '<p class="msg">Tidak ada fasilitas untuk kategori ini.</p>';
    return;
  }
  const [dv, du] = fp(s.rr ? s.rr.d : s.d),
    ph = (s.phone || "").trim(),
    num = ph ? ph.replace(/[^\d+]/g, "") : T[s.t].n;
  el.innerHTML = `<div class="fname-row"><div class="fname">${esc(s.name)}</div>${s.igd24 ? '<span class="igd-badge">IGD 24 Jam</span>' : ""}</div>
<div class="fmeta">${T[s.t].l} · arah ${dir(s.b)}${s.addr ? " · " + esc(s.addr) : ""}</div>
<div class="metrics">
  <div class="metric"><span class="metric-lbl">Jarak rute jalan</span><span class="big">${dv}</span><span class="u">${du}</span></div>
  <div class="metric"><span class="metric-lbl">Estimasi berkendara</span><span class="big">${mins(s)}</span><span class="u">menit</span></div>
</div>
<p class="fsrc">${s.rr ? "Rute mobil terpendek (OSRM). Cek Google Maps untuk jalur motor & kondisi jalan." : s.rtErr ? "OSRM sedang tidak tersedia, memakai jarak garis lurus (perkiraan)." : "Menghitung jarak rute jalan, angka sementara berupa perkiraan."}${outOfArea() ? " Posisi di luar area cakupan DIY (> 30 km)." : ""}</p>
<div class="acts"><a class="btn pri" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&origin=${P.lat},${P.lng}&destination=${s.lat},${s.lng}&travelmode=driving">Buka rute di Google Maps</a>${num ? `<a class="btn" href="tel:${esc(num)}">Telepon ${esc(ph || num)}</a>` : ""}</div>`;
}
function renderChips() {
  const cnt = (k) =>
    k === "all" ? POI.length : POI.filter((p) => p.t === k).length;
  $("#ch").innerHTML = [
    ["all", "Semua", ""],
    ...Object.entries(T).map(([k, v]) => [k, v.l, v.k]),
  ]
    .map(
      ([k, l, c]) =>
        `<button class="ch" type="button" data-f="${k}" aria-pressed="${F === k}">${c ? `<span class="k k-${k}" aria-hidden="true">${c}</span>` : ""}${l} (${cnt(k)})</button>`,
    )
    .join("");
}
function renderList() {
  const el = $("#ls"),
    v = vis(),
    keep =
      document.activeElement && el.contains(document.activeElement)
        ? document.activeElement.dataset.id
        : null;
  let h = "";
  if (!hasPos())
    h +=
      '<p class="note warn">GPS belum aktif. Daftar memakai titik awal area kampus UGM. Tekan <b>GPS saya</b>, pilih area kampus di peta, atau aktifkan <b>Ketuk peta</b>.</p>';
  else if (!P.live && P.fix && !P.manual)
    h +=
      '<p class="note warn">Sinyal GPS hilang. Hasil memakai posisi terakhir (' +
      ago() +
      " lalu).</p>";
  if (outOfArea())
    h +=
      '<p class="note warn"><b>Di luar area cakupan DIY:</b> posisi berjarak ' +
      fd(nearestStraight()) +
      " dari fasilitas terdekat (&gt; 30 km). Data aplikasi hanya mencakup Daerah Istimewa Yogyakarta.</p>";
  if (status === "loading")
    h +=
      '<div style="padding:4px 16px 16px"><div class="sk"></div><div class="sk w50"></div><div class="sk"></div></div>';
  else
    h += v
      .slice(0, 15)
      .map(
        (p) =>
          `<button class="row" type="button" data-id="${p.id}" aria-pressed="${SEL === p.id}"><span class="k k-${p.t}" aria-hidden="true">${T[p.t].k}</span><span><span class="rn">${esc(p.name)}</span><br><span class="rm">${T[p.t].l}, arah ${dir(p.b)}${p.igd24 ? " · IGD 24 jam" : ""}</span></span><span class="rd">${p.rr ? "" : "≈ "}${fd(p.rr ? p.rr.d : p.d)}<small>${p.rr ? "" : "≈ "}${mins(p)} menit</small></span></button>`,
      )
      .join("");
  el.innerHTML = h;
  if (keep) {
    const b = el.querySelector(`[data-id="${keep}"]`);
    if (b) b.focus({ preventScroll: true });
  }
}
const KOND = {
  medis: "Kondisi: sakit mendadak / kecelakaan di jalan.",
  kriminal: "Kondisi: darurat keamanan / tindak kriminal.",
  api: "Kondisi: kebakaran / korsleting listrik kos.",
  lain: "Kondisi: darurat (butuh bantuan cepat).",
};
function locText() {
  const q = P.lat.toFixed(6) + "," + P.lng.toFixed(6),
    link = "https://maps.google.com/?q=" + q;
  if (P.live)
    return `Lokasi saya: ${link}${P.acc ? " (akurasi ±" + Math.round(P.acc) + " m)" : ""}`;
  if (P.manual)
    return `Lokasi saya (ditandai di peta): ${link}`;
  if (P.fix)
    return `Lokasi saya (GPS terakhir ${ago()} lalu): ${link}`;
  return "Lokasi saya BELUM DIKETAHUI (GPS belum aktif). Mohon segera hubungi saya.";
}
function msg() {
  const n = sosTarget() || POI[0];
  let l = "";
  if (n && hasPos()) {
    const dist = fd(n.rr ? n.rr.d : n.d);
    l = outOfArea()
      ? `\nCatatan: posisi di luar area cakupan DIY (fasilitas DIY terdekat: ${n.name}, ${dist}).`
      : `\nFasilitas rujukan terdekat: ${n.name} (${dist}, arah ${dir(n.b)}).`;
  }
  return `*DARURAT - SIAGA RANTAU JOGJA*\nSaya butuh bantuan segera.\n${KOND[$("#et").value]}\n${locText()}\nWaktu: ${new Date().toLocaleString("id-ID")}${l}`;
}
function renderContacts() {
  const m = msg();
  $("#ms").value = m;
  $("#wa").href = "https://wa.me/?text=" + encodeURIComponent(m);
  $("#cc").textContent = CT.length + " tersimpan";
  $("#cl").innerHTML = CT.length
    ? CT.map(
        (c, i) =>
          `<div class="ct"><b>${esc(c.n)}</b><span class="rm">${esc(c.p)}</span><div class="acts"><a class="btn sm pri" target="_blank" rel="noopener" href="https://wa.me/${tel(c.p)}?text=${encodeURIComponent(m)}">Kirim WhatsApp</a><a class="btn sm" href="sms:${tel(c.p)}${IOS ? "&" : "?"}body=${encodeURIComponent(m)}">SMS</a><button class="btn sm" type="button" data-del="${i}" aria-label="Hapus kontak ${esc(c.n)}">Hapus</button></div></div>`,
      ).join("")
    : '<p class="msg" style="color:var(--mu)">Belum ada kontak wali/teman kos. Simpan minimal 1 nomor supaya sekali ketuk langsung terkirim ke WhatsApp.</p>';
}
function renderAll() {
  renderGps();
  renderFocus();
  renderChips();
  renderList();
  pins();
  renderContacts();
}
/* events */
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-act],[data-f],[data-id],[data-del]");
  if (!t) return;
  if (t.dataset.act === "retry") loadData();
  else if (t.dataset.f) {
    F = t.dataset.f;
    const f = vis()[0];
    renderChips();
    if (f) pick(f.id, false);
    else {
      SEL = null;
      if (rl) {
        map.removeLayer(rl);
        rl = null;
      }
      renderFocus();
      renderList();
      pins();
    }
  } else if (t.dataset.id) {
    userPick = true;
    pick(t.dataset.id, true);
  } else if (t.dataset.del != null) {
    CT.splice(+t.dataset.del, 1);
    sv();
    renderContacts();
  }
});
const sv = () => {
  try {
    localStorage.setItem("siaga_ct", JSON.stringify(CT));
  } catch (e) {}
};
$("#ad").onclick = () => {
  const n = $("#cn1").value.trim(),
    p = $("#cp1").value.trim(),
    er = $("#ce");
  if (!n || tel(p).length < 8) {
    er.hidden = false;
    er.textContent = "Isi nama dan nomor HP/WhatsApp yang valid (minimal 8 digit).";
    return;
  }
  er.hidden = true;
  CT.push({ n, p });
  sv();
  $("#cn1").value = $("#cp1").value = "";
  renderContacts();
};
$("#cp").onclick = async () => {
  const b = $("#cp");
  try {
    await navigator.clipboard.writeText($("#ms").value);
    b.textContent = "Teks tersalin";
  } catch (e) {
    $("#ms").select();
    b.textContent = "Pilih lalu salin";
  }
  setTimeout(() => (b.textContent = "Salin teks"), 1800);
};
$("#sh").onclick = () => {
  if (navigator.share) navigator.share({ text: msg() }).catch(() => {});
  else $("#cp").click();
};
function theme(t) {
  document.documentElement.dataset.theme = t;
  $("#th").textContent = t === "dark" ? "Mode terang" : "Mode gelap";
  $("#th").setAttribute("aria-pressed", t === "dark");
  try {
    localStorage.setItem("siaga_theme", t);
  } catch (e) {}
}
$("#th").onclick = () =>
  theme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
theme(document.documentElement.dataset.theme);
/* SOS */
let hs = 0,
  hr = 0,
  tm = 0,
  heldMs = 0;
const sb = $("#sb"),
  fl = $("#fl");
const fmt = (s) =>
  String(Math.floor(s / 60)).padStart(2, "0") +
  ":" +
  String(s % 60).padStart(2, "0");
function hold() {
  heldMs = performance.now() - hs;
  const p = Math.min(1, heldMs / 1500);
  fl.style.transform = `scaleX(${p})`;
  if (p >= 1) {
    hs = 0;
    fire();
    return;
  }
  hr = requestAnimationFrame(hold);
}
function hOn() {
  if (SOS || hs) return;
  heldMs = 0;
  hs = performance.now();
  hr = requestAnimationFrame(hold);
}
function hOff() {
  if (hs && !SOS && heldMs < 1500) {
    $("#sd").textContent =
      "Tahan tombol SOS selama 1,5 detik (jangan hanya diklik) agar tidak terpicu tidak sengaja.";
  }
  hs = 0;
  cancelAnimationFrame(hr);
  if (!SOS) fl.style.transform = "scaleX(0)";
}
sb.addEventListener("pointerdown", hOn);
["pointerup", "pointerleave", "pointercancel"].forEach((v) =>
  sb.addEventListener(v, hOff),
);
sb.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
    e.preventDefault();
    hOn();
  }
});
sb.addEventListener("keyup", hOff);
sb.addEventListener("contextmenu", (e) => e.preventDefault());
function fire() {
  SOS = Date.now();
  $("#sc").classList.add("on");
  $("#sd").textContent = !hasPos()
    ? "SOS aktif, tetapi lokasi Anda belum diketahui. Telepon 112 atau aktifkan Ketuk peta."
    : outOfArea()
      ? "SOS aktif. Posisi di luar area cakupan DIY (> 30 km). Kirim pesan WhatsApp atau telepon 112."
      : "SOS aktif. Rute ke rujukan terdekat dibuka dan pesan WhatsApp siap dikirim.";
  $("#tm").textContent = "00:00";
  tm = setInterval(() => {
    $("#tm").textContent = fmt(Math.floor((Date.now() - SOS) / 1000));
  }, 1000);
  renderContacts();
  $("#dc").open = true;
  $("#dm").open = true;
  const f = sosTarget();
  if (f) {
    F = f.t;
    renderChips();
    pick(f.id, true);
  }
  $("#cn").focus();
}
const EVENT_TYPE = {
  medis: "rs",
  kriminal: "pol",
  api: "dam",
};
function sosTarget() {
  const t = EVENT_TYPE[$("#et").value];
  return (t ? POI.find((p) => p.t === t) : null) || POI[0];
}
$("#cn").onclick = () => {
  SOS = null;
  clearInterval(tm);
  $("#sc").classList.remove("on");
  fl.style.transform = "scaleX(0)";
  $("#sd").textContent =
    "SOS dibatalkan. Tahan tombol 1,5 detik lagi jika masih butuh bantuan.";
  sb.focus();
};
/* GPS & Simulation */
let wid,
  first = true;
function setManualPos(lat, lng, label) {
  navigator.geolocation && navigator.geolocation.clearWatch(wid);
  P = {
    lat,
    lng,
    acc: null,
    live: false,
    fix: false,
    at: 0,
    manual: true,
    msg: label || "Titik manual di peta",
  };
  me.setLatLng([P.lat, P.lng]);
  accC.setLatLng([P.lat, P.lng]).setRadius(0);
  userPick = false;
  map.setView([P.lat, P.lng], 14);
  refreshLocations(false);
}
function setPickMode(on) {
  pickMode = on;
  $("#pickmap").setAttribute("aria-pressed", on);
  $("#mhint").hidden = !on;
}
function track() {
  setPickMode(false);
  $("#preset").value = "";
  if (!navigator.geolocation) {
    P.msg = "Browser tidak mendukung GPS";
    renderGps();
    return;
  }
  P.msg = "Mencari sinyal GPS";
  renderGps();
  navigator.geolocation.clearWatch(wid);
  wid = navigator.geolocation.watchPosition(
    (p) => {
      const old = P;
      P = {
        lat: p.coords.latitude,
        lng: p.coords.longitude,
        acc: p.coords.accuracy,
        live: true,
        fix: true,
        at: Date.now(),
        manual: false,
        msg: "",
      };
      me.setLatLng([P.lat, P.lng]);
      accC.setLatLng([P.lat, P.lng]).setRadius(P.acc || 0);
      if (first || old.manual || hav(old.lat, old.lng, P.lat, P.lng) > 50) {
        first = false;
        userPick = false;
        map.setView([P.lat, P.lng], 14);
        refreshLocations(false);
      } else {
        rec();
        renderGps();
        renderList();
        renderContacts();
      }
    },
    (er) => {
      P.live = false;
      P.msg =
        er.code === 1
          ? "Izin GPS ditolak — pakai Ketuk peta"
          : "GPS tidak ditemukan — pakai Ketuk peta";
      renderGps();
      renderList();
      first = false;
    },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
  );
}
map.on("click", (e) => {
  if (!pickMode && P.live) return;
  $("#preset").value = "";
  setManualPos(e.latlng.lat, e.latlng.lng, "Titik manual di peta");
  setPickMode(false);
});
$("#pickmap").onclick = () => setPickMode(!pickMode);
$("#preset").onchange = (e) => {
  if (!e.target.value) return;
  const [lat, lng] = e.target.value.split(",").map(Number);
  const label = e.target.options[e.target.selectedIndex].text;
  setPickMode(false);
  setManualPos(lat, lng, "Simulasi: " + label);
};
$("#et").onchange = () => {
  userPick = false;
  F = EVENT_TYPE[$("#et").value] || "all";
  renderChips();
  const f = sosTarget();
  if (f) pick(f.id, true);
  else {
    renderFocus();
    renderList();
    pins();
  }
  renderContacts();
};
$("#loc").onclick = () => {
  first = true;
  track();
};
loadData();
track();
