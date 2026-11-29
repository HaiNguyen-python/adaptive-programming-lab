/**
 * Runs Java and C snippets for the content check (tools/verify-content.mjs) with the real JDK and GCC.
 *
 * Snippets may be complete programs or just the statements of `main`:
 *  - Java: code without a class is placed inside `public static void main` of a class `Main`, with `import java.util.*;`.
 *    Complete programs are run as they are (Java's single-file source launcher, so any class name works).
 *  - C: code without a `main` function is placed inside `int main(void) { ... return 0; }`, after the usual headers
 *    (stdio.h, stdlib.h, string.h, stdbool.h). Complete programs are compiled as they are.
 * Results have the same shape as the other runners: { out, err, msg }. `err` is 'CompileError', the Java exception
 * class name (for example 'ArithmeticException'), or 'RuntimeError' for a C program that stopped with an error.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function firstExisting(candidates) { return candidates.find((p) => p && existsSync(p)) || null; }

function findJava() {
  const home = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', 'java.exe') : null;
  const adoptium = 'C:\\Program Files\\Eclipse Adoptium';
  const fromAdoptium = existsSync(adoptium) ? readdirSync(adoptium).filter((d) => d.startsWith('jdk')).sort().reverse().map((d) => path.join(adoptium, d, 'bin', 'java.exe')) : [];
  return firstExisting([home, ...fromAdoptium]) || 'java';
}

function findGcc() {
  const pk = path.join(os.homedir(), 'AppData', 'Local', 'Microsoft', 'WinGet', 'Packages');
  const fromWinget = existsSync(pk) ? readdirSync(pk).filter((d) => d.startsWith('BrechtSanders.WinLibs')).map((d) => path.join(pk, d, 'mingw64', 'bin', 'gcc.exe')) : [];
  return firstExisting([...fromWinget, 'C:\\msys64\\ucrt64\\bin\\gcc.exe', 'C:\\msys64\\mingw64\\bin\\gcc.exe']) || 'gcc';
}

const JAVA = findJava();
const GCC = findGcc();
const GCC_DIR = path.dirname(GCC);

function sh(cmd, args, { cwd, timeout = 15000, env } = {}) {
  return new Promise((resolve) => {
    let out = '';
    let err = '';
    let done = false;
    const p = spawn(cmd, args, { cwd, env: env || process.env, windowsHide: true });
    const timer = setTimeout(() => { if (!done) { done = true; p.kill(); resolve({ code: -1, out, err: `${err}\n(timed out)`, timedOut: true }); } }, timeout);
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', (e) => { if (!done) { done = true; clearTimeout(timer); resolve({ code: -1, out, err: String(e.message), spawnError: true }); } });
    p.on('close', (code) => { if (!done) { done = true; clearTimeout(timer); resolve({ code, out, err }); } });
  });
}

const clean = (s) => String(s || '').replace(/\r\n/g, '\n');

export function javaSource(code) {
  if (/\bclass\s+\w+/.test(code)) return code;
  const body = code.split('\n').map((l) => `        ${l}`).join('\n');
  return `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n${body}\n    }\n}\n`;
}

export function cSource(code) {
  if (/\bmain\s*\(/.test(code)) return code;
  const body = code.split('\n').map((l) => `    ${l}`).join('\n');
  return `#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include <stdbool.h>\n\nint main(void) {\n${body}\n    return 0;\n}\n`;
}

async function runJava(code) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'apl-java-'));
  try {
    writeFileSync(path.join(dir, 'Main.java'), javaSource(code));
    const r = await sh(JAVA, ['-Dstdout.encoding=UTF-8', '-Dfile.encoding=UTF-8', 'Main.java'], { cwd: dir });
    if (r.spawnError) return { out: '', err: 'ToolMissing', msg: `Java not found (${JAVA})` };
    const stderr = clean(r.err);
    if (r.code === 0) return { out: clean(r.out), err: null, msg: '' };
    if (/error: compilation failed/.test(stderr) || /Main\.java:\d+: error:/.test(stderr)) {
      const m = stderr.match(/Main\.java:\d+: error: ([^\n]*)/);
      return { out: clean(r.out), err: 'CompileError', msg: m ? m[1] : stderr.split('\n')[0] };
    }
    const ex = stderr.match(/Exception in thread "main" ([\w.$]+)(?::\s*([^\n]*))?/);
    if (ex) return { out: clean(r.out), err: ex[1].split('.').pop(), msg: ex[2] || '' };
    return { out: clean(r.out), err: r.timedOut ? 'Timeout' : 'RuntimeError', msg: stderr.split('\n')[0] };
  } finally {
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

async function runC(code) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'apl-c-'));
  try {
    writeFileSync(path.join(dir, 'main.c'), cSource(code));
    const env = { ...process.env, PATH: `${GCC_DIR}${path.delimiter}${process.env.PATH || ''}` };
    const exe = path.join(dir, 'prog.exe');
    const cc = await sh(GCC, ['-std=c17', '-Wall', '-o', exe, 'main.c', '-lm'], { cwd: dir, env });
    if (cc.spawnError) return { out: '', err: 'ToolMissing', msg: `GCC not found (${GCC})` };
    if (cc.code !== 0) {
      const m = clean(cc.err).match(/main\.c:\d+:\d+: error: ([^\n]*)/);
      return { out: '', err: 'CompileError', msg: m ? m[1] : clean(cc.err).split('\n')[0] };
    }
    const warning = (clean(cc.err).match(/main\.c:\d+:\d+: warning: ([^\n]*)/) || [])[1] || null;
    const r = await sh(exe, [], { cwd: dir, env });
    if (r.code === 0) return { out: clean(r.out), err: null, msg: '', warning };
    return { out: clean(r.out), err: r.timedOut ? 'Timeout' : 'RuntimeError', msg: `exit code ${r.code}`, warning };
  } finally {
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

/** Run Java and C jobs ({ lang, code }) a few at a time; sets job.result on each. */
export async function runNativeBatch(jobs, concurrency = Math.max(2, Math.min(8, os.cpus().length - 1))) {
  let next = 0;
  async function worker() {
    while (next < jobs.length) {
      const j = jobs[next++];
      j.result = j.lang === 'java' ? await runJava(j.code) : await runC(j.code);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, worker));
  return { java: JAVA, gcc: GCC };
}
