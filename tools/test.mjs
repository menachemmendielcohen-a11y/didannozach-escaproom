// בדיקת קצה-לקצה של העולם התלת־ממדי: הליכה, התנגשויות, וכל החידות בלחיצות עכבר על הדגמים עצמם.
// שימוש: node tools/test.mjs [תיקיית צילומים] [--dist]   |   CHROME=נתיב לדפדפן
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve } from './serve.mjs';
import { open, sleep } from './cdp.mjs';
import { check } from '../js/puzzles/validate.js';

const ROOT = join(fileURLToPath(import.meta.url), '..', '..'), DIST = process.argv.includes('--dist'), SHOTS = process.argv.slice(2).find(a => !a.startsWith('--'));
const J = f => JSON.parse(readFileSync(join(ROOT, 'data', f + '.json'), 'utf8')), P = J('puzzles'), Q = J('questions').questions, RM = J('rooms'), D = J('documents');
const log = [], fails = []; const ok = (c, t) => { log.push([!!c, t]); if (!c) { fails.push(t); console.log('  ✗', t); } else console.log('  ✓', t); };

// בדיקות נתונים
console.log('נתונים');
ok(Q.length === 34 && new Set(Q.map(q => q.id)).size === 34, '34 שאלות עם מזהים ייחודיים');
ok(Q.every(q => q.options[q.answer] && new Set(q.options).size === q.options.length && q.room >= 1 && q.room <= 5), 'לכל שאלה תשובה תקינה וחדר');
ok([6, 8, 7, 7, 6].every((n, i) => Q.filter(q => q.room === i + 1).length === n), 'חלוקת השאלות לחמשת חלקי הרשימה המקורית');
ok(Object.values(RM.steps).every(s => s[1].length === 3), 'שלוש דרגות רמז לכל שלב');
ok(Object.values(D).every(d => d.title && d.short && d.body.length && d.use && d.where), 'לכל דף: תקציר, עובדות, למה הוא עוזר ואיפה הוא');
ok(Q.every(q => D[q.doc]), 'לכל שאלה מצוין הדף שבו התשובה');
ok(Object.values(RM.steps).every(s => s[2]), 'לכל שלב יש הסבר מה עושים');
{ // לחידת ההיגיון פתרון יחיד
  const perm = a => a.length < 2 ? [a] : a.flatMap((x, i) => perm([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p]));
  const at = (p, x) => p.indexOf(x), s = perm(['1', '2', '3', '4', '5']).filter(p => at(p, '1') === 0 && at(p, '3') === 2 && Math.abs(at(p, '2') - at(p, '1')) === 1 && Math.abs(at(p, '5') - at(p, '3')) !== 1);
  ok(s.length === 1 && check(P.shelfLogic, s[0]), 'לחידת הספרים פתרון יחיד');
}

