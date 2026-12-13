// אימות פתרונות: פונקציות טהורות, ללא DOM. כל הפתרונות מגיעים מ-data/puzzles.json.
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const sameSet = (a, b) => same([...a].sort((x, y) => x - y), [...b].sort((x, y) => x - y));

const CHECKS = {
  sort: (d, v) => d.cards.every(c => v[c.id] === c.bin),
  order: (d, v) => same(v, d.items.map(i => i.id)),
  digits: (d, v) => v === d.solution,
  letters: (d, v) => v === d.solution,
  diff: (d, v) => sameSet(v, d.missing),
  tapes: (d, v) => v === d.solution,
  jigsaw: (d, v) => v.length === d.cols * d.rows && v.every((p, i) => p === i),
  calendar: (d, v) => sameSet(v, d.solution),
  // מציבים מימין (0) לשמאל, מדליקים מן החדש לישן
  menorah: (d, v) => sameSet(v.placed, [...Array(d.candles).keys()]) && same(v.lit, [...Array(d.candles).keys()].reverse()),
  highlight: (d, v) => v === d.solution,
  match: (d, v) => d.pairs.every(p => v[p.id] === p.id),
  sentence: (d, v) => same(v.map(i => d.tiles[i]), d.solution),
  lamps: (d, v) => v.length === d.start.length && v.every(x => x === 1)
};
export const check = (def, value) => !!CHECKS[def.type]?.(def, value);
export const pressLamp = (v, i) => v.map((x, j) => Math.abs(i - j) <= 1 ? 1 - x : x);
