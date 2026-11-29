/**
 * Runs Java, C, Go, Rust, Kotlin, C# and Swift snippets for the content check (tools/verify-content.mjs) with the
 * real compilers. Results are cached on disk (tools/.native-cache, by language and source), so a second check of
 * unchanged lessons is fast.
 *
 * Java and C details below; the other languages follow the same idea: a snippet without its own entry point is
 * placed inside one (Go `func main`, Rust `fn main`, Kotlin `fun main`, C# top-level statements need nothing,
 * Swift top-level code needs nothing). Compile errors give err 'CompileError'; a program that stops with an error
 * gives the language's error name where it prints one (Kotlin/Java exception class, C# exception type, Rust
 * 'panic', Go 'panic'), otherwise 'RuntimeError'.
 *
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
import { mkdtempSync, writeFileSync, rmSync, existsSync, readdirSync, mkdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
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

function findInPath(exe, extra = []) {
  const dirs = (process.env.PATH || '').split(path.delimiter);
  return firstExisting([...extra, ...dirs.map((d) => path.join(d, exe))]);
}
const HOME = os.homedir();
const LOCAL = process.env.LOCALAPPDATA || path.join(HOME, 'AppData', 'Local');
function findKotlin() {
  const dist = path.join(LOCAL, 'kotlinc-dist', 'kotlinc', 'bin', 'kotlinc.bat');
  return firstExisting([dist]) || findInPath('kotlinc.bat') || 'kotlinc';
}
function findSwift() {
  const root = path.join(LOCAL, 'Programs', 'Swift', 'Toolchains');
  const tc = existsSync(root) ? readdirSync(root).sort().reverse().map((d) => path.join(root, d, 'usr', 'bin', 'swiftc.exe')) : [];
  return firstExisting([...tc, 'C:\\Program Files\\Swift\\Toolchains\\usr\\bin\\swiftc.exe']) || findInPath('swiftc.exe') || 'swiftc';
}
const GO = findInPath('go.exe', ['C:\\Program Files\\Go\\bin\\go.exe']) || 'go';
const RUSTC = findInPath('rustc.exe', [path.join(HOME, '.cargo', 'bin', 'rustc.exe')]) || 'rustc';
const DOTNET = findInPath('dotnet.exe', ['C:\\Program Files\\dotnet\\dotnet.exe']) || 'dotnet';
const KOTLINC = findKotlin();
const SWIFTC = findSwift();

const JAVA = findJava();
const GCC = findGcc();
const GCC_DIR = path.dirname(GCC);

function sh(cmd, args, { cwd, timeout = 30000, env } = {}) {
  return new Promise((resolve) => {
    let out = '';
    let err = '';
    let done = false;
    // Batch files (kotlinc.bat) must be started through cmd.exe on Windows.
    const bat = /\.bat$/i.test(cmd);
    const p = bat
      ? spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/c', cmd, ...args], { cwd, env: env || process.env, windowsHide: true })
      : spawn(cmd, args, { cwd, env: env || process.env, windowsHide: true });
    const timer = setTimeout(() => { if (!done) { done = true; p.kill(); resolve({ code: -1, out, err: `${err}\n(timed out)`, timedOut: true }); } }, timeout);
    // A program that prints forever is stopped once it has printed 200 KB (no lesson prints anywhere near that).
    p.stdout.on('data', (d) => { out += d; if (out.length > 200000 && !done) { done = true; clearTimeout(timer); p.kill(); resolve({ code: -1, out: out.slice(0, 200000), err: `${err}
(too much output)`, timedOut: true }); } });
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
    if (cc.timedOut) return { out: '', err: 'Timeout', msg: 'the compiler took too long' };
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

// ---------------------------------------------------------------- Go, Rust, Kotlin, C#, Swift

const indent = (code, n) => code.split('\n').map((l) => (l ? ' '.repeat(n) + l : l)).join('\n');

export function goSource(code) {
  if (/^\s*package\s+main/m.test(code)) return code;
  const imports = [];
  if (/\bfmt\./.test(code)) imports.push('"fmt"');
  if (/\bstrings\./.test(code)) imports.push('"strings"');
  if (/\bstrconv\./.test(code)) imports.push('"strconv"');
  if (/\bsort\./.test(code)) imports.push('"sort"');
  if (/\bmath\./.test(code)) imports.push('"math"');
  if (/\berrors\./.test(code)) imports.push('"errors"');
  const imp = imports.length ? `import (\n${imports.map((i) => `    ${i}`).join('\n')}\n)\n\n` : '';
  return `package main\n\n${imp}func main() {\n${indent(code, 4)}\n}\n`;
}

export function rustSource(code) {
  if (/\bfn\s+main\s*\(/.test(code)) return code;
  return `fn main() {\n${indent(code, 4)}\n}\n`;
}

export function kotlinSource(code) {
  if (/\bfun\s+main\s*\(/.test(code)) return code;
  return `fun main() {\n${indent(code, 4)}\n}\n`;
}

const CS_PROJECT = '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net11.0</TargetFramework><ImplicitUsings>enable</ImplicitUsings><Nullable>enable</Nullable><TreatWarningsAsErrors>false</TreatWarningsAsErrors><InvariantGlobalization>true</InvariantGlobalization><SatelliteResourceLanguages>en</SatelliteResourceLanguages></PropertyGroup></Project>';

function firstLineMatch(text, re) { const m = clean(text).match(re); return m ? m[1].split(String.fromCharCode(13)).join('').trim() : null; }

async function runGo(code) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'apl-go-'));
  try {
    writeFileSync(path.join(dir, 'main.go'), goSource(code));
    const env = { ...process.env, GOFLAGS: '-mod=mod', GO111MODULE: 'off', GOCACHE: path.join(os.tmpdir(), 'apl-gocache') };
    const exe = path.join(dir, 'prog.exe');
    const cc = await sh(GO, ['build', '-o', exe, 'main.go'], { cwd: dir, env, timeout: 300000 });
    if (cc.spawnError) return { out: '', err: 'ToolMissing', msg: `Go not found (${GO})` };
    if (cc.timedOut) return { out: '', err: 'Timeout', msg: 'the compiler took too long' };
    if (cc.code !== 0) return { out: '', err: 'CompileError', msg: firstLineMatch(cc.err, /main\.go:\d+:\d+: ([^\n]*)/) || clean(cc.err).split('\n')[0] };
    const r = await sh(exe, [], { cwd: dir, env });
    if (r.code === 0) return { out: clean(r.out), err: null, msg: '' };
    if (/^panic: /m.test(clean(r.err))) return { out: clean(r.out), err: 'panic', msg: firstLineMatch(r.err, /panic: ([^\n]*)/) || '' };
    return { out: clean(r.out), err: r.timedOut ? 'Timeout' : 'RuntimeError', msg: `exit code ${r.code}` };
  } finally { try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } }
}

async function runRust(code) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'apl-rs-'));
  try {
    writeFileSync(path.join(dir, 'main.rs'), rustSource(code));
    const exe = path.join(dir, 'prog.exe');
    const cc = await sh(RUSTC, ['--edition', '2021', '-A', 'dead_code', '-A', 'unused_variables', '-o', exe, 'main.rs'], { cwd: dir, timeout: 60000 });
    if (cc.spawnError) return { out: '', err: 'ToolMissing', msg: `Rust not found (${RUSTC})` };
    if (cc.timedOut) return { out: '', err: 'Timeout', msg: 'the compiler took too long' };
    if (cc.code !== 0) return { out: '', err: 'CompileError', msg: firstLineMatch(cc.err, /error(?:\[E\d+\])?: ([^\n]*)/) || clean(cc.err).split('\n')[0] };
    const warning = firstLineMatch(cc.err, /warning: ([^\n]*)/);
    const r = await sh(exe, [], { cwd: dir, env: { ...process.env, RUST_BACKTRACE: '0' } });
    if (r.code === 0) return { out: clean(r.out), err: null, msg: '', warning };
    if (/panicked at/.test(clean(r.err))) return { out: clean(r.out), err: 'panic', msg: (() => { const ls = clean(r.err).split('\n'); const i = ls.findIndex((l) => /panicked at/.test(l)); return (ls[i + 1] || '').trim(); })(), warning };
    return { out: clean(r.out), err: r.timedOut ? 'Timeout' : 'RuntimeError', msg: `exit code ${r.code}`, warning };
  } finally { try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } }
}

async function runKotlin(code) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'apl-kt-'));
  try {
    writeFileSync(path.join(dir, 'main.kt'), kotlinSource(code));
    const jar = path.join(dir, 'prog.jar');
    const javaHome = path.dirname(path.dirname(JAVA));
    const env = { ...process.env, JAVA_HOME: javaHome, PATH: `${path.dirname(JAVA)}${path.delimiter}${process.env.PATH || ''}` };
    const cc = await sh(KOTLINC, ['main.kt', '-include-runtime', '-nowarn', '-d', jar], { cwd: dir, env, timeout: 120000 });
    if (cc.spawnError) return { out: '', err: 'ToolMissing', msg: `Kotlin not found (${KOTLINC})` };
    if (cc.timedOut) return { out: '', err: 'Timeout', msg: 'the compiler took too long' };
    if (cc.code !== 0 || !existsSync(jar)) return { out: '', err: 'CompileError', msg: firstLineMatch(cc.err, /main\.kt:\d+:\d+: error: ([^\n]*)/) || firstLineMatch(cc.err, /error: ([^\n]*)/) || clean(cc.err).split('\n')[0] };
    const r = await sh(JAVA, ['-Dstdout.encoding=UTF-8', '-jar', jar], { cwd: dir, env });
    if (r.code === 0) return { out: clean(r.out), err: null, msg: '' };
    const ex = clean(r.err).match(/Exception in thread "main" ([\w.$]+)(?::\s*([^\n]*))?/);
    if (ex) return { out: clean(r.out), err: ex[1].split('.').pop(), msg: ex[2] || '' };
    return { out: clean(r.out), err: r.timedOut ? 'Timeout' : 'RuntimeError', msg: clean(r.err).split('\n')[0] };
  } finally { try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } }
}

async function runCsharp(code) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'apl-cs-'));
  try {
    writeFileSync(path.join(dir, 'prog.csproj'), CS_PROJECT);
    writeFileSync(path.join(dir, 'Program.cs'), code);
    const env = { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1', DOTNET_SKIP_FIRST_TIME_EXPERIENCE: '1' };
    const cc = await sh(DOTNET, ['build', '-nologo', '-v', 'q', '-clp:NoSummary', '-o', 'out'], { cwd: dir, env, timeout: 180000 });
    if (cc.spawnError) return { out: '', err: 'ToolMissing', msg: `.NET not found (${DOTNET})` };
    if (cc.timedOut) return { out: '', err: 'Timeout', msg: 'the compiler took too long' };
    const buildOut = clean(cc.out) + clean(cc.err);
    if (cc.code !== 0) return { out: '', err: 'CompileError', msg: firstLineMatch(buildOut, /Program\.cs\(\d+,\d+\): error \w+: ([^\[\n]*)/) || buildOut.split('\n').find((l) => /error/.test(l)) || 'build failed' };
    const warning = firstLineMatch(buildOut, /Program\.cs\(\d+,\d+\): warning \w+: ([^\[\n]*)/);
    const r = await sh(DOTNET, [path.join(dir, 'out', 'prog.dll')], { cwd: dir, env });
    if (r.code === 0) return { out: clean(r.out), err: null, msg: '', warning };
    const ex = clean(r.err).match(/Unhandled exception\. ([\w.]+)(?::\s*([^\n]*))?/);
    if (ex) return { out: clean(r.out), err: ex[1].split('.').pop(), msg: ex[2] || '', warning };
    return { out: clean(r.out), err: r.timedOut ? 'Timeout' : 'RuntimeError', msg: `exit code ${r.code}`, warning };
  } finally { try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } }
}

// Swift on Windows needs SDKROOT (its standard library) and its runtime DLLs on PATH. The installer sets them for
// new sessions; set them here too so the check works without a restart.
function swiftEnv() {
  const base = path.join(LOCAL, 'Programs', 'Swift');
  const env = { ...process.env };
  const plat = path.join(base, 'Platforms');
  if (!env.SDKROOT && existsSync(plat)) {
    const v = readdirSync(plat).filter((d) => /^\d/.test(d)).sort().reverse()[0];
    if (v) env.SDKROOT = path.join(plat, v, 'Windows.platform', 'Developer', 'SDKs', 'Windows.sdk');
  }
  const rt = path.join(base, 'Runtimes');
  if (existsSync(rt)) {
    const v = readdirSync(rt).filter((d) => /^\d/.test(d)).sort().reverse()[0];
    if (v) env.PATH = `${path.join(rt, v, 'usr', 'bin')}${path.delimiter}${path.dirname(SWIFTC)}${path.delimiter}${env.PATH || ''}`;
  }
  return env;
}

async function runSwift(code) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'apl-sw-'));
  try {
    writeFileSync(path.join(dir, 'main.swift'), code);
    const exe = path.join(dir, 'prog.exe');
    const env = swiftEnv();
    const cc = await sh(SWIFTC, ['main.swift', '-o', exe], { cwd: dir, env, timeout: 120000 });
    if (cc.spawnError) return { out: '', err: 'ToolMissing', msg: `Swift not found (${SWIFTC})` };
    if (cc.timedOut) return { out: '', err: 'Timeout', msg: 'the compiler took too long' };
    if (cc.code !== 0) return { out: '', err: 'CompileError', msg: firstLineMatch(cc.err, /main\.swift:\d+:\d+: error: ([^\n]*)/) || clean(cc.err).split('\n')[0] };
    // "will never be executed" appears for any if/switch on a fixed value in top-level code: normal in lessons.
    const warnings = clean(cc.err).split('\n').map((l) => (l.match(/main\.swift:\d+:\d+: warning: (.*)/) || [])[1]).filter((w) => w && !/will never be executed/.test(w));
    const warning = warnings[0] ? warnings[0].replace(/\r/g, '').trim() : null;
    const r = await sh(exe, [], { cwd: dir, env });
    if (r.code === 0) return { out: clean(r.out), err: null, msg: '', warning };
    if (/Fatal error/.test(clean(r.err))) return { out: clean(r.out), err: 'FatalError', msg: firstLineMatch(r.err, /Fatal error: ([^\n]*)/) || '', warning };
    // A Swift trap (for example integer overflow) on Windows ends with STATUS_ILLEGAL_INSTRUCTION and no message.
    if (r.code === 3221225501 || r.code === -1073741795) return { out: clean(r.out), err: 'FatalError', msg: 'the program was stopped (a Swift safety check failed)', warning };
    return { out: clean(r.out), err: r.timedOut ? 'Timeout' : 'RuntimeError', msg: `exit code ${r.code}`, warning };
  } finally { try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } }
}

const RUNNERS = { java: runJava, c: runC, go: runGo, rust: runRust, kotlin: runKotlin, csharp: runCsharp, swift: runSwift };
export const NATIVE_LANGS = Object.keys(RUNNERS);

// Results of unchanged code are cached on disk. Delete tools/.native-cache to start fresh.
const CACHE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '.native-cache');
const CACHE_VERSION = '1';
function cacheKey(lang, code) { return createHash('sha256').update(`${CACHE_VERSION}\n${lang}\n${code}`).digest('hex'); }
function cacheGet(key) { try { return JSON.parse(readFileSync(path.join(CACHE_DIR, `${key}.json`), 'utf8')); } catch { return null; } }
function cachePut(key, value) { try { mkdirSync(CACHE_DIR, { recursive: true }); writeFileSync(path.join(CACHE_DIR, `${key}.json`), JSON.stringify(value)); } catch { /* ignore */ } }

/** Run native-language jobs ({ lang, code }) a few at a time; sets job.result on each. */
export async function runNativeBatch(jobs, concurrency = Math.max(2, Math.min(8, os.cpus().length - 1))) {
  let next = 0;
  async function worker() {
    while (next < jobs.length) {
      const j = jobs[next++];
      const key = cacheKey(j.lang, j.code);
      const hit = cacheGet(key);
      if (hit) { j.result = hit; continue; }
      j.result = await RUNNERS[j.lang](j.code);
      if (j.result.err !== 'ToolMissing' && j.result.err !== 'Timeout') cachePut(key, j.result);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, worker));
  return { java: JAVA, gcc: GCC, go: GO, rustc: RUSTC, kotlinc: KOTLINC, dotnet: DOTNET, swiftc: SWIFTC };
}
