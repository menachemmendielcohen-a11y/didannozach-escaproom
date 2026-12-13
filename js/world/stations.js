// מתקני החידות: מנגנונים תלת־ממדיים שעומדים בתוך החדר ומופעלים ישירות.
// כל מתקן בנוי במישור XY מקומי ופונה ל-z+. open(ctx) מפעיל אותו; ctx: val, save, ok, bad, sfx
import { check, pressLamp } from '../puzzles/validate.js';
import { K, M, label, textMat, bigBook, bake, itemModel, rope, PI, SERIF, DISP } from './kit.js';
import { canvasTex, fitText, paperBg } from './textures.js';
import { to, tween } from './anim.js';
const T = window.THREE;

class Station {
  constructor(def, w, h, view = {}) { this.def = def; this.w = w; this.h = h; this.view = { x: 0, y: 0, ox: 0, oy: 0, ...view }; this.group = new T.Group(); this.group.userData.dyn = true; this.k = K(this.group); this.acts = []; this.ctx = null; }
  act(obj, lab, fn) { this.acts.push({ obj, label: lab, fn }); return obj; }
  button(text, x, y, fn, w = .26, z = 0) { const b = this.k.sub(x, y, z); b.box(w, .06, .022, M.brass(), 0, 0, 0, { r: .006 }); b.plane(w - .02, .044, label(text, w - .02, .044, { size: 74, bg: '#2c1805', fg: '#ffe9b0' }), 0, 0, .0116); return this.act(b.group, text, () => { to(b.group, { z: z - .012 }, .08, () => to(b.group, { z }, .12)); this.ctx.sfx('click'); fn(); }); }
  judge(v) { check(this.def, v) ? this.win(v) : this.ctx.bad(); }
  win(v) { this.ctx.ok(); this.onWin?.(v); }
  open(ctx) { this.ctx = ctx; this.load(ctx.val); }
  close() { this.ctx = null; }
  load() { }
}

const S = {};

// ---- מיון כרטיסים למגשים ----
S.sort = d => {
  const s = new Station(d, 1.16, .9, { oy: -.26, y: -.01 }), bins = {}; let v = {}, sel = null;
  d.bins.forEach((b, i) => { const x = i ? -.31 : .31, t = s.k.sub(x, -.14, 0); t.box(.56, .5, .02, M.walnut(), 0, 0, .01); t.box(.52, .46, .004, M.fabric(0x2f5a44), 0, 0, .022, { r: 0 }); for (const a of [-1, 1]) { t.box(.02, .5, .05, M.walnutLight(), a * .27, 0, .035); t.box(.56, .02, .05, M.walnutLight(), 0, a * .24, .035); } t.plane(.5, .062, label(b.name, .5, .062, { size: 50, bg: '#2c1805', fg: '#ffe9b0', border: '#c99c49' }), 0, .185, .0265); bins[b.id] = x; s.act(t.group, 'מגש: ' + b.name, () => put(b.id)); });
  const cards = d.cards.map((c, i) => { const g = s.k.sub(), m = label(c.text, .246, .106, { size: 74, paper: '#f3e4ba', fg: '#1c1006', weight: 700, pad: .94 }); g.box(.248, .115, .005, M.paper(), 0, 0, 0, { r: 0 }); g.box(.248, .008, .0055, M.plain(0x8f2f24), 0, .0535, .0003, { r: 0 }); g.plane(.246, .106, m, 0, -.0045, .0029); g.group.userData = { id: c.id, i }; s.act(g.group, 'כרטיס קטלוג', () => { s.ctx.sfx('paper'); if (sel === c.id) { sel = null; delete v[c.id]; s.ctx.save({ ...v }); } else sel = c.id; lay(); }); return g.group; });
  const put = b => { if (!sel) return; v[sel] = b; sel = null; s.ctx.save({ ...v }); s.ctx.sfx('click'); lay(); };
  const lay = (now) => { const n = {}; cards.forEach(g => { const { id, i } = g.userData, b = v[id]; let x, y; if (b) { const k = n[b] = (n[b] || 0) + 1; x = bins[b] + (k % 2 ? .128 : -.128); y = -.052 - .12 * Math.floor((k - 1) / 2); } else { x = .27 * (1 - i % 3); y = .4 - Math.floor(i / 3) * .13; } const z = sel === id ? .08 : b ? .03 : .012; now ? g.position.set(x, y, z) : to(g, { x, y, z, rz: sel === id ? .05 : 0 }, .3); }); };
  s.button('בדוק את המיון', 0, -.455, () => Object.keys(v).length < d.cards.length ? s.ctx.bad('עדיין נותרו כרטיסים מחוץ למגשים.') : s.judge(v), .36, .02);
  s.load = x => { v = { ...x }; sel = null; lay(true); }; s.solve = () => { v = Object.fromEntries(d.cards.map(c => [c.id, c.bin])); lay(true); }; lay(true); return s;
};

