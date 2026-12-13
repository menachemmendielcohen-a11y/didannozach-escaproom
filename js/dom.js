// עזר קטן ליצירת אלמנטים.
export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v, k === 'onwheel' ? { passive: false } : undefined);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.filter(k => k !== null && k !== undefined && k !== '').map(k => k instanceof Node ? k : String(k)));
  return e;
}
export const $ = s => document.querySelector(s);
