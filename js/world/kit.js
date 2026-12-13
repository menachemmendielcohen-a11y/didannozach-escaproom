// ערכת הבנייה: חומרים, גאומטריות ורהיטים תלת־ממדיים. כל המידות במטרים.
import { tex, canvasTex, fitText, paperBg, rng, SERIF, DISP } from './textures.js';
const T = window.THREE, PI = Math.PI;

// ---------- חומרים ----------
const mats = {};
const std = (key, o) => mats[key] ||= Object.assign(new T.MeshStandardMaterial(o), { name: key });
/** חומר זול למשטחים מחוספסים: בלי ברק ובלי השתקפות. */
const Q = (key, t, color = 0xffffff, o = {}) => mats[key] ||= Object.assign(new T.MeshLambertMaterial({ map: tex(t).map, normalMap: tex(t).normalMap, color, ...o }), { name: key });
const P = (key, t, color = 0xffffff, o = {}) => std(key, { ...tex(t), color, ...o });
export const M = {
  walnut: () => P('walnut', 'walnut'), walnutLight: () => P('walnutLight', 'walnut', 0xffd9b0), walnutDark: () => P('walnutDark', 'walnut', 0x9a8577), oak: () => P('oak', 'oak'), oakDark: () => P('oakDark', 'oak', 0xa08468),
  mahogany: () => P('mahogany', 'mahogany'), mahoganyLight: () => P('mahoganyLight', 'mahogany', 0xffe6cf), pine: () => Q('pine', 'pine'), parquet: () => P('parquet', 'parquet', 0xffffff, { envMapIntensity: .8 }), floorOld: () => P('floorOld', 'floorOld'),
  brick: () => Q('brick', 'brick'), concrete: () => Q('concrete', 'concrete'), concreteDark: () => Q('concreteDark', 'concrete', 0x8d9296), plaster: () => Q('plaster', 'plaster'), plasterWarm: () => Q('plasterWarm', 'plaster', 0xe8d9bd), plasterDark: () => Q('plasterDark', 'plaster', 0x8d7a62),
  wallpaper: () => Q('wallpaper', 'wallpaper'), marble: () => P('marble', 'marble', 0xffffff, { envMapIntensity: 1.1 }), limestone: () => Q('limestone', 'limestone'), ceiling: () => Q('ceiling', 'ceiling'),
  carpet: () => Q('carpet', 'carpet'), paper: () => Q('paper', 'paper', 0xffffff, { side: T.DoubleSide }),
  brass: () => P('brass', 'metal', 0xe0a94a, { metalness: 1, roughness: .62, envMapIntensity: 1.5 }), gold: () => P('gold', 'metal', 0xffc757, { metalness: 1, roughness: .45, envMapIntensity: 1.9 }), steel: () => P('steel', 'metal', 0xa9b3b8, { metalness: .9, roughness: .9 }), iron: () => P('iron', 'metal', 0x4a4d50, { metalness: .85, roughness: 1.3 }), chrome: () => std('chrome', { color: 0xdfe6ea, metalness: 1, roughness: .16 }),
  leather: (c = 0x6b2a22) => P('leather' + c, 'leather', c), fabric: (c = 0x7c2b28) => Q('fabric' + c, 'fabric', c), paint: (c = 0x8a9499) => P('paint' + c, 'painted', c), plain: (c = 0x222222, r = .6, m = 0) => std(`plain${c}_${r}_${m}`, { color: c, roughness: r, metalness: m }),
  glass: () => mats.glass ||= new T.MeshPhysicalMaterial({ color: 0xcfe6ee, roughness: .06, metalness: 0, transparent: true, opacity: .07, envMapIntensity: 1, depthWrite: false }),
  emit: (c = 0xffd890, i = 2) => std(`emit${c}_${i}`, { color: 0x000000, emissive: c, emissiveIntensity: i }),
  dark: () => mats.dark ||= new T.MeshBasicMaterial({ color: 0x040302 })
};

