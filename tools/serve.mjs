// שרת סטטי זעיר, ללא תלויות. שימוש: node tools/serve.mjs [port]
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(join(fileURLToPath(import.meta.url), '..', '..'));
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
export const serve = port => new Promise((ok, no) => {
  const s = http.createServer(async (q, r) => {
    try {
      const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = normalize(join(ROOT, p.endsWith('/') ? p + 'index.html' : p));
      if (!f.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) throw 0;
      const b = await readFile(f); r.writeHead(200, { 'content-type': (T[extname(f)] || 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' }); r.end(b);
    } catch { r.writeHead(404); r.end('404'); }
  }).on('error', no).listen(port, '127.0.0.1', () => ok(s));
});
if (process.argv[1] === fileURLToPath(import.meta.url)) { const p = +(process.argv[2] || process.env.PORT || 5747); await serve(p); console.log(`DIDAN NOTZACH: http://localhost:${p}`); }