// ---- סידור כרכים על מדף ----
S.order = (d, o = {}) => {
  const n = d.items.length, gap = .175, s = new Station(d, n * gap + .12, d.clues ? .92 : .66, { y: d.clues ? .34 : .2, oy: .06 }); let v = [...d.start], sel = null, won = false;
  const X = i => ((n - 1) / 2 - i) * gap, vols = {};
  const make = (it, i, rev) => { if (o.folder) { const g = K(new T.Group()), c = [0xa8482f, 0xb98a3e, 0x3f7060, 0x9a7430, 0x3d5780, 0x80405a][i % 6]; g.box(.15, .34, .24, M.paint(c), 0, .17, 0, { r: .006 }); g.box(.152, .012, .242, M.brass(), 0, .3, 0, { r: .002 }); g.plane(.136, .25, label(it.text, .136, .25, { size: 72, paper: '#f3e7c2', fg: '#241608', px: 300 }), 0, .155, .1212); if (rev) g.plane(.136, .05, label(rev, .136, .05, { size: 74, bg: '#5a1d14', fg: '#ffe2a0' }), 0, .312, .1225); g.group.userData.dyn = true; return g.group; } return bigBook(it.text, +it.id * 5 % 12, .155, .4, .25, rev); };
  d.items.forEach((it, i) => { const g = new T.Group(); g.add(make(it, i)); s.group.add(g); vols[it.id] = g; s.act(g, it.text, () => { if (won) return; const p = v.indexOf(it.id); if (sel === null) { sel = p; s.ctx.sfx('click'); lay(); } else { const q = sel; sel = null; if (q !== p) { [v[q], v[p]] = [v[p], v[q]]; s.ctx.save([...v]); s.ctx.sfx('wheel'); } lay(); } }); });
  const lay = now => v.forEach((id, i) => { const g = vols[id], z = sel === i ? .09 : 0, y = sel === i ? .02 : 0; now ? g.position.set(X(i), y, z) : to(g, { x: X(i), y, z }, .35); });
  const reveal = () => d.items.forEach((it, i) => { if (it.reveal) { vols[it.id].clear(); vols[it.id].add(make(it, i, it.reveal)); } });
  if (d.clues) { const p = s.k.sub(0, .62, -.02); p.box(.74, .34, .012, M.walnut(), 0, 0, 0); p.plane(.71, .31, textMat(canvasTex(1024, 447, (x, W, H) => { paperBg(x, W, H); x.textAlign = 'right'; d.clues.forEach((c, i) => { x.font = `700 46px ${SERIF}`; x.fillStyle = '#2a1a0c'; x.fillText('• ' + c, W - 50, 74 + i * 98); }); })), 0, 0, .0075); }
  s.button('בדוק את הסדר', 0, -.06, () => s.judge(v), .3, .16);
  s.onWin = () => { won = true; reveal(); s.ctx.sfx('wheel'); }; s.load = x => { v = x ? [...x] : [...d.start]; sel = null; lay(true); }; s.solve = () => { won = true; v = d.items.map(i => i.id); reveal(); lay(true); }; lay(true); return s;
};

