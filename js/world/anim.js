// מנוע הנפשות זעיר.
const list = new Set();
export const FAST = new URLSearchParams(location.search).has('fast');
export const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
export function tween(d, f, done, e = ease) { const a = { t: 0, d: FAST ? Math.min(d, .06) : d, f, done, e }; list.add(a); f(0); return a; }
export const stopTween = a => list.delete(a);
export function to(o, p, d = .4, done) { // p: x,y,z,rx,ry,rz,s
  const a = { x: o.position.x, y: o.position.y, z: o.position.z, rx: o.rotation.x, ry: o.rotation.y, rz: o.rotation.z, s: o.scale.x }, k = Object.keys(p); if (o.userData.tw) list.delete(o.userData.tw);
  return o.userData.tw = tween(d, t => { for (const n of k) { const v = a[n] + (p[n] - a[n]) * t; if (n === 's') o.scale.setScalar(v); else if (n.length === 1) o.position[n] = v; else o.rotation[n[1]] = v; } }, done);
}
export function updateTweens(dt) { for (const a of [...list]) { if (!list.has(a)) continue; a.t = Math.min(a.d, a.t + dt); a.f(a.e(a.d ? a.t / a.d : 1)); if (a.t >= a.d) { list.delete(a); a.done?.(); } } return list.size > 0; }
export const clearTweens = () => list.clear();
