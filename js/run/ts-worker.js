/**
 * A module worker that compiles TypeScript and React (JSX) lesson code with the real TypeScript compiler.
 * The compiler (about 3 MB) and its lib files load on first use and are cached by the service worker.
 * Message in: { id, code, react }. Message out: { id, js, errors } or { id, failed }.
 */
import { compileTs, TS_VERSION } from './ts-compile.js';

const TS_URL = `https://cdnjs.cloudflare.com/ajax/libs/typescript/${TS_VERSION}/typescript.min.js`;
const LIB_BASE = `https://cdn.jsdelivr.net/npm/typescript@${TS_VERSION}/lib/`;
let ts = null;
const libText = new Map();
const libCache = new Map();

async function load() {
  if (ts) return;
  const res = await fetch(TS_URL);
  if (!res.ok) throw new Error('could not load TypeScript');
  (0, eval)(await res.text()); // the compiler defines the global `ts`
  ts = self.ts;
}

// The compiler asks for lib files while it works, so they are read synchronously (allowed inside a worker).
function readLib(name) {
  if (libText.has(name)) return libText.get(name);
  let text = null;
  try {
    const x = new XMLHttpRequest();
    x.open('GET', LIB_BASE + name, false);
    x.send();
    if (x.status === 200) text = x.responseText;
  } catch { text = null; }
  libText.set(name, text);
  return text;
}

self.onmessage = async (e) => {
  const { id, code, react } = e.data;
  try {
    await load();
    const r = compileTs(ts, code, readLib, { react, libCache });
    self.postMessage({ id, js: r.js, errors: r.errors });
  } catch (err) {
    self.postMessage({ id, failed: String((err && err.message) || err) });
  }
};