// ---- מנעול גלגלים (ספרות / אותיות) ----
const faceMat = {}; const face = (c, big) => faceMat[c] ||= label(c, 1, 1, { size: big ? 200 : 220, bg: '#14100c', fg: '#ffe6a8', font: DISP, weight: 400, px: 256, emissive: .45 });
const wheelLock = (d, set, rtl, init) => {
  const n = d.solution.length, N = set.length, fh = .05, R = fh / 2 / Math.tan(PI / N) + .002, gap = .072, W = n * gap + .07, s = new Station(d, W + .16, .42, { y: .01 }); let v = [...init], rot = [];
  const body = s.k.sub(), front = .03; body.box(W, .17, .05, M.brass(), 0, 0, 0, { r: .012 }); body.box(W - .03, .075, .01, M.plain(0x120c06), 0, 0, .0215, { r: .002 });
  const sh = s.k.sub(0, .085, 0); sh.group.userData.dyn = true; sh.tor(W * .28, .014, M.chrome(), 0, .03, 0, { arc: PI }); for (const a of [-1, 1]) sh.cyl(.014, .014, .07, M.chrome(), a * W * .28, 0, 0);
  const wheels = v.map((_, i) => { const x = (rtl ? 1 : -1) * ((n - 1) / 2 - i) * gap, w = s.k.sub(x, 0, front - R + .004); w.group.userData.dyn = true; for (let j = 0; j < N; j++) { const a = j / N * PI * 2; w.plane(.054, fh * 1.02, face(set[j], N > 12), 0, R * Math.sin(a), R * Math.cos(a), { rx: -a }); }
    const clip = s.k; for (const dir of [1, -1]) { const b = clip.sub(x, dir * .058, .03); b.box(.052, .028, .012, M.brass(), 0, 0, 0, { r: .004 }); b.mesh(new T.ConeGeometry(.009, .012, 3), M.plain(0x2a1606), 0, 0, .009, { rx: 0, rz: dir > 0 ? 0 : PI }); s.act(b.group, dir > 0 ? 'סובב למעלה' : 'סובב למטה', () => turn(i, dir)); } s.act(w.group, 'גלגל', () => turn(i, 1)); return w.group; });
  // הסתרת הגלגלים מעל ומתחת לחריץ
  const turn = (i, dir) => { v[i] = set[(set.indexOf(v[i]) + dir + N) % N]; rot[i] += dir * PI * 2 / N; to(wheels[i], { rx: rot[i] }, .16); s.ctx.sfx('wheel'); s.ctx.save(v.join('')); };
  s.button('משוך את המנעול', 0, -.135, () => { to(sh.group, { y: .1 }, .1, () => to(sh.group, { y: s.won ? .135 : .085 }, .12)); if (check(d, v.join(''))) s.won = true; s.judge(v.join('')); }, .24, .01);
  s.load = x => { v = [...(x || init)]; rot = v.map(c => set.indexOf(c) / N * PI * 2); wheels.forEach((w, i) => w.rotation.x = rot[i]); }; s.solve = () => { s.load(d.solution); s.frame(); sh.group.position.y = .135; sh.group.rotation.y = .5; }; s.frame = () => wheels.forEach(w => w.children.forEach((c, j) => { const a = j / N * PI * 2 - w.rotation.x; c.visible = Math.cos(a) > 0 && Math.abs(R * Math.sin(a)) < .052; })); s.load(); s.frame(); if (N > 12) wheels.forEach(w => w.children.forEach(c => c.castShadow = false)); s.readValue = () => v.join(''); return s;
};
S.digits = d => d.keypad ? keypad(d) : wheelLock(d, [...'0123456789'], false, '0'.repeat(d.solution.length));
S.letters = d => wheelLock(d, [...'אבגדהוזחטיכלמנסעפצקרשת'], true, 'א'.repeat(d.solution.length));
const keypad = d => {
  const s = new Station(d, .36, .42), n = d.solution.length; let v = ''; s.k.box(.2, .3, .03, M.steel(), 0, 0, 0, { r: .012 }); s.k.box(.17, .06, .01, M.plain(0x0a0f0c, .3), 0, .105, .013);
  const t = canvasTex(320, 110, () => { }), m = new T.MeshBasicMaterial({ map: t }); s.k.plane(.155, .048, m, 0, .105, .0186);
  const show = c => t.userData.redraw((x, W, H) => { x.fillStyle = '#06120b'; x.fillRect(0, 0, W, H); x.direction = 'ltr'; x.font = '700 84px Consolas,monospace'; x.fillStyle = c || '#6dff9b'; x.fillText(v.padEnd(n, '·'), W / 2, H / 2 + 6); });
  [1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '✔'].forEach((k, i) => { const b = s.k.sub((i % 3 - 1) * .054, .042 - (i / 3 | 0) * .046, .018); b.box(.044, .036, .014, M.paint(0xd9dedf), 0, 0, 0, { r: .004 }); b.plane(.036, .03, label(String(k), .036, .03, { size: 190, bg: '#dfe4e4', fg: k === '✔' ? '#1d7a3a' : k === '⌫' ? '#a3261c' : '#14191b', px: 220 }), 0, 0, .0073); s.act(b.group, 'מקש ' + k, () => { to(b.group, { z: .012 }, .05, () => to(b.group, { z: .018 }, .08)); s.ctx.sfx('wheel'); if (k === '⌫') v = v.slice(0, -1); else if (k === '✔') { if (check(d, v)) { show('#ffffff'); return s.win(v); } s.ctx.bad(); v = ''; } else if (v.length < n) v += k; show(); }); });
  s.load = () => { v = ''; show(); }; s.solve = () => { v = d.solution; show(); }; show(); return s;
};

// ---- לפני / אחרי: שני דגמי מדפים ----
S.diff = d => {
  const cw = .058, rh = .165, W = d.cols * cw + .04, H = d.rows * rh + .04, s = new Station(d, W * 2 + .2, H + .18, { y: .02 }), cols = [0x5e1f1a, 0x27405a, 0x254031, 0x7a5a28, 0x31233f, 0x6f3322, 0x4a3519, 0x8a7a5a]; let found = new Set(); const rings = {};
  for (const after of [0, 1]) {
    const g = s.k.sub(after ? -(W / 2 + .04) : W / 2 + .04, 0, 0), st = g.sub(); st.box(W, H, .02, M.walnutDark(), 0, 0, -.05); for (const a of [-1, 1]) st.box(.02, H + .02, .11, M.walnut(), a * W / 2, 0, 0); for (let r = 0; r <= d.rows; r++) st.box(W, .012, .11, M.walnut(), 0, -H / 2 + .02 + r * rh, 0); bake(st.group);
    g.plane(.2, .05, label(after ? 'אחרי' : 'לפני', .2, .05, { size: 92, paper: '#f3e7c2', fg: '#5a1d14', font: DISP, weight: 400 }), 0, H / 2 + .05, .05);
    for (let i = 0; i < d.rows * d.cols; i++) { const r = i / d.cols | 0, c = i % d.cols, x = W / 2 - .02 - (c + .5) * cw, y = H / 2 - .02 - (r + 1) * rh + .008, q = (i * 73 + 19) % 31 / 31, h = .095 + q * .042, gone = d.oldGaps.includes(i) || after && d.missing.includes(i), b = g.sub(x, y, 0);
      if (!gone) { const m = M.leather(cols[(i * 5 + (i >> 2)) % 8]); b.box(cw - .008, h, .075, m, 0, h / 2, 0, { r: .004 }); for (const yy of [.15, .8]) b.box(cw - .007, .004, .076, M.gold(), 0, h * yy, 0, { r: 0, cast: false }); bake(b.group); }
      if (after) { const p = b.mesh(new T.BoxGeometry(cw, .14, .1), new T.MeshBasicMaterial({ visible: false }), 0, .07, .004, { cast: false, recv: false }); p.userData.keep = true; const ring = b.tor(.036, .004, M.plain(0xe0261a, .4), 0, .072, .052, { cast: false }); ring.scale.y = 1.7; ring.visible = false; rings[i] = ring; s.act(p, `מדף ${r + 1}, מקום ${c + 1}`, () => { if (found.has(i)) return; if (!d.missing.includes(i)) return s.ctx.bad(); found.add(i); ring.visible = true; s.ctx.sfx('pick'); s.ctx.save([...found]); if (check(d, [...found])) s.win(); else s.ctx.note(`נמצאו ${found.size} מתוך ${d.missing.length}`); }); p.userData.cell = i; }
    } }
  s.load = v => { found = new Set(v || []); for (const i in rings) rings[i].visible = found.has(+i); }; s.solve = () => s.load(d.missing); return s;
};

