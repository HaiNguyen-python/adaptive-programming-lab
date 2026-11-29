/**
 * Runs TypeScript and React lesson snippets in Node for the content checker.
 *  - TypeScript: compiled with the real compiler (strict). Type errors give err 'CompileError'; otherwise the
 *    JavaScript runs exactly like a JavaScript lesson (tools/jsrun.mjs).
 *  - React: the component file is compiled, `App` is rendered with React 18 into a jsdom page, optional actions
 *    (clicks and typing) run, and the output is the text of the elements matched by `show`, one line per element,
 *    spaces squashed (default: every element that shows text, see pageLines). The browser runner does the same in a real page.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { compileTs, pageLines, RENDER_GUARD } from '../js/run/ts-compile.js';
import { runJs } from './jsrun.mjs';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const NM = path.join(path.dirname(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))), 'node_modules');
const LIB_DIR = path.dirname(require.resolve('typescript/lib/lib.es2022.d.ts'));
const libCache = new Map();
export function readLib(name) {
  if (!libCache.has(name)) {
    const p = path.join(LIB_DIR, name);
    libCache.set(name, fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null);
  }
  return libCache.get(name);
}

function compileError(errors) {
  const e = errors[0];
  return { out: '', err: 'CompileError', msg: e.message, line: e.line, results: [], mismatches: [] };
}

export function runTs(code, opts = {}) {
  const { js, errors } = compileTs(ts, code, readLib);
  if (errors.length) return compileError(errors);
  return runJs(js, opts);
}

const squash = (s) => String(s).replace(/\s+/g, ' ').trim();

let jsdomMod = null;
export async function runReact(code, { actions = [], show = null } = {}) {
  const { js, errors } = compileTs(ts, code, readLib, { react: true });
  if (errors.length) return compileError(errors);
  if (!jsdomMod) jsdomMod = await import('jsdom');
  const dom = new jsdomMod.JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true });
  const win = dom.window;
  const logs = [];
  win.console = { log: (...a) => logs.push(a.join(' ')), info() {}, warn() {}, error() {}, debug() {} };
  // React 18 checks this global to allow act() outside a test runner.
  win.IS_REACT_ACT_ENVIRONMENT = true;
  try {
    win.eval(fs.readFileSync(path.join(NM, 'react', 'umd', 'react.development.js'), 'utf8'));
    win.eval(fs.readFileSync(path.join(NM, 'react-dom', 'umd', 'react-dom.development.js'), 'utf8'));
    win.eval(RENDER_GUARD);
    win.eval(`${js}\n;window.__App = typeof App === 'function' ? App : null;`);
    if (!win.__App) return { out: '', err: 'Error', msg: 'The code needs a component named App.', results: [], mismatches: [] };
    const act = win.React.act || win.ReactDOM.act || ((f) => f());
    const errorsSeen = [];
    win.addEventListener('error', (e) => { errorsSeen.push(e.error || e); e.preventDefault(); });
    act(() => { win.ReactDOM.createRoot(win.document.getElementById('root')).render(win.React.createElement(win.__App)); });
    for (const a of actions) {
      act(() => {
        const el = win.document.querySelectorAll(a.click || a.type)[a.nth || 0];
        if (!el) throw new Error(`no element matches ${a.click || a.type}`);
        if (a.click) el.click();
        else if (el.tagName === 'SELECT') {
          // A select menu: choose the option with this value; React listens for 'change'.
          Object.getOwnPropertyDescriptor(win.HTMLSelectElement.prototype, 'value').set.call(el, a.text);
          el.dispatchEvent(new win.Event('change', { bubbles: true }));
        } else {
          const proto = el.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
          Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, a.text);
          el.dispatchEvent(new win.Event('input', { bubbles: true }));
        }
      });
    }
    if (errorsSeen.length) throw errorsSeen[0];
    const out = (show ? [...win.document.querySelectorAll(show)].map((el) => squash(el.textContent)) : pageLines(win.document.getElementById('root'))).join('\n');
    return { out: out ? `${out}\n` : '', err: null, msg: '', results: [], mismatches: [], logs };
  } catch (e) {
    const name = (e && e.name) || 'Error';
    return { out: '', err: name, msg: (e && e.message) || String(e), results: [], mismatches: [] };
  } finally {
    win.close();
  }
}
