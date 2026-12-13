// מלאי: הוספה, הסרה, ושילוב חפצים. פועל על אובייקט המצב בלבד.
const COMBOS = [{ a: 'torchEmpty', b: 'battery', out: 'torch', text: 'הסוללה נכנסת בנקישה, והפנס נדלק!' }];

export const has = (s, id) => s.inv.includes(id);
export const add = (s, id) => { if (!has(s, id)) s.inv.push(id); };
export const remove = (s, id) => { s.inv = s.inv.filter(x => x !== id); };
export function combine(s, a, b) {
  const c = COMBOS.find(c => (c.a === a && c.b === b) || (c.a === b && c.b === a));
  if (!c || !has(s, a) || !has(s, b)) return null;
  remove(s, a); remove(s, b); add(s, c.out);
  return c;
}
