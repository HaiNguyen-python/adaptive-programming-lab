#!/usr/bin/env node
/**
 * Runs Python snippets in Pyodide 0.26.4 under Node: the same Python, the same numpy / pandas / scikit-learn / scipy
 * builds and the same run harness as the app (js/run/py-worker.js), so every printed float, DataFrame and model
 * result in a lesson is exactly what a learner's browser shows.
 *
 * Used by tools/verify-content.mjs for every Python job whose code imports numpy, pandas, sklearn, scipy or sqlite3
 * (the app's DATA_MODULES), and for every Python job of a course with `pyodide: true` or of a run with --pyodide.
 * All other Python stays on the local CPython (tools/pyrun.py).
 *
 * The harness is read from js/run/py-worker.js (the HARNESS string) at start-up, never copied, so the two cannot drift:
 * stdout and stderr are captured together (a warning printed by pandas is part of the output, as in the app), check
 * expressions are evaluated only when the code ran without error, and their results are repr() strings
 * ("⚠ Name" when one raises).
 *
 * Packages: the Pyodide core comes from the npm package `pyodide@0.26.4` (devDependency). numpy, pandas, scikit-learn,
 * scipy and sqlite3 are not in the npm package: the first run downloads them from the jsDelivr CDN (the same files the app
 * loads, https://cdn.jsdelivr.net/pyodide/v0.26.4/full/) and keeps them in tools/.pyodide-cache. Later runs are
 * offline.
 *
 * One Pyodide instance runs all jobs one after another, like the app's single worker. Every job gets fresh globals,
 * but module state is shared (as in the app): lessons must seed random numbers (np.random.seed / random_state=0)
 * and must not change global settings such as pd.set_option.
 *
 * Library API (jobs with `trace: [names]` get `steps`, recorded with tools/pyrun.py's tracer run inside Pyodide):
 *   import { runPyodideBatch, pyodideAvailable, DATA_LIBS, usesDataLibs } from './pyodiderun.mjs';
 *   const results = await runPyodideBatch([{ code, checks: ['expr'] }]);
 *   // -> [{ out, err: 'ValueError' | null, msg, results: ['repr'], steps: null }]  (the shape of tools/pyrun.py)
 *
 * CLI for authors (prints exactly what the app prints):
 *   node tools/pyodiderun.mjs file.py
 *   node tools/pyodiderun.mjs -c "import pandas as pd; print(pd.Series([1, 2]).mean())"
 *   node tools/pyodiderun.mjs --fetch      download the data packages into the cache (needs the internet once)
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(HERE);
export const PYODIDE_VERSION = '0.26.4';
export const CACHE_DIR = path.join(HERE, '.pyodide-cache');
/**
 * The modules the app loads on demand (DATA_MODULES in js/run/runners.js, read from there so the two never drift):
 * numpy, pandas, sklearn, scipy, sqlite3. Code that imports one of them is checked here, not on CPython.
 */
function appDataModules() {
  const src = readFileSync(path.join(ROOT, 'js', 'run', 'runners.js'), 'utf8');
  const m = /const DATA_MODULES = (\{[^}]*\});/.exec(src);
  if (!m) throw new Error('could not find DATA_MODULES in js/run/runners.js');
  // eslint-disable-next-line no-new-func
  return new Function(`return ${m[1]};`)();
}
export const DATA_LIBS = appDataModules();

/** Does this code import a module the app loads on demand? Same rule as dataModules in js/run/runners.js. */
export function usesDataLibs(code) {
  for (const m of String(code).matchAll(/^\s*(?:import|from)\s+([A-Za-z_]\w*)/gm)) if (DATA_LIBS[m[1]]) return true;
  return false;
}

/** The HARNESS string of js/run/py-worker.js, evaluated as the same JS template literal the browser sees. */
export function workerHarness() {
  const src = readFileSync(path.join(ROOT, 'js', 'run', 'py-worker.js'), 'utf8');
  const m = /const HARNESS = (`[\s\S]*?`);/.exec(src);
  if (!m) throw new Error('could not find HARNESS in js/run/py-worker.js');
  // eslint-disable-next-line no-new-func
  return new Function(`return ${m[1]};`)();
}

let state = null;

/** { ok, why }: is the pyodide npm package installed? (The data packages may still need a download.) */
export function pyodideAvailable() {
  try {
    const req = createRequire(import.meta.url);
    const pkg = req('pyodide/package.json');
    if (pkg.version !== PYODIDE_VERSION) return { ok: false, why: `node_modules/pyodide is ${pkg.version}, the app uses ${PYODIDE_VERSION}: run npm install` };
    return { ok: true };
  } catch {
    return { ok: false, why: 'the pyodide npm package is not installed: run npm install (it is a devDependency)' };
  }
}

/** Are all data packages already in the local cache (so no download is needed)? */
export function packagesCached() {
  try {
    const req = createRequire(import.meta.url);
    const lock = JSON.parse(readFileSync(req.resolve('pyodide/pyodide-lock.json'), 'utf8'));
    const need = new Set();
    const add = (name) => {
      const p = lock.packages[name];
      if (!p || need.has(name)) return;
      need.add(name);
      (p.depends || []).forEach(add);
    };
    const PKG = { sklearn: 'scikit-learn' };
    Object.keys(DATA_LIBS).forEach((m) => add(PKG[m] || m));
    return [...need].every((n) => existsSync(path.join(CACHE_DIR, lock.packages[n].file_name)));
  } catch {
    return false;
  }
}

