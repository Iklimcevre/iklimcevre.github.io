// Kuraklık haritası: MGM istasyonlarında SPI ve SPEI (1, 3, 6, 12 ay), 1965–2025.
// Drought map: SPI and SPEI (1, 3, 6, 12 months) at MGM stations, 1965–2025.
(function () {
  const app = document.getElementById("kuraklik-app");
  if (!app) return;
  const ROOT = app.dataset.root || "kuraklik/";
  const SINIR = app.dataset.sinir || "iklim/turkiye.json";
  const LANG = app.dataset.lang === "en" ? "en" : "tr";

  const T = {
    tr: {
      gorunum: "Görünüm", gIst: "İstasyon", gAlan: "Alansal", gIki: "İkisi",
      alanNot: "Alansal görünüm, istasyon değerlerinden sıradan kriging ile üretilir (üstel variogram, her harita için ayrı uydurulur); istasyon olmayan yerlerde tahmindir ve rakımı hesaba katmaz.",
      indeks: "İndeks", olcek: "Zaman ölçeği", ay: "ay", gosterim: "Gösterim",
      aySec: "Tek ay", degisim: "Kurak ay sıklığındaki değişim",
      yil: "Yıl", ayEt: "Ay", oynat: "Oynat", durdur: "Durdur",
      aylar: ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"],
      siniflar: ["Aşırı kurak", "Çok kurak", "Orta kurak", "Normale yakın", "Orta nemli", "Çok nemli", "Aşırı nemli"],
      lejDeg: "Kurak ay oranındaki değişim, 1996–2025 eksi 1965–1994 (yüzde puan)",
      veriYok: "Veri yok", yukleniyor: "Yükleniyor…",
      grafik: "Kuraklıktaki istasyonların oranı (≤ −1), aylara göre",
      ozetAy: (i, k, a, y, p, q) => `<strong>${i}-${k}, ${a} ${y}:</strong> kuraklıktaki (≤ −1) istasyonların oranı <strong>%${p}</strong>; aşırı kurak (≤ −2) olanların oranı %${q}.`,
      ozetDeg: (i, k, v, a, n) => `<strong>${i}-${k}:</strong> 1965–1994'e göre 1996–2025'te kurak ay oranı istasyonlarda ortalama <strong>${v} yüzde puan</strong> değişti. Kurak ayların arttığı istasyon sayısı: ${a} / ${n}.`,
      ipucu: "İpucu: alttaki grafikte bir aya tıklayarak haritayı o aya getirebilirsiniz.",
    },
    en: {
      gorunum: "Display", gIst: "Stations", gAlan: "Surface", gIki: "Both",
      alanNot: "The surface is produced by ordinary kriging of station values (exponential variogram fitted separately for each map); between stations it is an estimate and does not account for elevation.",
      indeks: "Index", olcek: "Timescale", ay: "mo", gosterim: "View",
      aySec: "Single month", degisim: "Change in drought frequency",
      yil: "Year", ayEt: "Month", oynat: "Play", durdur: "Stop",
      aylar: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      siniflar: ["Extremely dry", "Severely dry", "Moderately dry", "Near normal", "Moderately wet", "Very wet", "Extremely wet"],
      lejDeg: "Change in share of drought months, 1996–2025 minus 1965–1994 (percentage points)",
      veriYok: "No data", yukleniyor: "Loading…",
      grafik: "Share of stations in drought (≤ −1), by month",
      ozetAy: (i, k, a, y, p, q) => `<strong>${i}-${k}, ${a} ${y}:</strong> <strong>${p}%</strong> of stations were in drought (≤ −1); ${q}% were extremely dry (≤ −2).`,
      ozetDeg: (i, k, v, a, n) => `<strong>${i}-${k}:</strong> from 1965–1994 to 1996–2025, the share of drought months changed by <strong>${v} percentage points</strong> on average. Stations with more drought months: ${a} of ${n}.`,
      ipucu: "Tip: click a month in the chart below to show it on the map.",
    },
  }[LANG];

  const SINIF_RENK = ["#7f2704", "#d94801", "#fd8d3c", "#eeeeee", "#9ecae1", "#4292c6", "#08519c"];
  const SINIF_ESIK = [-2, -1.5, -1, 1, 1.5, 2];
  const sinif = (v) => { let k = 0; while (k < SINIF_ESIK.length && v > SINIF_ESIK[k]) k++; return k; };
  const DEG_RENK = ["#2166ac", "#67a9cf", "#d1e5f0", "#f7f7f7", "#fdd49e", "#f16913", "#8c2d04"];
  const DEG_MAX = 30;
  function hex(h) { return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  function degRenk(v) {
    const st = DEG_RENK, t = Math.max(0, Math.min(1, (v + DEG_MAX) / (2 * DEG_MAX))) * (st.length - 1);
    const i = Math.min(st.length - 2, Math.floor(t)), f = t - i, a = hex(st[i]), b = hex(st[i + 1]);
    return `rgb(${a.map((x, k) => Math.round(x + (b[k] - x) * f)).join(",")})`;
  }
  const sayi = (v, d) => v.toLocaleString(LANG === "tr" ? "tr-TR" : "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
  const isaretli = (v, d) => (v > 0 ? "+" : v < 0 ? "−" : "") + sayi(Math.abs(v), d);

  const LON0 = 25.6, LAT1 = 42.2, K = 34, CX = Math.cos(39 * Math.PI / 180);
  const px = (lon) => (lon - LON0) * K * CX, py = (lat) => (LAT1 - lat) * K;
  const W = Math.ceil(px(44.9)) + 10, H = Math.ceil(py(35.7)) + 10;

  const state = { indeks: "spei", olcek: 3, mod: "ay", yil: 2025, ay: 11, gorunum: "ikisi" };
  const cache = {};
  let istasyonlar = null, sinirYol = "", timer = null;

  app.innerHTML = `
    <div class="ik-kontroller">
      <div class="ik-grup" role="group" aria-label="${T.indeks}">
        <span class="ik-etiket">${T.indeks}</span>
        <button type="button" data-indeks="spi">SPI</button>
        <button type="button" data-indeks="spei">SPEI</button>
      </div>
      <div class="ik-grup" role="group" aria-label="${T.olcek}">
        <span class="ik-etiket">${T.olcek}</span>
        ${[1, 3, 6, 12].map((k) => `<button type="button" data-olcek="${k}">${k} ${T.ay}</button>`).join("")}
      </div>
      <div class="ik-grup" role="group" aria-label="${T.gosterim}">
        <span class="ik-etiket">${T.gosterim}</span>
        <button type="button" data-mod="ay">${T.aySec}</button>
        <button type="button" data-mod="degisim">${T.degisim}</button>
      </div>
      <div class="ik-grup" role="group" aria-label="${T.gorunum}">
        <span class="ik-etiket">${T.gorunum}</span>
        <button type="button" data-gorunum="nokta">${T.gIst}</button>
        <button type="button" data-gorunum="alan">${T.gAlan}</button>
        <button type="button" data-gorunum="ikisi">${T.gIki}</button>
      </div>
      <div class="ik-grup ik-yil">
        <label class="ik-etiket" for="ku-yil">${T.yil}</label>
        <input type="range" id="ku-yil" min="1965" max="2025" step="1" value="2025">
        <output id="ku-yil-deger">2025</output>
        <label class="ik-etiket" for="ku-ay">${T.ayEt}</label>
        <select id="ku-ay">${T.aylar.map((a, i) => `<option value="${i + 1}">${a}</option>`).join("")}</select>
        <button type="button" id="ku-oynat">▶ ${T.oynat}</button>
      </div>
    </div>
    <p class="ik-ozet" id="ku-ozet" aria-live="polite">${T.yukleniyor}</p>
    <div class="ik-harita-kutu">
      <svg id="ku-harita" viewBox="0 0 ${W} ${H}" role="img" aria-label="${LANG === "tr" ? "Türkiye kuraklık haritası" : "Drought map of Türkiye"}"></svg>
      <div class="ik-ipucu-kutu" id="ku-tooltip" hidden></div>
    </div>
    <div class="ik-lejant" id="ku-lejant"></div>
    <h3 class="ik-grafik-baslik">${T.grafik}</h3>
    <div class="ik-grafik-kutu"><svg id="ku-grafik" viewBox="0 0 900 200" role="img" aria-label="${T.grafik}"></svg></div>
    <p class="ik-not">${T.ipucu} ${T.alanNot}</p>`;

  const $ = (s) => app.querySelector(s);
  const svg = $("#ku-harita"), grafik = $("#ku-grafik"), tip = $("#ku-tooltip");
  const ayIdx = () => (state.yil - 1965) * 12 + (state.ay - 1);

  function yol(geo) {
    const polys = geo.geometry.type === "Polygon" ? [geo.geometry.coordinates] : geo.geometry.coordinates;
    return polys.map((p) => p.map((r) => "M" + r.map(([lo, la]) => px(lo).toFixed(1) + "," + py(la).toFixed(1)).join("L") + "Z").join("")).join("");
  }
  async function veri() {
    const k = state.indeks + String(state.olcek).padStart(2, "0");
    if (!cache[k]) cache[k] = await (await fetch(ROOT + k + ".json")).json();
    return cache[k];
  }

  function kontroller() {
    app.querySelectorAll("[data-indeks]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.indeks === state.indeks));
    app.querySelectorAll("[data-olcek]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.olcek === state.olcek));
    app.querySelectorAll("[data-mod]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mod === state.mod));
    app.querySelectorAll("[data-gorunum]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.gorunum === state.gorunum));
    $("#ku-yil").value = state.yil; $("#ku-yil-deger").textContent = state.yil; $("#ku-ay").value = state.ay;
    const pasif = state.mod === "degisim";
    $(".ik-yil").classList.toggle("ik-pasif", pasif);
    ["#ku-yil", "#ku-ay", "#ku-oynat"].forEach((s) => { $(s).disabled = pasif; });
  }

  async function ciz() {
    kontroller();
    const d = await veri();
    const n = d.deger_x10.length;
    // Son ayda (2025 Aralık SPEI) veri yoksa bir önceki aya dön / fall back if the selected month has no data
    if (state.mod === "ay" && ayIdx() >= n) { state.yil = 2025; state.ay = 12; }
    const i = ayIdx();
    const satir = d.deger_x10[i] || [];
    const indeksAd = state.indeks.toUpperCase();

    let h = `<path class="ik-sinir" d="${sinirYol}"/>`;
    const deg = (j) => (state.mod === "degisim" ? d.kurak_degisim[j] : satir[j]);
    const boya = (v) => (state.mod === "degisim" ? degRenk(v) : SINIF_RENK[sinif(v / 10)]);
    if (state.gorunum !== "nokta" && window.IklimAlan) {
      const pts = [];
      istasyonlar.forEach((s, j) => { const v = deg(j); if (v !== null && v !== undefined) pts.push([px(s.boylam), py(s.enlem), v]); });
      h += window.IklimAlan.katman("ku-kirp", pts, boya, W, H, sinirYol, state.mod === "degisim" ? 2 : 1.5) + `<path class="ik-sinir-cizgi" d="${sinirYol}"/>`;
    }
    const kucuk = state.gorunum === "ikisi";
    istasyonlar.forEach((s, j) => {
      const x = px(s.boylam).toFixed(1), y = py(s.enlem).toFixed(1);
      if (state.gorunum === "alan") { h += `<circle class="ik-gizli" cx="${x}" cy="${y}" r="5" data-j="${j}"/>`; return; }
      const v = deg(j);
      if (v === null || v === undefined) { h += `<circle class="ik-bos" cx="${x}" cy="${y}" r="3.2" data-j="${j}"/>`; return; }
      h += `<circle class="ik-nokta" cx="${x}" cy="${y}" r="${kucuk ? 2.2 : 5.4}" fill="${boya(v)}" data-j="${j}"/>`;
    });
    svg.innerHTML = h;

    if (state.mod === "degisim") {
      const adim = 9, kut = Array.from({ length: adim }, (_, k) => -DEG_MAX + (2 * DEG_MAX * k) / (adim - 1));
      $("#ku-lejant").innerHTML = `<span class="ik-lej-baslik">${T.lejDeg}</span>
        <span class="ik-lej-cubuk"><span class="ik-lej-olcek">${kut.map((v) => `<span style="background:${degRenk(v)}"></span>`).join("")}</span>
        <span class="ik-lej-uclar"><span>−${DEG_MAX}</span><span>0</span><span>+${DEG_MAX}</span></span></span>`;
      const v = d.kurak_degisim.filter((x) => x !== null);
      const ort = v.reduce((a, b) => a + b, 0) / v.length;
      $("#ku-ozet").innerHTML = T.ozetDeg(indeksAd, state.olcek, isaretli(ort, 1), v.filter((x) => x > 0).length, v.length);
    } else {
      $("#ku-lejant").innerHTML = `<span class="ik-lej-baslik">${indeksAd}-${state.olcek}</span>` +
        T.siniflar.map((ad, k) => `<span class="ku-sinif"><span style="background:${SINIF_RENK[k]}"></span>${ad}</span>`).join("") +
        `<span class="ik-lej-not"><span class="ik-lej-bos"></span>${T.veriYok}</span>`;
      const v = satir.filter((x) => x !== null && x !== undefined);
      if (!v.length) $("#ku-ozet").textContent = T.veriYok;
      else {
        const p = Math.round((100 * v.filter((x) => x <= -10).length) / v.length);
        const q = Math.round((100 * v.filter((x) => x <= -20).length) / v.length);
        $("#ku-ozet").innerHTML = T.ozetAy(indeksAd, state.olcek, T.aylar[state.ay - 1], state.yil, p, q);
      }
    }

    // Kuraklıktaki istasyon oranı grafiği / share-in-drought chart
    const gx0 = 40, gx1 = 890, gy0 = 10, gy1 = 170, bw = (gx1 - gx0) / n;
    const yy = (v) => gy1 - (v / 100) * (gy1 - gy0);
    let g = "";
    [25, 50, 75, 100].forEach((t) => {
      g += `<line class="ik-izgara" x1="${gx0}" x2="${gx1}" y1="${yy(t)}" y2="${yy(t)}"/><text class="ik-etk" x="${gx0 - 4}" y="${yy(t) + 3}" text-anchor="end">${LANG === "tr" ? "%" + t : t + "%"}</text>`;
    });
    g += `<line class="ik-eksen" x1="${gx0}" x2="${gx1}" y1="${gy1}" y2="${gy1}"/>`;
    let yolStr = "";
    d.kurak_pay.forEach((v, k) => {
      if (v === null) return;
      yolStr += `${yolStr ? "L" : "M"}${(gx0 + (k + 0.5) * bw).toFixed(1)},${yy(v).toFixed(1)}`;
    });
    g += `<path class="ku-alan" d="${yolStr}L${(gx0 + (n - 0.5) * bw).toFixed(1)},${gy1}L${(gx0 + 0.5 * bw).toFixed(1)},${gy1}Z"/>`;
    g += `<path class="ku-cizgi" d="${yolStr}"/>`;
    if (state.mod === "ay" && i < n) {
      const x = gx0 + (i + 0.5) * bw;
      g += `<line class="ku-imlec" x1="${x}" x2="${x}" y1="${gy0}" y2="${gy1}"/>`;
    }
    [1965, 1975, 1985, 1995, 2005, 2015, 2025].forEach((yl) => {
      g += `<text class="ik-etk" x="${gx0 + ((yl - 1965) * 12 + 6) * bw}" y="${gy1 + 16}" text-anchor="middle">${yl}</text>`;
    });
    g += `<rect class="ku-tik" x="${gx0}" y="${gy0}" width="${gx1 - gx0}" height="${gy1 - gy0}" fill="transparent"/>`;
    grafik.innerHTML = g;
    grafik.dataset.n = n;
  }

  app.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.indeks) state.indeks = b.dataset.indeks;
    else if (b.dataset.olcek) state.olcek = +b.dataset.olcek;
    else if (b.dataset.mod) state.mod = b.dataset.mod;
    else if (b.dataset.gorunum) state.gorunum = b.dataset.gorunum;
    else if (b.id === "ku-oynat") { timer ? dur() : oynat(); return; }
    ciz();
  });
  grafik.addEventListener("click", (e) => {
    const r = grafik.getBoundingClientRect(), n = +grafik.dataset.n || 732;
    const x = ((e.clientX - r.left) / r.width) * 900;
    const k = Math.max(0, Math.min(n - 1, Math.floor(((x - 40) / 850) * n)));
    state.yil = 1965 + Math.floor(k / 12); state.ay = (k % 12) + 1; state.mod = "ay"; dur(); ciz();
  });
  $("#ku-yil").addEventListener("input", (e) => { state.yil = +e.target.value; dur(); ciz(); });
  $("#ku-ay").addEventListener("change", (e) => { state.ay = +e.target.value; dur(); ciz(); });

  function oynat() {
    if (state.yil >= 2025 && state.ay >= 11) { state.yil = 1965; state.ay = 1; }
    $("#ku-oynat").textContent = "■ " + T.durdur;
    timer = setInterval(() => {
      if (state.yil === 2025 && state.ay >= 12) { dur(); return; }
      state.ay++; if (state.ay > 12) { state.ay = 1; state.yil++; }
      ciz();
    }, 220);
  }
  function dur() { if (timer) clearInterval(timer); timer = null; $("#ku-oynat").textContent = "▶ " + T.oynat; }

  svg.addEventListener("mousemove", async (e) => {
    const c = e.target.closest("circle");
    if (!c) { tip.hidden = true; return; }
    const d = await veri(), j = +c.dataset.j, s = istasyonlar[j];
    let metin;
    if (state.mod === "degisim") {
      const v = d.kurak_degisim[j];
      metin = v === null ? T.veriYok : isaretli(v, 1) + (LANG === "tr" ? " yüzde puan" : " pp");
    } else {
      const v = (d.deger_x10[ayIdx()] || [])[j];
      metin = v === null || v === undefined ? T.veriYok : `${state.indeks.toUpperCase()} ${isaretli(v / 10, 1)} · ${T.siniflar[sinif(v / 10)]}`;
    }
    const kutu = app.querySelector(".ik-harita-kutu").getBoundingClientRect();
    tip.innerHTML = `<strong>${s.ad}</strong><br>${metin}`;
    tip.style.left = Math.min(kutu.width - 190, e.clientX - kutu.left + 12) + "px";
    tip.style.top = e.clientY - kutu.top + 12 + "px";
    tip.hidden = false;
  });
  svg.addEventListener("mouseleave", () => { tip.hidden = true; });

  Promise.all([fetch(ROOT + "istasyonlar.json").then((r) => r.json()), fetch(SINIR).then((r) => r.json())])
    .then(([ist, geo]) => { istasyonlar = ist; sinirYol = yol(geo); ciz(); })
    .catch(() => { $("#ku-ozet").textContent = LANG === "tr" ? "Veri yüklenemedi." : "Data could not be loaded."; });
})();
