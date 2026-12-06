/**
 * Running learner code. One entry point for all languages:
 *
 *   run(lang, code, options) -> { out, err, results, result, sets, unavailable }
 *
 *   out      text the program printed (SQL: the last result as text)
 *   err      null, or { name, message, line, text }
 *   results  values of the check expressions (Python and JavaScript write items)
 *   result   SQL only: the last result set { columns, values, cells }
 *
 * Python runs on Pyodide in a worker, JavaScript in a fresh worker per run, SQL on sql.js (SQLite).
 * Python and SQL runtimes are fetched the first time they are needed.
 */
import { pageLines, RENDER_GUARD } from './ts-compile.js';
import { RUNTIME } from '../config.js';
import { makeInspect } from './jsfmt.js';
import { flattenCells, sqlCell } from '../engine/content.js';

const unavailable = (what) => ({
  out: '',
  results: [],
  result: null,
  unavailable: true,
  err: {
    name: 'NotLoaded',
    message: `${what} could not be loaded. Check your internet connection and try again.`,
    text: `${what} could not be loaded. Check your internet connection and try again.`,
  },
});

const MAX_OUT = 100000;
/**
 * A program that prints millions of lines inside its time limit would make the page build a huge output box and
 * freeze. Keep the first part, which is all a learner can read anyway, and say so.
 */
export function clampOutput(res) {
  if (res && typeof res.out === 'string' && res.out.length > MAX_OUT) {
    res.out = `${res.out.slice(0, MAX_OUT)}\n… (the output was cut here: it was longer than ${MAX_OUT.toLocaleString('en')} characters)\n`;
  }
  if (res && res.err && typeof res.err.text === 'string' && res.err.text.length > 20000) res.err.text = `${res.err.text.slice(0, 20000)}…`;
  return res;
}

// ---------------------------------------------------------------- Python

const py = { worker: null, ready: null, seq: 0, waiting: new Map(), status: 'idle', version: '', loaded: new Set() };

function pyKill() {
  if (py.worker) py.worker.terminate();
  for (const done of py.waiting.values()) done({ ok: false, error: 'stopped' });
  py.waiting.clear();
  py.worker = null;
  py.ready = null;
  py.loaded = new Set(); // a new worker has no packages yet
  py.status = 'idle';
}

function pyCall(msg, timeoutMs) {
  return new Promise((resolve) => {
    // The worker can be stopped (by another run that timed out) between the caller's check and this call.
    if (!py.worker) { resolve({ ok: false, error: 'stopped' }); return; }
    const id = ++py.seq;
    const timer = setTimeout(() => { py.waiting.delete(id); resolve({ timeout: true }); }, timeoutMs);
    py.waiting.set(id, (data) => { clearTimeout(timer); resolve(data); });
    py.worker.postMessage({ ...msg, id });
  });
}

/** The data libraries a program imports (only these are loaded on demand; everything else is the standard library). */
const DATA_MODULES = { numpy: 'numpy', pandas: 'pandas', sklearn: 'sklearn', scipy: 'scipy', sqlite3: 'sqlite3' };
export function dataModules(code) {
  const found = new Set();
  for (const m of String(code).matchAll(/^\s*(?:import|from)\s+([A-Za-z_]\w*)/gm)) if (DATA_MODULES[m[1]]) found.add(DATA_MODULES[m[1]]);
  return [...found];
}

/** Start loading Python in the background. Safe to call often. */
export function warmUpPython() {
  if (py.ready) return py.ready;
  py.status = 'loading';
  try {
    py.worker = new Worker(new URL('./py-worker.js', import.meta.url));
  } catch (e) {
    py.status = 'failed';
    return Promise.reject(e);
  }
  py.worker.onmessage = (e) => {
    const done = py.waiting.get(e.data.id);
    if (done) { py.waiting.delete(e.data.id); done(e.data); }
  };
  py.worker.onerror = () => { for (const done of py.waiting.values()) done({ ok: false, error: 'worker error' }); py.waiting.clear(); };
  const ready = pyCall({ type: 'init', url: RUNTIME.pyodide }, RUNTIME.loadTimeoutMs).then((r) => {
    if (!r.ok) { pyKill(); py.status = 'failed'; throw new Error(r.error || 'timeout'); }
    py.status = 'ready';
    py.version = r.version;
  });
  py.ready = ready;
  ready.catch(() => {});
  return ready;
}