// ---- עמדת צפייה: שידור חי ממצלמת החדר ----
S.tapes = d => {
  const s = new Station(d, .86, .74, { y: -.03 }); let i = 0; const tv = s.k.sub(); tv.box(.62, .5, .44, M.paint(0xb8ab8c), 0, 0, -.22, { r: .03 }); tv.box(.5, .4, .02, M.plain(0x14110d, .35), -.04, .02, .004, { r: .02 }); for (let a = 0; a < 3; a++) tv.cyl(.018, .02, .02, M.plain(0x3a3026), .255, .15 - a * .07, .012, { rx: PI / 2 }); for (let a = 0; a < 6; a++) tv.box(.05, .004, .006, M.plain(0x3a3026), .255, -.1 - a * .012, .002, { r: 0 }); tv.box(.9, .2, .34, M.paint(0x4c5559), 0, -.355, -.14, { r: .012 }); bake(tv.group);
  s.screen = new T.MeshBasicMaterial({ color: 0x0a1014, toneMapped: false }); const g = new T.PlaneGeometry(.45, .34, 16, 12), p = g.attributes.position; for (let a = 0; a < p.count; a++) p.setZ(a, .022 * (1 - (p.getX(a) / .24) ** 2) * (1 - (p.getY(a) / .18) ** 2)); s.k.mesh(g, s.screen, -.04, .02, .016, { cast: false, recv: false });
  const cap = canvasTex(512, 96, () => { }), capM = new T.MeshBasicMaterial({ map: cap, transparent: true, toneMapped: false }); s.capMesh = s.k.plane(.42, .079, capM, -.04, .145, .045); const nt = canvasTex(1024, 120, () => { }); s.k.plane(.8, .094, textMat(nt), 0, -.31, .04);
  const show = () => { const t = d.tapes[i]; s.feed = t.view; cap.userData.redraw((x, W, H) => { x.fillStyle = '#d6ffe8'; x.font = `700 46px ${SERIF}`; x.fillText(`${t.name}  ● ${i + 1}/${d.tapes.length}`, W / 2, H / 2); }); nt.userData.redraw((x, W, H) => { paperBg(x, W, H); fitText(x, t.note, W / 2, H / 2, W - 40, H, 50, { color: '#2a1a0c' }); }); };
  const go = a => { i = (i + a + d.tapes.length) % d.tapes.length; s.ctx.save(i); s.ctx.sfx('wheel'); show(); };
  s.button('הקלטת הקודמת', .27, -.39, () => go(-1), .24, .03); s.button('הקלטת הבאה', -.27, -.39, () => go(1), .24, .03); s.button('סמן כראיה', 0, -.39, () => s.judge(d.tapes[i].id), .24, .03);
  s.load = v => { i = v ?? 0; show(); }; s.idle = on => { s.screen.map = null; s.screen.color.set(on ? 0x24485a : 0x07090b); s.screen.needsUpdate = true; s.capMesh.visible = false; }; s.idle(false); s.solve = () => { i = d.tapes.findIndex(t => t.id === d.solution); show(); }; s.h = .92; s.view.y = -.08; return s;
};

