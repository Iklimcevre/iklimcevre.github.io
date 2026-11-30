// İklim haritası: MGM istasyonlarında 1991–2020 normaline göre anomali ve 1965–2025 eğilimi.
// Climate map: anomalies vs the 1991–2020 normal and 1965–2025 trends at MGM stations.
(function () {
  const app = document.getElementById("iklim-app");
  if (!app) return;
  const ROOT = app.dataset.root || "iklim/";
  const LANG = app.dataset.lang === "en" ? "en" : "tr";

  const T = {
    tr: {
      gorunum: "Görünüm", gIst: "İstasyon", gAlan: "Alansal", gIki: "İkisi",
      alanNot: "Alansal görünüm, istasyon değerlerinden sıradan kriging ile üretilir (üstel variogram, her harita için ayrı uydurulur); istasyon olmayan yerlerde tahmindir ve rakımı hesaba katmaz.",
      degisken: "Değişken", sicaklik: "Sıcaklık", yagis: "Yağış",
      donem: "Dönem", gosterim: "Gösterim", yil: "Tek yıl", egilim: "Eğilim 1965–2025",
      oynat: "Oynat", durdur: "Durdur",
      donemler: { yillik: "Yıllık", ilkbahar: "İlkbahar (Mar–May)", yaz: "Yaz (Haz–Ağu)", sonbahar: "Sonbahar (Eyl–Kas)", kis: "Kış (Ara–Şub)" },
      aylar: ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"],
      lejT: "1991–2020 normalinden fark (°C)", lejP: "1991–2020 normalinden fark (%)",
      lejTe: "Eğilim (°C / 10 yıl)", lejPe: "Eğilim (% / 10 yıl)",
      anlamli: "Kalın çerçeve: istatistiksel olarak anlamlı eğilim (Mann-Kendall, %95)",
      veriYok: "Veri yok / çok kurak dönem",
      ulusal: "Türkiye ortalaması, yıllara göre (normalden fark)",
      yukleniyor: "Yükleniyor…",
      ozetT: (d, y, v, n, k) => `<strong>${d} ${y}:</strong> Türkiye ortalaması 1991–2020 normalinden <strong>${v}</strong> ${n >= 0 ? "daha sıcak" : "daha soğuk"}. Normalin üstünde kalan istasyonların oranı: %${k}.`,
      ozetP: (d, y, v, n, k) => `<strong>${d} ${y}:</strong> Türkiye ortalamasında yağış 1991–2020 normalinden <strong>${v}</strong> ${n >= 0 ? "fazla" : "az"}. Normalin üstünde yağış alan istasyonların oranı: %${k}.`,
      ozetTe: (d, v, a, b, n) => `<strong>${d}, 1965–2025:</strong> İstasyonların ortalama eğilimi <strong>${v} / 10 yıl</strong>. Toplam ${n} istasyon: anlamlı artış ${a}, anlamlı azalma ${b}.`,
      ozetPe: (d, v, a, b, n) => `<strong>${d}, 1965–2025:</strong> İstasyonların ortalama eğilimi <strong>${v} / 10 yıl</strong>. Toplam ${n} istasyon: anlamlı artış ${a}, anlamlı azalma ${b}.`,
      ipucu: "İpucu: alttaki grafikte bir yıla tıklayarak haritayı o yıla getirebilirsiniz.",
    },
    en: {
      gorunum: "Display", gIst: "Stations", gAlan: "Surface", gIki: "Both",
      alanNot: "The surface is produced by ordinary kriging of station values (exponential variogram fitted separately for each map); between stations it is an estimate and does not account for elevation.",
      degisken: "Variable", sicaklik: "Temperature", yagis: "Precipitation",
      donem: "Period", gosterim: "View", yil: "Single year", egilim: "Trend 1965–2025",
      oynat: "Play", durdur: "Stop",
      donemler: { yillik: "Annual", ilkbahar: "Spring (Mar–May)", yaz: "Summer (Jun–Aug)", sonbahar: "Autumn (Sep–Nov)", kis: "Winter (Dec–Feb)" },
      aylar: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      lejT: "Difference from 1991–2020 normal (°C)", lejP: "Difference from 1991–2020 normal (%)",
      lejTe: "Trend (°C per decade)", lejPe: "Trend (% per decade)",
      anlamli: "Bold outline: statistically significant trend (Mann-Kendall, 95%)",
      veriYok: "No data / very dry period",
      ulusal: "Türkiye mean by year (difference from normal)",
      yukleniyor: "Loading…",
      ozetT: (d, y, v, n, k) => `<strong>${d} ${y}:</strong> the Türkiye mean was <strong>${v}</strong> ${n >= 0 ? "warmer" : "colder"} than the 1991–2020 normal. ${k}% of stations were above normal.`,
      ozetP: (d, y, v, n, k) => `<strong>${d} ${y}:</strong> Türkiye-mean precipitation was <strong>${v}</strong> ${n >= 0 ? "above" : "below"} the 1991–2020 normal. ${k}% of stations were above normal.`,
      ozetTe: (d, v, a, b, n) => `<strong>${d}, 1965–2025:</strong> mean station trend <strong>${v} per decade</strong>. Of ${n} stations, ${a} show a significant increase and ${b} a significant decrease.`,
      ozetPe: (d, v, a, b, n) => `<strong>${d}, 1965–2025:</strong> mean station trend <strong>${v} per decade</strong>. Of ${n} stations, ${a} show a significant increase and ${b} a significant decrease.`,
      ipucu: "Tip: click a year in the chart below to show it on the map.",
    },
  }[LANG];

  const DONEMLER = ["yillik", "ilkbahar", "yaz", "sonbahar", "kis"].concat(
    Array.from({ length: 12 }, (_, i) => "ay" + String(i + 1).padStart(2, "0")));
  const donemAdi = (k) => k.startsWith("ay") ? T.aylar[+k.slice(2) - 1] : T.donemler[k];

  // Renk ölçekleri (ıraksak) / diverging colour scales
  const RENK = {
    sicaklik: ["#2166ac", "#67a9cf", "#d1e5f0", "#f7f7f7", "#fddbc7", "#ef8a62", "#b2182b"],
    yagis: ["#8c510a", "#d8b365", "#f6e8c3", "#f5f5f5", "#c7eae5", "#5ab4ac", "#01665e"],
  };
  function sinir(s) {
    const ay = s.donem.startsWith("ay");
    if (s.degisken === "sicaklik") return s.mod === "egilim" ? 0.6 : ay ? 4 : 3;
    return s.mod === "egilim" ? 15 : ay ? 100 : 60;
  }
  function hex(h) { return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  function renk(v, s, mm) {
    const st = RENK[s.degisken], m = mm || sinir(s);
    const t = Math.max(0, Math.min(1, (v + m) / (2 * m))) * (st.length - 1);
    const i = Math.min(st.length - 2, Math.floor(t)), f = t - i;
    const a = hex(st[i]), b = hex(st[i + 1]);
    return `rgb(${a.map((x, k) => Math.round(x + (b[k] - x) * f)).join(",")})`;
  }
  const sayi = (v, d) => v.toLocaleString(LANG === "tr" ? "tr-TR" : "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
  const isaretli = (v, d) => (v > 0 ? "+" : v < 0 ? "−" : "") + sayi(Math.abs(v), d);
  function deger(v, s) {
    if (s.degisken === "sicaklik") return isaretli(v, s.mod === "egilim" ? 2 : 1) + " °C";
    return LANG === "tr" ? (v < 0 ? "−" : "+") + "%" + sayi(Math.abs(v), s.mod === "egilim" ? 1 : 0)
                         : isaretli(v, s.mod === "egilim" ? 1 : 0) + "%";
  }

  // Basit projeksiyon: 39° enlemde kosinüs düzeltmeli eşdikdörtgen / simple cos-corrected equirectangular
  const LON0 = 25.6, LAT1 = 42.2, K = 34, CX = Math.cos(39 * Math.PI / 180);
  const px = (lon) => (lon - LON0) * K * CX;
  const py = (lat) => (LAT1 - lat) * K;
  const W = Math.ceil(px(44.9)) + 10, H = Math.ceil(py(35.7)) + 10;

  const state = { degisken: "sicaklik", donem: "yillik", mod: "yil", yil: 2025, gorunum: "ikisi" };
  const cache = {};
  let istasyonlar = null, sinirYol = "", timer = null;

  app.innerHTML = `
    <div class="ik-kontroller">
      <div class="ik-grup" role="group" aria-label="${T.degisken}">
        <span class="ik-etiket">${T.degisken}</span>
        <button type="button" data-degisken="sicaklik">${T.sicaklik}</button>
        <button type="button" data-degisken="yagis">${T.yagis}</button>
      </div>
      <div class="ik-grup">
        <label class="ik-etiket" for="ik-donem">${T.donem}</label>
        <select id="ik-donem">${DONEMLER.map((k) => `<option value="${k}">${donemAdi(k)}</option>`).join("")}</select>
      </div>
      <div class="ik-grup" role="group" aria-label="${T.gosterim}">
        <span class="ik-etiket">${T.gosterim}</span>
        <button type="button" data-mod="yil">${T.yil}</button>
        <button type="button" data-mod="egilim">${T.egilim}</button>
      </div>
      <div class="ik-grup" role="group" aria-label="${T.gorunum}">
        <span class="ik-etiket">${T.gorunum}</span>
        <button type="button" data-gorunum="nokta">${T.gIst}</button>
        <button type="button" data-gorunum="alan">${T.gAlan}</button>
        <button type="button" data-gorunum="ikisi">${T.gIki}</button>
      </div>
      <div class="ik-grup ik-yil">
        <label class="ik-etiket" for="ik-yil">${LANG === "tr" ? "Yıl" : "Year"}</label>
        <input type="range" id="ik-yil" min="1965" max="2025" step="1" value="2025">
        <output id="ik-yil-deger">2025</output>
        <button type="button" id="ik-oynat">▶ ${T.oynat}</button>
      </div>
    </div>
    <p class="ik-ozet" id="ik-ozet" aria-live="polite">${T.yukleniyor}</p>
    <div class="ik-harita-kutu">
      <svg id="ik-harita" viewBox="0 0 ${W} ${H}" role="img" aria-label="${LANG === "tr" ? "Türkiye istasyon haritası" : "Map of stations in Türkiye"}"></svg>
      <div class="ik-ipucu-kutu" id="ik-tooltip" hidden></div>
    </div>
    <div class="ik-lejant" id="ik-lejant"></div>
    <h3 class="ik-grafik-baslik">${T.ulusal}</h3>
    <div class="ik-grafik-kutu"><svg id="ik-grafik" viewBox="0 0 900 220" role="img" aria-label="${T.ulusal}"></svg></div>
    <p class="ik-not">${T.ipucu} ${T.alanNot}</p>`;

  const $ = (sel) => app.querySelector(sel);
  const svg = $("#ik-harita"), grafik = $("#ik-grafik"), tip = $("#ik-tooltip");

  function yol(geo) {
    const polys = geo.geometry.type === "Polygon" ? [geo.geometry.coordinates] : geo.geometry.coordinates;
    return polys.map((p) => p.map((r) => "M" + r.map(([lo, la]) => px(lo).toFixed(1) + "," + py(la).toFixed(1)).join("L") + "Z").join("")).join("");
  }

  async function veri() {
    const k = state.degisken + "_" + state.donem;
    if (!cache[k]) cache[k] = await (await fetch(ROOT + k + ".json")).json();
    return cache[k];
  }

  function kontrolleriGuncelle() {
    app.querySelectorAll("[data-degisken]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.degisken === state.degisken));
    app.querySelectorAll("[data-mod]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mod === state.mod));
    app.querySelectorAll("[data-gorunum]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.gorunum === state.gorunum));
    $("#ik-donem").value = state.donem;
    $("#ik-yil").value = state.yil;
    $("#ik-yil-deger").textContent = state.yil;
    $(".ik-yil").classList.toggle("ik-pasif", state.mod === "egilim");
    $("#ik-yil").disabled = state.mod === "egilim";
    $("#ik-oynat").disabled = state.mod === "egilim";
  }

  async function ciz() {
    kontrolleriGuncelle();
    const d = await veri();
    const i = d.yillar.indexOf(state.yil);
    const degerler = state.mod === "egilim" ? d.egilim : d.anomali[i];

    // Harita / map
    let h = `<path class="ik-sinir" d="${sinirYol}"/>`;
    if (state.gorunum !== "nokta" && window.IklimAlan) {
      const pts = [];
      istasyonlar.forEach((s, j) => { const v = degerler[j]; if (v !== null && v !== undefined) pts.push([px(s.boylam), py(s.enlem), v]); });
      h += window.IklimAlan.katman("ik-kirp", pts, (v) => renk(v, state), W, H, sinirYol) + `<path class="ik-sinir-cizgi" d="${sinirYol}"/>`;
    }
    const kucuk = state.gorunum === "ikisi";
    istasyonlar.forEach((s, j) => {
      if (state.gorunum === "alan") { h += `<circle class="ik-gizli" cx="${px(s.boylam).toFixed(1)}" cy="${py(s.enlem).toFixed(1)}" r="5" data-j="${j}"/>`; return; }
      const v = degerler[j];
      const x = px(s.boylam).toFixed(1), y = py(s.enlem).toFixed(1);
      if (v === null || v === undefined) {
        h += `<circle class="ik-bos" cx="${x}" cy="${y}" r="3.2" data-j="${j}"/>`;
      } else {
        const sig = state.mod === "egilim" && d.anlamli[j];
        h += `<circle class="ik-nokta${sig ? " ik-anlamli" : ""}" cx="${x}" cy="${y}" r="${kucuk ? (sig ? 3 : 2.2) : state.mod === "egilim" && !sig ? 4.2 : 5.4}" fill="${renk(v, state)}" data-j="${j}"/>`;
      }
    });
    svg.innerHTML = h;

    // Lejant / legend
    const m = sinir(state), adim = 9;
    const kutular = Array.from({ length: adim }, (_, k) => -m + (2 * m * k) / (adim - 1));
    const baslik = state.degisken === "sicaklik" ? (state.mod === "egilim" ? T.lejTe : T.lejT) : (state.mod === "egilim" ? T.lejPe : T.lejP);
    $("#ik-lejant").innerHTML = `<span class="ik-lej-baslik">${baslik}</span>
      <span class="ik-lej-cubuk"><span class="ik-lej-olcek">${kutular.map((v) => `<span style="background:${renk(v, state)}"></span>`).join("")}</span>
      <span class="ik-lej-uclar"><span>${deger(-m, state)}</span><span>0</span><span>${deger(m, state)}</span></span></span>
      <span class="ik-lej-not"><span class="ik-lej-bos"></span>${T.veriYok}${state.mod === "egilim" ? " · " + T.anlamli : ""}</span>`;

    // Özet / summary
    const dn = donemAdi(state.donem);
    if (state.mod === "egilim") {
      const v = d.egilim.filter((x) => x !== null);
      const ort = v.reduce((a, b) => a + b, 0) / v.length;
      const art = d.egilim.filter((x, j) => x !== null && d.anlamli[j] && x > 0).length;
      const az = d.egilim.filter((x, j) => x !== null && d.anlamli[j] && x < 0).length;
      $("#ik-ozet").innerHTML = (state.degisken === "sicaklik" ? T.ozetTe : T.ozetPe)(dn, deger(ort, state), art, az, v.length);
    } else {
      const u = d.ulusal[i];
      const v = degerler.filter((x) => x !== null);
      if (u === null || !v.length) {
        $("#ik-ozet").textContent = T.veriYok;
      } else {
        const k = Math.round((100 * v.filter((x) => x > 0).length) / v.length);
        $("#ik-ozet").innerHTML = (state.degisken === "sicaklik" ? T.ozetT : T.ozetP)(dn, state.yil, deger(Math.abs(u), state).replace(/^[+−]/, ""), u, k);
      }
    }

    // Ulusal grafik / national chart
    const gx0 = 40, gx1 = 890, gy0 = 12, gy1 = 190, n = d.yillar.length;
    const enb = Math.max(...d.ulusal.filter((x) => x !== null).map(Math.abs));
    const adimlar = state.degisken === "sicaklik" ? [0.5, 1, 2] : [5, 10, 20, 25, 50];
    const adimG = adimlar.find((a) => enb / a <= 3) || adimlar[adimlar.length - 1];
    const umax = Math.max(adimG, Math.ceil(enb / adimG) * adimG);
    const yy = (v) => gy0 + ((umax - v) / (2 * umax)) * (gy1 - gy0);
    const bw = (gx1 - gx0) / n;
    let g = `<line class="ik-eksen" x1="${gx0}" x2="${gx1}" y1="${yy(0)}" y2="${yy(0)}"/>`;
    const isaretler = [];
    for (let t = -umax; t <= umax + 1e-9; t += adimG) if (Math.abs(t) > 1e-9) isaretler.push(t);
    isaretler.forEach((t) => {
      g += `<line class="ik-izgara" x1="${gx0}" x2="${gx1}" y1="${yy(t)}" y2="${yy(t)}"/><text class="ik-etk" x="${gx0 - 4}" y="${yy(t) + 3}" text-anchor="end">${(state.degisken === "sicaklik" ? isaretli(t, adimG < 1 ? 1 : 0) : deger(t, { ...state, mod: "yil" }))}</text>`;
    });
    d.ulusal.forEach((v, k) => {
      if (v === null) return;
      const x = gx0 + k * bw, y0 = yy(0), y1 = yy(v);
      const sec = state.mod === "yil" && d.yillar[k] === state.yil;
      g += `<rect class="ik-cubuk${sec ? " ik-secili" : ""}" x="${(x + 1).toFixed(1)}" width="${(bw - 2).toFixed(1)}" y="${Math.min(y0, y1).toFixed(1)}" height="${Math.max(1, Math.abs(y1 - y0)).toFixed(1)}" fill="${renk(v, state, enb)}" data-yil="${d.yillar[k]}"><title>${d.yillar[k]}: ${deger(v, { ...state, mod: "yil" })}</title></rect>`;
    });
    [1965, 1975, 1985, 1995, 2005, 2015, 2025].forEach((yl) => {
      g += `<text class="ik-etk" x="${gx0 + (yl - 1965 + 0.5) * bw}" y="${gy1 + 16}" text-anchor="middle">${yl}</text>`;
    });
    grafik.innerHTML = g;
  }

  // Etkileşim / interaction
  app.addEventListener("click", (e) => {
    const b = e.target.closest("button, rect[data-yil]");
    if (!b) return;
    if (b.dataset.degisken) state.degisken = b.dataset.degisken;
    else if (b.dataset.mod) state.mod = b.dataset.mod;
    else if (b.dataset.gorunum) state.gorunum = b.dataset.gorunum;
    else if (b.dataset.yil) { state.yil = +b.dataset.yil; state.mod = "yil"; dur(); }
    else if (b.id === "ik-oynat") { timer ? dur() : oynat(); return; }
    ciz();
  });
  $("#ik-donem").addEventListener("change", (e) => { state.donem = e.target.value; ciz(); });
  $("#ik-yil").addEventListener("input", (e) => { state.yil = +e.target.value; dur(); ciz(); });

  function oynat() {
    if (state.yil >= 2025) state.yil = 1965;
    $("#ik-oynat").textContent = "■ " + T.durdur;
    timer = setInterval(() => { if (state.yil >= 2025) { dur(); return; } state.yil++; ciz(); }, 450);
  }
  function dur() {
    if (timer) clearInterval(timer);
    timer = null;
    $("#ik-oynat").textContent = "▶ " + T.oynat;
  }

  svg.addEventListener("mousemove", async (e) => {
    const c = e.target.closest("circle");
    if (!c) { tip.hidden = true; return; }
    const d = await veri(), j = +c.dataset.j, s = istasyonlar[j];
    const v = state.mod === "egilim" ? d.egilim[j] : d.anomali[d.yillar.indexOf(state.yil)][j];
    const kutu = app.querySelector(".ik-harita-kutu").getBoundingClientRect();
    tip.innerHTML = `<strong>${s.ad}</strong><br>${v === null ? T.veriYok : deger(v, state)}${state.mod === "egilim" && d.anlamli[j] ? " ✓" : ""}`;
    tip.style.left = Math.min(kutu.width - 160, e.clientX - kutu.left + 12) + "px";
    tip.style.top = e.clientY - kutu.top + 12 + "px";
    tip.hidden = false;
  });
  svg.addEventListener("mouseleave", () => { tip.hidden = true; });

  Promise.all([fetch(ROOT + "istasyonlar.json").then((r) => r.json()), fetch(ROOT + "turkiye.json").then((r) => r.json())])
    .then(([ist, geo]) => { istasyonlar = ist; sinirYol = yol(geo); ciz(); })
    .catch(() => { $("#ik-ozet").textContent = LANG === "tr" ? "Veri yüklenemedi." : "Data could not be loaded."; });
})();
