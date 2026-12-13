// כל הצלילים והמוזיקה מסונתזים ב-WebAudio. אין קובצי שמע.
let ac, musicBus, sfxBus, timer, room = 1, set = { music: .45, sfx: .7, muted: false }, beat = 0;

const ROOTS = { 1: 146.83, 2: 110, 3: 130.81, 4: 123.47, 5: 146.83 };
const MINOR = [0, 2, 3, 5, 7, 8, 11, 12], MAJOR = [0, 2, 4, 5, 7, 9, 11, 12];
const CHORDS = [[0, 2, 4], [3, 5, 7], [4, 6, 8], [0, 2, 4]];

export function startAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ac = new C();
  musicBus = ac.createGain(); sfxBus = ac.createGain();
  const delay = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter();
  delay.delayTime.value = .42; fb.gain.value = .34; lp.type = 'lowpass'; lp.frequency.value = 1900;
  musicBus.connect(lp); lp.connect(ac.destination); lp.connect(delay); delay.connect(fb); fb.connect(delay); fb.connect(ac.destination);
  sfxBus.connect(ac.destination);
  applyAudio(set);
  timer = setInterval(tick, 900);
}
export function applyAudio(s) {
  set = s; if (!ac) return;
  musicBus.gain.setTargetAtTime(s.muted ? 0 : s.music * .5, ac.currentTime, .2);
  sfxBus.gain.setTargetAtTime(s.muted ? 0 : s.sfx, ac.currentTime, .02);
}
export const setRoomMusic = r => { room = r; beat = 0; };

function tone(bus, f, t, d, v, type = 'sine', to) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.02, d / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + d + .05);
}
function pad(f, t, d, v) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + d * .4); g.gain.linearRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + d);
}
function noise(t, d, v, f = 1500, q = 1, type = 'bandpass') {
  const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length);
  const s = ac.createBufferSource(), g = ac.createGain(), fl = ac.createBiquadFilter();
  fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = v; s.buffer = b; s.connect(fl); fl.connect(g); g.connect(sfxBus); s.start(t);
}
function tick() {
  if (!ac || document.hidden || set.muted) return;
  const sc = room === 5 ? MAJOR : MINOR, root = ROOTS[room], t = ac.currentTime + .05;
  const deg = i => root * 2 ** ((sc[i % 7] + 12 * (i / 7 | 0)) / 12);
  const ch = CHORDS[(beat >> 3) % 4];
  if (beat % 8 === 0) ch.forEach(i => pad(deg(i), t, 8.5, .09));
  if (beat % 2 === 0 ? Math.random() < .75 : Math.random() < .3) tone(musicBus, deg(ch[Math.random() * 3 | 0] + (Math.random() < .5 ? 7 : 0)) * 2, t, 1.9, .075, 'sine');
  if (room === 2 && beat % 8 === 5) tone(musicBus, 55, t, 2.4, .12, 'sine', 48);
  beat++;
}

export function sfx(name) {
  if (!ac || set.muted) return; const t = ac.currentTime, T = (f, dt, d, v, ty, to) => tone(sfxBus, f, t + dt, d, v, ty, to);
  ({
    click: () => noise(t, .04, .25, 2400),
    paper: () => { noise(t, .16, .3, 3600, .6); noise(t + .1, .2, .2, 2600, .6); },
    pick: () => { T(660, 0, .12, .16); T(990, .07, .2, .14); },
    step: () => { noise(t, .07, .13 + Math.random() * .05, 240 + Math.random() * 120, .8); T(62 + Math.random() * 12, 0, .07, .1); },
    wheel: () => { noise(t, .025, .4, 1200, 3); T(170, 0, .04, .12, 'square'); },
    bad: () => { T(150, 0, .2, .22, 'sawtooth', 105); noise(t, .08, .3, 400); },
    unlock: () => { noise(t, .05, .6, 900, 2); noise(t + .16, .07, .7, 600, 2); T(320, .18, .12, .14, 'square', 240); },
    drawer: () => { noise(t, .4, .3, 420, .8); T(90, .34, .14, .3); },
    door: () => { T(95, 0, 1, .12, 'sawtooth', 70); noise(t, .9, .22, 260, 1.5); T(60, .95, .3, .4); },
    slide: () => { noise(t, 1.3, .45, 180, .7, 'lowpass'); T(48, 0, 1.2, .25, 'triangle', 42); },
    power: () => { T(60, 0, 1.1, .2, 'sawtooth', 120); T(120, .4, .7, .1, 'sine'); noise(t, .06, .5, 3000); },
    fire: () => { noise(t, .35, .4, 1900, .5); },
    gavel: () => [0, .45, .9].forEach(d => { noise(t + d, .07, .9, 500, 1); T(130, d, .16, .5, 'sine', 70); }),
    good: () => [523, 659, 784, 1047].forEach((f, i) => T(f, i * .09, .4, .15, 'triangle')),
    win: () => [392, 523, 659, 784, 659, 784, 1047, 1319].forEach((f, i) => { T(f, i * .17, .7, .16, 'triangle'); T(f / 2, i * .17, .7, .1); })
  }[name] || (() => { }))();
}
