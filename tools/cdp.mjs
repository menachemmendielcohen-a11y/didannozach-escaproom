// דפדפן נסתר לבדיקות: Chrome/Edge דרך פרוטוקול DevTools, ללא תלויות.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function open({ shots, size = [1600, 900] } = {}) {
  const exe = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && existsSync(p));
  const prof = mkdtempSync(join(tmpdir(), 'dn-')), ch = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${prof}`, `--window-size=${size}`, '--no-first-run', '--mute-audio', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files', 'about:blank']);
  const wsUrl = await new Promise((r, no) => { let b = ''; ch.stderr.on('data', d => { b += d; const m = /ws:\/\/\S+/.exec(b); if (m) r(m[0]); }); setTimeout(() => no(Error('הדפדפן לא עלה')), 20000); });
  const base = wsUrl.replace('ws://', 'http://').split('/devtools')[0], tab = (await (await fetch(base + '/json')).json()).find(t => t.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map(), errors = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled' && /error|warning/.test(m.params.type)) errors.push(m.params.args.map(a => a.description || a.value).join(' ').slice(0, 600)); else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/fonts\.g|ERR_INTERNET|ERR_NAME/.test(m.params.entry.url + m.params.entry.text)) errors.push(m.params.entry.text + ' ' + m.params.entry.url); };
  const cdp = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async x => { const r = await cdp('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) throw Error(r.result.exceptionDetails.exception?.description + '\n' + x.slice(0, 300)); return r.result.result.value; };
  const until = async (x, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(x).catch(() => false)) return true; await sleep(25); } throw Error('timeout: ' + x); };
  const view = (w, h, mobile = false) => cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
  for (const d of ['Page', 'Runtime', 'Log']) await cdp(d + '.enable'); await view(...size); if (shots) mkdirSync(shots, { recursive: true });
  const shot = async (n, ms = 450) => { if (!shots) return; await sleep(ms); const r = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 84 }); writeFileSync(join(shots, n + '.jpg'), Buffer.from(r.result.data, 'base64')); };
  const mouse = async (x, y, b = 'left') => { await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x, y, button: b, clickCount: 1 }); await ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))'); };
  const key = async (code, ms = 60, k = code) => { const p = { code, key: k, windowsVirtualKeyCode: k.length === 1 ? k.toUpperCase().charCodeAt(0) : { Escape: 27, Shift: 16 }[k] || 0 }; await cdp('Input.dispatchKeyEvent', { type: 'keyDown', ...p }); await sleep(ms); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...p }); };
  return { cdp, ev, until, shot, mouse, key, view, errors, goto: url => cdp('Page.navigate', { url }), close: async () => { ws.close(); ch.kill(); await sleep(500); try { rmSync(prof, { recursive: true, force: true }); } catch { } } };
}
