// מחלקת בסיס לחדר: קירות, אזורים חסומים, אובייקטים לחיצים, מצבים מונפשים ומתקני חידה.
import { K, M, Books, bake, itemModel, boxGeo, PI } from './kit.js';
import { tween, stopTween, ease } from './anim.js';
import { makeStation } from './stations.js';
import { rng } from './textures.js';
const T = window.THREE;

export class Room {
  constructor(n, env) {
    this.n = n; this.env = env; this.scene = new T.Scene(); this.root = new T.Group(); this.scene.add(this.root); this.k = K(this.root); this.books = new Books();
    this.hots = new Map(); this.solids = []; this.occ = []; this.stations = {}; this.states = []; this.shows = []; this.ticks = []; this.flames = []; this.val = {}; this.spawn = { x: 0, z: 3, yaw: 0 }; this.envI = .35;
  }
  // ---- מבנה ----
  /** קיר לאורך x (או z) עם פתחים [{from,to,bottom,top}] . פונה פנימה. */
  wall(side, len, h, at, mat, holes = [], t = .2) {
    const g = this.k.sub(); holes = [...holes].sort((a, b) => a.from - b.from); let p = -len / 2; const seg = (a, b, y0, y1) => { if (b - a < .005 || y1 - y0 < .005) return; const w = b - a, c = (a + b) / 2, hh = y1 - y0, cy = (y0 + y1) / 2; g.box(w, hh, t, mat, c, cy, 0, { r: 0, tile: this.wallTile || 2, ax: 1 }); };
    for (const o of holes) { seg(p, o.from, 0, h); seg(o.from, o.to, 0, o.bottom || 0); seg(o.from, o.to, o.top, h); p = o.to; } seg(p, len / 2, 0, h);
    const a = { back: [0, -at, 0], front: [0, at, PI], left: [-at, 0, PI / 2], right: [at, 0, -PI / 2] }[side], off = t / 2; g.group.position.set(a[0], 0, a[1]); g.group.rotation.y = a[2]; g.group.translateZ(-off); return g;
  }
  floor(w, d, mat, tile) { const m = this.k.box(w, .1, d, mat, 0, -.05, 0, { r: 0, tile, ax: 2 }); m.castShadow = false; this.W = w; this.D = d; this.bounds(w, d); return m; }
  bounds(w, d) { this.solid(0, -d / 2 - .5, w + 2, 1, 9, 'wall'); this.solid(0, d / 2 + .5, w + 2, 1, 9, 'wall'); this.solid(-w / 2 - .5, 0, 1, d + 2, 9, 'wall'); this.solid(w / 2 + .5, 0, 1, d + 2, 9, 'wall'); }
  ceiling(w, d, h, mat) { const m = this.k.box(w, .1, d, mat, 0, h + .05, 0, { r: 0, tile: 3 }); m.receiveShadow = true; m.castShadow = false; this.H = h; }
  /** מלבן חסום להליכה. גבוה מ-1.5 מ׳ חוסם גם קו ראייה. */
  solid(x, z, w, d, h = 1, tag) { const s = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h, tag }; this.solids.push(s); return s; }
  // ---- אינטראקציה ----
  hot(id, label, kk, { pad = .015, reach } = {}) { kk.group.userData.dyn = true; this.hots.set(id, { id, label, g: kk.group, box: new T.Box3(), pad, reach, on: true }); return kk; }
  /** חפץ שאפשר לאסוף. נעלם כש-cond מתקיים. */
  pickup(hotId, label, item, parent, x, y, z, rot = {}, gone, s = 1) { const k = parent.sub(x, y, z); k.group.rotation.set(rot.rx || 0, rot.ry || 0, rot.rz || 0); k.group.scale.setScalar(s); if (item) k.group.add(itemModel(item)); bake(k.group); this.hot(hotId, label, k, { pad: .03 }); this.show(hotId, gone); return k; }
  show(id, gone) { this.shows.push({ id, gone }); }
  station(pid, parent, x, y, z, { ry = 0, rx = 0, s = 1, opt, hot, label } = {}) { const st = pid === 'archive' ? makeStation({ type: 'archive' }) : makeStation(this.env.puzzles[pid], opt); st.group.position.set(x, y, z); st.group.rotation.set(rx, ry, 0, 'YXZ'); st.group.scale.setScalar(s); st.scale = s; parent.group.add(st.group); this.stations[pid] = st; if (hot) this.hot(hot, label, st.k, { pad: .02 }); return st; }
  /** מצב מונפש: target(f) → מספר, apply(v). */
  state(target, apply, dur = 1, e = ease) { this.states.push({ target, apply, dur, e, v: null, tw: null }); }
  solvedState(pid, flag) { let was = false; this.state(f => f(flag) ? 1 : 0, v => { if (v === 1 && !was) { was = true; this.stations[pid].solve?.(); } }, .01); }
  tick(f) { this.ticks.push(f); }
  archive(x, z, ry) { const k = this.k.sub(x, 0, z, ry); k.box(.42, .86, .34, M.walnut(), 0, .43, 0); k.box(.5, .05, .42, M.walnutLight(), 0, .885, 0); k.box(.5, .08, .42, M.walnutDark(), 0, .04, 0); const g = k.sub(0, 1.22, .06); g.group.rotation.x = -.16; this.station('archive', g, 0, 0, 0); this.hot('archive', 'תיבת הארכיון – שאלות', g); this.solid(x, z, .5, .5, 1.5); return k; }

  // ---- סיום בנייה ----
  finish() {
    for (const h of this.hots.values()) bake(h.g); bake(this.root); this.bookCount = this.books.build(this.root);
    this.root.traverse(o => { if (o.userData.flame) this.flames.push(o); }); const r = rng(this.n + 5), N = 260, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) { p[i * 3] = (r() - .5) * this.W; p[i * 3 + 1] = r() * this.H; p[i * 3 + 2] = (r() - .5) * this.D; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), q = x.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, 'rgba(255,240,210,1)'); q.addColorStop(1, 'rgba(255,240,210,0)'); x.fillStyle = q; x.fillRect(0, 0, 32, 32);
    this.dust = new T.Points(g, new T.PointsMaterial({ map: new T.CanvasTexture(c), size: .016, transparent: true, opacity: .42, depthWrite: false, blending: T.AdditiveBlending })); this.scene.add(this.dust); this.scene.fog = new T.FogExp2(this.fogColor ?? 0x120c08, this.fog ?? .012); return this;
  }
  refreshBoxes() { for (const h of this.hots.values()) if (h.on) { h.g.updateWorldMatrix(true, true); h.box.setFromObject(h.g).expandByScalar(h.pad); } }
  sync(f, labels, animate) {
    for (const s of this.states) { const t = +s.target(f); if (s.v === null || !animate) { if (s.tw) stopTween(s.tw); s.v = s.goal = t; s.apply(t); } else if (s.goal !== t) { if (s.tw) stopTween(s.tw); const a = s.v; s.goal = t; s.tw = tween(s.dur, q => { s.v = a + (t - a) * q; s.apply(s.v); }, () => { s.tw = null; s.apply(t); }, s.e); } }
    for (const { id, gone } of this.shows) { const h = this.hots.get(id); h.on = !gone(f); h.g.visible = h.on; } this.refreshBoxes();
  }
  update(dt, t) {
    for (const f of this.ticks) f(dt, t); for (const m of this.flames) { const s = 1 + Math.sin(t * 13 + m.id) * .09 + Math.sin(t * 29 + m.id * 2) * .06; m.scale.set(1 / s, s, 1 / s); }
    const p = this.dust.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * .02 * (1 + i % 3); if (y > this.H) y = 0; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t * .3 + i) * dt * .025); } p.needsUpdate = true;
  }
  // ---- אורות ----
  ambient(sky, ground, i) { this.scene.add(new T.HemisphereLight(sky, ground, i)); }
  point(c, i, x, y, z, dist = 8, flick = 0, parent = this.scene) { const l = new T.PointLight(c, i, dist, 1.7); l.position.set(x, y, z); parent.add(l); if (flick) this.tick((d, t) => l.intensity = i * (1 + Math.sin(t * 9 + x) * flick * .5 + Math.sin(t * 23 + z) * flick * .5)); return l; }
  spot(c, i, x, y, z, tx, ty, tz, { angle = .8, pen = .6, shadow = true, dist = 16, size = 1024, bias = -.0006 } = {}) { const l = new T.SpotLight(c, i, dist, angle, pen, 1.5); l.position.set(x, y, z); l.target.position.set(tx, ty, tz); this.scene.add(l, l.target); if (shadow) { l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.bias = bias; l.shadow.normalBias = .025; l.shadow.camera.near = .2; l.shadow.camera.far = dist; l.shadow.radius = 5; } return l; }
  beam(x, y, z, tx, ty, tz, r0, r1, c = 0xbfd4ff, o = .1) { // אלומת אור נראית
    const a = new T.Vector3(x, y, z), b = new T.Vector3(tx, ty, tz), L = a.distanceTo(b), g = new T.CylinderGeometry(r0, r1, L, 24, 1, true); g.translate(0, -L / 2, 0); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(c) }, o: { value: o } }, vertexShader: 'varying float v;varying vec3 n,e;void main(){v=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;uniform float o;varying float v;varying vec3 n,e;void main(){float f=pow(abs(dot(normalize(n),normalize(e))),2.2);gl_FragColor=vec4(c,o*f*v*v);}' }); const q = new T.Mesh(g, m); q.position.copy(a); q.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), b.sub(a).normalize()); q.userData.keep = q.userData.dyn = true; this.scene.add(q); return m;
  }
  dispose() { const keep = new Set(); this.scene.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.isLight && o.shadow?.map) { o.shadow.map.dispose(); } if (o.geometry && o.userData.keep) o.geometry.dispose(); }); }
}
export { K, M, bake, PI, T };
