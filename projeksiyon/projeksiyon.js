// Gelecek projeksiyonları: CMIP6 model medyanı, 1995–2014'e göre değişim.
// Future projections: CMIP6 multi-model median change relative to 1995–2014.
(function () {
  const app = document.getElementById("projeksiyon-app");
  if (!app) return;
  const ROOT = app.dataset.root || "projeksiyon/";
  const SINIR = app.dataset.sinir || "iklim/turkiye.json";
  const LANG = app.dataset.lang === "en" ? "en" : "tr";

  const T = {
    tr: {
      degisken: "Değişken", sicaklik: "Sıcaklık", yagis: "Yağış", senaryo: "Senaryo", donem: "Dönem", mevsim: "Mevsim",
      ssp245: "SSP2-4.5 (orta)", ssp585: "SSP5-8.5 (yüksek)",
      mevsimler: { yillik: "Yıllık", ilkbahar: "İlkbahar (Mar–May)", yaz: "Yaz (Haz–Ağu)", sonbahar: "Sonbahar (Eyl–Kas)", kis: "Kış (Ara–Şub)" },
      lejT: "1995–2014'e göre değişim (°C)", lejP: "1995–2014'e göre değişim (%)",
      tarama: "Taralı alanlar: modellerin %80'inden azı değişimin yönünde uyuşuyor",
      grafik: "Türkiye ortalaması, 1995–2014'e göre (11 yıllık hareketli ortalama; gölge: modellerin %10–%90 aralığı)",
      gecmis: "Geçmiş", yukleniyor: "Yükleniyor…",
      ozet: (s, d, m, v, a, b) => `<strong>${s}, ${d}, ${m}:</strong> Türkiye ortalamasında 1995–2014'e göre <strong>${v}</strong> değişim bekleniyor (model medyanı). Modellerin aralığı: ${a} ile ${b}.`,
      ipucu: "Haritadaki bir noktanın üzerine gelince o noktadaki değişimi ve model uyumunu görebilirsiniz.",
      uyum: "model uyumu",
    },
    en: {
      degisken: "Variable", sicaklik: "Temperature", yagis: "Precipitation", senaryo: "Scenario", donem: "Period", mevsim: "Season",
      ssp245: "SSP2-4.5 (intermediate)", ssp585: "SSP5-8.5 (high)",
      mevsimler: { yillik: "Annual", ilkbahar: "Spring (Mar–May)", yaz: "Summer (Jun–Aug)", sonbahar: "Autumn (Sep–Nov)", kis: "Winter (Dec–Feb)" },
      lejT: "Change relative to 1995–2014 (°C)", lejP: "Change relative to 1995–2014 (%)",
      tarama: "Hatched areas: fewer than 80% of models agree on the sign of change",
      grafik: "Türkiye mean relative to 1995–2014 (11-year running mean; shading: 10–90% model range)",
      gecmis: "Historical", yukleniyor: "Loading…",
      ozet: (s, d, m, v, a, b) => `<strong>${s}, ${d}, ${m}:</strong> the Türkiye mean is projected to change by <strong>${v}</strong> relative to 1995–2014 (model median). Model range: ${a} to ${b}.`,
      ipucu: "Hover over the map to see the change and model agreement at that point.",
      uyum: "model agreement",
    },
  }[LANG];

  const RENK_T = ["#fff7ec", "#fee8c8", "#fdd49e", "#fdbb84", "#fc8d59", "#ef6548", "#d7301f", "#b30000", "#7f0000"];
  const RENK_P = ["#8c510a", "#bf812d", "#dfc27d", "#f6e8c3", "#f5f5f5", "#c7eae5", "#80cdc1", "#35978f", "#01665e"];
  const olcek = (s) => (s.degisken === "sicaklik" ? { st: RENK_T, a: 0, b: 7 } : { st: RENK_P, a: -30, b: 30 });
  function hex(h) { return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  function renk(v, s) {
    const { st, a, b } = olcek(s), t = Math.max(0, Math.min(1, (v - a) / (b - a))) * (st.length - 1);
    const i = Math.min(st.length - 2, Math.floor(t)), f = t - i, A = hex(st[i]), B = hex(st[i + 1]);
    return A.map((x, k) => Math.round(x + (B[k] - x) * f));
  }
  const sayi = (v, d) => v.toLocaleString(LANG === "tr" ? "tr-TR" : "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
  function deger(v, s) {
    const isr = v > 0 ? "+" : v < 0 ? "−" : "";
    if (s.degisken === "sicaklik") return isr + sayi(Math.abs(v), 1) + " °C";
    return LANG === "tr" ? isr + "%" + sayi(Math.abs(v), 0) : isr + sayi(Math.abs(v), 0) + "%";
  }

  const LON0 = 25.6, LAT1 = 42.2, K = 34, CX = Math.cos(39 * Math.PI / 180);
  const px = (lon) => (lon - LON0) * K * CX, py = (lat) => (LAT1 - lat) * K;
  const W = Math.ceil(px(44.9)) + 10, H = Math.ceil(py(35.7)) + 10;

  const state = { degisken: "sicaklik", senaryo: "ssp585", donem: "uzak", mevsim: "yillik" };
  const cache = {};
  let izgara = null, sinirYol = "";

  app.innerHTML = `
    <div class="ik-kontroller">
      <div class="ik-grup" role="group" aria-label="${T.degisken}">
        <span class="ik-etiket">${T.degisken}</span>
        <button type="button" data-degisken="sicaklik">${T.sicaklik}</button>
        <button type="button" data-degisken="yagis">${T.yagis}</button>
      </div>
      <div class="ik-grup" role="group" aria-label="${T.senaryo}">
        <span class="ik-etiket">${T.senaryo}</span>
        <button type="button" data-senaryo="ssp245">${T.ssp245}</button>
        <button type="button" data-senaryo="ssp585">${T.ssp585}</button>
      </div>
      <div class="ik-grup" role="group" aria-label="${T.donem}">
        <span class="ik-etiket">${T.donem}</span>
        <button type="button" data-donem="yakin">2021–2040</button>
        <button type="button" data-donem="orta">2041–2060</button>
        <button type="button" data-donem="uzak">2081–2100</button>
      </div>
      <div class="ik-grup">
        <label class="ik-etiket" for="pr-mevsim">${T.mevsim}</label>
        <select id="pr-mevsim">${Object.entries(T.mevsimler).map(([k, a]) => `<option value="${k}">${a}</option>`).join("")}</select>
      </div>
    </div>
    <p class="ik-ozet" id="pr-ozet" aria-live="polite">${T.yukleniyor}</p>
    <div class="ik-harita-kutu">
      <svg id="pr-harita" viewBox="0 0 ${W} ${H}" role="img" aria-label="${LANG === "tr" ? "Türkiye iklim projeksiyonu haritası" : "Climate projection map of Türkiye"}"></svg>
      <div class="ik-ipucu-kutu" id="pr-tooltip" hidden></div>
    </div>
    <div class="ik-lejant" id="pr-lejant"></div>
    <h3 class="ik-grafik-baslik">${T.grafik}</h3>
    <div class="ik-grafik-kutu"><svg id="pr-grafik" viewBox="0 0 900 240" role="img" aria-label="${T.grafik}"></svg></div>
    <p class="ik-not">${T.ipucu}</p>`;

  const $ = (s) => app.querySelector(s);
  const svg = $("#pr-harita"), grafik = $("#pr-grafik"), tip = $("#pr-tooltip");

  async function veri() {
    if (!cache[state.degisken]) cache[state.degisken] = await (await fetch(ROOT + state.degisken + ".json")).json();
    return cache[state.degisken];
  }

  // Izgaradan çift doğrusal değer / bilinear sample from the grid
  function ornek(M, lon, lat) {
    const la = izgara.lat, lo = izgara.lon;
    const fy = (lat - la[0]) / (la[1] - la[0]), fx = (lon - lo[0]) / (lo[1] - lo[0]);
    const i = Math.max(0, Math.min(la.length - 2, Math.floor(fy))), j = Math.max(0, Math.min(lo.length - 2, Math.floor(fx)));
    const ty = Math.max(0, Math.min(1, fy - i)), tx = Math.max(0, Math.min(1, fx - j));
    return (M[i][j] * (1 - tx) + M[i][j + 1] * tx) * (1 - ty) + (M[i + 1][j] * (1 - tx) + M[i + 1][j + 1] * tx) * ty;
  }

  function katman(h) {
    const S = 2, cw = W * S, ch = H * S, c = document.createElement("canvas");
    c.width = cw; c.height = ch;
    const ctx = c.getContext("2d"), img = ctx.createImageData(cw, ch), p = img.data;
    for (let r = 0; r < ch; r++) {
      const lat = LAT1 - (r + 0.5) / S / K;
      for (let q = 0; q < cw; q++) {
        const lon = (q + 0.5) / S / (K * CX) + LON0;
        const v = ornek(h.medyan, lon, lat), u = ornek(h.uyum, lon, lat);
        let [R, G, B] = renk(v, state);
        if (u < 80 && ((q + r) % 10) < 2) { R *= 0.45; G *= 0.45; B *= 0.45; }
        const o = (r * cw + q) * 4;
        p[o] = R; p[o + 1] = G; p[o + 2] = B; p[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return `<defs><clipPath id="pr-kirp"><path d="${sinirYol}"/></clipPath></defs>` +
      `<image href="${c.toDataURL()}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" clip-path="url(#pr-kirp)"/>` +
      `<path class="ik-sinir-cizgi" d="${sinirYol}"/>`;
  }

  function kontroller() {
    ["degisken", "senaryo", "donem"].forEach((k) =>
      app.querySelectorAll(`[data-${k}]`).forEach((b) => b.setAttribute("aria-pressed", b.dataset[k] === state[k])));
    $("#pr-mevsim").value = state.mevsim;
  }

  function hareketli(a, n) {
    return a.map((_, i) => {
      let s = 0, c = 0;
      for (let k = Math.max(0, i - (n >> 1)); k <= Math.min(a.length - 1, i + (n >> 1)); k++) { s += a[k]; c++; }
      return s / c;
    });
  }

  async function ciz() {
    kontroller();
    const d = await veri();
    const h = d.harita[`${state.senaryo}_${state.donem}_${state.mevsim}`];
    svg.innerHTML = `<path class="ik-sinir" d="${sinirYol}"/>` + katman(h);

    const { st, a, b } = olcek(state);
    const adim = 9, kut = Array.from({ length: adim }, (_, k) => a + ((b - a) * k) / (adim - 1));
    $("#pr-lejant").innerHTML = `<span class="ik-lej-baslik">${state.degisken === "sicaklik" ? T.lejT : T.lejP}</span>
      <span class="ik-lej-cubuk"><span class="ik-lej-olcek">${kut.map((v) => `<span style="background:rgb(${renk(v, state).join(",")})"></span>`).join("")}</span>
      <span class="ik-lej-uclar"><span>${deger(a, state)}</span><span>${deger(b, state)}</span></span></span>
      <span class="ik-lej-not"><span class="pr-tarama"></span>${T.tarama}</span>`;

    const m = h.tr_modeller.slice().sort((x, y) => x - y), med = m.length % 2 ? m[m.length >> 1] : (m[m.length / 2 - 1] + m[m.length / 2]) / 2;
    const donemAd = { yakin: "2021–2040", orta: "2041–2060", uzak: "2081–2100" }[state.donem];
    $("#pr-ozet").innerHTML = T.ozet(T[state.senaryo], donemAd, T.mevsimler[state.mevsim], deger(med, state), deger(m[0], state), deger(m[m.length - 1], state));

    // Zaman serisi / time series
    const gx0 = 46, gx1 = 890, gy0 = 12, gy1 = 205;
    const seriler = ["ssp245", "ssp585"].map((s) => d.seri[`${s}_${state.mevsim}`]);
    const yil = seriler[0].yillar, x = (y) => gx0 + ((y - 1950) / 150) * (gx1 - gx0);
    const yum = seriler.map((s) => ({ med: hareketli(s.medyan, 11), p10: hareketli(s.p10, 11), p90: hareketli(s.p90, 11) }));
    const tum = yum.flatMap((s) => s.p10.concat(s.p90));
    let lo = Math.min(0, ...tum), hi = Math.max(...tum);
    const ad = state.degisken === "sicaklik" ? 1 : 5;
    lo = Math.floor(lo / ad) * ad; hi = Math.ceil(hi / ad) * ad;
    const y = (v) => gy1 - ((v - lo) / (hi - lo)) * (gy1 - gy0);
    const [d0, d1] = { yakin: [2021, 2040], orta: [2041, 2060], uzak: [2081, 2100] }[state.donem];
    let g = `<rect x="${x(d0)}" y="${gy0}" width="${x(d1) - x(d0)}" height="${gy1 - gy0}" fill="rgba(12,35,64,0.07)"/>`;
    for (let t = lo; t <= hi + 1e-9; t += ad) {
      g += `<line class="ik-izgara" x1="${gx0}" x2="${gx1}" y1="${y(t)}" y2="${y(t)}"/><text class="ik-etk" x="${gx0 - 5}" y="${y(t) + 3}" text-anchor="end">${t === 0 ? "0" : deger(t, state).replace(" °C", "")}</text>`;
    }
    g += `<line class="ik-eksen" x1="${gx0}" x2="${gx1}" y1="${y(0)}" y2="${y(0)}"/>`;
    const RENK = { ssp245: "#e08214", ssp585: "#b2182b" };
    const yolu = (arr, f) => arr.map((v, i) => `${i ? "L" : "M"}${x(yil[i]).toFixed(1)},${y(v).toFixed(1)}`).filter((_, i) => f(yil[i])).join("").replace(/^L/, "M");
    ["ssp245", "ssp585"].forEach((s, k) => {
      const z = yum[k], gel = (yy) => yy >= 2014;
      const ust = z.p90.map((v, i) => [yil[i], v]).filter(([yy]) => gel(yy)), alt = z.p10.map((v, i) => [yil[i], v]).filter(([yy]) => gel(yy)).reverse();
      g += `<path d="M${ust.map(([a, v]) => `${x(a).toFixed(1)},${y(v).toFixed(1)}`).join("L")}L${alt.map(([a, v]) => `${x(a).toFixed(1)},${y(v).toFixed(1)}`).join("L")}Z" fill="${RENK[s]}" fill-opacity="0.16"/>`;
      g += `<path d="${yolu(z.med, gel)}" fill="none" stroke="${RENK[s]}" stroke-width="${s === state.senaryo ? 2.6 : 1.6}"/>`;
    });
    const gz = yum[0];
    const ustH = gz.p90.map((v, i) => [yil[i], v]).filter(([yy]) => yy <= 2014), altH = gz.p10.map((v, i) => [yil[i], v]).filter(([yy]) => yy <= 2014).reverse();
    g += `<path d="M${ustH.map(([a, v]) => `${x(a).toFixed(1)},${y(v).toFixed(1)}`).join("L")}L${altH.map(([a, v]) => `${x(a).toFixed(1)},${y(v).toFixed(1)}`).join("L")}Z" fill="#5a6776" fill-opacity="0.18"/>`;
    g += `<path d="${yolu(gz.med, (yy) => yy <= 2014)}" fill="none" stroke="#3b4754" stroke-width="2"/>`;
    [1950, 1975, 2000, 2025, 2050, 2075, 2100].forEach((yy) => { g += `<text class="ik-etk" x="${x(yy)}" y="${gy1 + 16}" text-anchor="middle">${yy}</text>`; });
    g += `<g font-size="12"><rect x="${gx0 + 8}" y="${gy0 + 4}" width="12" height="3" fill="#3b4754"/><text x="${gx0 + 24}" y="${gy0 + 9}" fill="#3b4754">${T.gecmis}</text>
      <rect x="${gx0 + 100}" y="${gy0 + 4}" width="12" height="3" fill="${RENK.ssp245}"/><text x="${gx0 + 116}" y="${gy0 + 9}" fill="${RENK.ssp245}">SSP2-4.5</text>
      <rect x="${gx0 + 190}" y="${gy0 + 4}" width="12" height="3" fill="${RENK.ssp585}"/><text x="${gx0 + 206}" y="${gy0 + 9}" fill="${RENK.ssp585}">SSP5-8.5</text></g>`;
    grafik.innerHTML = g;
  }

  app.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    ["degisken", "senaryo", "donem"].forEach((k) => { if (b.dataset[k]) state[k] = b.dataset[k]; });
    ciz();
  });
  $("#pr-mevsim").addEventListener("change", (e) => { state.mevsim = e.target.value; ciz(); });

  svg.addEventListener("mousemove", async (e) => {
    const d = await veri(), h = d.harita[`${state.senaryo}_${state.donem}_${state.mevsim}`];
    const r = svg.getBoundingClientRect(), sx = ((e.clientX - r.left) / r.width) * W, sy = ((e.clientY - r.top) / r.height) * H;
    const lon = sx / (K * CX) + LON0, lat = LAT1 - sy / K;
    if (!e.target.closest("image, path")) { tip.hidden = true; return; }
    const kutu = app.querySelector(".ik-harita-kutu").getBoundingClientRect();
    tip.innerHTML = `<strong>${sayi(lat, 2)}° ${LANG === "tr" ? "K" : "N"}, ${sayi(lon, 2)}° ${LANG === "tr" ? "D" : "E"}</strong><br>${deger(ornek(h.medyan, lon, lat), state)} · ${T.uyum} %${Math.round(ornek(h.uyum, lon, lat))}`;
    tip.style.left = Math.min(kutu.width - 200, e.clientX - kutu.left + 12) + "px";
    tip.style.top = e.clientY - kutu.top + 12 + "px";
    tip.hidden = false;
  });
  svg.addEventListener("mouseleave", () => { tip.hidden = true; });

  Promise.all([fetch(ROOT + "izgara.json").then((r) => r.json()), fetch(SINIR).then((r) => r.json())])
    .then(([g, geo]) => {
      izgara = g;
      sinirYol = geo.geometry.coordinates.map((p) => p.map((r) => "M" + r.map(([lo, la]) => px(lo).toFixed(1) + "," + py(la).toFixed(1)).join("L") + "Z").join("")).join("");
      ciz();
    })
    .catch(() => { $("#pr-ozet").textContent = LANG === "tr" ? "Veri yüklenemedi." : "Data could not be loaded."; });
})();