// ---- עיתון קרוע ----
export const newspaper = () => canvasTex(1536, 1024, (x, W, H) => {
  paperBg(x, W, H, '#e9dfc2'); x.strokeStyle = '#1d1810'; x.lineWidth = 5; x.strokeRect(24, 24, W - 48, H - 48); x.fillStyle = '#1d1810'; const t = (s, a, b, z, f = DISP) => { x.font = `${f === DISP ? 400 : 700} ${z}px ${f}`; x.fillText(s, a, b); }, L = (a, b, w, n) => { for (let i = 0; i < n; i++) { x.globalAlpha = .55; x.fillRect(a + (i % 4 === 3 ? w * .4 : 0), b + i * 26, i % 4 === 3 ? w * .6 : w, 9); } x.globalAlpha = 1; };
  t('עלון המערכה', W / 2, 92, 84); x.fillRect(50, 146, W - 100, 4); x.fillRect(50, 156, W - 100, 4); t('הספרייה שייכת לחסידים', W / 2, 240, 98); t('הרבי חושף את הפרשה בהתוועדות י״ב תמוז תשמ״ה', W / 2, 330, 46, SERIF); L(1050, 386, 420, 4); L(560, 386, 420, 4); L(70, 386, 420, 4);
  x.fillStyle = '#c9bd9a'; x.fillRect(64, 530, 440, 310); x.fillStyle = '#5f523d'; x.beginPath(); x.moveTo(100, 830); for (const p of [[100, 650], [170, 570], [240, 650], [240, 630], [290, 560], [340, 630], [340, 650], [400, 570], [470, 650], [470, 830]]) x.lineTo(...p); x.fill(); x.fillStyle = '#efe5c9'; for (const a of [148, 268, 388]) for (const b of [690, 760]) x.fillRect(a, b, 42, 46); x.fillStyle = '#1d1810'; L(64, 868, 440, 4);
  t('חמישה מועדים', 1010, 566, 70); ['י״ב בתמוז', 'י״ד בתמוז – יחידות כללית', 'ט״ו בתמוז', 'שבת פרשת בלק', 'שבת פרשת פינחס'].forEach((s, i) => t(s, 1010, 646 + i * 70, 50, SERIF));
});
S.jigsaw = d => {
  const u = .26, s = new Station(d, d.cols * u + .14, d.rows * u + .1, { oy: -.24 }), tx = newspaper(), n = d.cols * d.rows; let v = [...d.start], sel = null, won = false; s.k.box(d.cols * u + .08, d.rows * u + .08, .012, M.fabric(0x2f5a44), 0, 0, 0);
  const m = textMat(tx), pos = i => [((d.cols - 1) / 2 - i % d.cols) * u, ((d.rows - 1) / 2 - (i / d.cols | 0)) * u];
  const tiles = [...Array(n)].map((_, p) => { const c = d.cols - 1 - p % d.cols, r = p / d.cols | 0, g = new T.PlaneGeometry(u, u, 4, 4), a = g.attributes.uv, q = g.attributes.position; for (let i = 0; i < a.count; i++) { a.setXY(i, (c + a.getX(i)) / d.cols, 1 - (r + 1 - a.getY(i)) / d.rows); q.setZ(i, ((i * 7 + p * 3) % 5) * .0007); } g.computeVertexNormals(); const t = s.k.sub(); t.mesh(g, m, 0, 0, .004); t.box(u - .004, u - .004, .002, M.paper(), 0, 0, 0, { r: 0 }); s.act(t.group, `קטע ${p + 1}`, () => { if (won) return; const i = v.indexOf(p); if (sel === null) sel = i; else { [v[sel], v[i]] = [v[i], v[sel]]; sel = null; s.ctx.save([...v]); } s.ctx.sfx('paper'); lay(); if (check(d, v)) { won = true; lay(); s.win(); } }); return t.group; });
  const lay = now => v.forEach((p, i) => { const [x, y] = pos(i), g = won ? 1 : 1.035, o = { x: x * g, y: y * g, z: sel === i ? .07 : .012, rz: won ? 0 : ((p * 37) % 7 - 3) * .006 }; if (now) { tiles[p].position.set(o.x, o.y, o.z); tiles[p].rotation.z = o.rz; } else to(tiles[p], o, .35); });
  s.load = x => { v = x ? [...x] : [...d.start]; sel = null; lay(true); }; s.solve = () => { won = true; v = v.map((_, i) => i); lay(true); }; s.show = b => tiles.forEach(t => t.visible = b); lay(true); return s;
};

// ---- לוח שנה ----
const heb = n => { const o = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'], t = ['', 'י', 'כ', 'ל']; return n === 15 ? 'ט״ו' : n === 16 ? 'ט״ז' : n < 10 ? o[n] + '׳' : n % 10 === 0 ? t[n / 10] + '׳' : t[n / 10 | 0] + '״' + o[n % 10]; };
S.calendar = d => {
  const c = .094, s = new Station(d, 7 * c + .16, .9, { y: -.02 }), W = 7 * c + .06; let v = new Set(); const t = {}; s.k.box(W, .74, .025, M.paper(), 0, .02, 0, { r: .004 }); s.k.box(W, .1, .03, M.plain(0x7d241c, .6), 0, .35, 0, { r: .004 }); s.k.plane(W - .04, .085, label(d.title, W - .04, .085, { size: 62, bg: '#7d241c', fg: '#ffe6b8', font: DISP, weight: 400 }), 0, .35, .0155);
  ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'שבת'].forEach((x, i) => s.k.plane(c - .01, .04, label(x, c - .01, .04, { size: 190, paper: '#f3e7c2', fg: '#5a3a1c' }), (3 - i) * c, .268, .0135));
  for (let n = 1; n <= d.days; n++) { const i = n - 1 + d.firstWeekday, x = (3 - i % 7) * c, y = .2 - (i / 7 | 0) * .104, g = s.k.sub(x, y, .014), mk = on => label(heb(n) + (d.parsha[n] ? ' ' + d.parsha[n] : ''), .08, .084, { size: d.parsha[n] ? 92 : 130, bg: on ? '#a3261c' : d.parsha[n] ? '#ecd49a' : '#fbf4df', fg: on ? '#fff' : '#2a1a0c', px: 256, pad: .8 }); g.box(.084, .088, .012, M.pine(), 0, 0, 0, { r: .003 }); const f = g.plane(.078, .082, mk(false), 0, 0, .0062), off = f.material; let on; t[n] = b => { f.material = b ? on ||= mk(true) : off; g.group.position.z = b ? .007 : .014; }; s.act(g.group, `${heb(n)} בתמוז`, () => { v.has(n) ? v.delete(n) : v.add(n); t[n](v.has(n)); s.ctx.sfx('click'); s.ctx.save([...v]); s.ctx.note(`סומנו ${v.size} ימים`); }); }
  s.button('אשר את הסימון', 0, -.4, () => s.judge([...v]), .3, .01); s.load = x => { v = new Set(x || []); for (const n in t) t[n](v.has(+n)); }; s.solve = () => s.load(d.solution); return s;
};

