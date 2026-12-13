// נקודת הכניסה: טעינת תוכן, תפריטים וחלונות המשחק.
import { el, $ } from './dom.js';
import { createEngine } from './engine.js';
import { freshState, loadGame, loadSettings, saveSettings } from './save.js';
import { startAudio, applyAudio, sfx, setRoomMusic } from './audio.js';
import { modal, closeTop, closeAll, modalOpen, confirmBox, fmtTime, say, whenClosed } from './ui.js';
import { World } from './world/world.js';
import { tex, TEX_NAMES } from './world/textures.js';

const FILES = ['rooms', 'puzzles', 'documents', 'questions'];
async function loadData() {
  if (window.__DATA__) return window.__DATA__;
  const parts = await Promise.all(FILES.map(f => fetch(`data/${f}.json`).then(r => { if (!r.ok) throw Error(f); return r.json(); })));
  return Object.fromEntries(FILES.map((f, i) => [f, parts[i]]));
}

let data, eng, world, settings = loadSettings();
const btn = (t, fn, cls = '') => el('button', { class: 'btn ' + cls, onclick: () => { startAudio(); sfx('click'); fn(); } }, t);

function applySettings() { applyAudio(settings); saveSettings(settings); document.body.classList.toggle('still', !settings.motion); $('#bMute').textContent = settings.muted ? '🔇' : '🔊'; if (world && world.q !== settings.quality) world.setQuality(settings.quality); }

const hud = () => {
  const s = eng.state, step = eng.currentStep(), r = data.rooms.rooms[s.room];
  $('#roomname').textContent = r.name; $('#roomsub').textContent = r.sub;
  $('#how').textContent = step ? data.rooms.steps[step][2] : s.room === 5 ? 'לחץ על השער כדי לעבור דרכו.' : 'לחץ על הדלת הפתוחה כדי לעבור לחדר הבא.'; $('#goal').textContent = step ? data.rooms.steps[step][0] : s.room === 5 ? 'השער פתוח!' : 'הדלת פתוחה. אפשר להמשיך.';
  const p = eng.progress(); $('#bar i').style.width = p + '%'; $('#pct').textContent = p + '%';
};

const FLAGS_MENU = () => false;
function showMenu() {
  closeAll(); if (eng.running) eng.stop(); setRoomMusic(5); const s = loadGame(); document.body.className = 'menu' + (settings.motion ? '' : ' still');
  if (world.scenery !== 'menu') { world.load(1, FLAGS_MENU, { puzzles: data.puzzles }); world.scenery = 'menu'; } world.menuCam = true;
  $('#menu').replaceChildren(el('div', { class: 'title' }, el('p', { class: 'kicker' }, 'תעלומת הספרייה הגדולה'), el('h1', {}, 'דידן נצח'), el('p', { class: 'en', dir: 'ltr' }, 'THE GREAT LIBRARY MYSTERY'),
    el('nav', {}, s ? btn(s.won ? 'חזרה לספרייה' : `המשך משחק · חדר ${s.room}`, () => play(s), 'gold big') : null,
      btn('משחק חדש', () => s ? confirmBox('להתחיל מחדש?', 'ההתקדמות השמורה תימחק.', 'כן, משחק חדש', () => play(freshState())) : play(freshState()), s ? 'big' : 'gold big'),
      btn('הגדרות', showSettings), btn('איך משחקים', showHelp), btn('מקורות וקרדיטים', showCredits))));
}
function play(s) { world.scenery = null; $('#menu').replaceChildren(); $('#victory').replaceChildren(); document.body.className = 'game' + (settings.motion ? '' : ' still'); eng.start(s); $('#time').textContent = fmtTime(s.time); }

