"use strict";
const $ = (s) => document.querySelector(s);
const T = {
  rs: { l: "Rumah sakit", k: "R", n: "119" },
  kl: { l: "Klinik", k: "K", n: "" },
  pol: { l: "Polisi", k: "P", n: "110" },
  dam: { l: "Pemadam", k: "D", n: "113" },
  apo: { l: "Apotek", k: "A", n: "" },
};
const AM = {
    hospital: "rs",
    clinic: "kl",
    doctors: "kl",
    police: "pol",
    fire_station: "dam",
    pharmacy: "apo",
  },
  HM = {
    hospital: "rs",
    clinic: "kl",
    doctor: "kl",
    centre: "kl",
    pharmacy: "apo",
  };
const OVP = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
let P = {
    lat: -7.7829,
    lng: 110.3671,
    acc: null,
    live: false,
    fix: false, // sudah pernah dapat posisi GPS asli
    at: 0, // waktu posisi GPS terakhir (ms)
    manual: false, // lokasi dipilih manual di peta
    msg: "Mencari sinyal GPS",
  },
  R = 2000,
  F = "all",
  SEL = null,
  POI = [],
  SOS = null,
  CT = [],
  status = "loading",
  info = "",
  err = "",
  reqId = 0,
  routeId = 0,
  userPick = false; // true jika pengguna sudah memilih fasilitas sendiri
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
// p.rr = hasil rute jalan {d: jarak m, t: detik}; belum ada = masih perkiraan garis lurus
const eff = (p) => (p.rr ? p.rr.d : p.d * 1.3);
const mins = (p) =>
  p.rr
    ? Math.max(1, Math.round(p.rr.t / 60))
    : Math.max(1, Math.round((p.d * 1.35) / 500));
const tel = (p) => {
  p = p.replace(/\D/g, "");
  return p.startsWith("0") ? "62" + p.slice(1) : p;
};
/* map */
const map = L.map("map", { zoomControl: false }).setView([P.lat, P.lng], 14);
L.control.zoom({ position: "bottomright" }).addTo(map);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "© OpenStreetMap",
}).addTo(map);
const me = L.marker([P.lat, P.lng], {
  icon: L.divIcon({
    className: "",
    html: '<div class="me"></div>',
    iconSize: [20, 20],
  }),
  zIndexOffset: 900,
  keyboard: false,
  interactive: false,
}).addTo(map);
const accC = L.circle([P.lat, P.lng], {
  radius: 0,
  color: "#c8221b",
  weight: 1,
  fillOpacity: 0.08,
  interactive: false,
}).addTo(map);
const ring = L.circle([P.lat, P.lng], {
  radius: R,
  color: "#777",
  weight: 1,
  dashArray: "4 6",
  fill: false,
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
        html: `<div class="pin ${p.id === SEL ? "sel" : ""}">${T[p.t].k}</div>`,
        iconSize: [28, 28],
      }),
    }).addTo(mk);
    m.on("click", () => {
      userPick = true;
      pick(p.id, true);
    });
  });
}
/* data */
const qry = (r) => {
  const a = `(around:${r},${P.lat},${P.lng})`;
  // satu statement per jenis, supaya batas hasil tidak memotong jenis penting
  const f = [
    `[amenity=hospital]`,
    `[healthcare=hospital]`,
    `[amenity~"^(clinic|doctors)$"]`,
    `[healthcare~"^(clinic|doctor|centre)$"]`,
    `[amenity=police]`,
    `[amenity=fire_station]`,
    `[amenity=pharmacy]`,
    `[healthcare=pharmacy]`,
    `[shop=chemist]`,
  ];
  return `[out:json][timeout:25];${f.map((x) => `nwr${a}${x};out center 60;`).join("")}`;
};
const typ = (t) =>
  AM[t.amenity] || HM[t.healthcare] || (t.shop === "chemist" ? "apo" : null);
