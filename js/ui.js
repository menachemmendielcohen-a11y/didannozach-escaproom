// ממשק שמעל העולם: חלונות תפריט, סרגל מתקן, מלאי ושורת קריינות. אינו מכיר את חוקי המשחק.
import { el, $ } from './dom.js';

const stack = [];
export const modalOpen = () => stack.length > 0;
let onAllClosed = () => { };
export const whenClosed = f => { onAllClosed = f; };

export function modal({ title, body, cls = '', closable = true, onClose }) {
  const prev = document.activeElement;
  const close = () => { const i = stack.indexOf(api); if (i < 0) return; stack.splice(i, 1); wrap.classList.add('out'); setTimeout(() => wrap.remove(), 180); if (prev?.isConnected) prev.focus({ preventScroll: true }); onClose?.(); if (!stack.length) onAllClosed(); };
  const win = el('section', { class: 'win ' + cls, role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' }, el('header', {}, el('h2', {}, title), closable ? el('button', { class: 'x', 'aria-label': 'סגור', onclick: close }, '✕') : null), body);
  const wrap = el('div', { class: 'veil', onclick: e => { if (e.target === wrap && closable) close(); } }, win), api = { close, win, closable }; stack.push(api); if (document.pointerLockElement) document.exitPointerLock(); $('#modals').append(wrap); win.focus({ preventScroll: true }); return api;
}
export const closeTop = () => { const t = stack.at(-1); if (t?.closable) { t.close(); return true; } return !!t; };
export const closeAll = () => { [...stack].forEach(m => m.close()); };
addEventListener('keydown', e => { if (e.key !== 'Tab' || !stack.length) return; const f = [...stack.at(-1).win.querySelectorAll('button:not([disabled]),input,select')]; if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); } });

/** סרגל מתקן: כותרת, הנחיה, משוב וכפתורים – בזמן שהשחקן עובד על מתקן תלת־ממדי. */
export function focusBar({ title, text, note, docs = [], onExit }) {
  const msg = el('p', { class: 'msg', 'aria-live': 'polite' }, note || ''), b = $('#focus'); let mt;
  b.replaceChildren(el('div', { class: 'ftop' }, el('button', { class: 'btn', id: 'fExit', onclick: onExit }, '↩ חזרה לחדר'), el('div', {}, el('h2', {}, title), el('p', {}, text), msg), el('div', { class: 'fdocs' }, ...docs.map(([t, f]) => el('button', { class: 'btn', onclick: f }, '📜 ' + t))))); b.hidden = false; document.body.classList.add('focusing');
  return { set(t, k = '') { msg.className = 'msg ' + k; msg.textContent = t; if (k === 'bad') { msg.classList.remove('shake'); void msg.offsetWidth; msg.classList.add('shake'); } clearTimeout(mt); }, clear() { if (msg.classList.contains('bad')) { msg.className = 'msg'; msg.textContent = ''; } } };
}
export const endFocus = () => { $('#focus').hidden = true; document.body.classList.remove('focusing'); };

let sayT;
export function say(t) { const b = $('#say'); b.textContent = t; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => b.classList.remove('on'), 3200 + t.length * 55); }
export const hush = () => { clearTimeout(sayT); $('#say').classList.remove('on'); };

export function drawInventory(inv, sel, names, icons, onPick, onLook, fresh) {
  const L = inv.filter(i => /^L\d$/.test(i)), I = inv.filter(i => !/^L\d$/.test(i)); let n = 0;
  const cell = id => { n++; return el('button', { class: 'slot' + (sel === id ? ' sel' : '') + (fresh === id ? ' fresh' : ''), 'data-item': id, title: names[id][0], 'aria-label': names[id][0], 'aria-pressed': String(sel === id), onclick: () => onPick(id) }, el('img', { src: icons[id], alt: '', draggable: 'false' }), el('em', {}, n)); };
  $('#inv').replaceChildren(...I.map(cell), ...Array.from({ length: Math.max(0, 5 - I.length) }, () => el('span', { class: 'slot empty' })), ...(L.length ? [el('span', { class: 'sep' }), ...L.map(cell)] : []));
  const d = $('#itemdesc'); d.replaceChildren(...(sel ? [el('b', {}, names[sel][0]), ' – ' + names[sel][1] + ' ', el('button', { class: 'lookbtn', onclick: () => onLook(sel) }, '🔍 בחן מקרוב (F)')] : [])); d.hidden = !sel;
}
export function confirmBox(title, text, yes, fn) { const m = modal({ title, cls: 'small', body: el('div', { class: 'pad' }, el('p', {}, text), el('div', { class: 'rowbtn' }, el('button', { class: 'btn gold', onclick: () => { m.close(); fn(); } }, yes), el('button', { class: 'btn', onclick: () => m.close() }, 'ביטול'))) }); }
export const fmtTime = s => `${s / 3600 >= 1 ? Math.floor(s / 3600) + ':' : ''}${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