// ---------- גאומטריה ----------
/** מיפוי UV לפי מידות אמיתיות: סיבי העץ רצים לאורך הציר הארוך. */
export function worldUV(g, tile = 1, axis) {
  g.computeBoundingBox(); const s = g.boundingBox.getSize(new T.Vector3()), L = axis ?? (s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2), p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), off = (s.x * 7.3 + s.y * 3.1 + s.z * 5.7) % 1;
  for (let i = 0; i < p.count; i++) {
    const c = [p.getX(i), p.getY(i), p.getZ(i)], a = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], d = a[0] > a[1] && a[0] > a[2] ? 0 : a[1] > a[2] ? 1 : 2; let [q, r] = [0, 1, 2].filter(k => k !== d); if (q === L) [q, r] = [r, q]; if (d === 2 && L === 1 || d !== L && r !== L) { /* סדר טבעי */ }
    uv[i * 2] = c[q] / tile + off; uv[i * 2 + 1] = c[r] / tile + off * .37;
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g;
}
const gcache = new Map(); const geo = (k, f) => { if (!gcache.has(k)) gcache.set(k, f()); return gcache.get(k); };
export const boxGeo = (w, h, d, r = 0, tile = 1, ax) => geo(`b${w},${h},${d},${r},${tile},${ax}`, () => worldUV(r > 0 && Math.min(w, h, d) > r * 2.2 ? new T.RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), tile, ax));

/** עטיפת קבוצה עם פונקציות הוספה קצרות. */
export function K(group) {
  const put = (m, x = 0, y = 0, z = 0, o = {}) => { m.position.set(x, y, z); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); m.castShadow = o.cast !== false; m.receiveShadow = o.recv !== false; group.add(m); return m; };
  const mesh = (g, m, x, y, z, o) => put(new T.Mesh(g, m), x, y, z, o);
  return {
    group, put, mesh,
    box: (w, h, d, m, x, y, z, o = {}) => mesh(boxGeo(+w.toFixed(4), +h.toFixed(4), +d.toFixed(4), o.r ?? .008, o.tile ?? 1, o.ax), m, x, y, z, o),
    cyl: (a, b, h, m, x, y, z, o = {}) => mesh(geo(`c${a},${b},${h},${o.seg || 24},${!!o.open}`, () => new T.CylinderGeometry(a, b, h, o.seg || 24, 1, !!o.open)), m, x, y, z, o),
    sph: (r, m, x, y, z, o = {}) => mesh(geo(`s${r},${o.seg || 20}`, () => new T.SphereGeometry(r, o.seg || 20, Math.ceil((o.seg || 20) * .7))), m, x, y, z, o),
    tor: (R, r, m, x, y, z, o = {}) => mesh(geo(`t${R},${r},${o.arc || 0}`, () => new T.TorusGeometry(R, r, 10, 36, o.arc || PI * 2)), m, x, y, z, o),
    lathe: (pts, m, x, y, z, o = {}) => mesh(geo('l' + pts.join(), () => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), o.seg || 28)), m, x, y, z, o),
    plane: (w, h, m, x, y, z, o = {}) => mesh(geo(`p${w},${h}`, () => new T.PlaneGeometry(w, h)), m, x, y, z, { cast: false, ...o }),
    tube: (pts, r, m, o = {}) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), o.seg || 24, r, 8), m, 0, 0, 0, o),
    sub: (x = 0, y = 0, z = 0, ry = 0) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; group.add(g); return K(g); }
  };
}
/** גבולות ההארה של משטחי טקסט: תמיד קריאים, אף פעם לא נשרפים ולא זוהרים. */
export const TEXT = { lo: { value: .45 }, hi: { value: .78 } };
/** חומר לכל משטח שיש עליו כיתוב. מגיב לאור, אבל רק בתוך הגבולות של TEXT. */
export function textMat(map, o = {}) {
  const m = new T.MeshLambertMaterial({ map, ...o });
  m.onBeforeCompile = s => { s.uniforms.tLo = TEXT.lo; s.uniforms.tHi = TEXT.hi; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float tLo, tHi;\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight = diffuseColor.rgb * clamp(dot(outgoingLight, vec3(.3333)) / max(dot(diffuseColor.rgb, vec3(.3333)), .015), tLo, tHi);\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'text'; return m;
}
/** לוחית עם טקסט עברי (חזית לכיוון z+). */
export function label(text, w, h, { size = 80, bg = '#2b1a0c', fg = '#f3d58d', font = SERIF, border, weight = 700, px: pxi, pad = .9, paper } = {}) {
  const px = pxi ? pxi * 1.4 | 0 : 768;
  const H = Math.max(16, Math.round(px * h / w)), K = px / (pxi || 512), t = canvasTex(px, H, (x, W) => { if (paper) paperBg(x, W, H, paper); else { x.fillStyle = bg; x.fillRect(0, 0, W, H); } if (border) { x.strokeStyle = border; x.lineWidth = px * .014; x.strokeRect(px * .02, px * .02, W - px * .04, H - px * .04); } fitText(x, text, W / 2, H / 2 + size * K * .03, W * pad, H * .92, size * K, { font, weight, color: fg }); });
  return textMat(t);
}

/** איחוד כל הרשתות הסטטיות בקבוצה לפי חומר – מפחית מאות קריאות ציור. */
export function bake(root, skip = new Set()) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), by = new Map(), del = [];
  (function walk(o) { if (o !== root && (skip.has(o) || o.userData.dyn || o.isInstancedMesh || o.isLight)) return; if (o.isMesh && o.visible && !Array.isArray(o.material) && !o.userData.keep) { const k = `${o.material.uuid}|${o.castShadow}|${o.receiveShadow}`; let l = by.get(k); if (!l) by.set(k, l = []); l.push(o); del.push(o); } [...o.children].forEach(walk); })(root);
  for (const list of by.values()) { if (list.length < 2) continue; const gs = list.map(o => { let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n); g.morphAttributes = {}; return g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)); }); const m = new T.Mesh(T.mergeGeometries(gs), list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.userData.keep = true; list.forEach(o => o.removeFromParent()); root.add(m); }
}

