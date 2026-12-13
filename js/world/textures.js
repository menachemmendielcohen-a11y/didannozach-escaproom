// מרקמים פרוצדורליים: צבע, נורמל וחספוס מחושבים בזמן הטעינה. אין קובצי תמונה.
const T = window.THREE;

export function rng(seed) {
  let a = seed * 2654435761 >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
// רעש מחזורי (ניתן לריצוף)
const LAT = (() => { const r = rng(77), a = new Float32Array(65536); for (let i = 0; i < 65536; i++) a[i] = r(); return a; })();
const mod = (a, n) => ((a % n) + n) % n;
function noise(x, y, px, py) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const x0 = mod(xi, px), x1 = mod(xi + 1, px), y0 = mod(yi, py), y1 = mod(yi + 1, py), g = (a, b) => LAT[(a * 157 + b * 311 + px * 13) & 65535];
  return (g(x0, y0) * (1 - u) + g(x1, y0) * u) * (1 - v) + (g(x0, y1) * (1 - u) + g(x1, y1) * u) * v;
}
function fbm(u, v, fx, fy, oct = 4) { let s = 0, a = .5, t = 0; for (let i = 0; i < oct; i++) { s += a * noise(u * fx, v * fy, fx, fy); t += a; a *= .5; fx *= 2; fy *= 2; } return s / t; }
const mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255], clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

/** fn(u,v) → {c:[r,g,b], h:גובה 0-1, r:חספוס 0-1} */
function pbr(n, fn, bump = 2, m = n) {
  const H = new Float32Array(n * m), mk = () => { const c = document.createElement('canvas'); c.width = n; c.height = m; return c; };
  const cC = mk(), cN = mk(), cR = mk(), xC = cC.getContext('2d'), xN = cN.getContext('2d'), xR = cR.getContext('2d');
  const C = xC.createImageData(n, m), N = xN.createImageData(n, m), R = xR.createImageData(n, m);
  for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) {
    const o = fn(x / n, y / m), i = (y * n + x) * 4; H[y * n + x] = o.h;
    C.data[i] = o.c[0]; C.data[i + 1] = o.c[1]; C.data[i + 2] = o.c[2]; C.data[i + 3] = 255;
    R.data[i] = 255; R.data[i + 1] = o.r * 255; R.data[i + 2] = 0; R.data[i + 3] = 255;
  }
  for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4, dx = (H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n]) * bump * n / 256, dy = (H[((y + 1) % m) * n + x] - H[((y + m - 1) % m) * n + x]) * bump * m / 256, l = 1 / Math.hypot(dx, dy, 1);
    N.data[i] = (-dx * l * .5 + .5) * 255; N.data[i + 1] = (dy * l * .5 + .5) * 255; N.data[i + 2] = (l * .5 + .5) * 255; N.data[i + 3] = 255;
  }
  xC.putImageData(C, 0, 0); xN.putImageData(N, 0, 0); xR.putImageData(R, 0, 0);
  const t = (c, srgb) => { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  return { map: t(cC, true), normalMap: t(cN), roughnessMap: t(cR) };
}

const grain = (a, b, seed = 0, ring = 7) => (u, v) => { // סיבים לאורך v
  const w = fbm(u, v, 4, 1, 3) * 1.5 + seed, r = Math.abs(Math.sin((u * ring + w) * Math.PI)), f = fbm(u + w * .02, v, 64, 3, 2), p = noise(u * 220, v * 7, 220, 7);
  const k = clamp(r * .42 + f * .7 - .12), pore = sm(.78, .95, p) * .4;
  return { c: mix3(a, b, k).map(x => x * (1 - pore * .35)), h: .55 + f * .16 - pore * .07, r: .42 + f * .25 + pore * .2 };
};
const planks = (a, b, cols, rowsPer, gapD = .035) => (u, v) => {
  const ci = Math.floor(u * cols), off = LAT[ci * 91 + 7], vv = mod(v + off, 1) * rowsPer, ri = Math.floor(vv), fu = u * cols - ci, fv = vv - ri, id = LAT[(ci * 37 + ri * 101 + 5) & 65535];
  const g = grain(a, b, id * 9, 1.6)(fu, fv * .5 + id), edge = Math.min(fu, 1 - fu) < gapD || Math.min(fv, 1 - fv) < gapD * .18, t = .72 + id * .5;
  return edge ? { c: a.map(x => x * .28), h: .1, r: .9 } : { c: g.c.map(x => x * t), h: g.h, r: g.r * .85 };
};

