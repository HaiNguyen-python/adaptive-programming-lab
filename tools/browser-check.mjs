#!/usr/bin/env node
/**
 * Drive the real app in headless Chrome (or Edge) for checks the Node tests cannot do: real Web Workers, Pyodide,
 * layout, screenshots, console errors. No dependencies: it serves the project itself and talks to the browser over
 * the DevTools protocol (Node 22+ has a built-in WebSocket).
 *
 *   node tools/browser-check.mjs --page _probe.html --wait "document.body.dataset.done" --read "document.getElementById('o').textContent"
 *   node tools/browser-check.mjs --page index.html --shot out.png --size 390x844 --mobile --theme night
 *
 * Options
 *   --page <path>       file under the project root to open (default index.html); add ?query yourself if needed
 *   --wait <js>         JavaScript expression; the run continues when it becomes true (default: page load + 1.5 s)
 *   --read <js>         expression whose value is printed at the end (strings printed as they are)
 *   --eval <js>         expression run after the page is ready and before reading (may be async)
 *   --shot <file.png>   save a screenshot (full page) after waiting
 *   --size <WxH>        viewport, default 1280x800        --mobile   emulate a phone (touch, device pixel ratio 2)
 *   --theme <night|day> sets localStorage key used by the app before the page loads (if the app reads it)
 *   --timeout <ms>      give up waiting after this long (default 120000)
 *   --seed <file.json>  localStorage entries { key: value } written before the page's scripts run
 *   --chrome <path>     browser executable (or set CHROME_PATH)
 * Prints "[finished]" or "[timed out]", then the --read value, then any console errors and uncaught exceptions.
 * Tip: put temporary probe pages in the project root with a name starting with "_" and delete them afterwards.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const key = a.slice(2);
  const next = process.argv[i + 1];
  if (next === undefined || next.startsWith('--')) args[key] = true; else { args[key] = next; i++; }
}
const timeout = Number(args.timeout) || 120000;
const [vw, vh] = String(args.size || '1280x800').split('x').map(Number);

function findBrowser() {
  const cands = [args.chrome, process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
  const hit = cands.find((p) => fs.existsSync(p));
  if (hit) return hit;
  // Edge sometimes lives in a versioned EdgeCore folder.
  const core = 'C:/Program Files (x86)/Microsoft/EdgeCore';
  if (fs.existsSync(core)) for (const v of fs.readdirSync(core)) { const p = `${core}/${v}/msedge.exe`; if (fs.existsSync(p)) return p; }
  throw new Error('No Chrome or Edge found. Pass --chrome <path> or set CHROME_PATH.');
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || file.includes(`${path.sep}node_modules${path.sep}.`)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(data);
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-'));
const port = 9400 + Math.floor(Math.random() * 500);
const chrome = spawn(findBrowser(), ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const problems = [];
let exitCode = 0;
try {
  let targets = null;
  for (let i = 0; i < 60 && !targets; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(200); } }
  if (!targets) throw new Error('The browser did not start.');
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0;
  const waiting = new Map();
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data);
    if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); return; }
    if (d.method === 'Runtime.exceptionThrown') { const e = d.params.exceptionDetails; problems.push(`uncaught: ${(e.exception && e.exception.description) || e.text}`.slice(0, 400)); }
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') problems.push(`console.error: ${d.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`.slice(0, 400));
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') problems.push(`log: ${d.params.entry.text} ${d.params.entry.url || ''}`.slice(0, 300));
  });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async (expression, awaitPromise = false) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
    if (r.result && r.result.exceptionDetails) throw new Error(`evaluate failed: ${r.result.exceptionDetails.text} ${(r.result.exceptionDetails.exception || {}).description || ''}`);
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: vw, height: vh, deviceScaleFactor: args.mobile ? 2 : 1, mobile: !!args.mobile });
  if (args.mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const seed = args.seed ? JSON.parse(fs.readFileSync(args.seed, 'utf8')) : {};
  if (args.theme && args.theme !== true) seed['hcl.theme'] = args.theme;
  if (Object.keys(seed).length) {
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { const s = ${JSON.stringify(seed)}; for (const k in s) localStorage.setItem(k, typeof s[k] === 'string' ? s[k] : JSON.stringify(s[k])); } catch {}` });
  }
  const page = args.page && args.page !== true ? args.page : 'index.html';
  await send('Page.navigate', { url: `${base}/${page.replace(/^\//, '')}` });
  const t0 = Date.now();
  let done = false;
  if (args.wait && args.wait !== true) {
    while (Date.now() - t0 < timeout) {
      try { if ((await evaluate(`!!(${args.wait})`)) === true) { done = true; break; } } catch { /* page still loading */ }
      await sleep(400);
    }
  } else { await sleep(1500); done = true; }
  if (args.eval && args.eval !== true) { try { await evaluate(args.eval, true); } catch (e) { problems.push(`eval: ${e.message}`); } await sleep(300); }
  if (args.shot && args.shot !== true) {
    const full = await send('Page.getLayoutMetrics');
    const size = full.result && (full.result.cssContentSize || full.result.contentSize);
    const clip = size ? { x: 0, y: 0, width: Math.ceil(size.width), height: Math.min(Math.ceil(size.height), 8000), scale: 1 } : undefined;
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, ...(clip ? { clip } : {}) });
    fs.writeFileSync(path.resolve(String(args.shot)), Buffer.from(shot.result.data, 'base64'));
    console.log(`[screenshot] ${path.resolve(String(args.shot))}`);
  }
  console.log(done ? '[finished]' : '[timed out]');
  if (!done) exitCode = 2;
  if (args.read && args.read !== true) { const v = await evaluate(args.read); console.log(typeof v === 'string' ? v : JSON.stringify(v)); }
  if (problems.length) { console.log(`[console errors: ${problems.length}]`); for (const p of problems.slice(0, 30)) console.log(`  ${p}`); }
  ws.close();
} catch (e) {
  console.error(`browser-check failed: ${e.message}`);
  exitCode = 1;
} finally {
  // Stop the whole browser process tree (it starts helper processes that keep the profile folder open),
  // then delete the temporary profile, retrying for a few seconds. Leaving profiles behind fills the disk.
  try {
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
    else chrome.kill('SIGKILL');
  } catch { /* already gone */ }
  server.close();
  const cleanup = async () => {
    for (let i = 0; i < 12; i++) {
      try { fs.rmSync(profile, { recursive: true, force: true }); if (!fs.existsSync(profile)) break; } catch { /* still locked */ }
      await sleep(500);
    }
    process.exit(exitCode);
  };
  cleanup();
}