function showIntro(n) {
  if (n === 1 && !eng.state.seen.story) { eng.state.seen.story = true; return showStory(() => showIntro(1)); }
  const r = data.rooms.rooms[n], m = modal({ title: `חדר ${n}: ${r.name}`, cls: 'intro', body: el('div', { class: 'pad plain' }, el('p', {}, r.intro), el('h3', {}, 'מה עושים כאן?'), el('ol', {}, ...r.todo.map(t => el('li', {}, t))), el('div', { class: 'rowbtn' }, el('button', { class: 'btn gold', onclick: () => m.close() }, 'הבנתי, מתחילים'))) });
}
/** הסיפור בשלושה עמודים קצרים. */
function showStory(done) {
  const P = data.rooms.story.prologue; let i = 0, over = false; const body = el('div', { class: 'pad plain' }), end = () => { if (!over) { over = true; done?.(); } };
  const draw = () => body.replaceChildren(el('p', { class: 'sub' }, `הסיפור בקצרה · ${i + 1} מתוך ${P.length}`), el('h3', {}, P[i].title), ...P[i].text.map(t => el('p', {}, t)), el('div', { class: 'rowbtn' }, i ? el('button', { class: 'btn', onclick: () => { i--; draw(); } }, 'הקודם') : null, el('button', { class: 'btn gold', onclick: () => { sfx('paper'); if (++i < P.length) draw(); else m.close(); } }, i < P.length - 1 ? 'הבא' : 'הבנתי')));
  draw(); const m = modal({ title: 'דידן נצח – הסיפור', cls: 'prologue', body, onClose: () => setTimeout(end, 0) });
}
function showGlossary() { modal({ title: 'מי ומה', body: el('div', { class: 'pad plain' }, el('dl', { class: 'gloss' }, ...data.rooms.story.glossary.flatMap(([a, b]) => [el('dt', {}, a), el('dd', {}, b)]))) }); }
function showHelp() {
  modal({ title: 'איך משחקים', body: el('div', { class: 'pad' }, el('ul', {}, ...['הליכה: W A S D או החצים. ריצה: Shift. במסך מגע: הג׳ויסטיק שבפינה.', 'מבט: לחץ על החדר, והעכבר יסובב את הראש. Esc משחרר את הסמן. אפשר גם לגרור עם העכבר (בהגדרות).', 'אינטראקציה: כוון אל חפץ ולחץ, או הקש E. צריך לעמוד קרוב אליו.', 'מלאי: בחר חפץ במקשי המספרים או בגלגלת, ואז לחץ על המקום שבו תרצה להשתמש בו. F בוחן חפץ מקרוב.', 'אפשר לשלב שני חפצים: בחר אחד ואז את השני.', 'במתקן: לחץ ישירות על החלקים שלו. ״חזרה לחדר״ או Esc יוצאים ממנו.', 'מסמך ביד: גרור כדי להטות אותו, ולחץ כדי להניח.', 'תיבת הארכיון שבכל חדר מציגה שאלות ידע. אינן חובה, אבל הן משלימות את הסיפור.', 'לכל שלב יש שלוש דרגות רמז (H). מפה: M. יומן: J. המשחק נשמר אוטומטית.'].map(t => el('li', {}, t)))) });
}
function showCredits() {
  const q = data.questions;
  modal({ title: 'מקורות', body: el('div', { class: 'pad' }, el('p', {}, 'התוכן ההיסטורי סוכם מן המקורות האלה:'), el('ul', {}, ...Object.values(q.sources).map(s => el('li', {}, s))), el('p', {}, 'המסמכים במשחק הם סיכומים והמחשות, ולא צילומים של מסמכים מקוריים. הקודים, החפצים והחדרים הם המצאת המשחק. היכן שהמקורות חלוקים, הדבר מצוין.')) });
}

function showSettings() {
  const range = (k, t, lo = 0, hi = 1) => el('label', { class: 'set' }, t, el('input', { type: 'range', min: lo, max: hi, step: .05, value: settings[k], oninput: e => { settings[k] = +e.target.value; applySettings(); }, onchange: () => sfx('pick') }));
  const tog = (k, t) => { const i = el('input', { type: 'checkbox', onchange: e => { settings[k] = e.target.checked; applySettings(); } }); i.checked = settings[k]; return el('label', { class: 'set' }, t, i); };
  modal({ title: 'הגדרות', cls: 'small', body: el('div', { class: 'pad' }, range('music', 'עוצמת מוזיקה'), range('sfx', 'עוצמת צלילים'), tog('muted', 'השתקה מלאה'), el('label', { class: 'set' }, 'איכות גרפית', el('select', { id: 'sQ', onchange: e => { settings.quality = e.target.value; applySettings(); } }, ...[['low', 'מהירה'], ['mid', 'מאוזנת'], ['high', 'גבוהה']].map(([v, t]) => el('option', { value: v, selected: settings.quality === v }, t)))), tog('lock', 'סיבוב מבט חופשי עם העכבר'), range('sens', 'רגישות העכבר', .3, 2.5), tog('labels', 'שמות חפצים'), tog('motion', 'נדנוד הליכה ואנימציות')) });
}
function showPause() {
  const go = fn => () => { m.close(); fn(); };
  const m = modal({ title: 'השהיה', cls: 'small', body: el('div', { class: 'pad col' }, btn('המשך לשחק', () => m.close(), 'gold'), btn('מפת החדרים', go(showMap)), btn('יומן החוקר', go(showJournal)), btn('הסיפור בקצרה', go(() => showStory())), btn('מי ומה – הסבר שמות', go(showGlossary)), btn('הגדרות', go(showSettings)), btn('איך משחקים', go(showHelp)), btn('שמירה ויציאה לתפריט', showMenu)) });
}