const DEFS = {
  walnut: () => pbr(512, grain(hex(0x38241a), hex(0x77503a)), 1.4),
  oak: () => pbr(512, grain(hex(0x6b4523), hex(0xb07f48), 3), 1.4),
  mahogany: () => pbr(512, grain(hex(0x331a12), hex(0x6f3f2a), 5), 1.2),
  pine: () => pbr(512, grain(hex(0x8a6236), hex(0xc99d63), 8, 5), 2),
  parquet: () => pbr(768, planks(hex(0x3d281b), hex(0x8a6344), 8, 2), 1.3),
  floorOld: () => pbr(768, planks(hex(0x3a281b), hex(0x7d5d3f), 6, 1), 2.2),
  brick: () => pbr(768, (u, v) => {
    const R = 12, row = Math.floor(v * R), c = u * 5 + (row % 2) * .5, ci = Math.floor(c), fu = c - ci, fv = v * R - row, id = LAT[(mod(ci, 5) * 53 + row * 131) & 65535], n = fbm(u, v, 32, 32, 3), e = Math.min(fu * 2.4, (1 - fu) * 2.4, fv, 1 - fv) + (n - .5) * .07, m = sm(.05, .12, e);
    return { c: mix3([118 + n * 30, 110 + n * 28, 100 + n * 26], mix3(hex(0x63382c), hex(0x9a6450), clamp(id * .8 + n * .4 - .1)), m), h: m * .7 + n * .3, r: .85 + n * .12 };
  }, 3),
  concrete: () => pbr(512, (u, v) => { const n = fbm(u, v, 4, 4, 6), f = fbm(u, v, 64, 64, 2), crack = Math.abs(fbm(u, v, 5, 5, 4) - .5) < .0022 ? .28 : 0, k = 86 + n * 62 + f * 14; return { c: [k * (1 - crack), k * (1 - crack) * .99, k * .96 * (1 - crack)], h: n * .25 + f * .3 - crack, r: .72 + n * .22 }; }, 1.6),
  plaster: () => pbr(512, (u, v) => { const n = fbm(u, v, 6, 6, 5), f = fbm(u, v, 80, 80, 2), k = 198 + n * 34; return { c: [k, k * .93, k * .8], h: n * .5 + f * .4, r: .9 }; }, .45),
  wallpaper: () => pbr(512, (u, v) => { // פסים ועיטורי דמשק
    const s = Math.floor(u * 8) % 2, n = fbm(u, v, 64, 64, 2), x = mod(u * 6, 1) - .5, y = mod(v * 4 + (Math.floor(u * 6) % 2) * .5, 1) - .5, a = Math.atan2(y, x), rr = Math.hypot(x * 1.15, y * .8), d = rr < .22 + .1 * Math.cos(a * 4) + .03 * Math.cos(a * 8) && rr > .1 + .05 * Math.cos(a * 4), k = (d ? 1.16 : 1) * (s ? 1 : .93) * (.92 + n * .16);
    return { c: [72 * k, 88 * k, 74 * k], h: d ? .7 : .4, r: d ? .55 : .85 };
  }, .8),
  marble: () => pbr(640, (u, v) => { // אריחי שחמט
    const c = (Math.floor(u * 2) + Math.floor(v * 2)) % 2, fu = mod(u * 2, 1), fv = mod(v * 2, 1), e = Math.min(fu, 1 - fu, fv, 1 - fv), w = fbm(u, v, 3, 3, 5), vein = Math.pow(1 - Math.abs(Math.sin((u * 4 + v * 2 + w * 4 + c) * Math.PI)), 14), n = fbm(u, v, 12, 12, 3);
    if (e < .006) return { c: [60, 52, 42], h: 0, r: .8 };
    return { c: c ? mix3([212 + n * 22, 200 + n * 20, 178 + n * 20], [150, 124, 92], vein * .7) : mix3([52 + n * 22, 34 + n * 14, 26 + n * 10], [170, 132, 88], vein * .6), h: .5, r: .1 + n * .13 };
  }, .6),
  limestone: () => pbr(512, (u, v) => { const n = fbm(u, v, 5, 5, 6), p = fbm(u, v, 40, 40, 2), hole = p > .74 ? .4 : 0, k = 172 + n * 58 - hole * 60; return { c: [k, k * .92, k * .77], h: n * .5 + p * .2 - hole, r: .78 }; }, 1.6),
  leather: () => pbr(256, (u, v) => { const n = fbm(u, v, 40, 40, 3), m = fbm(u, v, 5, 5, 3), k = .62 + n * .4 + m * .3; return { c: [190 * k, 190 * k, 190 * k], h: n, r: .45 + n * .3 }; }, 1.6),
  fabric: () => pbr(256, (u, v) => { const a = Math.sin(u * 256 * Math.PI / 2) * Math.sin(v * 256 * Math.PI / 2), n = fbm(u, v, 8, 8, 4), k = 175 + a * 26 + n * 50; return { c: [k, k, k], h: a * .4 + .5, r: .95 }; }, 1),
  metal: () => pbr(512, (u, v) => { const s = fbm(u, v, 2, 180, 3), n = fbm(u, v, 5, 5, 5), k = 165 + s * 55 + n * 22; return { c: [k, k, k], h: s, r: .3 + s * .15 + (n > .62 ? .22 : 0) }; }, .35),
  painted: () => pbr(512, (u, v) => { const n = fbm(u, v, 6, 6, 5), f = fbm(u, v, 90, 90, 2), chip = fbm(u, v, 26, 26, 4) > .765, k = 200 + n * 34; return chip ? { c: [112, 84, 62], h: .1, r: .85 } : { c: [k, k, k], h: .6 + f * .12, r: .42 + n * .2 }; }, 1),
  paper: () => pbr(512, (u, v) => { const n = fbm(u, v, 4, 4, 5), f = fbm(u, v, 90, 90, 2), e = Math.min(u, 1 - u, v, 1 - v), k = 1 - sm(.12, 0, e) * .25 - (n > .6 ? (n - .6) * .5 : 0); return { c: [240 * k + f * 10, 225 * k + f * 8, 186 * k], h: f * .5 + n * .4, r: .92 }; }, .8),
  carpet: () => pbr(768, (u, v) => { // שטיח פרסי
    const x = Math.abs(u - .5) * 2, y = Math.abs(v - .5) * 2, e = Math.max(x, y), n = fbm(u, v, 180, 180, 1), red = [98, 26, 28], navy = [22, 34, 58], gold = [196, 150, 78], cream = [214, 192, 150];
    let c = red; const flo = (s, k) => { const a = mod(u * s, 1) - .5, b = mod(v * s, 1) - .5, r = Math.hypot(a, b), t = Math.atan2(b, a); return r < .3 + .12 * Math.cos(t * k); };
    if (e > .97) c = navy; else if (e > .94) c = gold; else if (e > .78) c = flo(30, 6) ? (flo(60, 4) ? gold : cream) : navy; else if (e > .75) c = gold; else if (e > .72) c = navy;
    else { const d = x * .9 + y, m = Math.hypot(x, y), t = Math.atan2(v - .5, u - .5); if (m < .34 + .045 * Math.cos(t * 12)) c = m < .12 + .03 * Math.cos(t * 8) ? cream : m < .16 ? gold : m < .27 + .03 * Math.cos(t * 12) ? navy : gold; else if (d > 1.12) c = flo(26, 5) ? gold : navy; else c = flo(38, 5) ? (flo(76, 4) ? cream : gold) : red; }
    const k = .78 + n * .4; return { c: [c[0] * k, c[1] * k, c[2] * k], h: n, r: .98 };
  }, 1.4),
  ceiling: () => pbr(256, (u, v) => { const n = fbm(u, v, 8, 8, 5), k = 150 + n * 40; return { c: [k, k * .95, k * .86], h: n, r: .95 }; }, 1)
};
const cache = {};
export const tex = name => { if (cache[name]) return cache[name]; const t = performance.now(), o = cache[name] = DEFS[name](); performance.measure(name, { start: t }); return o; };
export const TEX_NAMES = Object.keys(DEFS);