export const pythonStatus = () => py.status;

async function runPython(code, { stdin = '', checks = [], timeoutMs = RUNTIME.runTimeoutMs } = {}) {
  try { await warmUpPython(); } catch { return unavailable('Python'); }
  const want = dataModules(code).filter((m) => !py.loaded.has(m));
  if (want.length) {
    const r = await pyCall({ type: 'packages', code, modules: want }, RUNTIME.loadTimeoutMs * 2);
    if (r.timeout || !r.ok) {
      if (r.timeout) pyKill();
      const text = 'The data libraries (numpy, pandas, scikit-learn) could not be loaded. They need the internet the first time. Check your connection and try again.';
      return { out: '', results: [], err: { name: 'RunnerError', message: text, text } };
    }
    for (const m of want) py.loaded.add(m);
  }
  const r = await pyCall({ type: 'run', code, stdin, checks }, timeoutMs);
  if (r.timeout) {
    pyKill();
    const text = `Your program ran for more than ${Math.round(timeoutMs / 1000)} seconds, so it was stopped. Check for a loop that never ends.`;
    return { out: '', results: [], err: { name: 'Timeout', message: text, text } };
  }
  if (!r.ok) return { out: '', results: [], err: { name: 'RunnerError', message: r.error, text: r.error } };
  const res = r.result;
  if (res.err && res.err.name === 'EOFError') {
    res.err.text += '\n\ninput() needs someone to type an answer. Here, store the value in a variable instead.';
  }
  return clampOutput(res);
}

// ---------------------------------------------------------------- JavaScript

const JS_WORKER = `"use strict";
const __K = (${makeInspect.toString()})();
const __OFFSET = (() => {
  try { new Function('throw new Error("x")')(); }
  catch (e) { const m = /<anonymous>:(\\d+)|Function:(\\d+)/.exec(String(e.stack)); return m ? Number(m[1] || m[2]) - 1 : null; }
  return null;
})();
self.onmessage = (e) => {
  const { code, checks } = e.data;
  const out = [];
  const log = (...a) => { out.push(__K.formatArgs(a)); };
  const console = { log, info: log, warn: log, error: log, debug: log, table: log };
  let err = null;
  let results = [];
  const checkSrc = checks.map((c) => '(() => { try { return __fmt(' + c + '); } catch (e) { return "\\u26a0 " + e.name; } })()').join(',');
  try {
    const fn = new Function('console', '__fmt', '"use strict";' + code + '\\n;return [' + checkSrc + '];');
    results = fn(console, __K.inspect);
  } catch (e) {
    let line = null;
    const stack = String((e && e.stack) || '');
    const m = /<anonymous>:(\\d+):\\d+|Function:(\\d+):\\d+/.exec(stack);
    if (m && __OFFSET !== null) { line = Number(m[1] || m[2]) - __OFFSET; if (!(line >= 1)) line = null; }
    const name = (e && e.name) || 'Error';
    const message = (e && e.message) || String(e);
    err = { name, message, line, text: name + ': ' + message + (line ? '\\n    at line ' + line : '') };
  }
  setTimeout(() => self.postMessage({ out: out.length ? out.join('\\n') + '\\n' : '', err, results }), 0);
};
`;
let jsWorkerUrl = null;

function runJavaScript(code, { checks = [], timeoutMs = 4000 } = {}) {
  return new Promise((resolve) => {
    if (!jsWorkerUrl) jsWorkerUrl = URL.createObjectURL(new Blob([JS_WORKER], { type: 'text/javascript' }));
    let worker;
    try { worker = new Worker(jsWorkerUrl); } catch { resolve(unavailable('The JavaScript runner')); return; }
    const timer = setTimeout(() => {
      worker.terminate();
      const text = `Your program ran for more than ${Math.round(timeoutMs / 1000)} seconds, so it was stopped. Check for a loop that never ends.`;
      resolve({ out: '', results: [], err: { name: 'Timeout', message: text, text } });
    }, timeoutMs);
    worker.onmessage = (e) => { clearTimeout(timer); worker.terminate(); resolve(clampOutput(e.data)); };
    worker.onerror = (e) => {
      clearTimeout(timer);
      worker.terminate();
      const message = (e && e.message) || 'The program could not run.';
      resolve({ out: '', results: [], err: { name: 'Error', message, text: message } });
    };
    worker.postMessage({ code, checks });
  });
}