// ---- חנוכייה ----
export function flame(k, x, y, z, sc = 1) { const g = new T.SphereGeometry(.0085 * sc, 10, 12); g.scale(1, 2.5, 1); g.translate(0, .016 * sc, 0); const f = k.mesh(g, M.emit(0xffa23a, 6), x, y, z, { cast: false, recv: false }); f.userData.flame = true; f.userData.keep = true; return f; }
S.menorah = d => {
  const s = new Station(d, .78, .66, { y: .26, oy: .05 }), b = s.k.sub(), m = M.brass(); let placed = [], lit = []; b.lathe([[0, 0], [.11, 0], [.11, .015], [.06, .035], [.022, .06], [.018, .1], [.03, .115], [.014, .13], [.014, .26], [.028, .275], [.012, .29], [.012, .37]], m, 0, 0, 0); const X = i => (i < 4 ? 4 - i : 3 - i) * .062;
  for (let a = 1; a <= 4; a++) { const r = a * .062; b.tor(r, .0075, m, 0, .33, 0, { arc: PI, rx: 0, rz: PI }); } for (let i = 0; i < 8; i++) { b.cyl(.0075, .0075, .03, m, X(i), .345, 0); b.lathe([[0, 0], [.012, .002], [.02, .016], [.021, .026], [.012, .026], [.01, .012]], m, X(i), .355, 0); } b.lathe([[0, 0], [.012, .002], [.02, .016], [.021, .026], [.012, .026]], m, 0, .375, 0); bake(b.group);
  const wax = M.plain(0xf3e8cf, .5); s.k.cyl(.0085, .0085, .1, wax, 0, .44, 0); flame(s.k, 0, .49, 0); s.light = new T.PointLight(0xffa850, 0, 5, 1.8); s.light.position.set(0, .56, .12); s.group.add(s.light);
  const cups = [...Array(8)].map((_, i) => { const g = s.k.sub(X(i), .37, 0), c = g.cyl(.0085, .0085, .085, wax, 0, .045, 0), f = flame(g, 0, .088, 0); const p = g.mesh(new T.BoxGeometry(.058, .2, .1), new T.MeshBasicMaterial({ visible: false }), 0, .05, 0, { cast: false, recv: false }); s.act(p, `קנה ${i + 1} מימין`, () => hit(i)); return { c, f }; });
  const draw = () => { cups.forEach(({ c, f }, i) => { c.visible = placed.includes(i); f.visible = lit.includes(i); }); s.light.intensity = .5 + lit.length * .5; };
  const hit = i => { if (s.busy) return; if (!placed.includes(i)) { if (lit.length) return; placed.push(i); s.ctx.sfx('click'); draw(); return s.ctx.note(`הוצבו ${placed.length}. לחיצה על נר מוצב מדליקה אותו.`); } if (lit.includes(i)) return; lit.push(i); s.ctx.sfx('fire'); draw(); const good = placed.length === d.candles && placed.every(p => p < d.candles) && lit.at(-1) === d.candles - lit.length; if (!good) { s.ctx.bad(); s.busy = true; tween(.9, () => { }, () => { s.busy = false; placed = []; lit = []; draw(); }); } else if (check(d, { placed, lit })) s.win(); };
  s.button('נקה והתחל מחדש', 0, -.035, () => { if (s.busy) return; placed = []; lit = []; draw(); }, .28, .13); s.load = () => { placed = []; lit = []; draw(); }; s.solve = () => { placed = [0, 1, 2, 3, 4]; lit = [...placed]; draw(); }; s.load(); s.light.intensity = .5; return s;
};

// ---- סימון שורה במסמך ----
S.highlight = d => {
  const s = new Station(d, .86, .74), W = .74, n = d.lines.length; s.k.box(W, .64, .01, M.paper(), 0, 0, 0, { r: 0 }); s.k.plane(W - .06, .07, label('אל ד״ר אלכסנדר מארקס · תוכן המכתב', W - .06, .07, { size: 44, paper: '#f3e7c2', fg: '#5a1d14', font: DISP, weight: 400, px: 900 }), 0, .265, .006);
  const all = d.lines.map((l, i) => { const mk = c => label(l.text, W - .06, .092, { size: 46, bg: c, fg: '#2a1a0c', px: 1024, weight: 500, pad: .95 }), a = mk('#f1e5c0'), g = s.k.sub(0, .165 - i * .102, .007), p = g.plane(W - .06, .092, a, 0, 0, 0); s.act(g.group, 'סמן שורה זו', () => { if (check(d, l.id)) { p.material = mk('#ffd84a'); s.win(); } else { p.material = mk('#cdbb96'); s.ctx.bad(); } }); return () => p.material = a; }); s.load = () => all.forEach(f => f()); return s;
};

