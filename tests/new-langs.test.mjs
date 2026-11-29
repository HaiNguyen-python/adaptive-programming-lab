// TypeScript / React compile helpers and the wrappers for compiled languages (no compilers needed for these tests).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { compileTs, reactToScript, RENDER_GUARD } from '../js/run/ts-compile.js';
import { goSource, rustSource, kotlinSource, NATIVE_LANGS } from '../tools/native-run.mjs';
import { readLib } from '../tools/tsrun.mjs';
import { COURSES } from '../content/index.js';

const ts = createRequire(import.meta.url)('typescript');

test('TypeScript: type errors are found, good code compiles to plain JavaScript', () => {
  const bad = compileTs(ts, 'let n: number = "four";\nconsole.log(n);', readLib);
  assert.equal(bad.errors.length, 1);
  assert.equal(bad.errors[0].line, 1);
  const good = compileTs(ts, 'function twice(n: number): number { return n * 2; }\nconsole.log(twice(4));', readLib);
  assert.deepEqual(good.errors, []);
  assert.doesNotMatch(good.js, /: number/);
});

test('React: imports become the global React and line numbers stay the same', () => {
  const src = 'import { useState } from "react";\n\nexport default function App() {\n  return <p>Hi</p>;\n}';
  const out = reactToScript(src);
  assert.equal(out.split('\n').length, src.split('\n').length);
  assert.match(out, /^const \{ useState \} = React;/);
  assert.match(out, /^function App\(\)/m);
  const c = compileTs(ts, src, readLib, { react: true });
  assert.deepEqual(c.errors, []);
  assert.match(c.js, /React\.createElement\("p"/);
  // JSX syntax errors are reported, type problems are not (React lessons are plain JavaScript)
  assert.equal(compileTs(ts, 'function App() { return <p>Hi</div>; }', readLib, { react: true }).errors.length > 0, true);
  assert.deepEqual(compileTs(ts, 'function App() { const n = 1; return <p>{n + "x"}</p>; }', readLib, { react: true }).errors, []);
});

test('the render guard is a self-contained script', () => {
  assert.doesNotThrow(() => new Function(RENDER_GUARD));
  assert.match(RENDER_GUARD, /RenderLoop/);
});

test('compiled-language snippets get an entry point only when they lack one', () => {
  assert.match(goSource('fmt.Println("hi")'), /package main[\s\S]*"fmt"[\s\S]*func main\(\) \{\n {4}fmt\.Println/);
  assert.doesNotMatch(goSource('x := 1\n_ = x'), /import/);
  const full = 'package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println(1)\n}\n';
  assert.equal(goSource(full), full);
  assert.match(rustSource('println!("hi");'), /^fn main\(\) \{\n {4}println!/);
  assert.equal(rustSource('fn main() {}'), 'fn main() {}');
  assert.match(kotlinSource('println("hi")'), /^fun main\(\) \{/);
});

test('every compiled-language course is registered, and browser languages are not in the native list', () => {
  const langs = COURSES.map((c) => c.lang);
  for (const l of ['go', 'rust', 'kotlin', 'csharp', 'swift', 'java', 'c']) {
    assert.ok(NATIVE_LANGS.includes(l), l);
    assert.ok(langs.includes(l), l);
  }
  for (const l of ['typescript', 'react', 'python', 'javascript']) assert.ok(!NATIVE_LANGS.includes(l), l);
  assert.equal(new Set(COURSES.map((c) => c.id)).size, COURSES.length);
});
