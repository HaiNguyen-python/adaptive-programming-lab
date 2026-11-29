/**
 * A module worker that compiles TypeScript and React (JSX) lesson code with the real TypeScript compiler.
 * The compiler (about 3 MB) and its lib files load on first use and are cached by the service worker.
 * Message in: { id, code, react }. Message out: { id, js, errors } or { id, failed }.
 */
import { compileTs, TS_VERSION } from './ts-compile.js';

const TS_URL = `https://cdnjs.cloudflare.com/ajax/libs/typescript/${TS_VERSION}/typescript.min.js`;
const LIB_BASE = `https://cdn.jsdelivr.net/npm/typescript@${TS_VERSION}/lib/`;
let ts = null;
let loading = null;
const libText = new Map();
const libCache = new Map();

// Load the compiler once. Requests that arrive while it loads wait for the same load: loading it twice would
// replace the compiler while another request is still compiling.
function load() {
  if (!loading) {
    loading = fetch(TS_URL)
      .then((res) => { if (!res.ok) throw new Error('could not load TypeScript'); return res.text(); })
      .then((text) => { (0, eval)(text); ts = self.ts; }) // the compiler defines the global `ts`
      .catch((e) => { loading = null; throw e; });
  }
  return loading;
}

// Compile one request at a time, in the order they arrive.
let queue = Promise.resolve();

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

self.onmessage = (e) => {
  const { id, code, react } = e.data;
  queue = queue.then(async () => {
    try {
      await load();
      const r = compileTs(ts, code, readLib, { react, libCache });
      self.postMessage({ id, js: r.js, errors: r.errors });
    } catch (err) {
      self.postMessage({ id, failed: String((err && err.message) || err) });
    }
  });
};