// ---- התאמת אנשים ----
S.match = d => {
  const s = new Station(d, 1.56, .92), n = d.pairs.length; let v = {}, sel = null, yarn = []; s.k.box(1.48, .82, .025, M.walnut(), 0, 0, -.02); s.k.box(1.42, .76, .012, M.fabric(0xa87c4c), 0, 0, -.008, { r: 0 }); const Y = i => .29 - i * .125, L = {}, R = {};
  d.pairs.forEach((p, i) => { const g = s.k.sub(.42, Y(i), .01); g.box(.46, .095, .014, M.brass(), 0, 0, 0, { r: .005 }); g.plane(.44, .078, label(p.left, .44, .078, { size: 62, bg: '#33200c', fg: '#ffe2a0' }), 0, 0, .0075); g.sph(.011, M.plain(0xb3261c, .3), -.215, 0, .014, { seg: 10 }); L[p.id] = g.group; s.act(g.group, p.left, () => { sel = p.id; s.ctx.sfx('click'); for (const k in L) to(L[k], { z: k === sel ? .05 : .01 }, .18); }); });
  d.rightOrder.forEach((id, i) => { const g = s.k.sub(-.36, Y(i), .01), p = d.pairs.find(p => p.id === id); g.box(.58, .095, .008, M.paper(), 0, 0, 0, { r: 0 }); g.plane(.565, .08, label(p.right, .565, .08, { size: 50, paper: '#f3e7c2', fg: '#2a1a0c' }), 0, 0, .0045); g.sph(.011, M.plain(0xb3261c, .3), .275, 0, .012, { seg: 10 }); R[id] = Y(i); s.act(g.group, p.right, () => { if (!sel) return s.ctx.note('בחר קודם שם מן הצד הימני.'); for (const k in v) if (v[k] === id) delete v[k]; v[sel] = id; to(L[sel], { z: .01 }, .18); sel = null; s.ctx.save({ ...v }); s.ctx.sfx('wheel'); draw(); }); });
  const draw = () => { yarn.forEach(m => { m.geometry.dispose(); m.removeFromParent(); }); yarn = Object.keys(v).map(k => { const a = Y(d.pairs.findIndex(p => p.id === k)), b = R[v[k]]; return rope(s.k, [[.205, a, .03], [.06, (a + b) / 2 - .015, .05], [-.085, b, .028]], .0032, 0xc2261d); }); };
  s.button('אשר את הלוח', 0, -.375, () => Object.keys(v).length < n ? s.ctx.bad('יש עוד שמות ללא תפקיד.') : s.judge(v), .3, .01); s.load = x => { v = { ...x }; sel = null; draw(); }; s.solve = () => s.load(Object.fromEntries(d.pairs.map(p => [p.id, p.id]))); return s;
};

// ---- הרכבת משפט / אותיות השער ----
S.sentence = d => {
  const g = d.gold, w = g ? .13 : .25, h = g ? .16 : .1, n = d.solution.length, gap = w + (g ? .03 : .02), sp = g ? .1 : 0, tw = n * gap + sp, s = new Station(d, tw + .2, g ? .72 : .5, { y: g ? -.1 : 0 }), X = i => tw / 2 - gap / 2 - i * gap - (d.spaceAfter !== undefined && i >= d.spaceAfter ? sp : 0), ty = g ? -.27 : -.14, TX = i => (n * gap) / 2 - gap / 2 - i * gap; let v = [];
  s.k.box(tw + .08, h + .08, .04, g ? M.brass() : M.walnut(), 0, 0, -.025, { r: .012 }); d.solution.forEach((_, i) => s.k.box(w + .008, h + .008, .02, M.plain(0x120904, .8), X(i), 0, -.01, { r: .003 })); if (!g) s.k.box(tw + .08, h + .05, .02, M.walnutDark(), 0, ty, -.035);
  const tiles = d.tiles.map((t, i) => { const k = s.k.sub(TX(i), ty, 0); if (g) { const o = itemModel('L' + ({ 'ד': 1, 'י': 2, 'ן': 4, 'נ': 5, 'צ': 6, 'ח': 7 })[t]); o.traverse(m => m.castShadow = false); k.group.add(o); } else { k.box(w, h, .022, M.pine(), 0, 0, 0, { r: .005 }); k.plane(w - .02, h - .02, label(t, w - .02, h - .02, { size: 110, paper: '#f3e7c2', fg: '#2a1a0c', font: DISP, weight: 400 }), 0, 0, .0116); } s.act(k.group, t, () => { if (s.busy) return; const q = v.indexOf(i); if (q >= 0) v.splice(q, 1); else v.push(i); s.ctx.save([...v]); s.ctx.sfx('wheel'); lay(); if (v.length === n) { if (check(d, v)) s.win(); else { s.busy = true; s.ctx.bad(); tween(.9, () => { }, () => { s.busy = false; v = []; s.ctx?.save([]); lay(); }); } } }); k.group.userData.t = i; return k.group; });
  const lay = now => tiles.forEach((t, i) => { const q = v.indexOf(i), p = q >= 0 ? { x: X(q), y: 0, z: .008 } : { x: TX(i), y: ty, z: g ? .02 : 0 }; now ? t.position.set(p.x, p.y, p.z) : to(t, p, .3); });
  s.load = x => { v = x ? [...x] : []; s.busy = false; lay(true); }; s.solve = () => { const u = []; d.solution.forEach(c => u.push(d.tiles.findIndex((t, i) => t === c && !u.includes(i)))); v = u; lay(true); }; s.show = b => tiles.forEach(t => t.visible = b); return s;
};