const ft = async (u, o, ms) => {
  const c = new AbortController(),
    k = setTimeout(() => c.abort(), ms);
  try {
    return await fetch(u, { ...o, signal: c.signal });
  } finally {
    clearTimeout(k);
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const conv = (els) => {
  const seen = new Set();
  return els
    .map((e) => {
      const tg = e.tags || {},
        t = typ(tg);
      return {
        id: e.type[0] + e.id,
        t,
        tags: tg,
        lat: e.lat ?? (e.center && e.center.lat),
        lng: e.lon ?? (e.center && e.center.lon),
        name: tg.name || (t ? T[t].l + " (tanpa nama)" : ""),
      };
    })
    .filter((p) => {
      if (!p.t || p.lat == null || seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
};
async function nom() {
  const dl = Math.max(R, 5000) / 111320,
    out = [];
  for (const [q, t] of [
    ["apotek", "apo"],
    ["rumah sakit", "rs"],
    ["klinik", "kl"],
    ["polisi", "pol"],
    ["pemadam kebakaran", "dam"],
  ]) {
    try {
      const r = await ft(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=15&bounded=1&viewbox=${P.lng - dl},${P.lat + dl},${P.lng + dl},${P.lat - dl}&q=${encodeURIComponent(q)}`,
        {},
        10000,
      );
      (await r.json()).forEach((x) =>
        out.push({
          id: "n" + x.place_id,
          t,
          tags: {},
          lat: +x.lat,
          lng: +x.lon,
          name: x.name || x.display_name.split(",")[0],
        }),
      );
    } catch (e) {}
    await sleep(1100);
  }
  return out;
}
function done(c, note) {
  POI = c;
  userPick = false;
  rec();
  status = "ready";
  info = note || "";
  err = "";
  SEL = null;
  // utamakan fasilitas darurat, apotek hanya jika tidak ada pilihan lain
  const f = vis().find((p) => p.t !== "apo") || vis()[0];
  if (f) SEL = f.id;
  renderAll();
  if (f) pick(f.id, !!SOS);
  loadTable(reqId);
}
// Ambil jarak dan waktu rute jalan untuk 40 fasilitas terdekat dalam SATU request
async function loadTable(id) {
  const top = POI.slice(0, 40);
  if (!top.length) return;
  const cs = [[P.lng, P.lat], ...top.map((p) => [p.lng, p.lat])]
    .map((c) => c.join(","))
    .join(";");
  try {
    const r = await ft(
      `https://router.project-osrm.org/table/v1/driving/${cs}?sources=0&annotations=distance,duration`,
      {},
      10000,
    );
    const o = await r.json();
    if (id !== reqId) return; // pencarian sudah diganti
    top.forEach((p, i) => {
      const d = o.distances[0][i + 1],
        t = o.durations[0][i + 1];
      if (d != null && t != null) p.rr = { d, t };
    });
  } catch (e) {
    return; // gagal: daftar tetap memakai perkiraan bertanda ≈
  }
  rec();
  if (!userPick) {
    // pengguna belum memilih sendiri: pilih ulang yang terdekat menurut jarak jalan
    const f = SOS
      ? sosTarget()
      : vis().find((p) => p.t !== "apo") || vis()[0];
    if (f && f.id !== SEL) pick(f.id, !!SOS);
  }
  renderFocus();
  renderList();
  pins();
  renderContacts();
}
async function load() {
  const id = ++reqId;
  status = "loading";
  err = "";
  info = "";
  SEL = null;
  if (rl) {
    map.removeLayer(rl);
    rl = null;
  }
  renderAll();
  let ok = false;
  for (const r of [R, ...[2000, 5000, 10000].filter((x) => x > R)]) {
    let els = null;
    try {
      // semua mirror dicoba bersamaan, yang tercepat dipakai
      els = await Promise.any(
        OVP.map(async (u) => {
          const res = await ft(
            u,
            {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded" },
              body: "data=" + encodeURIComponent(qry(r)),
            },
            16000,
          );
          if (!res.ok) throw new Error("HTTP " + res.status);
          return (await res.json()).elements;
        }),
      );
    } catch (e) {
      info += "Server data fasilitas tidak merespons. ";
    }
    if (id !== reqId) return;
    if (els === null) break;
    ok = true;
    const c = conv(els);
    if (c.length) {
      ring.setRadius(r);
      return done(
        c,
        r > R
          ? "Radius diperluas ke " +
              fd(r) +
              " karena tidak ada hasil yang lebih dekat."
          : "",
      );
    }
  }
  const c = await nom();
  if (id !== reqId) return;
  if (c.length) return done(c, "Sumber cadangan: Nominatim. " + info);
  POI = [];
  status = ok ? "ready" : "error";
  err = ok ? "" : "Data fasilitas tidak bisa dimuat. Periksa koneksi internet.";
  renderAll();
}
function rec() {
  POI.forEach((p) => {
    p.d = hav(P.lat, P.lng, p.lat, p.lng);
    p.b = brg(P.lat, P.lng, p.lat, p.lng);
  });
  POI.sort((a, b) => eff(a) - eff(b));
}
async function route(p, fit) {
  const id = ++routeId;
  if (rl) {
    map.removeLayer(rl);
    rl = null;
  }
  let g = null;
  if (!p.rt && !p.rtErr) {
    try {
      const r = await ft(
          `https://router.project-osrm.org/route/v1/driving/${P.lng},${P.lat};${p.lng},${p.lat}?overview=full&geometries=geojson`,
          {},
          12000,
        ),
        o = (await r.json()).routes[0];
      p.rt = { d: o.distance, t: o.duration, g: o.geometry };
      p.rr = { d: o.distance, t: o.duration };
    } catch (e) {
      p.rtErr = true;
    }
  }
  if (id !== routeId || SEL !== p.id) return;
  rl = (
    p.rt
      ? L.geoJSON(p.rt.g, {
          style: { color: "#c8221b", weight: 6, opacity: 0.9 },
        })
      : L.polyline(
          [
            [P.lat, P.lng],
            [p.lat, p.lng],
          ],
          { color: "#c8221b", weight: 4, dashArray: "8 8" },
        )
  ).addTo(map);
  if (fit) map.fitBounds(rl.getBounds(), { padding: [60, 60] });
  renderFocus();
  renderList();
}
function pick(id, fit) {
  SEL = id;
  const p = cur();
  if (p) p.rtErr = false; // coba hitung ulang rute jika sebelumnya gagal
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
  $("#gd").className = "gd" + (P.live ? " on" : "");
  $("#gs").textContent = P.live
    ? "GPS aktif, akurasi ±" + Math.round(P.acc) + " m"
    : P.manual
      ? "Lokasi dipilih manual di peta"
      : P.fix
        ? "Sinyal GPS hilang, memakai posisi " + ago() + " lalu"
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
    el.innerHTML = `<p class="msg">${esc(err)}</p><button class="btn" type="button" data-act="retry">Muat ulang fasilitas</button>`;
    return;
  }
  if (!s) {
    el.innerHTML = `<p class="msg">${F === "all" ? "Tidak ada fasilitas ditemukan sampai radius 10 km. Data OpenStreetMap di area ini mungkin belum lengkap." : "Tidak ada " + T[F].l.toLowerCase() + " dalam radius ini. Perbesar radius atau ganti jenis."}</p><button class="btn" type="button" data-act="retry">Cari ulang</button>`;
    return;
  }
  const [dv, du] = fp(s.rr ? s.rr.d : s.d),
    ph = (s.tags.phone || s.tags["contact:phone"] || "").split(";")[0].trim(),
    num = ph ? ph.replace(/[^\d+]/g, "") : T[s.t].n;
  const ad = [s.tags["addr:street"], s.tags["addr:housenumber"]]
    .filter(Boolean)
    .join(" ");
  const oh = s.tags.opening_hours
    ? " · Buka: " + (s.tags.opening_hours === "24/7" ? "24 jam" : s.tags.opening_hours)
    : "";
  const igd = s.tags.emergency === "yes" ? " · Ada IGD" : "";
  el.innerHTML = `<div class="fname">${esc(s.name)}</div><div class="fmeta">${T[s.t].l}, arah ${dir(s.b)}${ad ? " · " + esc(ad) : ""}${esc(igd)}${esc(oh)}</div>
<div class="read"><span><span class="big">${dv}</span><span class="u">${du}</span></span><span><span class="big">${mins(s)}</span><span class="u">menit</span></span></div>
<p class="fsrc">${s.rr ? "Jarak dan waktu menurut rute jalan." : s.rtErr ? "Rute jalan tidak tersedia, memakai jarak lurus (perkiraan)." : "Menghitung rute jalan, angka sementara berupa perkiraan"}</p>
<div class="acts"><a class="btn pri" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&origin=${P.lat},${P.lng}&destination=${s.lat},${s.lng}&travelmode=driving">Buka rute di Google Maps</a>${num ? `<a class="btn" href="tel:${esc(num)}">Telepon ${esc(ph || num)}</a>` : ""}</div>`;
}
function renderChips() {
  $("#ch").innerHTML = [
    ["all", "Semua", ""],
    ...Object.entries(T).map(([k, v]) => [k, v.l, v.k]),
  ]
    .map(
      ([k, l, c]) =>
        `<button class="ch" type="button" data-f="${k}" aria-pressed="${F === k}">${c ? `<span class="k" aria-hidden="true">${c}</span>` : ""}${l}</button>`,
    )
    .join("");
}
function renderList() {
  const el = $("#ls"),
    v = vis(),
    keep = document.activeElement && el.contains(document.activeElement)
      ? document.activeElement.dataset.id
      : null;
  let h = "";
  if (!P.live && !P.manual && !P.fix)
    h +=
      '<p class="note warn">GPS belum aktif. Hasil memakai titik cadangan, bukan posisi Anda. Izinkan lokasi lalu tekan Perbarui lokasi, atau ketuk peta untuk memilih lokasi Anda.</p>';
  else if (!P.live && P.fix && !P.manual)
    h +=
      '<p class="note warn">Sinyal GPS hilang. Hasil memakai posisi terakhir (' +
      ago() +
      " lalu).</p>";
  if (status === "loading")
    h +=
      '<div style="padding:4px 20px 16px"><div class="sk"></div><div class="sk w50"></div><div class="sk"></div></div>';
  else
    h += v
      .slice(0, 14)
      .map(
        (p) =>
          `<button class="row" type="button" data-id="${p.id}" aria-pressed="${SEL === p.id}"><span class="k" aria-hidden="true">${T[p.t].k}</span><span><span class="rn">${esc(p.name)}</span><br><span class="rm">${T[p.t].l}, ${dir(p.b)}</span></span><span class="rd">${p.rr ? "" : "≈ "}${fd(p.rr ? p.rr.d : p.d)}<small>${p.rr ? "" : "≈ "}${mins(p)} menit</small></span></button>`,
      )
      .join("");
  if (info) h += `<p class="note">${esc(info)}</p>`;
  el.innerHTML = h;
  if (keep) {
    const b = el.querySelector(`[data-id="${keep}"]`);
    if (b) b.focus({ preventScroll: true });
  }
}
const KOND = {
  medis: "Kondisi: darurat medis / kecelakaan.",
  kriminal: "Kondisi: darurat keamanan / kriminal.",
  api: "Kondisi: kebakaran.",
  lain: "Kondisi: darurat (jenis belum dipilih).",
};
function locText() {
  const q = P.lat.toFixed(6) + "," + P.lng.toFixed(6),
    link = "https://maps.google.com/?q=" + q;
  if (P.live)
    return `Lokasi saya: ${link}${P.acc ? " (akurasi ±" + Math.round(P.acc) + " m)" : ""}`;
  if (P.manual) return `Lokasi saya (dipilih manual di peta, bisa kurang tepat): ${link}`;
  if (P.fix)
    return `Lokasi saya (posisi GPS terakhir, ${ago()} lalu, mungkin sudah berubah): ${link}`;
  return "Lokasi saya BELUM DIKETAHUI (GPS tidak aktif). Mohon hubungi saya.";
}
function msg() {
  const n = POI.find((p) => p.t !== "apo") || POI[0],
    l = n && (P.live || P.manual || P.fix)
      ? `\nFasilitas terdekat: ${n.name}, ${fd(n.rr ? n.rr.d : n.d)} arah ${dir(n.b)}.`
      : "";
  return `DARURAT. Saya butuh bantuan segera.\n${KOND[$("#et").value]}\n${locText()}\nWaktu: ${new Date().toLocaleString("id-ID")}${l}`;
}
function renderContacts() {
  const m = msg();
  $("#ms").value = m;
  $("#cl").innerHTML = CT.length
    ? CT.map(
        (c, i) =>
          `<div class="ct"><b>${esc(c.n)}</b><span class="rm">${esc(c.p)}</span><div class="acts"><a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/${tel(c.p)}?text=${encodeURIComponent(m)}">Kirim lewat WhatsApp</a><a class="btn sm" href="sms:${tel(c.p)}${IOS ? "&" : "?"}body=${encodeURIComponent(m)}">Kirim SMS</a><button class="btn sm" type="button" data-del="${i}" aria-label="Hapus kontak ${esc(c.n)}">Hapus</button></div></div>`,
      ).join("")
    : '<p class="msg" style="color:var(--mu)">Belum ada kontak. Simpan minimal satu orang yang bisa dihubungi saat darurat.</p>';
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
  if (t.dataset.act === "retry") load();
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
  }
  else if (t.dataset.del != null) {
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
$("#rg").onclick = (e) => {
  const r = e.target.dataset.r;
  if (!r) return;
  R = +r;
  [...$("#rg").children].forEach((b) =>
    b.setAttribute("aria-pressed", b === e.target),
  );
  ring.setRadius(R);
  map.fitBounds(ring.getBounds());
  load();
};
$("#ad").onclick = () => {
  const n = $("#cn1").value.trim(),
    p = $("#cp1").value.trim(),
    er = $("#ce");
  if (!n || tel(p).length < 8) {
    er.hidden = false;
    er.textContent = "Isi nama dan nomor telepon yang valid (minimal 8 digit).";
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
    b.textContent = "Pesan tersalin";
  } catch (e) {
    $("#ms").select();
    b.textContent = "Pilih teks lalu salin";
  }
  setTimeout(() => (b.textContent = "Salin pesan"), 1800);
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
  tm = 0;
const sb = $("#sb"),
  fl = $("#fl");
const fmt = (s) =>
  String(Math.floor(s / 60)).padStart(2, "0") +
  ":" +
  String(s % 60).padStart(2, "0");
function hold() {
  const p = Math.min(1, (performance.now() - hs) / 1500);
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
  hs = performance.now();
  hr = requestAnimationFrame(hold);
}
function hOff() {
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
  $("#sd").textContent =
    "SOS aktif. Rute ke fasilitas terdekat dibuka. Kirim pesan ke kontak Anda atau telepon 112.";
  $("#tm").textContent = "00:00";
  tm = setInterval(() => {
    $("#tm").textContent = fmt(Math.floor((Date.now() - SOS) / 1000));
  }, 1000);
  renderContacts();
  $("#dc").open = true;
  $("#dm").open = true;
  const f = sosTarget();
  if (f) {
    F = f.t; // filter ikut jenis tujuan agar daftar dan peta konsisten
    renderChips();
    pick(f.id, true);
  }
  if (!P.live && !P.manual && !P.fix)
    $("#sd").textContent =
      "SOS aktif, tetapi lokasi Anda belum diketahui. Telepon 112 dan sebutkan alamat Anda, atau ketuk peta untuk memilih lokasi.";
  $("#cn").focus();
}
function sosTarget() {
  const pref = {
    medis: ["rs", "kl"],
    kriminal: ["pol"],
    api: ["dam"],
    lain: ["rs", "pol", "dam", "kl"],
  }[$("#et").value];
  for (const t of pref) {
    const f = POI.find((p) => p.t === t);
    if (f) return f;
  }
  return POI.find((p) => p.t !== "apo") || POI[0];
}
$("#cn").onclick = () => {
  SOS = null;
  clearInterval(tm);
  $("#sc").classList.remove("on");
  fl.style.transform = "scaleX(0)";
  $("#sd").textContent =
    "SOS dibatalkan. Tahan tombol lagi jika masih butuh bantuan.";
  sb.focus();
};
/* GPS */
let wid,
  first = true;
function track() {
  if (!navigator.geolocation) {
    P.msg = "Browser ini tidak mendukung GPS";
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
      ring.setLatLng([P.lat, P.lng]);
      accC.setLatLng([P.lat, P.lng]).setRadius(P.acc || 0);
      if (first || old.manual || hav(old.lat, old.lng, P.lat, P.lng) > 300) {
        first = false;
        map.setView([P.lat, P.lng], 15);
        load();
      } else {
        rec();
        renderGps();
        renderList();
        renderContacts();
      }
    },
    (er) => {
      P.live = false; // koordinat terakhir tetap disimpan (P.fix menandai itu asli)
      P.msg =
        er.code === 1
          ? "Izin lokasi ditolak. Ketuk peta untuk memilih lokasi Anda"
          : "Sinyal GPS tidak ditemukan, memakai titik cadangan";
      renderGps();
      renderList();
      if (first) {
        first = false;
        load();
      }
    },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
  );
}
map.on("click", (e) => {
  if (P.live) return; // GPS aktif: abaikan, posisi asli lebih akurat
  P = {
    lat: e.latlng.lat,
    lng: e.latlng.lng,
    acc: null,
    live: false,
    fix: false,
    at: 0,
    manual: true,
    msg: "",
  };
  me.setLatLng([P.lat, P.lng]);
  ring.setLatLng([P.lat, P.lng]);
  accC.setLatLng([P.lat, P.lng]).setRadius(0);
  load();
});
$("#et").onchange = renderContacts;
$("#loc").onclick = () => {
  first = true;
  track();
};
renderAll();
track();