function showMap() {
  const s = eng.state;
  const m = modal({ title: 'מפת הספרייה', cls: 'mapwin', body: el('div', { class: 'map' }, ...[1, 2, 3, 4, 5].map(n => {
    const r = data.rooms.rooms[n], open = n <= s.unlocked, [d, t] = eng.roomProgress(n), [qd, qt] = eng.qStat(n);
    return el('button', { class: `mroom r${n}` + (open ? '' : ' locked') + (n === s.room ? ' here' : ''), 'data-room': n, disabled: !open, onclick: () => { m.close(); if (n !== s.room) eng.goRoom(n, true); } },
      el('em', {}, open ? n : '🔒'), el('b', {}, open ? r.name : 'חדר נעול'), el('small', {}, open ? `שלבים ${d}/${t} · שאלות ${qd}/${qt}` : 'פתור את החדר הקודם'), n === s.room ? el('i', {}, 'אתה כאן') : null);
  })) });
}

function showJournal() {
  const s = eng.state, list = el('div', { class: 'jlist' }, ...(s.docs.length ? s.docs.filter(d => data.documents[d]).map(d => el('button', { class: 'jdoc', onclick: () => { closeAll(); eng.openDoc(d); } }, el('b', {}, '📜 ' + data.documents[d].title), el('small', {}, data.documents[d].short))) : [el('p', {}, 'עדיין לא קראת דפים. חפש את סימן הזהב שמרחף מעליהם.')]));
  const ans = data.questions.questions.filter(q => s.q[q.id]?.ok);
  modal({ title: 'יומן החוקר', body: el('div', { class: 'pad' }, el('div', { class: 'rowbtn top' }, btn('הסיפור בקצרה', () => showStory()), btn('מי ומה – הסבר שמות', showGlossary)), el('h3', {}, `דפים שקראת (${s.docs.length})`), list, el('h3', {}, `תשובות שנחשפו (${ans.length}/${data.questions.questions.length})`), el('ol', { class: 'qa' }, ...ans.map(q => el('li', {}, q.q, ' ', el('b', {}, q.options[q.answer]))))) });
}

function showHint() {
  const s = eng.state, id = eng.currentStep();
  if (!id) return modal({ title: 'רמז', cls: 'small', body: el('div', { class: 'pad' }, el('p', {}, s.room === 5 ? 'השער פתוח. לחץ עליו.' : 'סיימת כאן. לחץ על הדלת הפתוחה.')) });
  const [goal, hints] = data.rooms.steps[id], body = el('div', { class: 'pad' });
  const draw = () => {
    const k = s.hints[id] || 0;
    body.replaceChildren(el('p', {}, el('b', {}, 'המטרה: ' + goal)), el('p', { class: 'sub' }, data.rooms.steps[id][2]), ...hints.slice(0, k).map((h, i) => el('p', { class: 'hint h' + i }, el('b', {}, ['רמז קל', 'רמז מכוון', 'פתרון'][i]), h)),
      k < 3 ? el('button', { class: 'btn gold', onclick: () => { s.hints[id] = k + 1; s.hintsUsed++; eng.save(); sfx('paper'); draw(); } }, ['הצג רמז קל', 'הצג רמז מכוון', 'הצג את הפתרון'][k]) : '');
  };
  draw(); modal({ title: 'רמזים', cls: 'small', body });
}

function showVictory(s) {
  closeAll(); sfx('win');
  const qs = Object.values(s.q).filter(q => q.ok).length, t = data.questions.questions.length;
  const conf = Array.from({ length: 70 }, (_, i) => el('i', { style: `left:${i * 37 % 100}%;animation-delay:${(i * 0.13 % 4).toFixed(2)}s;background:${['#f2c14e', '#fff1c4', '#3f7cac', '#b8403a', '#6aa36f'][i % 5]}` }));
  document.body.className = 'victory' + (settings.motion ? '' : ' still'); eng.stop(); world.load(5, () => true, { puzzles: data.puzzles }); world.scenery = 'win'; world.menuCam = true;
  $('#victory').replaceChildren(
    el('div', { class: 'confetti' }, ...conf),
    el('div', { class: 'vbox' }, el('p', { class: 'kicker' }, 'ה׳ טבת תשמ״ז'), el('h1', {}, 'דידן נצח!'),
      el('p', {}, 'השער נפתח, והספרייה שלמה. בית המשפט קבע שהיא שייכת לאגודת חסידי חב״ד, והערעור נדחה. בב׳ כסלו תשמ״ח שבו הספרים הביתה.'),
      el('p', {}, 'אבל הניצחון האמיתי, כפי שאמר הרבי לתלמידים באותו יום, הוא ללמוד בספרים. מאז נקשר ה׳ טבת בקניית ספרים, בתיקונם ובהוספה בתורה.'),
      el('dl', {}, ...[['זמן', fmtTime(s.time)], ['רמזים', s.hintsUsed], ['שאלות ידע', `${qs}/${t}`], ['מסמכים', `${s.docs.length}/${Object.keys(data.documents).length}`]].map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))),
      el('div', { class: 'rowbtn' }, btn('חזרה לספרייה', () => play(loadGame() || s), 'gold'), btn('לתפריט הראשי', showMenu))));
}

