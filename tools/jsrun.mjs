/**
 * Runs JavaScript lesson snippets in Node for the content verifier.
 * Output is formatted with the app's own console formatter and compared with Node's,
 * so a lesson can never show output that differs from what real JavaScript prints.
 */
import vm from 'node:vm';
import util from 'node:util';
import { inspect, formatArgs } from '../js/run/jsfmt.js';

// A lesson snippet may leave a promise rejected with nobody to catch it (the verifier also runs every wrong fill
// chip, for example `Promise.reject([...])` in place of `Promise.all([...])`). In the browser's worker that only
// logs to the developer console; the printed output is what counts. Node would end the whole verifier instead,
// so rejections of promises made inside a snippet's context are ignored here. Promises of the checker itself are
// instances of this realm's Promise, and their rejections still stop the run as before.
let rejectionGuard = false;
function guardSnippetRejections() {
  if (rejectionGuard) return;
  rejectionGuard = true;
  process.on('unhandledRejection', (reason, promise) => {
    if (promise instanceof Promise) throw reason;
  });
}

const captureFn = (watch) =>
  `(() => { const o = {}; ${watch
    .map((n) => `try { o[${JSON.stringify(n)}] = __fmt(${n}); } catch (e) {}`)
    .join(' ')} return o; })`;

/**
 * Add a trace call to every executable line. Lines must hold one full statement each.
 * For loops the call is placed at the start of the body, so the header shows once per turn.
 */
export function instrument(code, watch) {
  const cap = captureFn(watch);
  const hook = (n) => `__t(${n}, ${cap});`;
  const lines = code.split('\n').map((line, i) => {
    const t = line.trim();
    if (!t || t.startsWith('//') || t.startsWith('}')) return line;
    if (/^(for|while)\b.*\{\s*$/.test(t)) return `${line} ${hook(i + 1)}`;
    return `${hook(i + 1)} ${line}`;
  });
  return `${lines.join('\n')}\n;__t(0, ${cap});`;
}

export function runJs(code, { checks = [], trace = null } = {}) {
  guardSnippetRejections();
  const out = [];
  const mismatches = [];
  const steps = [];
  const text = () => (out.length ? `${out.join('\n')}\n` : '');
  const log = (...args) => {
    const mine = formatArgs(args);
    const node = args.map((a) => (typeof a === 'string' ? a : util.inspect(a))).join(' ');
    if (mine !== node) mismatches.push({ mine, node });
    out.push(mine);
  };
  const sandbox = {
    console: { log, info: log, warn: log, error: log, debug: log },
    // The browser runs lessons in a Web Worker, where these standard globals exist; the checker gives them too.
    URL, URLSearchParams, TextEncoder, TextDecoder, structuredClone, atob, btoa,
    __fmt: inspect,
    __t: (line, get) => steps.push({ line, vars: get(), out: text() }),
  };
  const body = trace ? instrument(code, trace) : code;
  const checkSrc = checks
    .map((c) => `(() => { try { return __fmt(${c}); } catch (e) { return '⚠ ' + e.name; } })()`)
    .join(',');
  const source = `"use strict";${body}\n;var __results = [${checkSrc}];`;
  const res = { out: '', err: null, msg: '', steps: trace ? steps : null, results: [], mismatches };
  try {
    // microtaskMode: promise callbacks (await, .then) run right after the code, as in the browser worker, which
    // posts its result one tick later. Real waiting (timers, network) is not supported there either.
    vm.runInNewContext(source, sandbox, { timeout: 2000, microtaskMode: 'afterEvaluate' });
    res.results = Array.from(sandbox.__results || []);
  } catch (e) {
    res.err = e && e.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT' ? 'Timeout' : (e && e.name) || 'Error';
    res.msg = (e && e.message) || String(e);
  }
  res.out = text();
  return res;
}