// ---------- ספרים ----------
const COL = ['#5e1f1a', '#6f3322', '#1f3540', '#254031', '#4a3519', '#31233f', '#7a5a28', '#3e1722', '#27405a', '#5d4022', '#46261a', '#173038'];
const spineMat = i => mats['spine' + i] ||= new T.MeshLambertMaterial({ map: canvasTex(128, 512, x => {
  const r = rng(i + 3); x.fillStyle = COL[i]; x.fillRect(0, 0, 128, 512); for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(${r() > .5 ? '255,230,190' : '0,0,0'},${r() * .09})`; x.fillRect(r() * 128, r() * 512, 1 + r() * 5, 1 + r() * 20); }
  const g = '#c99c49'; x.fillStyle = g; for (const y of [26, 34, 478, 486]) x.fillRect(6, y, 116, 4); for (let b = 1; b < 5; b++) { const y = 40 + b * 88; x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, y + 6, 128, 6); x.fillStyle = 'rgba(255,240,200,.16)'; x.fillRect(0, y - 4, 128, 6); if (i % 3) { x.fillStyle = g; x.fillRect(10, y, 108, 2.5); } }
  if (i % 4 !== 3) { x.fillStyle = i % 2 ? '#7a1c16' : '#16120e'; x.fillRect(12, 144, 104, 62); x.strokeStyle = g; x.lineWidth = 3; x.strokeRect(15, 147, 98, 56); } x.fillStyle = '#e3bd6c'; x.font = `700 30px ${SERIF}`; x.fillText(['תורה', 'שו״ת', 'תניא', 'זוהר', 'משנה', 'סידור', 'הגדה', 'תהלים', 'רמב״ם', 'מדרש', 'שיחות', 'טור'][i], 64, 176); x.font = `700 24px ${SERIF}`; if (i % 3 === 0) x.fillText(['א', 'ב', 'ג', 'ד'][i / 3], 64, 350);
}) });
const coverMat = i => mats['cover' + i] ||= new T.MeshLambertMaterial({ color: COL[i], side: T.DoubleSide });
const pagesMat = () => mats.pages ||= new T.MeshLambertMaterial({ side: T.DoubleSide, map: canvasTex(64, 64, x => { x.fillStyle = '#d9c79c'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 64; i += 2) { x.fillStyle = `rgba(90,60,20,${.1 + (i * 7 % 5) * .05})`; x.fillRect(i, 0, 1, 64); } }) });
/** גאומטריית ספר ביחידות: שדרה מעוגלת ב-z+, דפים שקועים. קבוצות: שדרה, כריכה, דפים. */
const bookGeo = () => geo('book', () => {
  const pos = [], uv = [], idx = [], grp = [], quad = (a, b, c, d, t = [[0, 0], [1, 0], [1, 1], [0, 1]]) => { const n = pos.length / 3; [a, b, c, d].forEach((p, i) => { pos.push(...p); uv.push(...t[i]); }); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const g = new T.BufferGeometry(), S = 5, prof = i => { const t = i / S; return [t - .5, .5 - .07 + Math.sin(t * PI) * .07]; };
  for (let i = 0; i < S; i++) { const [x0, z0] = prof(i), [x1, z1] = prof(i + 1); quad([x0, 0, z0], [x1, 0, z1], [x1, 1, z1], [x0, 1, z0], [[i / S, 0], [(i + 1) / S, 0], [(i + 1) / S, 1], [i / S, 1]]); } grp.push([0, idx.length, 0]); let s = idx.length;
  quad([.5, 0, .43], [.5, 0, -.5], [.5, 1, -.5], [.5, 1, .43]); quad([-.5, 0, -.5], [-.5, 0, .43], [-.5, 1, .43], [-.5, 1, -.5]);
  for (const x of [-.5, .4]) { quad([x, 1, .44], [x + .1, 1, .44], [x + .1, 1, -.5], [x, 1, -.5]); quad([x + .1, 0, -.5], [x, 0, -.5], [x, 1, -.5], [x + .1, 1, -.5]); } quad([-.5, 1, .49], [.5, 1, .49], [.5, 1, .4], [-.5, 1, .4]); grp.push([s, idx.length - s, 1]); s = idx.length;
  quad([-.4, .975, .41], [.4, .975, .41], [.4, .975, -.47], [-.4, .975, -.47]); quad([.4, 0, -.47], [-.4, 0, -.47], [-.4, .975, -.47], [.4, .975, -.47]); grp.push([s, idx.length - s, 2]);
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); { const n = g.attributes.normal; for (let i = 0; i < S * 4; i++) { const x = pos[i * 3] * 1.5, l = Math.hypot(x, 1); n.setXYZ(i, x / l, 0, 1 / l); } } grp.forEach(a => g.addGroup(...a)); return g;
});
export class Books {
  constructor() { this.l = Array.from({ length: 12 }, () => []); }
  /** שורת ספרים: x0..x1 לאורך המדף, y גובה המדף, z חזית. m מטריצת המדף. */
  row(m, x0, x1, y, z, depth, maxH, seed, { gaps = [], density = 1 } = {}) {
    const r = rng(seed), q = new T.Quaternion(), e = new T.Euler(); let x = x0 + .004, type = r() * 12 | 0, run = 0;
    while (x < x1 - .02) {
      if (gaps.some(([a, b]) => x > a && x < b)) { x += .03; continue; }
      if (r() > density) { x += .04 + r() * .12; continue; }
      if (run-- <= 0) { type = r() * 12 | 0; run = r() < .4 ? 3 + r() * 6 | 0 : 0; }
      const t = Math.min(.018 + r() * .034, x1 - x), h = maxH * (run > 0 ? .86 : .68 + r() * .27), d = depth * (.8 + r() * .18);
      if (r() < .025 && x + .24 < x1) { let yy = y; for (let i = 0; i < 4; i++) { const th = .022 + r() * .02; this.add(m, r() * 12 | 0, x + .115, yy + th / 2, z - .1, th, .2, .16, 0, r() * .2 - .1, PI / 2); yy += th; } x += .25; continue; }
      const lean = r() < .05 ? .16 : 0; this.add(m, type, x + t / 2 + (lean ? .03 : 0), y, z - d / 2 - r() * .012, t, h, d, 0, 0, lean); x += t + (lean ? .065 : .0012);
    }
  }
  add(m, type, x, y, z, t, h, d, rx = 0, ry = 0, rz = 0) { const a = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(t, h, d)); if (rz > 1) a.multiply(new T.Matrix4().makeTranslation(0, -.5, 0)); this.l[type].push(m ? a.premultiply(m) : a); }
  build(parent) { let n = 0; this.l.forEach((l, i) => { if (!l.length) return; const im = new T.InstancedMesh(bookGeo(), [spineMat(i), coverMat(i), pagesMat()], l.length); l.forEach((m, k) => im.setMatrixAt(k, m)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); parent.add(im); n += l.length; }); this.l = this.l.map(() => []); return n; }
}
/** ספר בודד גדול לחידות, עם כיתוב על השדרה. */
export function bigBook(text, i, w, h, d, sub) {
  const t = canvasTex(512, Math.round(512 * h / w), (x, W2, H2) => { x.scale(2, 2); const W = W2 / 2, H = H2 / 2; x.fillStyle = COL[i % 12]; x.fillRect(0, 0, W, H); const r = rng(i + 9); for (let k = 0; k < 1500; k++) { x.fillStyle = `rgba(${r() > .5 ? '255,230,190' : '0,0,0'},${r() * .08})`; x.fillRect(r() * W, r() * H, 1 + r() * 6, 1 + r() * 20); } x.fillStyle = '#d0a24e'; for (const y of [18, 26, 92, 100, H - 26, H - 18]) x.fillRect(8, y, W - 16, 4); fitText(x, sub || '✦', W / 2, 60, W - 26, 56, 44, { font: DISP, weight: 400, color: '#ffd987' }); fitText(x, text, W / 2, (H + 80) / 2, W - 22, H - 150, 50, { weight: 700, color: '#fff0cc', lh: 1.14 }); });
  const m = new T.Mesh(bookGeo(), [textMat(t), coverMat(i % 12), pagesMat()]); m.scale.set(w, h, d); m.castShadow = m.receiveShadow = true; return m;
}

// ---------- רהיטים ----------
/** ארון ספרים. מחזיר קבוצה; הספרים נוספים ל-books אם ניתן. */
export function bookcase(parent, w, h, d, rows, { x = 0, y = 0, z = 0, ry = 0, mat = M.walnut(), seed = 1, books, empty, gaps, back = true, density } = {}) {
  const k = parent.sub(x, y, z, ry), t = .035, base = .14, top = .12, rh = (h - base - top) / rows;
  k.box(t, h, d, mat, -w / 2 + t / 2, h / 2, 0); k.box(t, h, d, mat, w / 2 - t / 2, h / 2, 0); if (back) k.box(w - .01, h - .02, .015, M.walnutDark(), 0, h / 2, -d / 2 + .01, { r: 0 });
  k.box(w + .06, .05, d + .05, mat, 0, h - .025, .01); k.box(w + .03, .05, d + .025, mat, 0, h - .075, .005); k.box(w + .02, base, d + .02, mat, 0, base / 2, .005); k.box(w + .04, .025, d + .035, mat, 0, base, .008);
  for (const s of [-1, 1]) { k.box(.055, h - base - top, .018, mat, s * (w / 2 - .0275), (h + base - top) / 2, d / 2 + .009); for (const e of [-.012, .012]) k.box(.006, h - base - top - .12, .006, M.walnutLight(), s * (w / 2 - .0275) + e, (h + base - top) / 2, d / 2 + .02, { r: 0, cast: false }); }
  k.group.updateWorldMatrix(true, true);
  for (let i = 0; i < rows; i++) { const sy = base + rh * i; if (i) k.box(w - 2 * t, .024, d - .03, mat, 0, sy + .012, 0); k.box(w - 2 * t, .03, .012, mat, 0, sy + .012, d / 2 - .01); if (!empty && books) books.row(books.local ? null : k.group.matrixWorld, -w / 2 + t + .03, w / 2 - t - .03, sy + .026, d / 2 - .04, d - .09, rh - .05, seed * 97 + i * 13, { gaps: gaps?.[i], density }); }
  return k;
}
export function table(parent, w, h, d, { x = 0, z = 0, ry = 0, mat = M.walnut(), legs = .07, apron = .1, inset = .05, top = .04 } = {}) {
  const k = parent.sub(x, 0, z, ry); k.box(w, top, d, mat, 0, h - top / 2, 0, { r: .012 }); k.box(w - .12, apron, d - .12, mat, 0, h - top - apron / 2, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { k.box(legs, h - top, legs, mat, a * (w / 2 - inset - legs / 2), (h - top) / 2, b * (d / 2 - inset - legs / 2)); k.box(legs + .02, .05, legs + .02, mat, a * (w / 2 - inset - legs / 2), .025, b * (d / 2 - inset - legs / 2)); } return k;
}
export function deskLamp(parent, x, y, z, ry = 0, color = 0x1f6b48) {
  const k = parent.sub(x, y, z, ry); k.lathe([[0, 0], [.1, 0], [.1, .012], [.07, .025], [.02, .035], [.014, .05]], M.brass(), 0, 0, 0); k.cyl(.009, .009, .3, M.brass(), 0, .18, 0); k.box(.32, .012, .012, M.brass(), 0, .33, 0);
  const g = new T.CylinderGeometry(.075, .075, .34, 24, 1, true, PI * .5, PI); g.rotateZ(PI / 2); const m = k.mesh(g, mats['shade' + color] ||= new T.MeshStandardMaterial({ color, roughness: .12, side: T.DoubleSide, emissive: color, emissiveIntensity: .3 }), 0, .33, 0, { cast: false }); m.rotation.x = -PI / 2 + PI / 2; k.cyl(.02, .02, .26, M.emit(0xffd79a, 2), 0, .335, 0, { rz: PI / 2, cast: false }); return k;
}
export function chair(parent, x, z, ry, mat = M.walnut(), seat = M.leather(0x5a1f1c)) {
  const k = parent.sub(x, 0, z, ry); for (const a of [-1, 1]) { k.box(.04, .44, .04, mat, a * .2, .22, .2); k.box(.04, 1.02, .04, mat, a * .2, .51, -.2, { rx: .04 }); } k.box(.46, .04, .46, mat, 0, .45, 0); k.box(.42, .05, .42, seat, 0, .49, 0, { r: .02 }); k.box(.4, .1, .025, mat, 0, .97, -.225); k.box(.36, .34, .03, seat, 0, .74, -.21, { r: .012 }); return k;
}
/** דלת על ציר. מחזירה {frame, leaf(s)}; פתיחה דרך set(0..1). */
export function door(parent, w, h, { x = 0, z = 0, ry = 0, mat = M.walnut(), frame = M.walnutDark(), style = 'panel', double = false, glow = 0xffd9a0 } = {}) {
  const k = parent.sub(x, 0, z, ry), t = .06; for (const s of [-1, 1]) { k.box(.14, h + .14, .26, frame, s * (w / 2 + .07), (h + .14) / 2, 0); k.box(.17, .22, .29, frame, s * (w / 2 + .07), .11, 0); } k.box(w + .4, .16, .28, frame, 0, h + .08, 0); k.box(w + .5, .06, .34, frame, 0, h + .19, 0);
  const corr = k.sub(0, 0, -1.9); corr.box(w + .3, .02, 3.4, M.floorOld(), 0, -.01, 0); corr.plane(w + .3, h + .2, new T.MeshBasicMaterial({ color: glow, toneMapped: false }), 0, h / 2, -1.5); for (const s of [-1, 1]) corr.box(.05, h + .2, 3.4, M.plasterWarm(), s * (w / 2 + .15), h / 2, 0); corr.box(w + .3, .05, 3.4, M.plasterWarm(), 0, h + .1, 0); corr.group.visible = false; corr.group.userData.dyn = true;
  const leaves = []; const n = double ? 2 : 1, lw = w / n;
  for (let i = 0; i < n; i++) {
    const side = n === 1 || i ? 1 : -1, piv = k.sub(side * w / 2, 0, .02); piv.group.userData.dyn = true; const l = piv.sub(-side * lw / 2, 0, 0); l.box(lw - .012, h - .012, t, mat, 0, h / 2, 0, { r: .006 });
    for (const f of [-1, 1]) { const zf = f * (t / 2 + .006);
      if (style === 'panel') for (const [py, ph] of [[.2, .26], [.6, .44], [.895, .1]]) { l.box(lw * .74, h * ph, .012, mat, 0, h * py, zf, { r: .004 }); l.box(lw * .6, h * ph - .13, .022, mat, 0, h * py, zf, { r: .01 }); }
      if (style === 'steel') { for (const yy of [.15, .5, .85]) l.box(lw - .06, .09, .02, M.iron(), 0, h * yy, zf); for (let a = 0; a < 7; a++) for (const s of [-1, 1]) l.sph(.016, M.steel(), s * (lw / 2 - .06), .15 + a * (h - .3) / 6, zf, { seg: 8 }); }
      if (style === 'plank') { for (let a = 1; a < 6; a++) l.box(.008, h - .05, .006, M.dark(), -lw / 2 + a * lw / 6, h / 2, zf, { r: 0, cast: false }); for (const yy of [.18, .5, .82]) { l.box(lw - .05, .08, .022, M.iron(), 0, h * yy, zf + f * .006); for (let a = 0; a < 5; a++) l.sph(.013, M.steel(), -lw * .4 + a * lw * .2, h * yy, zf + f * .01, { seg: 8 }); } } }
    if (style === 'steel') { l.tor(.16, .016, M.chrome(), 0, h * .55, .085); for (let a = 0; a < 3; a++) l.cyl(.01, .01, .32, M.chrome(), 0, h * .55, .085, { rz: a * PI / 3 }); l.cyl(.03, .04, .09, M.steel(), 0, h * .55, .05, { rx: PI / 2 }); } else { l.lathe([[0, 0], [.03, .004], [.03, .012], [.012, .02], [.014, .04], [.034, .055], [.034, .075], [0, .09]], M.brass(), -side * (lw / 2 - .09), h * .46, t / 2, { rx: PI / 2 }); l.box(.05, .19, .008, M.brass(), -side * (lw / 2 - .09), h * .44, t / 2 + .006); }
    bake(piv.group); leaves.push([piv.group, side]);
  }
  return { k, leaves, corr, set: v => { leaves.forEach(([g, s]) => g.rotation.y = s * v * 1.75); corr.group.visible = v > .01; } };
}
export function crate(parent, w, h, d, { x = 0, y = 0, z = 0, ry = 0, lid = true } = {}) {
  const k = parent.sub(x, y, z, ry), m = M.pine(), n = 4, sh = h / n; for (let i = 0; i < n; i++) { const yy = sh * (i + .5); k.box(w, sh - .008, .02, m, 0, yy, d / 2); k.box(w, sh - .008, .02, m, 0, yy, -d / 2); k.box(.02, sh - .008, d, m, w / 2, yy, 0); k.box(.02, sh - .008, d, m, -w / 2, yy, 0); } for (const a of [-1, 1]) for (const b of [-1, 1]) { k.box(.07, h, .025, M.oakDark(), a * (w / 2 - .035), h / 2, b * (d / 2 + .02)); for (const yy of [.1, .9]) k.sph(.007, M.iron(), a * (w / 2 - .035), h * yy, b * (d / 2 + .034), { seg: 6 }); } k.box(w - .02, .02, d - .02, m, 0, .01, 0); if (lid) k.box(w + .02, .022, d + .02, m, 0, h + .01, 0); return k;
}
export function paperSheet(k, w, h, x, y, z, o = {}, seed = 1) { // דף עם שורות כתב
  const m = mats['sheet' + seed] ||= Object.assign(textMat(canvasTex(256, 340, (x, W, H) => { paperBg(x, W, H); const r = rng(seed); x.fillStyle = '#4a3820'; x.fillRect(60, 26, 136, 9); for (let i = 0; i < 13; i++) x.fillRect(W - 26 - (r() > .8 ? 110 : 200), 54 + i * 20, r() > .8 ? 110 : 200, 5); })), { side: T.DoubleSide });
  return k.plane(w, h, m, x, y, z, { cast: true, ...o });
}
export function rope(k, pts, r, c = 0x9c1f1c) { return k.tube(pts, r, M.plain(c, .8), { seg: 16 }); }

// ---------- חפצי המלאי, כמודלים ----------
const keyModel = (k, m) => { k.tor(.03, .007, m, 0, .05, 0); k.cyl(.0055, .0055, .11, m, 0, -.035, 0); k.box(.03, .009, .007, m, .015, -.07, 0, { r: 0 }); k.box(.022, .009, .007, m, .012, -.085, 0, { r: 0 }); k.cyl(.009, .009, .012, m, 0, .014, 0); };
const letterTile = (k, t) => { k.box(.12, .14, .028, M.gold(), 0, 0, 0, { r: .01 }); k.plane(.095, .115, label(t, .095, .115, { size: 330, font: DISP, weight: 400, bg: '#2c1705', fg: '#ffd56c', px: 384, emissive: .5 }), 0, 0, .0146); };
const sealModel = (k, t) => { k.cyl(.055, .06, .018, M.plain(0x9b1c1e, .35), 0, .02, 0, { rx: PI / 2 }); k.cyl(.04, .04, .004, label(t, 1, 1, { size: 300, bg: '#8e181b', fg: '#ffd9a8', font: DISP, px: 400 }), 0, .02, .011, { rx: PI / 2, ry: 0 }); for (const s of [-1, 1]) k.box(.026, .09, .004, M.fabric(0x9b1c1e), s * .018, -.065, -.002, { rz: s * .25, r: 0 }); };
export const ITEMS = {
  cards: k => [-.012, 0, .012].forEach((z, i) => { k.box(.12, .08, .003, M.paper(), i * .006, i * .006, z, { rz: i * .14 - .14, r: 0 }); k.box(.12, .012, .0035, M.plain(0xa33a2d), i * .006, .034 + i * .006, z, { rz: i * .14 - .14, r: 0 }); }),
  lens: k => { k.tor(.05, .007, M.brass(), 0, .045, 0); k.cyl(.048, .048, .005, M.glass(), 0, .045, 0, { rx: PI / 2, cast: false }); k.cyl(.009, .012, .1, M.mahogany(), 0, -.06, 0); k.cyl(.01, .01, .014, M.brass(), 0, -.012, 0); },
  brassKey: k => keyModel(k, M.brass()), doorKey: k => keyModel(k, M.iron()), lockerKey: k => { keyModel(k, M.chrome()); k.box(.034, .05, .003, label('5', .034, .05, { size: 300, bg: '#b8231d', fg: '#fff' }), -.03, .03, .006); }, fileKey: k => { keyModel(k, M.brass()); k.box(.05, .03, .003, label('תכתובת', .05, .03, { size: 130, paper: '#e9d8a8', fg: '#321' }), -.04, .02, .006); },
  torchEmpty: k => { k.cyl(.02, .02, .13, M.paint(0xb0342a), 0, -.02, 0); k.cyl(.034, .021, .045, M.steel(), 0, .065, 0); k.cyl(.03, .03, .004, M.glass(), 0, .089, 0); k.box(.01, .026, .008, M.plain(0x111111), 0, .01, .02); },
  torch: k => { ITEMS.torchEmpty(k); k.cyl(.028, .028, .005, M.emit(0xfff0c0, 5), 0, .09, 0, { cast: false }); },
  battery: k => { k.cyl(.022, .022, .085, M.plain(0x1c1c20, .35), 0, 0, 0); k.cyl(.0222, .0222, .028, M.brass(), 0, .03, 0); k.cyl(.008, .008, .008, M.chrome(), 0, .047, 0); },
  fuse: k => { k.cyl(.012, .012, .05, M.glass(), 0, 0, 0, { rz: PI / 2 }); for (const s of [-1, 1]) k.cyl(.0135, .0135, .018, M.brass(), s * .03, 0, 0, { rz: PI / 2 }); k.cyl(.0015, .0015, .05, M.chrome(), 0, 0, 0, { rz: PI / 2 }); },
  tape: k => { k.box(.187, .103, .025, M.plain(0x17171b, .5), 0, 0, 0, { r: .004 }); k.plane(.13, .032, label('מצלמה · אביב תשמ״ה', .13, .032, { size: 48, paper: '#efe4c0', fg: '#222' }), 0, .024, .0131); for (const s of [-1, 1]) { k.cyl(.02, .02, .002, M.plain(0xd8d2c2), s * .042, -.018, .0128, { rx: PI / 2 }); k.cyl(.008, .008, .003, M.plain(0x17171b), s * .042, -.018, .0132, { rx: PI / 2 }); } },
  clips: k => [0, 1, 2].forEach(i => paperSheet(k, .09, .07, (i - 1) * .03, (i % 2) * .03 - .015, i * .004, { rz: i * .5 - .5 }, 40 + i)),
  matches: k => { k.box(.06, .038, .016, M.plain(0xa5352b), 0, 0, 0, { r: .002 }); k.box(.061, .01, .0165, M.plain(0x3a2a20, 1), 0, -.014, 0, { r: 0 }); k.plane(.05, .018, label('גפרורים', .05, .018, { size: 90, bg: '#eacb7a', fg: '#5a1410' }), 0, .007, .0083); },
  blankLetter: k => k.plane(.15, .2, M.paper(), 0, 0, 0, { rz: .08 }),
  seal1: k => sealModel(k, 'א'), seal2: k => sealModel(k, 'ב'), seal3: k => sealModel(k, 'ג'),
  gavel: k => { k.cyl(.032, .032, .1, M.mahogany(), 0, .07, 0, { rz: PI / 2 }); for (const s of [-1, 1]) k.cyl(.0335, .0335, .01, M.brass(), s * .03, .07, 0, { rz: PI / 2 }); k.cyl(.009, .012, .2, M.mahogany(), 0, -.05, 0); },
  books: k => { const b = new Books(); for (let i = 0; i < 5; i++) b.add(null, [0, 2, 3, 6, 8][i], 0, -.08 + i * .036, 0, .035, .2 - i * .008, .15, 0, i * .1 - .2, PI / 2); b.build(k.group); },
  L1: k => letterTile(k, 'ד'), L2: k => letterTile(k, 'י'), L3: k => letterTile(k, 'ד'), L4: k => letterTile(k, 'ן'), L5: k => letterTile(k, 'נ'), L6: k => letterTile(k, 'צ'), L7: k => letterTile(k, 'ח')
};
export const itemModel = id => { const g = new T.Group(); ITEMS[id](K(g)); return g; };
export { PI, SERIF, DISP };