// ---------------------------------------------------------------- SQL

const sql = { SQL: null, loading: null, status: 'idle' };

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => { s.remove(); reject(new Error(`could not load ${src}`)); };
    document.head.append(s);
  });
}

export function warmUpSql() {
  if (sql.loading) return sql.loading;
  sql.status = 'loading';
  const loading = loadScript(`${RUNTIME.sqljs}sql-wasm.js`)
    .then(() => window.initSqlJs({ locateFile: (f) => `${RUNTIME.sqljs}${f}` }))
    .then((SQL) => { sql.SQL = SQL; sql.status = 'ready'; })
    .catch((e) => { sql.loading = null; sql.status = 'failed'; throw e; });
  sql.loading = loading;
  loading.catch(() => {});
  return loading;
}

export const sqlStatus = () => sql.status;

/** Run SQL on a fresh copy of the course database. verify: an extra query run afterwards. */
async function runSql(code, { seed = '', verify = '' } = {}) {
  try { await warmUpSql(); } catch { return unavailable('The SQL database'); }
  const db = new sql.SQL.Database();
  const sets = [];
  let err = null;
  try {
    db.run(seed);
    for (const stmt of db.iterateStatements(verify ? `${code}\n;${verify}` : code)) {
      const columns = stmt.getColumnNames();
      if (!columns.length) { stmt.step(); continue; }
      const values = [];
      const cells = [];
      while (stmt.step()) {
        const row = stmt.get(null, { useBigInt: true });
        const vals = [];
        const texts = [];
        for (const v of row) {
          if (typeof v === 'bigint') { vals.push(Number(v)); texts.push(String(v)); continue; }
          vals.push(v);
          texts.push(v instanceof Uint8Array ? '[binary data]' : sqlCell(v, typeof v === 'number'));
        }
        values.push(vals);
        cells.push(texts);
      }
      sets.push({ columns, values, cells });
    }
  } catch (e) {
    const message = (e && e.message) || String(e);
    err = { name: 'SQL error', message, line: null, text: `SQL error: ${message}` };
  } finally {
    db.close();
  }
  const result = sets.length ? sets[sets.length - 1] : null;
  return { out: result ? flattenCells(result.cells) : '', err, results: [], result, sets };
}

// ---------------------------------------------------------------- HTML and CSS

/** A complete page for the preview frame. Links open nowhere and scripts never run. */
export function previewDoc(code) {
  const base = '<base target="_blank">';
  if (/<html[\s>]|<!doctype/i.test(code)) {
    return /<head[^>]*>/i.test(code) ? code.replace(/<head[^>]*>/i, (m) => `${m}${base}`) : `${base}${code}`;
  }
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">${base}`
    + '<style>body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;margin:12px;color:#1b1b1b;background:#fff;line-height:1.5}img{max-width:100%}</style>'
    + `</head><body>${code}</body></html>`;
}

