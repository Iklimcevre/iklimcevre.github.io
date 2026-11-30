// Alansal dağılım: istasyon değerlerinden ters mesafe ağırlıklı enterpolasyon (IDW, üs 2),
// Türkiye sınırına kırpılmış bir görüntü katmanı olarak çizilir.
// Spatial surface: inverse-distance-weighted (power 2) interpolation of station values,
// drawn as an image layer clipped to the Türkiye boundary.
window.IklimAlan = (function () {
  const renkCache = {};
  function rgb(s) {
    if (renkCache[s]) return renkCache[s];
    let c;
    if (s[0] === "#") c = [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
    else c = s.match(/\d+/g).slice(0, 3).map(Number);
    return (renkCache[s] = c);
  }
  // noktalar: [[x, y, değer], ...] (SVG koordinatlarında)
  function katman(id, noktalar, renkFn, W, H, sinirYol, adim) {
    adim = adim || 2;
    if (noktalar.length < 3) return "";
    const cw = Math.ceil(W / adim), ch = Math.ceil(H / adim);
    const c = document.createElement("canvas");
    c.width = cw; c.height = ch;
    const ctx = c.getContext("2d"), img = ctx.createImageData(cw, ch), px = img.data;
    const n = noktalar.length, xs = new Float64Array(n), ys = new Float64Array(n), vs = new Float64Array(n);
    noktalar.forEach(([x, y, v], k) => { xs[k] = x; ys[k] = y; vs[k] = v; });
    for (let r = 0; r < ch; r++) {
      const y = (r + 0.5) * adim;
      for (let q = 0; q < cw; q++) {
        const x = (q + 0.5) * adim;
        let sw = 0, sv = 0, tam = null;
        for (let k = 0; k < n; k++) {
          const dx = x - xs[k], dy = y - ys[k], d2 = dx * dx + dy * dy;
          if (d2 < 0.25) { tam = vs[k]; break; }
          const w = 1 / d2;
          sw += w; sv += w * vs[k];
        }
        const v = tam !== null ? tam : sv / sw;
        const [R, G, B] = rgb(renkFn(v));
        const o = (r * cw + q) * 4;
        px[o] = R; px[o + 1] = G; px[o + 2] = B; px[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return `<defs><clipPath id="${id}"><path d="${sinirYol}"/></clipPath></defs>` +
      `<image href="${c.toDataURL()}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" clip-path="url(#${id})"/>`;
  }
  return { katman };
})();
