// אורז את המשחק לקובץ HTML יחיד שנפתח בלחיצה כפולה: dist/didan-notzach.html
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { posix, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(import.meta.url), '..', '..'), rd = f => readFileSync(join(ROOT, f), 'utf8');
const seen = new Set(), out = [];
function mod(f) {
  if (seen.has(f)) return; seen.add(f);
  const ex = []; let src = rd(f);
  src = src.replace(/^import\s+(.+?)\s+from\s+'(.+?)';$/gm, (_, what, p) => {
    const t = posix.join(posix.dirname(f), p); mod(t);
    return `const ${what.startsWith('*') ? what.replace(/\*\s+as\s+/, '') : what} = __m[${JSON.stringify(t)}];`;
  });
  src = src.replace(/^export\s+(async\s+)?(function|const|let|class)\s+([\w$]+)(.*)$/gm, (all, a, k, name, rest) => {
    ex.push(name); for (const m of k === 'const' ? rest.matchAll(/^\s*=\s*\d+\s*,\s*([\w$]+)\s*=/g) : []) ex.push(m[1]); // const W = 1, H = 2
    return all.replace(/^export\s+/, '');
  });
  src = src.replace(/^export\s*\{([^}]*)\};?$/gm, (_, l) => { ex.push(...l.split(',').map(x => x.trim()).filter(Boolean)); return ''; });
  if (/(^|[;}])\s*(import|export)\s/m.test(src)) throw Error('תחביר מודולים לא נתמך ב-' + f);
  out.push(`__m[${JSON.stringify(f)}] = (() => {\n${src}\nreturn { ${ex.join(', ')} };\n})();`);
}
mod('js/main.js');
const data = Object.fromEntries(['rooms', 'puzzles', 'documents', 'questions'].map(f => [f, JSON.parse(rd(`data/${f}.json`))]));
const safe = s => s.replace(/<\/script/gi, '<\\/script');
const html = rd('index.html')
  .replace('<link rel="stylesheet" href="css/style.css">', () => `<style>${rd('css/style.css')}</style>`)
  .replace('<script src="vendor/three.bundle.js"></script>', () => `<script>${safe(rd('vendor/three.bundle.js'))}</script>`)
  .replace('<script type="module" src="js/main.js"></script>', () => `<script>window.__DATA__ = ${JSON.stringify(data).replace(/</g, '\\u003c')};\n(() => { const __m = {};\n${safe(out.join('\n'))}\n})();</script>`);
mkdirSync(join(ROOT, 'dist'), { recursive: true }); writeFileSync(join(ROOT, 'dist/didan-notzach.html'), html);
console.log(`dist/didan-notzach.html – ${(html.length / 1024).toFixed(0)}KB, ${seen.size} modules`);