const squash = (s) => String(s).replace(/\s+/g, ' ').trim();
const styleNorm = (s) => String(s).toLowerCase().replace(/\s+/g, '').replace(/["']/g, '');

/**
 * Compare a computed style with the expected value. Pixel sizes may differ a little: on screens scaled to 125% or
 * 150%, browsers snap borders to device pixels, so a 2px border can be reported as 1.6px. Numbers in px therefore
 * match within half a pixel; everything else must match exactly.
 */
export function sameStyle(actual, expected) {
  const a = styleNorm(actual);
  const b = styleNorm(expected);
  if (a === b) return true;
  const num = /-?\d*\.?\d+px/g;
  const an = a.match(num) || [];
  const bn = b.match(num) || [];
  if (!an.length || an.length !== bn.length || a.replace(num, '#') !== b.replace(num, '#')) return false;
  // Scaled screens round borders down to whole device pixels (3px shows as 2.4px at 125%), so allow up to one device pixel.
  const dpr = (typeof globalThis !== 'undefined' && globalThis.devicePixelRatio) || 1;
  const tol = dpr === 1 ? 0.5 : Math.min(0.99, Math.max(0.5, 1 / dpr));
  return an.every((x, i) => Math.abs(parseFloat(x) - parseFloat(bn[i])) <= tol);
}

/** Check a rendered page against a write item's checks. Returns { passed, failures }. */
export function checkWeb(code, checks) {
  return new Promise((resolve) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-same-origin');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;height:600px;border:0;visibility:hidden';
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      const failures = [];
      try {
        const doc = frame.contentDocument;
        const win = frame.contentWindow;
        for (const c of checks) {
          let els = [];
          try { els = [...doc.querySelectorAll(c.sel)]; } catch { els = []; }
          let ok = els.length > 0;
          const el = els[0];
          if (ok && c.count !== undefined) ok = els.length === c.count;
          if (ok && c.text !== undefined) ok = squash(el.textContent) === squash(c.text);
          if (ok && c.attr) {
            for (const [k, v] of Object.entries(c.attr)) {
              const a = el.getAttribute(k);
              if (v === true ? !(a && a.trim()) : a !== v) { ok = false; break; }
            }
          }
          if (ok && c.style) {
            const cs = win.getComputedStyle(el);
            for (const [k, v] of Object.entries(c.style)) {
              if (!sameStyle(cs.getPropertyValue(k), v)) { ok = false; break; }
            }
          }
          if (!ok) failures.push({ type: 'rule', msg: c.msg });
        }
      } catch (e) {
        failures.push({ type: 'error', msg: 'The page could not be checked.' });
      }
      frame.remove();
      resolve({ passed: failures.length === 0, failures });
    };
    // Set the page before adding the frame, and only check once the learner's page (about:srcdoc) has
    // loaded: the frame first loads an empty about:blank page, which must not be checked.
    frame.srcdoc = previewDoc(code);
    frame.addEventListener('load', () => {
      let url = '';
      try { url = frame.contentWindow.location.href; } catch { url = ''; }
      if (url === 'about:srcdoc') finish();
    });
    setTimeout(finish, 4000);
    document.body.append(frame);
  });
}

// ---------------------------------------------------------------- TypeScript and React

const tsc = { worker: null, next: 1, waiting: new Map(), status: 'idle' };

/** Compile TypeScript or React code in the TypeScript worker. Resolves { js, errors } or { failed }. */
function compileInWorker(code, react) {
  if (!tsc.worker) {
    try {
      tsc.worker = new Worker(new URL('./ts-worker.js', import.meta.url), { type: 'module' });
    } catch {
      return Promise.resolve({ failed: 'no worker' });
    }
    tsc.status = 'loading';
    tsc.worker.onmessage = (e) => {
      const done = tsc.waiting.get(e.data.id);
      tsc.waiting.delete(e.data.id);
      tsc.status = e.data.failed ? 'idle' : 'ready';
      if (done) done(e.data);
    };
    tsc.worker.onerror = () => {
      for (const done of tsc.waiting.values()) done({ failed: 'worker error' });
      tsc.waiting.clear();
      tsc.worker = null;
      tsc.status = 'idle';
    };
  }
  const id = tsc.next++;
  return new Promise((resolve) => {
    const timer = setTimeout(() => { if (tsc.waiting.has(id)) { tsc.waiting.delete(id); resolve({ failed: 'timeout' }); } }, 45000);
    tsc.waiting.set(id, (r) => { clearTimeout(timer); resolve(r); });
    tsc.worker.postMessage({ id, code, react });
  });
}

function compileErrorResult(errors) {
  const e = errors[0];
  const where = e.line ? ` (line ${e.line})` : '';
  const more = errors.length > 1 ? `\n(${errors.length - 1} more problem${errors.length > 2 ? 's' : ''} after this one)` : '';
  const text = `This code does not compile${where}:\n${e.message}${more}`;
  return { out: '', results: [], err: { name: 'CompileError', message: e.message, line: e.line, text } };
}

async function runTypeScript(code, options = {}) {
  const c = await compileInWorker(code, false);
  if (c.failed) return unavailable('TypeScript');
  if (c.errors.length) return compileErrorResult(c.errors);
  return runJavaScript(c.js, options);
}

const REACT_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/';
const REACT_SCRIPTS = `<script src="${REACT_BASE}react/18.3.1/umd/react.production.min.js" crossorigin="anonymous"></script><script src="${REACT_BASE}react-dom/18.3.1/umd/react-dom.production.min.js" crossorigin="anonymous"></script>`;
const REACT_STYLE = '<style>body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;margin:12px;color:#1b1b1b;background:#fff;line-height:1.5}button{font:inherit;padding:4px 12px;margin:2px}input{font:inherit;padding:4px 8px}</style>';

