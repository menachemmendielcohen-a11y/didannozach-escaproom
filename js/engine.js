// מנוע הכללים: מצב המשחק, אינטראקציות, חידות, מעברי חדר ושמירה. הציור עצמו נמצא ב-world/.
import { $ } from './dom.js';
import { ROOMS, PAGES } from './rooms.js';
import * as inv from './inventory.js';
import { saveGame } from './save.js';
import { sfx, setRoomMusic } from './audio.js';
import { say, hush, drawInventory, focusBar, endFocus } from './ui.js';

export function createEngine(data, world, icons, hooks) {
  let s = null, sel = null, fresh = null, busy = false, running = false, bar = null, solving = false;
  const FAST = new URLSearchParams(location.search).has('fast'), room = () => ROOMS[s.room], f = k => !!s.flags[k];
  const save = () => { if (running) saveGame(s); };
  const qs = n => data.questions.questions.filter(q => q.room === n), qStat = n => [qs(n).filter(x => s.q[x.id]?.ok).length, qs(n).length];
  const torch = () => world.setTorch(s.room === 2 && inv.has(s, 'torch') && !f('power'));
  const refresh = (animate = true) => { world.sync(animate); world.marks(Object.keys(PAGES).filter(h => room().hots[h] && !s.docs.includes(PAGES[h]))); torch(); drawInv(); hooks.hud(); save(); };
  function drawInv() { if (sel && !inv.has(s, sel)) sel = null; drawInventory(s.inv, sel, data.rooms.items, icons, pick, look, fresh); fresh = null; const c = $('#ghost'); c.hidden = !sel; if (sel) c.src = icons[sel]; }
  const look = id => { if (world.held) return world.release(); sfx('click'); world.showItem(id); say(data.rooms.items[id][1]); };
  function pick(id) {
    if (sel && sel !== id) { const c = inv.combine(s, sel, id); if (c) { sel = null; fresh = c.out; sfx('unlock'); say(c.text); refresh(); return world.showItem(c.out); } }
    sel = sel === id ? null : id; sfx('click'); drawInv();
  }
  const exitFocus = cb => { if (!world.focusS || solving && !cb) return; endFocus(); bar = null; world.unfocus(cb); };

  const g = {
    f, has: id => inv.has(s, id), seen: id => s.docs.includes(id), set: k => { s.flags[k] = true; }, just: () => { },
    give: (id, quiet) => { if (!inv.has(s, id)) fresh = id; inv.add(s, id); if (!quiet) sfx('pick'); }, take: id => { inv.remove(s, id); if (sel === id) sel = null; }, unlock: n => { s.unlocked = Math.max(s.unlocked, n); }, say, sfx,
    doc: id => { const first = !s.docs.includes(id); if (first) s.docs.push(id); sfx('paper'); openDoc(id, first); },
    puzzle: (id, onSolved, docId, note) => {
      const def = data.puzzles[id], docs = [docId].flat().filter(Boolean); solving = false; bar = focusBar({ title: def.title, text: def.text, note, docs: docs.map(d => [data.documents[d].title, () => { if (world.held) return world.release(); if (!s.docs.includes(d)) s.docs.push(d); sfx('paper'); openDoc(d); }]), onExit: () => exitFocus() }); const B = bar;
      world.focus(id, { val: s.partial[id], save: v => { s.partial[id] = v; save(); }, sfx: n => { if (!solving) B.clear(); sfx(n); }, note: t => B.set(t), bad: t => { if (!solving) { B.set(t || def.bad, 'bad'); sfx('bad'); } },
        ok: () => { if (solving) return; solving = true; B.set(def.ok, 'ok'); sfx('good'); setTimeout(() => exitFocus(() => { solving = false; delete s.partial[id]; onSolved(); refresh(); }), FAST ? 60 : 1900); } });
    },
    enter: n => goRoom(n, true), win: () => { const first = !s.won; s.won = true; save(); busy = true; setTimeout(() => world.walkThrough(() => { busy = false; hooks.victory(s); }), FAST ? 60 : first ? 2600 : 300); }
  };
  const openDoc = (id, first) => { const d = data.documents[id]; world.showDoc(d, () => { if (first && running) say('הדף נשמר ביומן (J). ' + d.use); }); $('#doctext').textContent = `${d.title}. ${d.short} ${d.body.join(' ').replaceAll('**', '')} ${d.use}`; $('#heldhint').hidden = false; };

  // תיבת הארכיון: שאלות הידע על המסך והלשוניות של המתקן
  function archive() {
    const n = s.room, st = world.room.stations.archive, all = qs(n); bar = focusBar({ title: 'תיבת הארכיון', text: 'לחץ על התשובה הנכונה. לא בטוח? הכפתור משמאל יראה לך באיזה דף היא כתובה.', docs: [['איפה כתובה התשובה?', () => { if (world.held) return world.release(); const d = q && data.documents[q.doc]; if (!d) return; if (s.docs.includes(q.doc)) { sfx('paper'); openDoc(q.doc); } else B.set(`עוד לא מצאת את הדף הזה: ״${d.title}״. מקומו: ${d.where}.`); }]], onExit: () => exitFocus() }); const B = bar; let q, st8;
    const draw = () => {
      q = all.find(x => !s.q[x.id]?.ok); const [d, t] = qStat(n); st.next.set(''); B.set(''); st.tabs.forEach(x => x.set(''));
      if (!q) { st.text(t ? 'כל השאלות של החדר נפתרו' : 'אין שאלות לחדר הזה', '#9df2b0', `${d}/${t}`); st.next.set('חזרה לחדר'); st.onNext = () => exitFocus(); return; }
      st8 = s.q[q.id] ||= { tries: 0, ok: false }; st.text(q.q, '#ffe3a0', `שאלה ${d + 1} מתוך ${t}`); q.options.forEach((o, i) => st.tabs[i].set(o));
    };
    const tried = new Set(); st.onTab = i => { if (!q || st8.ok || tried.has(q.id + ':' + i)) return; st8.tries++; if (i === q.answer) { st8.ok = true; st.tabs[i].set(q.options[i], '#1f6b33', '#eaffea'); B.set('נכון! ' + (q.note || 'לשונית הפליז נכנסת למקומה.'), 'ok'); sfx('good'); hooks.hud(); save(); st.next.set(qStat(n)[0] < all.length ? 'לשאלה הבאה' : 'סיום'); st.onNext = draw; } else { tried.add(q.id + ':' + i); st.tabs[i].set(q.options[i], '#55504a', '#8d867c'); B.set('הלשונית חוזרת. נסה אחרת.', 'bad'); sfx('bad'); save(); } };
    world.focus('archive', { val: null, sfx, bad() { }, ok() { }, note() { }, save() { } }); draw();
  }

  function act(id) {
    if (busy || !running) return; const item = sel, h = id === 'archive' ? archive : room().hots[id]; if (!h) return; sfx('click'); hush(); const before = s.inv.length, flags = JSON.stringify(s.flags); h(g, item);
    if (item && inv.has(s, item) && before === s.inv.length && flags === JSON.stringify(s.flags) && !world.focusS && !world.held) say('זה לא מתאים לכאן.'); if (item) sel = null; refresh();
  }
  /** מעבר חדר. חדר נעול לעולם אינו נפתח, גם אם נקרא ישירות. */
  function goRoom(n, walk) {
    if (busy || !ROOMS[n] || n > s.unlocked) return false; busy = true; sel = null; hush(); const fade = $('#fade');
    const swap = () => { fade.classList.add('on'); setTimeout(() => { s.room = n; world.load(n, f, hooks.env); setRoomMusic(n); refresh(false); busy = false; fade.classList.remove('on'); if (!s.seen[n]) { s.seen[n] = true; save(); hooks.intro(n); } }, FAST ? 30 : 650); };
    if (walk && n === s.room + 1 && f(room().door)) { sfx('door'); world.walkThrough(swap); } else swap(); return true;
  }
  const currentStep = () => f(room().door) ? null : room().steps.find(([, d]) => !d(g))?.[0] ?? null;
  const progress = () => { let d = 0, t = 0; for (const r of Object.values(ROOMS)) for (const [, done] of r.steps) { t++; if (done(g) || f(r.door)) d++; } return Math.round(d / t * 100); };
  const roomProgress = n => { const r = ROOMS[n]; return [f(r.door) ? r.steps.length : r.steps.filter(([, d]) => d(g)).length, r.steps.length]; };
  const label = (id, l) => { if (id === 'archive') { const [a, b] = qStat(s.room); return `תיבת הארכיון – שאלות ${a}/${b}`; } if (id === 'door' && f(room().door)) return s.room < 5 ? 'הדלת פתוחה – לעבור הלאה' : l; if (id === 'gate' && f('gate')) return 'שער הספרייה פתוח!'; if (sel && id) return `${data.rooms.items[sel][0]} ← ${l}`; return l; };
  const cycle = d => { const a = [null, ...s.inv]; if (a.length < 2) return; sel = a[(a.indexOf(sel) + d + a.length) % a.length]; sfx('click'); drawInv(); };

  setInterval(() => { if (running && !document.hidden && !hooks.paused() && !s.won) { s.time++; hooks.clock(s.time); if (s.time % 10 === 0) save(); } }, 1000); addEventListener('pagehide', save);
  return {
    start(state) { s = state; sel = null; busy = false; running = true; world.menuCam = false; world.load(s.room, f, hooks.env); world.active = true; setRoomMusic(s.room); refresh(false); if (!s.seen[s.room]) { s.seen[s.room] = true; save(); hooks.intro(s.room); } },
    stop() { save(); if (world.focusS) exitFocus(); world.release(true); running = false; world.active = false; hush(); }, get state() { return s; }, get running() { return running; }, get sel() { return sel; },
    handles: (n, id) => id === 'archive' || !!ROOMS[n].hots[id], goRoom, currentStep, progress, roomProgress, qStat, save, refresh, act, pick, look, label, cycle, exitFocus, openDoc, pickIndex: i => { const I = [...s.inv.filter(x => !/^L\d$/.test(x)), ...s.inv.filter(x => /^L\d$/.test(x))]; if (I[i]) pick(I[i]); }, get solving() { return solving; }
  };
}