const step = t => new Promise(r => { $('#loadtext').textContent = t; setTimeout(r, 20); });
async function boot() {
  document.body.className = 'loading';
  try { data = await loadData(); } catch (e) { $('#loadtext').textContent = 'לא ניתן לטעון את קובצי התוכן. הפעל את start.bat, או פתח את הקובץ dist/didan-notzach.html.'; return; }
  await Promise.race([Promise.all(['400 40px "Suez One"', '700 40px "Frank Ruhl Libre"', '500 40px "Frank Ruhl Libre"'].map(f => document.fonts.load(f, 'אבג').catch(() => 0))), new Promise(r => setTimeout(r, 2500))]);
  for (let i = 0; i < TEX_NAMES.length; i++) { if (i % 2 === 0) await step(`מכינים חומרים: עץ, אבן, נחושת… ${Math.round(i / TEX_NAMES.length * 80)}%`); tex(TEX_NAMES[i]); }
  await step('בונים את הספרייה… 85%'); let icons;
  try { world = new World($('#view'), { modal: modalOpen, hot: id => eng.act(id), empty() { }, far: () => say('התקרב כדי לבדוק.'), released: () => { $('#heldhint').hidden = true; $('#doctext').textContent = ''; }, sfx, motion: () => settings.motion, sens: () => settings.sens, lock: () => settings.lock, settings: () => settings, wheel: d => eng.running && eng.cycle(d), label: (id, l) => id ? eng.label(id, l) : l,
    hover: (l, far, x, y) => { const t = $('#tip'), c = $('#cross'); t.hidden = !l || !settings.labels || !!world.focusS; c.classList.toggle('hot', !!l && !far); $('#view').style.cursor = l ? 'pointer' : 'grab'; if (l) { t.textContent = far ? l + ' · התקרב' : l; t.classList.toggle('far', !!far); } if (!world.locked && x !== undefined) { t.style.left = x + 'px'; t.style.top = y + 'px'; const g = $('#ghost'); g.style.left = x + 'px'; g.style.top = y + 'px'; } else { t.style.left = '50%'; t.style.top = '50%'; $('#ghost').style.left = '50%'; $('#ghost').style.top = '50%'; } } });
    icons = world.icons(); } catch (e) { console.error(e); $('#loadtext').textContent = 'הדפדפן אינו מצליח להפעיל גרפיקה תלת־ממדית (WebGL 2). נסה דפדפן מעודכן, או הפעל בו האצת חומרה.'; return; }
  eng = createEngine(data, world, icons, { env: { puzzles: data.puzzles }, hud, intro: showIntro, victory: showVictory, paused: modalOpen, clock: t => { $('#time').textContent = fmtTime(t); } });
  const on = (id, fn) => $(id).addEventListener('click', () => { startAudio(); sfx('click'); fn(); });
  on('#bPause', showPause); on('#bMap', showMap); on('#bJournal', showJournal); on('#bHint', showHint); on('#bMute', () => { settings.muted = !settings.muted; applySettings(); });
  whenClosed(() => world.relock()); addEventListener('pointerdown', startAudio, { once: true });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (modalOpen()) return void closeTop(); if (!eng.running) return; if (world.held) world.release(); else if (world.focusS) eng.exitFocus(); else showPause(); return; }
    if (!eng.running || modalOpen() || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return; if (e.code === 'KeyF') { if (world.held) world.release(); else if (eng.sel) eng.look(eng.sel); return; } if (world.held) return;
    if (/^Digit[1-9]$/.test(e.code) && !world.focusS) return eng.pickIndex(+e.code[5] - 1); if (e.code === 'KeyH') return showHint(); if (world.focusS) return; ({ KeyM: showMap, KeyJ: showJournal })[e.code]?.();
  });
  const j = $('#stick'), nub = $('#stick i'); let jid = null; const mv = e => { const r = j.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2), l = Math.max(1, Math.hypot(x, y)); world.stick = { x: x / l, y: y / l }; nub.style.transform = `translate(${x / l * 34}px,${y / l * 34}px)`; }, end = () => { jid = null; world.stick = { x: 0, y: 0 }; nub.style.transform = ''; };
  j.addEventListener('pointerdown', e => { jid = e.pointerId; j.setPointerCapture(jid); mv(e); }); j.addEventListener('pointermove', e => e.pointerId === jid && mv(e)); j.addEventListener('pointerup', end); j.addEventListener('pointercancel', end);
  world.setQuality(settings.quality); applySettings(); showMenu(); if (new URLSearchParams(location.search).has('fast')) { window.__eng = eng; window.__world = world; }
}
boot();