const port = 5799, srv = DIST ? null : await serve(port), B = await open({ shots: SHOTS, size: [1280, 720] }), { ev, until, shot, mouse, key } = B;
const URL0 = (DIST ? pathToFileURL(join(ROOT, 'dist/didan-notzach.html')).href : `http://localhost:${port}/`) + '?fast';
const go = async () => { await B.goto(URL0); await until(`!!window.__eng && document.body.className.includes('menu')`, 120000); };
const calm = () => until(`!__world.wasBusy && !__world.leaving && !__world.auto`, 15000);
// DOM
const dom = async (sel, nth = 0) => { await ev(`Promise.all([...document.querySelectorAll('.veil:not(.out),.veil:not(.out) .win,#inv .fresh')].flatMap(e=>e.getAnimations()).map(a=>a.finished.catch(()=>0))).then(()=>1)`); const p = await ev(`(()=>{const e=document.querySelectorAll(${JSON.stringify(sel)})[${nth}];if(!e)return 'missing';e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,t=document.elementFromPoint(x,y);return t&&(t===e||e.contains(t))?[x,y]:'covered by '+(t&&t.outerHTML.slice(0,80))})()`); if (typeof p === 'string') throw Error(`${p}: ${sel}`); await mouse(...p); };
const W = '#modals .veil:not(.out):last-child ', closeM = async () => { await dom(W + '.x'); await sleep(200); };
// עולם: עומדים בנקודה נגישה מול האובייקט ולוחצים עליו
const hot = async id => { await calm(); const p = await ev(`(()=>{__world.keys.clear();const r=__world.standFor(${JSON.stringify(id)});return r})()`); if (!p) throw Error('לא נגיש: ' + id); await mouse(...p); await calm(); };
const act = async (label, nth = 0) => { await calm(); const p = await ev(`__world.actPoint(${JSON.stringify(label)},${nth})`); if (!p) throw Error(`חלק לא לחיץ: ${label}[${nth}]`); await mouse(p[0], p[1]); };
const held = () => ev(`!!__world.held`), focused = () => ev(`!!__world.focusS`);
const drop = async () => { if (!await held()) throw Error('אין מסמך ביד'); await calm(); await mouse(640, 360); await until(`!__world.held`); await calm(); };
const leave = async () => { await dom('#fExit'); await until(`!__world.focusS`); await calm(); };
const read = async id => { await hot(id); ok(await held(), 'מסמך תלת־ממדי ביד: ' + id); await drop(); };
const item = i => dom(`#inv [data-item="${i}"]`), use = async (i, h) => { await item(i); await hot(h); };
const inv = i => ev(`__eng.state.inv.includes(${JSON.stringify(i)})`), flag = f => ev(`!!__eng.state.flags[${JSON.stringify(f)}]`);
const solved = async (f, name) => { try { await until(`__eng.state.flags[${JSON.stringify(f)}] && !__world.focusS`, 6000); await calm(); ok(true, 'חידה נפתרה: ' + name); } catch { throw Error('לא נפתרה: ' + name); } };
const isBad = async name => ok(await ev(`!!document.querySelector('#focus .msg.bad')`), 'משוב על תשובה שגויה: ' + name);
const order = async (p, shotName) => { const want = p.items.map(i => i.id), cur = [...p.start], txt = id => p.items.find(i => i.id === id).text; for (let i = 0; i < want.length; i++) { const j = cur.indexOf(want[i]); if (j !== i) { await act(txt(cur[i])); await act(txt(cur[j])); [cur[i], cur[j]] = [cur[j], cur[i]]; } } if (shotName) await shot(shotName); await act('בדוק את הסדר'); };
const dial = async (sol, set, shotName) => { for (let i = 0; i < sol.length; i++) { const k = set.indexOf(sol[i]), up = k <= set.length / 2; for (let n = 0; n < (up ? k : set.length - k); n++) await act(up ? 'סובב למעלה' : 'סובב למטה', i); } if (shotName) await shot(shotName); await act('משוך את המנעול'); };
const DIG = [...'0123456789'], LET = [...'אבגדהוזחטיכלמנסעפצקרשת'];
const archive = async n => { await hot('archive'); ok(await focused(), 'תיבת הארכיון ' + n); const qs = Q.filter(q => q.room === n), tab = async i => { await calm(); const p = await ev(`(()=>{const s=__world.focusS,a=s.acts[${i}];const l=a.label;a.label='__t';const r=__world.actPoint('__t');a.label=l;return r})()`); await mouse(p[0], p[1]); }; await tab((qs[0].answer + 1) % 4); await isBad('תיבת הארכיון ' + n); if (n === 1) { await shot('archive'); await dom('.fdocs .btn'); ok(await held(), 'כפתור ״איפה כתובה התשובה?״ פותח את הדף'); await drop(); } for (const q of qs) { await tab(q.answer); if (!await ev(`document.querySelector('#focus .msg').classList.contains('ok')`)) throw Error('תשובה נכונה לא התקבלה: ' + q.q); await act('המשך'); } ok(await ev(`__eng.qStat(${n})[0]`) === qs.length, `כל ${qs.length} השאלות של חדר ${n}`); await act('המשך'); await until(`!__world.focusS`); await calm(); };
const enter = async n => { await hot('door'); await until(`__eng.state.room===${n} && !!document.querySelector('.win.intro')`, 20000); await closeM(); ok(true, `הליכה דרך הדלת לחדר ${n}`); await shot(`room${n}`, 700); await fuzz(n); };
/** הליכה אקראית ארוכה: השחקן לעולם אינו נכנס לקיר או לרהיט ואינו יוצא מן החדר. */
const fuzz = async n => { const r = await ev(`(()=>{const w=__world,p=w.p,s={...p},K=['KeyW','KeyA','KeyS','KeyD'];let bad=0,far=0;for(let i=0;i<6000;i++){if(i%40===0){w.keys.clear();w.keys.add(K[Math.random()*4|0]);w.keys.add(K[Math.random()*4|0]);if(Math.random()<.3)w.keys.add('ShiftLeft');p.yaw+=Math.random()*2-1}w.move(1/30);if(w.blocked(p.x,p.z)||Math.abs(p.x)>w.room.W/2||Math.abs(p.z)>w.room.D/2)bad++;far=Math.max(far,Math.hypot(p.x-s.x,p.z-s.z))}w.keys.clear();Object.assign(p,s,{vx:0,vz:0});return [bad,far]})()`); ok(r[0] === 0 && r[1] > 3, `חדר ${n}: הליכה חופשית והתנגשויות (טווח ${r[1].toFixed(1)} מ׳)`); const nh = await ev(`[...__world.room.hots.keys()].filter(id=>!__eng.handles(${n},id))`); ok(nh.length === 0, `חדר ${n}: לכל אובייקט יש פעולה` + (nh.length ? ': ' + nh : '')); const m = await ev(`[...__world.room.hots.values()].filter(h=>h.on&&!__world.standFor(h.id)).map(h=>h.id)`); ok(m.length === 0, `חדר ${n}: כל האובייקטים נגישים בהליכה` + (m.length ? ': ' + m : '')); };

