  /* ---------- Construire une position : la lire sur une image ---------- */
  // Tout se passe dans le navigateur, l'image n'est envoyée nulle part. On repère l'échiquier (le motif du damier),
  // on le redresse à partir de ses 4 coins (ajustables du doigt), puis on lit chaque case : vide ou occupée,
  // pièce claire ou sombre, et forme de la pièce comparée aux silhouettes des symboles d'échecs. Les pièces de même
  // dessin reçoivent le même nom, il faut un roi par camp et aucun pion sur la première ou la dernière rangée.
  // La position arrive dans l'éditeur, où l'on corrige ce qui a été mal lu.
  const PI_CELL = 64, PI_N = 20;
  const PI_PROF_W = [3, 3, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1].map((w) => w / 17);
  const piLuma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  function piCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function piFromImage(img, max) {
    const k = Math.min(1, max / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
    const c = piCanvas(Math.max(1, Math.round((img.naturalWidth || img.width) * k)), Math.max(1, Math.round((img.naturalHeight || img.height) * k)));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  // Repère le plus grand carré qui ressemble à un damier : 64 cases qui alternent clair et sombre
  function piChecker(src, max) {
    const small = piFromImage(src, max), W = small.width, H = small.height;
    const px = small.getContext('2d').getImageData(0, 0, W, H).data;
    const I = new Float64Array((W + 1) * (H + 1)); // image intégrale de la luminance
    for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; row += piLuma(px[i], px[i + 1], px[i + 2]); I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; } }
    const mean = (x0, y0, x1, y1) => { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.max(x0 + 1, Math.round(x1)); y1 = Math.max(y0 + 1, Math.round(y1)); return (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0)); };
    // les coins des cases montrent le fond, rarement couvert par une pièce : on prend la médiane des quatre
    const score = (x, y, s, m0f = 0.08, m1f = 0.26) => {
      if (x < 0 || y < 0 || x + s > W || y + s > H) return -1;
      let sa = 0, sb = 0, qa = 0, qb = 0;
      const c = s / 8, m0 = c * m0f, m1 = c * m1f;
      for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
        const X0 = x + f * c, Y0 = y + r * c, X1 = X0 + c, Y1 = Y0 + c;
        const q = [mean(X0 + m0, Y0 + m0, X0 + m1, Y0 + m1), mean(X1 - m1, Y0 + m0, X1 - m0, Y0 + m1), mean(X0 + m0, Y1 - m1, X0 + m1, Y1 - m0), mean(X1 - m1, Y1 - m1, X1 - m0, Y1 - m0)].sort((a, b) => a - b);
        const v = (q[1] + q[2]) / 2;
        if ((r + f) % 2) { sb += v; qb += v * v; } else { sa += v; qa += v * v; }
      }
      const ma = sa / 32, mb = sb / 32, va = qa / 32 - ma * ma, vb = qb / 32 - mb * mb;
      return (ma - mb) * (ma - mb) / (va + vb + 40);
    };
    return { W, H, k: src.width / W, score };
  }
  // Repère le plus grand carré qui ressemble à un damier : 64 cases qui alternent clair et sombre
  function piDetectBoard(src) {
    const A = piChecker(src, 128);
    let best = { s: 0, x: 0, y: 0, v: -1 };
    const minS = Math.round(Math.min(A.W, A.H) * 0.25);
    for (let s = Math.min(A.W, A.H); s >= minS; s -= 2) for (let y = 0; y + s <= A.H; y += 2) for (let x = 0; x + s <= A.W; x += 2) {
      const v = A.score(x, y, s); if (v > best.v) best = { s, x, y, v };
    }
    // affinage sur une image plus fine, autour du meilleur carré
    const B = piChecker(src, 480), r = A.k / B.k;
    best = { s: best.s * r, x: best.x * r, y: best.y * r, v: -1 };
    for (const step of [3, 1, 1]) {
      const c = best;
      for (let ds = -3; ds <= 3; ds++) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const s = Math.round(c.s + ds * step), x = Math.round(c.x + dx * step), y = Math.round(c.y + dy * step);
        const v = B.score(x, y, s, 0.03, 0.14); if (v > best.v) best = { s, x, y, v };
      }
    }
    const k = B.k;
    if (best.v < 3) { // pas de damier net (photo de travers…) : un grand carré centré, à ajuster à la main
      const s = Math.min(src.width, src.height) * 0.9, x = (src.width - s) / 2, y = (src.height - s) / 2;
      return { corners: [[x, y], [x + s, y], [x + s, y + s], [x, y + s]], sure: false };
    }
    const x = best.x * k, y = best.y * k, s = best.s * k;
    return { corners: [[x, y], [x + s, y], [x + s, y + s], [x, y + s]], sure: true };
  }
  // Correspondance du carré unité vers le quadrilatère des 4 coins (haut-gauche, haut-droit, bas-droit, bas-gauche)
  function piHomography(q) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    let g = 0, h = 0;
    if (Math.abs(dx3) > 1e-9 || Math.abs(dy3) > 1e-9) { const den = dx1 * dy2 - dx2 * dy1 || 1e-9; g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den; }
    const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
    return (u, v) => { const w = g * u + h * v + 1; return [(a * u + b * v + x0) / w, (d * u + e * v + y0) / w]; };
  }
  function piWarp(src, corners) {
    const S = PI_CELL * 8, map = piHomography(corners), sw = src.width, sh = src.height;
    const sp = src.getContext('2d').getImageData(0, 0, sw, sh).data, out = new Uint8ClampedArray(S * S * 3);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const [fx, fy] = map((x + 0.5) / S, (y + 0.5) / S), ix = Math.min(sw - 1, Math.max(0, Math.round(fx))), iy = Math.min(sh - 1, Math.max(0, Math.round(fy)));
      const i = (iy * sw + ix) * 4, o = (y * S + x) * 3; out[o] = sp[i]; out[o + 1] = sp[i + 1]; out[o + 2] = sp[i + 2];
    }
    return out;
  }
  // Silhouette d'une forme : la plus grande tache près du centre, trous bouchés ; masque PI_N × PI_N de son cadre
  function piSilhouette(fg, size) {
    const lab = new Int32Array(size * size).fill(-1), comps = [];
    for (let s = 0; s < size * size; s++) {
      if (!fg[s] || lab[s] >= 0) continue;
      const id = comps.length, stack = [s]; let n = 0, central = false; lab[s] = id;
      while (stack.length) {
        const p = stack.pop(), x = p % size, y = (p / size) | 0; n++;
        if (x > size * 0.3 && x < size * 0.7 && y > size * 0.3 && y < size * 0.7) central = true;
        for (const q of [x > 0 ? p - 1 : -1, x < size - 1 ? p + 1 : -1, y > 0 ? p - size : -1, y < size - 1 ? p + size : -1]) if (q >= 0 && fg[q] && lab[q] < 0) { lab[q] = id; stack.push(q); }
      }
      comps.push({ n, central });
    }
    let keep = -1; comps.forEach((c, i) => { if (c.central && (keep < 0 || c.n > comps[keep].n)) keep = i; });
    if (keep < 0) return null;
    // trous bouchés : tout ce que l'extérieur n'atteint pas fait partie de la pièce
    const outside = new Uint8Array(size * size), stack = [];
    for (let i = 0; i < size; i++) for (const p of [i, (size - 1) * size + i, i * size, i * size + size - 1]) if (lab[p] !== keep && !outside[p]) { outside[p] = 1; stack.push(p); }
    while (stack.length) {
      const p = stack.pop(), x = p % size, y = (p / size) | 0;
      for (const q of [x > 0 ? p - 1 : -1, x < size - 1 ? p + 1 : -1, y > 0 ? p - size : -1, y < size - 1 ? p + size : -1]) if (q >= 0 && !outside[q] && lab[q] !== keep) { outside[q] = 1; stack.push(q); }
    }
    let x0 = size, y0 = size, x1 = -1, y1 = -1, area = 0;
    for (let p = 0; p < size * size; p++) if (!outside[p]) { const x = p % size, y = (p / size) | 0; area++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, mask = new Uint8Array(PI_N * PI_N);
    for (let j = 0; j < PI_N; j++) for (let i = 0; i < PI_N; i++) mask[j * PI_N + i] = outside[(y0 + Math.min(h - 1, Math.floor((j + 0.5) * h / PI_N))) * size + x0 + Math.min(w - 1, Math.floor((i + 0.5) * w / PI_N))] ? 0 : 1;
    // même silhouette dans un carré, proportions gardées, et largeur de la forme du haut en bas
    const L = Math.max(w, h), ox = x0 - (L - w) / 2, oy = y0 - (L - h) / 2, box = new Uint8Array(PI_N * PI_N), prof = [];
    for (let j = 0; j < PI_N; j++) for (let i = 0; i < PI_N; i++) {
      const x = Math.floor(ox + (i + 0.5) * L / PI_N), y = Math.floor(oy + (j + 0.5) * L / PI_N);
      box[j * PI_N + i] = x >= 0 && y >= 0 && x < size && y < size && !outside[y * size + x] ? 1 : 0;
    }
    for (let band = 0; band < 12; band++) {
      let lo = size, hi = -1;
      for (let y = y0 + Math.floor(band * h / 12); y < y0 + Math.floor((band + 1) * h / 12); y++) for (let x = x0; x <= x1; x++) if (!outside[y * size + x]) { if (x < lo) lo = x; if (x > hi) hi = x; }
      prof.push(hi >= lo ? (hi - lo + 1) / w : 0);
    }
    // symétrie gauche-droite (le cavalier ne l'a pas) et pointes du haut (couronne de la dame, créneaux de la tour)
    let si = 0, su = 0;
    for (let k = 0; k < mask.length; k++) { const m = mask[k] | 0, o = mask[k - (k % PI_N) + PI_N - 1 - (k % PI_N)] | 0; si += m & o; su += m | o; }
    let spikes = 0;
    for (let y = y0; y < y0 + Math.max(2, Math.round(h * 0.22)); y++) {
      let runs = 0, len = 0;
      for (let x = x0; x <= x1 + 1; x++) { if (x <= x1 && !outside[y * size + x]) len++; else { if (len >= Math.max(1, w * 0.04)) runs++; len = 0; } }
      spikes = Math.max(spikes, runs);
    }
    return { mask, box, prof, area, w, h, sym: su ? si / su : 1, spiky: spikes >= 3 ? 1 : 0, inside: (p) => !outside[p] };
  }
  const piIou = (a, b) => { let i = 0, u = 0; for (let k = 0; k < a.length; k++) { i += a[k] & b[k]; u += a[k] | b[k]; } return u ? i / u : 0; };
  // Silhouettes de référence (symboles d'échecs de plusieurs polices, relevés une fois pour toutes : les polices
  // changent d'un appareil à l'autre) : [pièce, hauteur / roi, symétrie, pointes, largeurs, masque, carré] en hexadécimal
  const PI_TPL = [["k",1,1,0,[0.111,0.074,0.148,0.963,1,1,0.926,0.852,0.852,0.852,0.852,0.852],"00000000000000000600006007ef7effffffffffffffffffff7fffe3fffc1fff87fffe7fffe7fffe7fffe7fffe7fffe3fffc","00000000000000000600006001ef783fffc7fffe7fffe3fffc3fffc1fff80fff01fff81fff81fff81fff81fff81fff81fff8"],["q",0.905,1,1,[0.548,0.935,1,0.968,0.806,0.806,0.774,0.742,0.726,0.726,0.726,0.726],"006000ef700e670ee677e4627e66672666436f6c37fec3fffc3fffc1fff81fff81fff81fff81fff81fff81fff81fff81fff8","00000046200ef706e676e4627e4627266642666437fec3fffc3fffc1fff81fff81fff81fff81fff81fff81fff81fff800000"],["r",0.857,0.993,1,[0.792,0.792,0.792,0.75,0.5,0.5,0.5,0.542,0.667,0.792,1,1],"3df3c3fffc3fffc3fffc3fffc0fff007fe007fe007fe007fe007fe007fe007fe007fe01fff83fffc3fffcfffffffffffffff","1cf381fff81fff81fff81fff80fff007fe003fc003fc003fc003fc003fc003fc007fe00fff01fff81fff87fffe7fffe7fffe"],["b",1.143,0.96,0,[0.25,0.375,0.583,0.667,0.708,0.667,0.583,0.542,0.583,0.958,1,0.917],"00f0001f0001f0003fc007fe00fff01fff81fff81fff80fff00fff007fe007fe007fe007fe00fff0fe0fff000f7c03e30008","0060000f0000f0001f8003fc003fc003fc007fe003fc003fc003fc001f8001f8003fc001f8003fc00f0f00c0300e07004020"],["n",0.905,0.635,0,[0.25,0.354,0.5,0.667,0.792,0.938,0.958,0.958,0.708,0.771,0.792,0.771],"0030001b0001f8003f8007fe00ffe01fff83fff87fffcffffeffbfe787fe30fff01fff03fff07fff07fff0ffff0ffff07fff","0020000b0000f0003f8003fc007fe00fff01fff03fff83fff83fbf83c7fc18ffc01ffc03ffc03ffc07ffc07ffc07ffc07ffc"],["n",0.905,0.635,0,[0.25,0.354,0.5,0.667,0.792,0.938,0.958,0.958,0.708,0.771,0.792,0.771],"00c0000d8001f8001fc007fe007ff01fff81fffc3fffe7ffff7fdff7fe1efff0cfff80fffc0fffe0fffe0ffff0ffff0fffe0","0040000d0000f0001fc003fc007fe00fff00fff81fffc1fffc1fdfc3fe3c3ff183ff803ffc03ffc03ffe03ffe03ffe03ffe0"],["p",0.873,1,0,[0.368,0.474,0.421,0.684,0.684,0.368,0.263,0.263,0.368,0.632,1,1],"01f8003fc003fc003fc003fc00fff01fff80fff003fc001f8001f8001f8001f8001f8003fc00fff03fffc7fffeffffffffff","00f0001f8001f8001f8001f8003fc007fe003fc001f8000f0000f0000f0000f0000f0001f8003fc007fe01fff81fff81fff8"],["k",1,0.947,0,[0.234,0.234,0.75,0.953,1,1,0.969,0.859,0.656,0.656,0.656,0.641],"01f0001f0001f0001f00006007ef7effffefffffffffffffffffffe7fffe3fff81fff81fff81fff81fff81fff80fff003fc0","01f0001f0001f0001f00006007ef7effffefffffffffffffffffffe7fffe3fff81fff81fff81fff81fff81fff80fff003fc0"],["q",1.016,0.981,1,[0.571,0.971,1,0.886,0.829,0.743,0.686,0.629,0.6,0.6,0.6,0.586],"006000e6704c432c4623c666346662276e4376ec1ffd81fff81fff80fff00fff00fff00fff00fff00fff00fff00fff003fc0","00000046200e670c4623c66634666226664376ec1ffd81fff81fff80fff00fff00fff00fff00fff00fff00fff007fe000000"],["r",0.984,0.933,1,[0.83,0.83,0.83,0.792,0.566,0.566,0.566,0.698,0.792,0.943,1,1],"3cf1c3cf1c3fffc3fffc3fffc1fff807ff007ff007ff007ff007ff007ff00fff01fffc3fffc3fffc7fffffffffffffffffff","1c7381c7381fff81fff81fff80fff007fe007fe007fe007fe007fe007fe007fe00fff81fff81fff83fffc3fffc3fffc3fffc"],["b",0.969,0.977,0,[0.156,0.156,0.219,0.406,0.531,0.563,0.547,0.453,0.391,0.391,0.906,1],"0060000f0000f000060000f0001f8003fc007fe00ffe00fff007fe007fe003fc003fc003fc003fc000f007fffcfffffff9ff","0060000f0000f000060000f0001f8003fc007fe00ffe00fff007fe007fe003fc003fc003fc003fc000f007fffeffbffe70e7"],["n",1,0.64,0,[0.246,0.4,0.631,0.723,0.785,0.877,0.954,0.985,1,0.923,0.708,0.723],"0080004c0007e000ffc00fff01fff81fffc1fffc3fffe3fffe7fffeffffefc3ffec3ff58fff19fff03fff03fff03fff03fff","0080004c0005c000ff800fff01fff81fffc1fffc3fffe3fffe7fffeffffefc3ffec3ff58fff19fff03fff03fff03fff03fff"],["n",1,0.64,0,[0.246,0.4,0.631,0.723,0.785,0.877,0.954,0.985,1,0.923,0.708,0.723],"0010000320007e003ff00fff01fff83fff83fff87fffc7fffc7fffe7ffffffc3fffc37fff1afff98fffc0fffc0fffc0fffc0","0010000320003a001ff00fff01fff83fff83fff87fffc7fffc7fffe7ffffffc3fffc37fff1afff98fffc0fffc0fffc0fffc0"],["p",0.984,1,0,[0.348,0.391,0.391,0.587,0.609,0.217,0.304,0.391,0.522,0.87,1,1],"00f0001f8003fc003fc001f8007fe00fff00fff000f0000f0001f8001f8001f8003fc007fe01fff87fffefffffffffffffff","00f0001f8001f8001f8000f0001f8003fc003fc000f0000f0000f0000f0001f8001f8003fc007fe00fff01fff81fff81fff8"],["n",1.016,0.652,0,[0.246,0.354,0.631,0.723,0.785,0.877,0.954,0.985,0.985,0.923,0.708,0.723],"0010000320003e003ff007ff01fff83fff83fff87fffc7fffc7fffe7ffffffc3fffe3ffff1efff9cfffc0fffc0fffc0fffc0","0010000320003a001ff007ff01fff83fff83fff87fffc7fffc7fffe7ffffffc3fffe3ffff1efff9cfffc0fffc0fffc0fffc0"],["p",0.984,0.951,0,[0.34,0.383,0.383,0.553,0.596,0.255,0.298,0.383,0.511,0.83,0.979,1],"00f0003f8003fc003fc001f8007fc00fff00fff000f0000f0001f0001f8003f8003fc007fc01fff87fffefffffffffffffff","00e0001f0001f8001f8000f0003f8007fc007fc000e0000f0000f0000f0001f0001f8003f8007fe01fff83fff83fff83fffc"]];
  let piTemplates = null;
  function piBuildTemplates() {
    if (piTemplates) return piTemplates;
    const bits = (h) => { const m = new Uint8Array(PI_N * PI_N); for (let i = 0; i < h.length; i++) { const v = parseInt(h[i], 16); for (let b = 0; b < 4; b++) m[i * 4 + b] = (v >> (3 - b)) & 1; } return m; };
    piTemplates = PI_TPL.map(([t, rel, sym, spiky, prof, mask, box]) => ({ t, rel, sym, spiky, prof, mask: bits(mask), box: bits(box) }));
    return piTemplates;
  }
  function piTypeScores(sh, rel) {
    const out = { k: -9, q: -9, r: -9, b: -9, n: -9, p: -9 };
    for (const tp of piBuildTemplates()) {
      // le haut de la pièce compte plus : tête ronde (pion, fou), créneaux (tour), croix (roi), couronne (dame)
      let prof = 0; for (let i = 0; i < 12; i++) prof += Math.abs(sh.prof[i] - tp.prof[i]) * PI_PROF_W[i];
      const v = 0.6 * piIou(sh.mask, tp.mask) + 0.6 * piIou(sh.box, tp.box) - 1.5 * prof - (rel == null ? 0 : 0.6 * Math.abs(rel - tp.rel)) - 0.8 * Math.abs(sh.sym - tp.sym) - 0.15 * Math.max(0, sh.spiky - tp.spiky); // des pointes vues comptent, leur absence (image floue) non
      out[tp.t] = Math.max(out[tp.t], v);
    }
    return out;
  }
  // Lit les 64 cases de l'échiquier redressé ; renvoie le tableau des cases (a8 → h1, comme l'éditeur)
  function piReadBoard(rgb, whiteAt) {
    const S = PI_CELL * 8, cells = [];
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const px = (x, y) => { const o = ((r * PI_CELL + y) * S + f * PI_CELL + x) * 3; return [rgb[o], rgb[o + 1], rgb[o + 2]]; };
      // couleurs du fond : les couleurs dominantes de la bande au bord de la case (la case, et la teinte d'une case
      // surlignée ou d'un cadre de sélection) ; on garde au plus trois couleurs qui couvrent chacune une bonne part de la bande
      const bins = new Map(); let bandN = 0;
      for (let y = 1; y < PI_CELL - 1; y++) for (let x = 1; x < PI_CELL - 1; x++) {
        if (x >= 8 && x < PI_CELL - 8 && y >= 8 && y < PI_CELL - 8) continue;
        const v = px(x, y), key = (v[0] >> 5) * 64 + (v[1] >> 5) * 8 + (v[2] >> 5);
        let e = bins.get(key); if (!e) bins.set(key, (e = { n: 0, s: [0, 0, 0] }));
        e.n++; e.s[0] += v[0]; e.s[1] += v[1]; e.s[2] += v[2]; bandN++;
      }
      const pal = [...bins.values()].sort((a, b) => b.n - a.n).filter((e, i) => i === 0 || e.n > bandN * 0.12).slice(0, 3).map((e) => e.s.map((v) => v / e.n));
      const med = pal[0];
      // premier tri : ce qui s'écarte des couleurs du fond ; second tri, plus sévère : seulement le blanc et le noir
      // dont les pièces sont faites (un halo, un surlignage ou leur mélange restent alors au fond)
      const fgAll = new Uint8Array(PI_CELL * PI_CELL), fgInk = new Uint8Array(PI_CELL * PI_CELL), lum = new Float32Array(PI_CELL * PI_CELL);
      for (let y = 2; y < PI_CELL - 2; y++) for (let x = 2; x < PI_CELL - 2; x++) {
        const [cr, cg, cb] = px(x, y), p = y * PI_CELL + x;
        const l = piLuma(cr, cg, cb), sat = Math.max(cr, cg, cb) - Math.min(cr, cg, cb);
        lum[p] = l;
        if (sat > 90 || !pal.every((m) => Math.hypot(cr - m[0], cg - m[1], cb - m[2]) > 48)) continue;
        fgAll[p] = 1; if (l < 110 || (l > 185 && sat < 60)) fgInk[p] = 1;
      }
      const shapeOf = (fg) => {
        // un trait de contour fin (pièce blanche sur case claire) peut se rompre : on essaie aussi en l'épaississant d'un pixel
        const thick = new Uint8Array(fg.length);
        for (let y = 1; y < PI_CELL - 1; y++) for (let x = 1; x < PI_CELL - 1; x++) { const p = y * PI_CELL + x; thick[p] = fg[p] | fg[p - 1] | fg[p + 1] | fg[p - PI_CELL] | fg[p + PI_CELL]; }
        const plain = piSilhouette(fg, PI_CELL), fat = piSilhouette(thick, PI_CELL);
        const sh = !plain || (fat && fat.area > plain.area * 1.6) ? fat : plain; // contour rompu : la version épaissie
        return !sh || sh.area < PI_CELL * PI_CELL * 0.06 || sh.h < PI_CELL * 0.33 ? null : sh;
      };
      // des deux silhouettes, celle qui ressemble le plus à une pièce
      const conf = (sh) => (sh ? Math.max(...Object.values(piTypeScores(sh, null))) : -9);
      const shA = shapeOf(fgAll), shI = shapeOf(fgInk);
      const sh = conf(shI) > conf(shA) + 0.05 ? shI : shA;
      if (!sh) { cells.push(null); continue; }
      // couleur de la pièce : son cœur (la silhouette amincie, sans le contour) est surtout sombre pour une pièce noire
      let core = new Uint8Array(PI_CELL * PI_CELL); for (let p = 0; p < core.length; p++) core[p] = sh.inside(p) ? 1 : 0;
      for (let it = 0; it < 3; it++) {
        const next = new Uint8Array(core.length);
        for (let y = 1; y < PI_CELL - 1; y++) for (let x = 1; x < PI_CELL - 1; x++) { const p = y * PI_CELL + x; next[p] = core[p] && core[p - 1] && core[p + 1] && core[p - PI_CELL] && core[p + PI_CELL] ? 1 : 0; }
        if (next.some(Boolean)) core = next; else break;
      }
      const darkThr = Math.min(110, 0.55 * piLuma(med[0], med[1], med[2])); // « sombre » : bien plus sombre que le fond de la case
      let n = 0, dark = 0, bright = 0; for (let p = 0; p < core.length; p++) if (core[p]) { n++; if (lum[p] < darkThr) dark++; else if (lum[p] > 185) bright++; }
      cells.push({ sq: r * 8 + f, sh, light: (1 - dark / Math.max(1, n) + bright / Math.max(1, n)) / 2 }); // cœur peu sombre et bien blanc : pièce blanche
    }
    const pieces = cells.filter(Boolean);
    if (!pieces.length) return null;
    // claire ou sombre : la coupure qui sépare le mieux les deux groupes (méthode d'Otsu), ou au milieu
    // si toutes les pièces se ressemblent (un seul camp sur l'image)
    const ls = pieces.map((c) => c.light).sort((a, b) => a - b);
    let cut = 0.5, bestVar = Infinity;
    const sse = (a) => { const m = a.reduce((s, v) => s + v, 0) / a.length; return a.reduce((s, v) => s + (v - m) * (v - m), 0); };
    for (let i = 1; i < ls.length; i++) { const v = sse(ls.slice(0, i)) + sse(ls.slice(i)); if (v < bestVar) { bestVar = v; cut = (ls[i] + ls[i - 1]) / 2; } }
    cut = ls[ls.length - 1] - ls[0] < 0.25 ? 0.5 : Math.min(0.62, Math.max(0.38, cut));
    const tallest = Math.max(...pieces.map((c) => c.sh.h));
    for (const c of pieces) { c.white = c.light > cut; c.scores = piTypeScores(c.sh, c.sh.h / tallest); }
    // les pièces de même dessin et de même couleur reçoivent le même nom : on additionne leurs scores
    for (const c of pieces) {
      const mates = pieces.filter((o) => o.white === c.white && Math.abs(o.sh.h - c.sh.h) <= PI_CELL * 0.06 && piIou(o.sh.mask, c.sh.mask) > 0.82 && piIou(o.sh.box, c.sh.box) > 0.88
        && o.sh.prof.reduce((sum, v, i) => sum + Math.abs(v - c.sh.prof[i]), 0) < 0.6);
      c.group = {}; for (const t of 'kqrbnp') c.group[t] = mates.reduce((s, o) => s + o.scores[t], 0) / mates.length;
      c.gid = Math.min(...mates.map((o) => o.sq));
    }
    const best = (c, ban = '') => [...'kqrbnp'].filter((t) => !ban.includes(t)).sort((a, b) => c.group[b] - c.group[a])[0];
    for (const c of pieces) c.type = best(c);
    // orientation : les Blancs en bas, sauf si l'image les montre en haut
    const rowOf = (c) => c.sq >> 3, avg = (arr) => arr.reduce((s, c) => s + rowOf(c), 0) / Math.max(1, arr.length);
    // deux rois (ou deux dames) d'un côté et aucun de l'autre : la pièce la plus douteuse change de camp
    for (const t of 'kq') {
      const w = pieces.filter((c) => c.white && c.type === t), b = pieces.filter((c) => !c.white && c.type === t);
      if (w.length >= 2 && !b.length) w.sort((x, y) => x.light - y.light)[0].white = false;
      else if (b.length >= 2 && !w.length) b.sort((x, y) => y.light - x.light)[0].white = true;
    }
    const W = pieces.filter((c) => c.white), B = pieces.filter((c) => !c.white);
    const flip = whiteAt === 'top' || (whiteAt !== 'bottom' && W.length && B.length && avg(W) < avg(B));
    if (flip) for (const c of pieces) c.sq = 63 - c.sq;
    // un seul roi par camp ; pas de pion sur la première ou la dernière rangée
    for (const side of [W, B]) {
      if (!side.length) continue;
      const king = side.slice().sort((a, b) => (b.group.k - Math.max(...'qrbnp'.split('').map((t) => b.group[t]))) - (a.group.k - Math.max(...'qrbnp'.split('').map((t) => a.group[t]))))[0];
      for (const c of side) if (c !== king && c.type === 'k') c.type = best(c, 'k');
      king.type = 'k';
    }
    for (const c of pieces) if (c.type === 'p' && (c.sq < 8 || c.sq >= 56)) c.type = best(c, 'pk');
    // plus d'une dame, ou plus de deux cavaliers, fous ou tours d'un même camp, de dessins différents : on garde le dessin le plus sûr
    for (const c of pieces) c.ban = c.type === 'k' ? '' : 'k';
    for (let round = 0; round < 3; round++) for (const side of [W, B]) for (const t of 'qnbr') {
      const max = t === 'q' ? 1 : 2;
      const of = side.filter((c) => c.type === t);
      if (of.length <= max) continue;
      const gids = [...new Set(of.map((c) => c.gid))];
      if (gids.length < 2) continue;
      const margin = (g) => { const c = of.find((o) => o.gid === g); return c.group[t] - c.group[best(c, t + 'k')]; };
      gids.sort((a, b) => margin(b) - margin(a));
      let kept = 0;
      for (const g of gids) {
        const grp = of.filter((c) => c.gid === g);
        if (kept === 0 || kept + grp.length <= max) kept += grp.length;
        else for (const c of grp) { c.ban += t; c.type = best(c, c.ban) || 'p'; }
      }
    }
    for (const c of pieces) if (c.type === 'p' && (c.sq < 8 || c.sq >= 56)) c.type = best(c, 'pk');
    const board = new Array(64).fill(null);
    for (const c of pieces) board[c.sq] = c.white ? c.type.toUpperCase() : c.type;
    return { board, count: pieces.length };
  }

  /* écran de recadrage : l'image, les 4 coins à faire glisser et le quadrillage qui suit */
  function piOpen(file) {
    const url = URL.createObjectURL(file), img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); toast(L('Impossible d’ouvrir cette image.', 'This image cannot be opened.')); };
    img.onload = () => {
      URL.revokeObjectURL(url);
      const src = piFromImage(img, 1400), found = piDetectBoard(src);
      const corners = found.corners.map((c) => c.slice());
      const body = document.createElement('div'); body.className = 'pi-crop';
      body.innerHTML = `<p class="level-help">${found.sure
        ? L('J’ai repéré l’échiquier. Si le cadre déborde, fais glisser ses coins sur les coins de l’échiquier.', 'I found the board. If the frame is off, drag its corners onto the corners of the board.')
        : L('Fais glisser les 4 coins du cadre sur les 4 coins de l’échiquier.', 'Drag the 4 corners of the frame onto the 4 corners of the board.')}</p>
        <canvas class="pi-canvas"></canvas>
        <label class="field-label">${L('Les Blancs sont', 'White is')}</label>
        <div class="ed-seg" data-pi="side"><button type="button" data-value="auto" class="on">${L('Repérés tout seuls', 'Detected')}</button><button type="button" data-value="bottom">${L('En bas', 'At the bottom')}</button><button type="button" data-value="top">${L('En haut', 'At the top')}</button></div>`;
      let side = 'auto';
      body.querySelector('[data-pi="side"]').addEventListener('click', (e) => {
        const b = e.target.closest('[data-value]'); if (!b) return;
        side = b.dataset.value; body.querySelectorAll('[data-pi="side"] button').forEach((x) => x.classList.toggle('on', x === b));
      });
      const cv = body.querySelector('canvas'), g = cv.getContext('2d');
      // on montre l'échiquier repéré avec une marge autour, ou toute l'image si rien n'a été repéré
      const xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1]), bw = Math.max(...xs) - Math.min(...xs), mg = found.sure ? bw * 0.3 : 0;
      const V = found.sure ? { x: Math.max(0, Math.min(...xs) - mg), y: Math.max(0, Math.min(...ys) - mg) } : { x: 0, y: 0 };
      V.w = (found.sure ? Math.min(src.width, Math.max(...xs) + mg) : src.width) - V.x; V.h = (found.sure ? Math.min(src.height, Math.max(...ys) + mg) : src.height) - V.y;
      const k = Math.min(2, Math.min(window.innerWidth * 0.86, 560) / V.w, window.innerHeight * 0.55 / V.h);
      const P = ([x, y]) => [(x - V.x) * k, (y - V.y) * k];
      const draw = () => {
        cv.width = Math.round(V.w * k); cv.height = Math.round(V.h * k);
        g.drawImage(src, V.x, V.y, V.w, V.h, 0, 0, cv.width, cv.height);
        const map = piHomography(corners.map(P));
        g.strokeStyle = 'rgba(255,214,90,0.9)'; g.lineWidth = 1;
        for (let i = 1; i < 8; i++) {
          g.beginPath(); g.moveTo(...map(i / 8, 0)); g.lineTo(...map(i / 8, 1)); g.stroke();
          g.beginPath(); g.moveTo(...map(0, i / 8)); g.lineTo(...map(1, i / 8)); g.stroke();
        }
        g.lineWidth = 3; g.beginPath(); corners.map(P).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
        for (const [x, y] of corners.map(P)) { g.beginPath(); g.arc(x, y, 11, 0, 7); g.fillStyle = 'rgba(255,214,90,0.85)'; g.fill(); g.strokeStyle = '#3a2a08'; g.lineWidth = 2; g.stroke(); }
      };
      let drag = -1;
      const at = (e) => { const r = cv.getBoundingClientRect(), css = cv.width / r.width; return { x: V.x + (e.clientX - r.left) * css / k, y: V.y + (e.clientY - r.top) * css / k, css }; };
      cv.addEventListener('pointerdown', (e) => {
        const p = at(e); let d = 1e9;
        corners.forEach(([cx, cy], i) => { const v = Math.hypot(cx - p.x, cy - p.y); if (v < d) { d = v; drag = i; } });
        if (d * k / p.css > 36) drag = -1; else { cv.setPointerCapture(e.pointerId); e.preventDefault(); }
      });
      cv.addEventListener('pointermove', (e) => { if (drag < 0) return; const p = at(e); corners[drag] = [Math.max(V.x, Math.min(V.x + V.w, p.x)), Math.max(V.y, Math.min(V.y + V.h, p.y))]; draw(); });
      const stop = () => { drag = -1; };
      cv.addEventListener('pointerup', stop); cv.addEventListener('pointercancel', stop);
      modal({
        title: L('Lire une position sur une image', 'Read a position from an image'), body,
        actions: [
          { label: L('Lire la position', 'Read the position'), primary: true, onClick: () => piApply(src, corners, side) },
          { label: L('Annuler', 'Cancel'), ghost: true },
        ],
      });
      draw();
    };
    img.src = url;
  }
  function piApply(src, corners, side) {
    const res = piReadBoard(piWarp(src, corners), side);
    if (!res) return toast(L('Je n’ai trouvé aucune pièce : vérifie que le cadre suit bien les bords de l’échiquier.', 'I found no pieces: check that the frame follows the edges of the board.'));
    ed.board = res.board; ed.from = -1; ed.tool = 'move';
    ed.castle = { K: true, Q: true, k: true, q: true };
    renderEditor();
    toast(L(`${res.count} pièces lues. Vérifie la position et corrige les pièces mal reconnues avant de jouer.`, `${res.count} pieces read. Check the position and fix any misread pieces before playing.`));
  }
  $('editor-body').addEventListener('click', (e) => {
    if (!e.target.closest('[data-ed-act="image"]')) return;
    let input = $('ed-image-input');
    if (!input) {
      input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.id = 'ed-image-input'; input.hidden = true;
      document.body.appendChild(input);
      input.addEventListener('change', () => { const f = input.files && input.files[0]; input.value = ''; if (f) piOpen(f); });
    }
    input.click();
  });