/**
 * A page that renders the compiled component `App`. With `probe`, it then does the actions, reads the page text
 * (the same rule as the checker: pageLines) and sends it to the parent window.
 *
 * Three scripts: (1) the page's own setup, which catches every error; (2) the learner's code, alone, so its
 * top-level names (even `root` or `finish`) cannot clash with the page's; (3) rendering and reading, inside a
 * function with private names.
 */
function reactDoc(js, probe = null) {
  const token = probe ? JSON.stringify(probe.token) : 'null';
  // A sent form never loads a new page here (as in the checker), even when the code forgets preventDefault.
  const noLeave = 'window.addEventListener("submit", function (e) { e.preventDefault(); });';
  const setup = noLeave + (probe
    ? `window.__send = function (msg) { if (window.__sent) return; window.__sent = true; parent.postMessage(Object.assign({ reactProbe: ${token} }, msg), '*'); };
    window.addEventListener('error', function (e) { e.preventDefault(); window.__send({ err: { name: (e.error && e.error.name) || 'Error', message: (e.error && e.error.message) || e.message } }); });`
    : `window.addEventListener('error', function (e) { document.body.insertAdjacentHTML('beforeend', '<pre style="color:#b00020;white-space:pre-wrap">' + String((e.error && e.error.name) || 'Error').replace(/</g, '&lt;') + ': ' + String((e.error && e.error.message) || e.message).replace(/</g, '&lt;') + '</pre>'); });`);
  const run = probe ? `(async function () {
    var __lines = (${pageLines.toString()});
    // Effects (useEffect) run after the page is drawn and may update state again: let them finish, as the
    // checker does with act(), before reading the page.
    // A message-channel tick is not slowed down in background tabs (setTimeout is, to 1 s), and it runs after
    // React's own scheduler tasks, which use the same mechanism.
    var __tick = function () { return new Promise(function (r) { var c = new MessageChannel(); c.port1.onmessage = function () { r(); }; c.port2.postMessage(0); }); };
    var __settle = function () { return __tick().then(__tick).then(__tick); };
    try {
      if (typeof App !== 'function') throw new Error('The code needs a component named App.');
      var __root = ReactDOM.createRoot(document.getElementById('root'));
      ReactDOM.flushSync(function () { __root.render(React.createElement(App)); });
      await __settle();
      var __actions = ${JSON.stringify(probe.actions || [])};
      for (var i = 0; i < __actions.length; i++) {
        var a = __actions[i];
        var el = document.querySelectorAll(a.click || a.type)[a.nth || 0];
        if (!el) throw new Error('Nothing on the page matches ' + (a.click || a.type));
        ReactDOM.flushSync(function () {
          if (a.click) el.click();
          else if (el.tagName === 'SELECT') {
            Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, a.text);
            el.dispatchEvent(new Event('change', { bubbles: true }));
          } else {
            Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(el, a.text);
            el.dispatchEvent(new Event('input', { bubbles: true }));
          }
        });
        await __settle();
      }
      var __show = ${JSON.stringify(probe.show || null)};
      var __out = __show ? Array.prototype.map.call(document.querySelectorAll(__show), function (n) { return n.textContent.replace(/\\s+/g, ' ').trim(); }) : __lines(document.getElementById('root'));
      window.__send({ out: __out.join('\\n') });
    } catch (e) { window.__send({ err: { name: e.name || 'Error', message: e.message || String(e) } }); }
  })();` : `(function () {
    if (typeof App !== 'function') throw new Error('The code needs a component named App.');
    ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(App));
  })();`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">${REACT_STYLE}${REACT_SCRIPTS}</head><body><div id="root"></div>
  <script>${setup}
    ${RENDER_GUARD}</script>
  <script>"use strict";
${js.replace(/<\/script/gi, '<\\/script')}</script>
  <script>${run}</script>
  </body></html>`;
}

let probeCount = 0;
/** Render a React component off screen, do the actions and read the page text. Same result shape as other runners. */
async function runReactCode(code, { actions = [], show = null, timeoutMs = 8000 } = {}) {
  const c = await compileInWorker(code, true);
  if (c.failed) return unavailable('React');
  if (c.errors.length) return compileErrorResult(c.errors);
  return new Promise((resolve) => {
    const token = `p${Date.now()}${probeCount++}`;
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts allow-forms');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;height:600px;border:0;visibility:hidden';
    const done = (res) => { window.removeEventListener('message', onMsg); clearTimeout(timer); frame.remove(); resolve(res); };
    const onMsg = (e) => {
      if (e.source !== frame.contentWindow || !e.data || e.data.reactProbe !== token) return;
      if (e.data.err) {
        const { name, message } = e.data.err;
        done({ out: '', results: [], err: { name, message, line: null, text: `${name}: ${message}` } });
      } else done({ out: e.data.out ? `${e.data.out}\n` : '', err: null, results: [] });
    };
    window.addEventListener('message', onMsg);
    const timer = setTimeout(() => {
      // The React files may still be loading on a slow connection, or the code may loop forever.
      done(navigator.onLine === false ? unavailable('React') : { out: '', results: [], err: { name: 'Timeout', message: 'The page took too long.', text: 'The page took too long to show. Check for a loop that never ends.' } });
    }, timeoutMs);
    frame.srcdoc = reactDoc(c.js, { token, actions, show });
    document.body.append(frame);
  });
}

/** A live, clickable preview of a React component (for teach cards, write tasks and worked examples). */
export function reactPreview(code, height = 200) {
  const frame = document.createElement('iframe');
  frame.className = 'preview-frame';
  frame.setAttribute('sandbox', 'allow-scripts allow-forms');
  frame.title = 'Live preview of the component';
  frame.style.height = `${height}px`;
  frame.srcdoc = '<!doctype html><body style="font-family:system-ui;margin:12px;color:#666">Loading the preview…</body>';
  updateReactPreview(frame, code);
  return frame;
}

/** Show new code in a preview frame (compile errors are shown in the frame). */
export async function updateReactPreview(frame, code) {
  const c = await compileInWorker(code, true);
  if (c.failed) { frame.srcdoc = '<!doctype html><body style="font-family:system-ui;margin:12px;color:#666">The preview needs an internet connection the first time.</body>'; return; }
  if (c.errors.length) {
    const e = c.errors[0];
    frame.srcdoc = `<!doctype html><body style="font-family:system-ui;margin:12px"><pre style="color:#b00020;white-space:pre-wrap">This code does not compile${e.line ? ` (line ${e.line})` : ''}:\n${String(e.message).replace(/</g, '&lt;')}</pre></body>`;
    return;
  }
  frame.srcdoc = reactDoc(c.js);
}

// ---------------------------------------------------------------- one entry point

/** Languages that are checked with real compilers but cannot run in the browser. */
export const NATIVE_LANGS = ['java', 'c', 'go', 'rust', 'kotlin', 'csharp', 'swift'];

export function run(lang, code, options = {}) {
  if (lang === 'python') return runPython(code, options);
  if (lang === 'javascript') return runJavaScript(code, options);
  if (lang === 'sql') return runSql(code, options);
  if (lang === 'typescript') return runTypeScript(code, options);
  if (lang === 'react') return runReactCode(code, options);
  // These cannot run in the browser yet (their lessons are checked with the real compilers instead).
  if (NATIVE_LANGS.includes(lang)) return Promise.resolve({ out: '', err: null, results: [], unavailable: true, why: 'This language cannot run in the browser yet.' });
  // The Linux course: its commands are checked on a real Linux by tools/linuxrun.mjs; the browser has no terminal.
  if (lang === 'shell') return Promise.resolve({ out: '', err: null, results: [], unavailable: true, why: 'Terminal commands cannot run in the browser.' });
  return Promise.resolve({ out: '', err: null, results: [] });
}

/** Start loading whatever the language needs, so it is ready when the learner gets to a coding task. */
export function warmUp(lang) {
  if (lang === 'python') warmUpPython().catch(() => {});
  if (lang === 'sql') warmUpSql().catch(() => {});
  if (lang === 'typescript' || lang === 'react') compileInWorker('', lang === 'react').catch(() => {});
}

export function runtimeStatus(lang) {
  if (lang === 'python') return py.status;
  if (lang === 'sql') return sql.status;
  if (lang === 'typescript' || lang === 'react') return tsc.status;
  return 'ready';
}