async function boot() {
  if (state) return state;
  const av = pyodideAvailable();
  if (!av.ok) throw new Error(av.why);
  mkdirSync(CACHE_DIR, { recursive: true });
  const req = createRequire(import.meta.url);
  const { loadPyodide } = await import(pathToFileURL(req.resolve('pyodide/pyodide.mjs')).href);
  const pyodide = await loadPyodide({ packageCacheDir: CACHE_DIR, stdout: () => {}, stderr: () => {} });
  pyodide.runPython(workerHarness());
  // Trace steps: the app shows stored steps, recorded by tools/pyrun.py's tracer. The same tracer runs here, in
  // Pyodide's Python, so a course checked in Pyodide gets its trace steps from the learners' Python too.
  const ns = pyodide.toPy({ __name__: 'pyrun' });
  pyodide.runPython(readFileSync(path.join(HERE, 'pyrun.py'), 'utf8'), { globals: ns });
  state = { pyodide, loaded: new Set(), pyrunJob: ns.get('run_job') };
  return state;
}

/** Load the data packages a piece of code imports, as the app does before running it. */
async function ensurePackages(code) {
  const { pyodide, loaded } = state;
  const want = Object.keys(DATA_LIBS).filter((m) => !loaded.has(m) && new RegExp(`^\\s*(?:import|from)\\s+${m}\\b`, 'm').test(code));
  if (!want.length) return;
  const msgs = [];
  // Pyodide's loader writes its download / cache notes with console.log under Node: keep them off our stdout.
  const keep = { log: console.log, info: console.info, warn: console.warn };
  console.log = console.info = console.warn = (...a) => msgs.push(a.join(' '));
  try {
    await pyodide.loadPackagesFromImports(code, { messageCallback: (m) => msgs.push(m), errorCallback: (m) => msgs.push(m) });
  } catch (e) {
    throw new Error(`could not load ${want.join(', ')} (${e.message}). The first run downloads them from the internet into tools/.pyodide-cache. ${msgs.join(' ')}`);
  } finally {
    Object.assign(console, keep);
  }
  if (process.env.PYODIDE_VERBOSE) msgs.forEach((m) => process.stderr.write(`${m}\n`));
  for (const m of want) { pyodide.runPython(`import ${m}`); loaded.add(m); }
}

/** Run one job ({ code, checks, stdin }) in the shared Pyodide. Returns the pyrun.py result shape. */
async function runOne(job) {
  await ensurePackages(job.code);
  const run = state.pyodide.globals.get('__hcl_run');
  let json;
  try { json = run(job.code, job.stdin || '', JSON.stringify(job.checks || [])); } finally { run.destroy(); }
  const r = JSON.parse(json);
  return { out: r.out, err: r.err ? r.err.name : null, msg: r.err ? r.err.message : '', results: r.results, steps: null, text: r.err ? r.err.text : '' };
}

/** A trace job ({ code, trace: [names] }) through tools/pyrun.py's run_job, inside Pyodide. */
async function traceOne(job) {
  await ensurePackages(job.code);
  const arg = state.pyodide.toPy({ id: 0, code: job.code, trace: job.trace, checks: job.checks || [] });
  const res = state.pyrunJob(arg);
  arg.destroy();
  const r = res.toJs({ dict_converter: Object.fromEntries });
  res.destroy();
  return { out: r.out, err: r.err ?? null, msg: r.msg ?? '', results: r.results || [], steps: r.steps || null };
}

/**
 * Run many jobs, one after another in one Pyodide (as in the app). Jobs with `trace` are recorded with the tracer of
 * tools/pyrun.py (the same steps format as the CPython check).
 */
export async function runPyodideBatch(jobs, { onProgress } = {}) {
  await boot();
  const out = [];
  for (let i = 0; i < jobs.length; i++) {
    const j = jobs[i];
    if (j.trace) out.push(await traceOne(j));
    else out.push(await runOne(j));
    if (onProgress) onProgress(i + 1, jobs.length);
  }
  return out;
}

export const pyodideVersion = () => (state ? state.pyodide.version : PYODIDE_VERSION);

// ---------------------------------------------------------------- command line

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  let code;
  if (args[0] === '--fetch') code = Object.keys(DATA_LIBS).map((m) => `import ${m}`).join('\n');
  else if (args[0] === '-c') code = args[1];
  else if (args[0]) code = readFileSync(args[0], 'utf8');
  if (!code) { console.error('usage: node tools/pyodiderun.mjs file.py | -c "code" | --fetch'); process.exit(1); }
  const t = Date.now();
  const [r] = await runPyodideBatch([{ code }]);
  process.stdout.write(r.out);
  if (r.err) { console.error(r.text || `${r.err}: ${r.msg}`); process.exitCode = 1; }
  if (args[0] === '--fetch') console.error(`Pyodide ${pyodideVersion()} data packages ready in ${path.relative(ROOT, CACHE_DIR)} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
}