// ---- קנבסים עם טקסט עברי ----
export const SERIF = '"Frank Ruhl Libre","FrankRuehl","David",serif';
export const DISP = '"Suez One","Frank Ruhl Libre","FrankRuehl","David",serif';
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
  draw(x, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.userData = { redraw: f => { x.clearRect(0, 0, w, h); f(x, w, h); t.needsUpdate = true; } }; return t;
}
export function wrap(x, text, max) { const out = []; let l = ''; for (const w of String(text).split(' ')) { const t = l ? l + ' ' + w : w; if (l && x.measureText(t).width > max) { out.push(l); l = w; } else l = t; } if (l) out.push(l); return out; }
/** טקסט ממורכז שמוקטן עד שהוא נכנס למסגרת. */
export function fitText(x, text, cx, cy, w, h, size, { font = SERIF, weight = 700, lh = 1.2, color } = {}) {
  let L; for (; size > 8; size -= 2) { x.font = `${weight} ${size}px ${font}`; L = wrap(x, text, w); if (L.length * size * lh <= h && L.every(l => x.measureText(l).width <= w)) break; }
  if (color) x.fillStyle = color; L.forEach((l, i) => x.fillText(l, cx, cy + (i - (L.length - 1) / 2) * size * lh)); return size;
}
export function paperBg(x, w, h, tone = '#efe0b8') {
  x.fillStyle = tone; x.fillRect(0, 0, w, h); const r = rng(w + h);
  for (let i = 0; i < 26; i++) { const a = r() * w, b = r() * h, q = (20 + r() * 90) * w / 600, g = x.createRadialGradient(a, b, 0, a, b, q); g.addColorStop(0, `rgba(120,80,30,${.03 + r() * .06})`); g.addColorStop(1, 'rgba(120,80,30,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.max(w, h) * .72); g.addColorStop(0, 'rgba(90,50,10,0)'); g.addColorStop(1, 'rgba(90,50,10,.32)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
}
/** פיסקה עם **הדגשות**, מימין לשמאל. draw=false רק מודד. מחזיר את מספר השורות. */
function rich(x, text, right, y, w, size, lh, draw, color, hi) {
  const words = []; String(text).split('**').forEach((p, i) => p.split(' ').forEach((t, j, a) => { if (!t) return; words.push({ t, b: i % 2, glue: j === 0 && i > 0 && !/ $/.test(String(text).split('**')[i - 1]) }); })); const F = b => x.font = `${b ? 700 : 500} ${size}px ${SERIF}`; F(0); const sp = x.measureText(' ').width; let cx = 0, n = 1;
  for (let i = 0; i < words.length; i++) { const u = words[i]; F(u.b); u.w = x.measureText(u.t).width; let full = u.w; for (let j = i + 1; j < words.length && words[j].glue; j++) { F(words[j].b); full += x.measureText(words[j].t).width; } const gap = cx && !u.glue ? sp : 0; if (cx + gap + full > w && cx && !u.glue) { cx = 0; n++; } else cx += gap; if (draw) { F(u.b); x.fillStyle = u.b ? hi : color; x.textAlign = 'right'; x.fillText(u.t, right - cx, y + (n - 1) * size * lh); } cx += u.w; }
  return n;
}
/** דף: כותרת, "בקצרה", עובדות קצרות, ובתחתית – למה הוא עוזר במשחק. */
export function docTexture(d) {
  const W = 1024, H = 1380; return canvasTex(W, H, x => {
    const burnt = d.style === 'burnt', C = burnt || d.style === 'label'; paperBg(x, W, H, { typed: '#f1ede0', news: '#e9e0c6', ledger: '#f2ead0', burnt: '#e2bb74', label: '#ecd9ab' }[d.style] || '#f0e2ba'); if (d.style === 'label' || d.style === 'news') { x.strokeStyle = '#3a2a16'; x.lineWidth = 5; x.strokeRect(30, 30, W - 60, H - 60); }
    x.fillStyle = '#5a1d14'; fitText(x, d.title, W / 2, 104, W - 150, 100, 66, { font: DISP, weight: 400 });
    // בקצרה
    let y = 172; let s = 43; while (s > 30 && rich(x, d.short, 0, 0, W - 250, s, 1.3) > 3) s -= 2; const n = rich(x, d.short, 0, 0, W - 250, s, 1.3), bh = n * s * 1.3 + 44; x.fillStyle = 'rgba(122,44,30,.13)'; x.fillRect(64, y, W - 128, bh); x.fillStyle = '#8a2c1e'; x.fillRect(W - 76, y, 12, bh); rich(x, d.short, W - 104, y + 24 + s * .62, W - 250, s, 1.3, true, '#3a150c', '#3a150c'); y += bh + 46;
    // למה זה עוזר – נמדד מראש, מצויר בתחתית
    const us = 38, un = rich(x, d.use, 0, 0, W - 230, us, 1.3), uh = un * us * 1.3 + 96, uy = H - uh - 84; x.fillStyle = '#23402f'; x.fillRect(64, uy, W - 128, uh); x.fillStyle = '#ffd87a'; x.font = `400 36px ${DISP}`; x.textAlign = 'right'; x.fillText('איך זה עוזר לי?', W - 96, uy + 38); rich(x, d.use, W - 96, uy + 90, W - 230, us, 1.3, true, '#fff6dc', '#fff6dc');
    // עובדות
    const room = uy - y - 24, big = i => burnt && i === 1; let z = C ? 56 : 50; const tall = z => d.body.reduce((a, p, i) => a + (big(i) ? 240 : rich(x, p, 0, 0, W - 250, z, 1.28) * z * 1.28 + z * .55), 0); while (z > 28 && tall(z) > room) z -= 2; y += z * .5 + Math.max(0, Math.min(60, (room - tall(z)) / 3));
    d.body.forEach((p, i) => { if (big(i)) { x.font = `400 160px ${DISP}`; x.textAlign = 'center'; x.fillStyle = '#5b2408'; x.fillText(p, W / 2, y + 90); y += 240; return; } if (C && !p.includes('**')) { x.textAlign = 'center'; x.font = `600 ${z}px ${SERIF}`; x.fillStyle = '#2a1a0c'; const L = wrap(x, p, W - 170); L.forEach((l, k) => x.fillText(l, W / 2, y + k * z * 1.28)); y += L.length * z * 1.28 + z * .55; return; } x.fillStyle = '#8a2c1e'; x.beginPath(); x.arc(W - 84, y + 2, 8, 0, 7); x.fill(); y += rich(x, p, W - 108, y, W - 250, z, 1.28, true, '#2a1a0c', '#8a1f12') * z * 1.28 + z * .55; });
    if (d.source) { x.textAlign = 'center'; x.fillStyle = '#6a4f2c'; fitText(x, 'מקור: ' + d.source, W / 2, H - 50, W - 170, 40, 25, { weight: 400 }); }
  });
}
