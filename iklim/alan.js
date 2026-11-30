// Alansal dağılım: istasyon değerlerinden sıradan kriging (ordinary kriging) ile yüzey.
// Her harita için deneysel variogram hesaplanır, üstel model (nugget + kısmi eşik + menzil)
// ağırlıklı en küçük kareler ile uydurulur, kriging sistemi bir kez (dual biçimde) çözülür.
// Sistem çözülemezse ters mesafe ağırlıklı enterpolasyona (IDW) dönülür.
// Surface: ordinary kriging of station values with a fitted exponential variogram
// (dual form, one solve per map); falls back to IDW if the system cannot be solved.
window.IklimAlan = (function () {
  const renkCache = {};
  function rgb(s) {
    if (renkCache[s]) return renkCache[s];
    const c = s[0] === "#" ? [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) : s.match(/\d+/g).slice(0, 3).map(Number);
    return (renkCache[s] = c);
  }

  // Üstel variogram / exponential variogram
  const gam = (h, m) => (h <= 0 ? 0 : m.c0 + m.c1 * (1 - Math.exp((-3 * h) / m.a)));

  function variogramUydur(xs, ys, vs) {
    const n = xs.length;
    let dmax = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) dmax = Math.max(dmax, Math.hypot(xs[i] - xs[j], ys[i] - ys[j]));
    const B = 15, hmax = dmax / 2, bw = hmax / B;
    const sg = new Float64Array(B), sn = new Float64Array(B), sh = new Float64Array(B);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const h = Math.hypot(xs[i] - xs[j], ys[i] - ys[j]);
      if (h >= hmax) continue;
      const b = Math.floor(h / bw);
      sg[b] += 0.5 * (vs[i] - vs[j]) ** 2; sn[b]++; sh[b] += h;
    }
    const bins = [];
    for (let b = 0; b < B; b++) if (sn[b] >= 6) bins.push({ h: sh[b] / sn[b], g: sg[b] / sn[b], w: sn[b] });
    let ort = 0; for (const v of vs) ort += v; ort /= n;
    let varyans = 0; for (const v of vs) varyans += (v - ort) ** 2; varyans /= n;
    if (bins.length < 3 || varyans === 0) return { c0: 0, c1: varyans || 1, a: hmax };
    let en = null;
    for (let k = 1; k <= 40; k++) {
      const a = (hmax * 1.5 * k) / 40;
      // g ≈ c0 + c1·f(h), f = 1 − exp(−3h/a): ağırlıklı doğrusal en küçük kareler
      let Sw = 0, Sf = 0, Sg = 0, Sff = 0, Sfg = 0;
      for (const p of bins) {
        const f = 1 - Math.exp((-3 * p.h) / a);
        Sw += p.w; Sf += p.w * f; Sg += p.w * p.g; Sff += p.w * f * f; Sfg += p.w * f * p.g;
      }
      const det = Sw * Sff - Sf * Sf;
      let c1 = det ? (Sw * Sfg - Sf * Sg) / det : 0, c0 = (Sg - c1 * Sf) / Sw;
      if (c0 < 0) { c0 = 0; c1 = Sfg / Sff; }
      if (c1 <= 0) { c1 = 1e-6; c0 = Sg / Sw; }
      let sse = 0;
      for (const p of bins) sse += p.w * (p.g - (c0 + c1 * (1 - Math.exp((-3 * p.h) / a)))) ** 2;
      if (!en || sse < en.sse) en = { c0, c1, a, sse };
    }
    return en;
  }

  // Gauss eliminasyonu, kısmi pivotlama / Gaussian elimination with partial pivoting
  function coz(A, b) {
    const n = b.length;
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (Math.abs(A[p][c]) < 1e-12) return null;
      [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
      for (let r = c + 1; r < n; r++) {
        const f = A[r][c] / A[c][c];
        if (!f) continue;
        for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
        b[r] -= f * b[c];
      }
    }
    const x = new Float64Array(n);
    for (let r = n - 1; r >= 0; r--) {
      let s = b[r];
      for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k];
      x[r] = s / A[r][r];
    }
    return x;
  }

  // Kestirici: (x, y) → değer / predictor
  function kestirici(noktalar) {
    // Aynı konumdaki istasyonları birleştir (ör. Rize 17040 ve 17628) / merge co-located stations
    const gruplar = new Map();
    for (const [x, y, v] of noktalar) {
      const k = Math.round(x * 2) + "," + Math.round(y * 2);
      const g = gruplar.get(k);
      if (g) { g[2] += v; g[3]++; } else gruplar.set(k, [x, y, v, 1]);
    }
    noktalar = [...gruplar.values()].map(([x, y, v, c]) => [x, y, v / c]);
    const n = noktalar.length, xs = new Float64Array(n), ys = new Float64Array(n), vs = new Float64Array(n);
    noktalar.forEach(([x, y, v], k) => { xs[k] = x; ys[k] = y; vs[k] = v; });
    const m = variogramUydur(xs, ys, vs);
    const A = [], b = [];
    for (let i = 0; i < n; i++) {
      const row = new Array(n + 1);
      for (let j = 0; j < n; j++) row[j] = i === j ? 0 : gam(Math.hypot(xs[i] - xs[j], ys[i] - ys[j]), m);
      row[n] = 1; A.push(row); b.push(vs[i]);
    }
    const son = new Array(n + 1).fill(1); son[n] = 0; A.push(son); b.push(0);
    const w = coz(A, b);
    if (w) {
      // Variogram değerleri için önceden hesaplanmış tablo (0,25 px adım) / lookup table
      const ADIM = 0.25, N = 2600, tablo = new Float64Array(N + 1);
      for (let t = 1; t <= N; t++) tablo[t] = gam(t * ADIM, m);
      const son = tablo[N];
      return (x, y) => {
        let s = w[n];
        for (let k = 0; k < n; k++) {
          const dx = x - xs[k], dy = y - ys[k];
          const u = Math.sqrt(dx * dx + dy * dy) / ADIM;
          if (u >= N) { s += w[k] * son; continue; }
          const t = u | 0;
          s += w[k] * (t === 0 && u < 1e-9 ? 0 : tablo[t] + (tablo[t + 1] - tablo[t]) * (u - t));
        }
        return s;
      };
    }
    return (x, y) => { // IDW yedeği / fallback
      let sw = 0, sv = 0;
      for (let k = 0; k < n; k++) {
        const d2 = (x - xs[k]) ** 2 + (y - ys[k]) ** 2;
        if (d2 < 0.25) return vs[k];
        sw += 1 / d2; sv += vs[k] / d2;
      }
      return sv / sw;
    };
  }

  // noktalar: [[x, y, değer], ...] (SVG koordinatlarında)
  function katman(id, noktalar, renkFn, W, H, sinirYol, adim) {
    adim = adim || 2;
    if (noktalar.length < 3) return "";
    const f = kestirici(noktalar);
    const cw = Math.ceil(W / adim), ch = Math.ceil(H / adim);
    const c = document.createElement("canvas");
    c.width = cw; c.height = ch;
    const ctx = c.getContext("2d"), img = ctx.createImageData(cw, ch), px = img.data;
    for (let r = 0; r < ch; r++) {
      const y = (r + 0.5) * adim;
      for (let q = 0; q < cw; q++) {
        const [R, G, B] = rgb(renkFn(f((q + 0.5) * adim, y)));
        const o = (r * cw + q) * 4;
        px[o] = R; px[o + 1] = G; px[o + 2] = B; px[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return `<defs><clipPath id="${id}"><path d="${sinirYol}"/></clipPath></defs>` +
      `<image href="${c.toDataURL()}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" clip-path="url(#${id})"/>`;
  }
  return { katman, kestirici };
})();