// ---- נברשת שבע המנורות ----
S.lamps = d => {
  const n = d.start.length, gap = .52, s = new Station(d, n * gap + .4, 1.5, { y: -.1, oy: -.35 }); let v = [...d.start]; const b = s.k.sub(), X = i => ((n - 1) / 2 - i) * gap; b.box(n * gap, .035, .035, M.brass(), 0, .3, 0, { r: .01 }); b.box(n * gap - .5, .025, .025, M.brass(), 0, .5, 0, { r: .01 }); for (const a of [-1, 1]) { b.cyl(.01, .01, .9, M.brass(), a * .9, .75, 0); b.tube([[a * .1, .7, 0], [a * .6, .62, 0], [a * 1.2, .5, 0], [a * 1.7, .31, 0]], .012, M.brass()); }
  for (let i = 0; i < n; i++) { b.cyl(.007, .007, .16, M.brass(), X(i), .2, 0); b.lathe([[.0, .03], [.05, .02], [.075, -.005], [.07, -.015], [0, -.01]], M.brass(), X(i), .11, 0); b.lathe([[.0, 0], [.02, .01], [.012, .03]], M.brass(), X(i), -.16, 0); } bake(b.group); const onM = M.emit(0xffc766, 3.2), offM = new T.MeshPhysicalMaterial({ color: 0x8d8473, roughness: .2, transparent: true, opacity: .55 });
  s.globes = v.map((_, i) => { const g = s.k.sub(X(i), 0, 0), m = g.sph(.1, offM, 0, -.02, 0, { cast: false }); m.scale.y = 1.15; s.act(g.group, `מנורה ${i + 1}`, () => { if (check(d, v)) return; v = pressLamp(v, i); s.ctx.sfx('fire'); s.ctx.save(v); draw(); if (check(d, v)) s.win(); }); g.group.userData.lamp = i; return m; });
  const draw = () => { s.globes.forEach((m, i) => m.material = v[i] ? onM : offM); s.onChange?.(v); }; s.load = x => { v = x ? [...x] : [...d.start]; draw(); }; s.solve = () => { v = v.map(() => 1); draw(); }; draw(); return s;
};

// ---- תיבת הארכיון: מסך ולשוניות פליז ----
S.archive = () => {
  const s = new Station({}, .78, .66, { oy: .03 }); const b = s.k.sub(); b.box(.7, .6, .2, M.walnut(), 0, 0, -.11, { r: .02 }); b.box(.66, .27, .02, M.brass(), 0, .14, 0, { r: .012 }); for (const a of [-1, 1]) for (const c of [-1, 1]) b.sph(.009, M.brass(), a * .33, c * .28, 0, { seg: 8 }); bake(b.group);
  const sc = canvasTex(1024, 400, () => { }); s.k.plane(.62, .242, new T.MeshBasicMaterial({ map: sc }), 0, .14, .0115);
  s.text = (t, c = '#ffe3a0', sub = '') => sc.userData.redraw((x, W, H) => { x.fillStyle = '#0d1c18'; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(255,255,255,.03)'; for (let y = 0; y < H; y += 6) x.fillRect(0, y, W, 2); fitText(x, t, W / 2, H / 2 + (sub ? 18 : 0), W - 70, H - 110, 62, { color: c }); if (sub) { x.font = `500 32px ${SERIF}`; x.fillStyle = '#8fb9a6'; x.fillText(sub, W / 2, 34); } });
  const tab = (x, y, w) => { const g = s.k.sub(x, y, .004), t = canvasTex(640, 150, () => { }); g.box(w, .078, .024, M.brass(), 0, 0, 0, { r: .01 }); g.plane(w - .02, .064, textMat(t), 0, 0, .0125); return { g: g.group, set: (txt, bg = '#33200c', fg = '#ffe9b8') => { g.group.visible = !!txt; if (txt) t.userData.redraw((x, W, H) => { x.fillStyle = bg; x.fillRect(0, 0, W, H); fitText(x, txt, W / 2, H / 2, W - 24, H - 14, 46, { color: fg }); }); } }; };
  s.tabs = [0, 1, 2, 3].map(i => { const t = tab(i % 2 ? -.165 : .165, i < 2 ? -.07 : -.155, .32); s.act(t.g, 'לשונית', () => s.onTab?.(i)); return t; }); s.next = tab(0, -.24, .3); s.act(s.next.g, 'המשך', () => s.onNext?.()); s.text('תיבת הארכיון', '#ffe3a0'); s.tabs.forEach(t => t.set('')); s.next.set(''); return s;
};

export const makeStation = (def, opt) => S[def.type](def, opt);