const story = async () => { await until(`!!document.querySelector('.win.prologue')`, 20000); for (let i = 0; i < 3; i++) { if (i === 0) await shot('story'); await dom(W + '.btn.gold'); } await until(`!document.querySelector('.veil:not(.out) .win.prologue')`); };
let crash = null;
try {
  await B.goto(URL0); await ev(`localStorage.setItem('didan-notzach-settings', JSON.stringify({quality:'${process.argv.includes('--low') ? 'low' : 'mid'}',muted:true}))`).catch(() => { }); const t0 = Date.now(); await go(); console.log(`תפריט (טעינה ${((Date.now() - t0) / 1000).toFixed(1)} שנ׳)`); await shot('menu', 900);
  ok(await ev(`__world.r.getContext() instanceof WebGL2RenderingContext`), 'העולם מרונדר ב-WebGL 2'); ok(await ev(`![...document.querySelectorAll('#menu .btn')].some(b=>b.textContent.includes('המשך'))`), 'אין ׳המשך׳ בלי שמירה');
  await dom('#menu .btn.gold'); await story(); await until(`!!document.querySelector('.win.intro')`, 20000); await closeM();

  console.log('חדר 1'); await shot('room1', 700); { const a = await ev(`({...__world.p})`); await key('KeyW', 700, 'w'); const b = await ev(`({...__world.p})`); ok(a.z - b.z > .4, `W מקדם את השחקן (${(a.z - b.z).toFixed(1)} מ׳)`); await ev(`__world.look(300,0)`); ok(Math.abs(await ev(`__world.p.yaw`) - b.yaw) > .3, 'המצלמה מסתובבת'); } await fuzz(1);
  for (const n of [2, 3, 4, 5]) ok(await ev(`__eng.goRoom(${n})`) === false, `חדר ${n} נעול`); await hot('door'); ok(await ev(`__eng.state.room`) === 1 && !await flag('door1'), 'הדלת הנעולה אינה נפתחת');
  await hot('aguchDoc'); await shot('doc', 700); await drop(); for (const d of ['merkosDoc', 'diary']) await read(d); for (const h of ['clock', 'ladder', 'secretCase', 'lens']) await hot(h);
  for (let i = 1; i <= 6; i++) await hot('card' + i); ok(await ev(`[1,2,3,4,5,6].every(i=>__eng.state.flags['card'+i])`), 'נמצאו שישה חפצים נסתרים'); await item('lens'); await dom('.lookbtn'); ok(await held(), 'בחינת חפץ תלת־ממדי מן המלאי'); await shot('item', 600); await drop(); await item('lens');
  await hot('desk'); const C = P.sortLibraries.cards, bin = b => 'מגש: ' + P.sortLibraries.bins.find(x => x.id === b).name; await shot('p-sort0', 600); for (let i = 0; i < 6; i++) { await act('כרטיס קטלוג', i); await act(bin('aguch')); } await act('בדוק את המיון'); await isBad('מיון'); for (let i = 0; i < 6; i++) if (C[i].bin === 'merkos') { await act('כרטיס קטלוג', i); await act(bin('merkos')); } await shot('p-sort'); await act('בדוק את המיון'); await solved('sort', 'מיון הספריות');
  await hot('cabinet'); ok(!await flag('cabinet'), 'ארון הזכוכית נעול בלי מפתח'); await use('brassKey', 'cabinet'); await drop(); await hot('cabinet'); await act('בדוק את הסדר'); await isBad('ציר זמן'); await order(P.timelineLibrary, 'p-order'); await solved('timeline', 'ציר הזמן של הספרייה'); await shot('secret', 900);
  await use('lens', 'crate'); await drop(); await hot('crate'); await act('משוך את המנעול'); await isBad('מנעול ספרות'); await dial(P.crateLock.solution, DIG, 'p-digits'); await solved('crate', 'מנעול הארגז'); await drop(); await archive(1); await use('doorKey', 'door'); ok(await inv('L1'), 'אות זהב 1'); await shot('door-open', 700);
  await ev(`__eng.save()`); const before = await ev(`JSON.stringify({...__eng.state,time:0})`); await go(); await dom('#menu .btn.gold'); await until(`__eng.running`); await calm(); ok(await ev(`JSON.stringify({...__eng.state,time:0})`) === before, 'שמירה וטעינה משחזרות את כל המצב'); await enter(2);

  console.log('חדר 2'); await hot('board'); ok(!await focused(), 'אין השוואת מדפים בחושך'); await hot('keypad'); ok(!await focused(), 'לוח המקשים כבוי בלי חשמל'); await hot('under'); ok(!await inv('fuse'), 'הנתיך מוסתר בלי פנס');
  await hot('torchItem'); await hot('toolbox'); await item('battery'); await item('torchEmpty'); ok(await inv('torch') && !await inv('battery'), 'שילוב סוללה ופנס'); await drop(); await shot('torch', 600); await use('torch', 'under'); await use('fuse', 'fusebox'); ok(await flag('power'), 'החשמל חזר'); await shot('power', 900);
  for (const h of ['log', 'gematria', 'inventory', 'suitcase']) await read(h); await hot('camera'); await hot('shelfA'); const cell = i => `מדף ${(i / P.missingBooks.cols | 0) + 1}, מקום ${i % P.missingBooks.cols + 1}`; await hot('board'); await act(cell(4)); await isBad('מצא את ההבדלים'); for (const c of P.missingBooks.missing) { await act(cell(c)); if (c === 15) await shot('p-diff'); } await solved('diff', 'מצא את ההבדלים');
  await use('lockerKey', 'locker'); await hot('monitor'); await use('tape', 'monitor'); await act('סמן כראיה'); await isBad('הקלטות'); for (let i = 0; i < 3; i++) await act('הקלטת הבאה'); await shot('p-tapes', 1500); ok(await ev(`__world.cc==='live'`), 'שידור חי ממצלמת האבטחה'); await act('סמן כראיה'); await solved('tapes', 'זיהוי ההקלטה'); await read('drawer'); await archive(2);
  await hot('keypad'); for (const k of '123') await act('מקש ' + k); await act('מקש ✔'); await isBad('לוח מקשים'); for (const k of P.vaultCode.solution) await act('מקש ' + k); await shot('p-keypad'); await act('מקש ✔'); await solved('door2', 'קוד הגימטרייה'); await enter(3);

  console.log('חדר 3'); for (const h of ['instructions', 'chanukahNote', 'radio']) await read(h); for (const h of ['map', 'clip3', 'clip1', 'clip2']) await hot(h);
  await hot('table'); { const cur = [...P.newspaper.start]; for (let i = 0; i < 6; i++) { const j = cur.indexOf(i); if (j !== i) { await act(`קטע ${cur[i] + 1}`); await act(`קטע ${cur[j] + 1}`); [cur[i], cur[j]] = [cur[j], cur[i]]; } if (i === 2) await shot('p-jigsaw'); } } await solved('news', 'הרכבת העיתון'); await drop();
  const hb = n => ['', 'א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ז׳', 'ח׳', 'ט׳', 'י׳', 'י״א', 'י״ב', 'י״ג', 'י״ד', 'ט״ו', 'ט״ז', 'י״ז', 'י״ח', 'י״ט', 'כ׳', 'כ״א', 'כ״ב', 'כ״ג', 'כ״ד'][n] + ' בתמוז'; await hot('calendar'); await act(hb(5)); await act('אשר את הסימון'); await isBad('לוח שנה'); await act(hb(5)); for (const n of P.calendar.solution) await act(hb(n)); await shot('p-calendar'); await act('אשר את הסימון'); await solved('calendar', 'לוח השנה'); await shot('niche', 700);
  await hot('calendar'); ok(await inv('matches') && await inv('blankLetter'), 'גומחה סודית נפתחה'); await use('blankLetter', 'lamp'); await shot('cipher', 600); ok(await flag('cipher'), 'כתב הסתרים נגלה'); await drop(); await hot('menorah'); ok(!await focused(), 'אין הדלקה בלי גפרורים'); await use('matches', 'menorah'); const cup = i => act(`קנה ${i + 1} מימין`); await cup(0); await cup(0); await isBad('חנוכייה'); await sleep(400); for (let i = 0; i < 5; i++) await cup(i); for (let i = 4; i >= 0; i--) { await cup(i); if (i === 1) await shot('p-menorah'); } await solved('menorah', 'הדלקת החנוכייה'); await drop();
  await archive(3); await hot('door'); await act('משוך את המנעול'); await isBad('מנעול אותיות'); await dial(P.wordLock.solution, LET, 'p-letters'); await solved('door3', 'צופן אתב״ש ומנעול האותיות'); await shot('room3-end', 700); await enter(4);

  console.log('חדר 4'); for (const h of ['courtLog', 'parties', 'testimonyDoc']) await read(h); await hot('cabinet'); ok(!await flag('fileOpen'), 'ארון התיקים נעול בלי מפתח'); await hot('bench'); await hot('door'); ok(await ev(`__eng.state.room`) === 4, 'אין יציאה לפני פסק הדין');
  await hot('evidence'); await act('בדוק את הסדר'); await isBad('תיקי הראיות'); await order(P.caseTimeline, 'p-files'); await solved('files', 'סדר תיקי הראיות'); await use('fileKey', 'cabinet'); await drop(); await hot('cabinet'); await act('סמן שורה זו', 0); await isBad('ניתוח מסמך'); await shot('p-highlight'); await act('סמן שורה זו', 2); await solved('marx', 'ניתוח מסמך המפתח');
  const PP = P.people.pairs; await hot('people'); for (let i = 0; i < 5; i++) { await act(PP[i].left); await act(PP[(i + 1) % 5].right); } await act('אשר את הלוח'); await isBad('התאמה'); for (const p of PP) { await act(p.left); await act(p.right); } await shot('p-match'); await act('אשר את הלוח'); await solved('people', 'התאמת אנשים לתפקידים');
  const say = async p => { const used = []; for (const w of p.solution) { const i = p.tiles.findIndex((t, k) => t === w && !used.includes(k)); used.push(i); await act(w, p.tiles.slice(0, i).filter(t => t === w).length); } }; await hot('witness'); for (const t of P.testimony.tiles) await act(t); await isBad('שחזור עדות'); await sleep(400); await act(P.testimony.solution[0]); await act(P.testimony.solution[1]); await shot('p-witness'); for (const w of P.testimony.solution.slice(2)) await act(w); await solved('witness', 'שחזור העדות');
  for (const i of [1, 2, 3]) await use('seal' + i, 'scales'); await ev(`__world.standFor('scales')`); await shot('scales', 900); await archive(4); await hot('gavelItem'); await use('gavel', 'bench'); ok(await flag('gavel'), 'המאזניים והפטיש: פסק הדין ניתן'); await enter(5);

  console.log('חדר 5'); await hot('gate'); ok(!await focused(), 'השער דורש שבע אותיות'); await read('stander'); await hot('chandelier'); for (const i of [2, 4]) await act(`מנורה ${i}`); await shot('p-lamps'); await act('מנורה 7'); await solved('lamps', 'שבע המנורות'); await hot('L5');
  await hot('shelf'); await hot('crates'); await use('books', 'shelf'); await act('בדוק את הסדר'); await isBad('חידת היגיון'); await order(P.shelfLogic, 'p-logic'); await solved('shelf', 'חידת ההיגיון של הספרים'); await hot('L6'); await read('shelf'); await hot('chest'); await act('משוך את המנעול'); await isBad('תיבה'); await dial(P.lastBooks.solution, DIG); await solved('chest', 'תיבת הספרים האחרונים'); await hot('L7'); await archive(5); await ev(`(()=>{const p=__world.p;p.x=0;p.z=3.6;p.yaw=0;p.pitch=0})()`); await shot('room5-lit', 700);
  for (const [b, n] of [['#bMap', 'map'], ['#bJournal', 'journal'], ['#bPause', 'pause']]) { await dom(b); await shot(n); await closeM(); } ok(true, 'מפה, יומן והשהיה נפתחים'); await dom('#bHint'); for (let i = 0; i < 3; i++) await dom(W + '.btn'); ok(await ev(`document.querySelectorAll('.hint').length`) === 3, 'שלוש דרגות רמז'); await closeM();
  await dom('#bMap'); await dom('[data-room="1"]'); await until(`__eng.state.room===1`); await sleep(600); await dom('#bMap'); await dom('[data-room="5"]'); await until(`__eng.state.room===5`); await sleep(600); ok(true, 'חזרה לחדר קודם דרך המפה');
  await hot('gate'); await shot('p-gate', 700); for (const t of ['צ', 'ן', 'ח', 'י', 'נ']) await act(t); await act('ד', 0); await act('ד', 1); await isBad('שער'); await sleep(400); await say(P.finalGate); await until(`document.body.classList.contains('victory')`, 20000); ok(await flag('gate'), 'חידה נפתרה: שער הספרייה'); await shot('victory', 1500);
  ok(await ev(`__eng.progress()`) === 100, 'התקדמות 100%'); await go(); ok(await ev(`document.querySelector('#menu .btn.gold').textContent.includes('חזרה')`), 'הניצחון נשמר');
  await ev(`localStorage.setItem('didan-notzach-save','{"v":1,"room":5,"unlocked":1}')`); await go(); ok(true, 'שמירה פגומה אינה מפילה את המשחק');
  await B.view(844, 390, true); await dom('#menu .btn.gold'); await story(); await until(`!!document.querySelector('.win.intro')`, 20000); await closeM(); await hot('lens'); ok(await inv('lens'), 'מסך טלפון לרוחב: אפשר לאסוף חפץ'); await shot('mobile', 700);
  if (process.argv.includes('--quality')) for (const q of ['low', 'mid', 'high']) { await ev(`__world.setQuality('${q}')`); await sleep(1500); await shot('q-' + q); ok(true, 'איכות ' + q); }
} catch (e) { crash = e; fails.push(e.message); console.log('  ✗ נעצר:', e.message, '\n   ', e.stack.split('\n').slice(1, 5).map(l => l.replace(/.*tools\//, '')).join(' | ')); await shot('CRASH').catch(() => { }); }
const errs = [...new Set(B.errors)].filter(e => !/X3595|X4000/.test(e)); ok(errs.length === 0, 'אין שגיאות בקונסולה' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
console.log(`\n${log.filter(l => l[0]).length}/${log.length} בדיקות עברו${DIST ? ' (קובץ יחיד)' : ''}`); await B.close(); srv?.close(); process.exit(fails.length ? 1 : 0);
