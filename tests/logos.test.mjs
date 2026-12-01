import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { COURSES } from '../content/index.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIR = path.join(ROOT, 'assets/img/langs');
const css = fs.readFileSync(path.join(ROOT, 'css/logos.css'), 'utf8');

test('every course has a logo file, and no unused logo files are left behind', () => {
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.svg')).map((f) => f.replace(/\.svg$/, '')).sort();
  assert.deepEqual(files, COURSES.map((c) => c.id).sort());
});

test('logo files are small, well-formed SVG and contain nothing that can run or load', () => {
  for (const c of COURSES) {
    const file = path.join(DIR, `${c.id}.svg`);
    const text = fs.readFileSync(file, 'utf8');
    assert.ok(text.length > 100 && text.length < 14000, `${c.id}: ${text.length} bytes`);
    const doc = new JSDOM(text, { contentType: 'image/svg+xml' }).window.document;
    const svg = doc.documentElement;
    assert.equal(svg.localName, 'svg', c.id);
    assert.ok(svg.getAttribute('viewBox'), `${c.id}: needs a viewBox so it scales`);
    assert.equal(doc.querySelector('parsererror'), null, c.id);
    assert.ok(!/<script|<foreignObject|\son[a-z]+\s*=|href\s*=\s*["']?(https?:|javascript:|data:)|@import|url\(\s*["']?https?:|<image/i.test(text), `${c.id}: unsafe or external content`);
  }
});

test('css/logos.css has a rule for every course and points at a file that exists', () => {
  for (const c of COURSES) {
    const m = new RegExp(`\\.glyph\\[data-logo="${c.id}"\\]\\s*\\{\\s*--logo:\\s*url\\("\\.\\./assets/img/langs/${c.id}\\.svg"\\)`).exec(css);
    assert.ok(m, `${c.id}: no logo rule in css/logos.css`);
  }
  assert.match(css, /\.glyph\[data-logo\]\s*\{[^}]*background-color:\s*#ffffff/, 'logos sit on a light tile so they show in the dark theme');
  assert.match(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), /css\/logos\.css/, 'the stylesheet is linked');
});

test('every place that draws a course badge asks for its logo', () => {
  const dir = path.join(ROOT, 'js/ui');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of text.matchAll(/span\.glyph[^'"`]*['"`]?,?\s*([^)]{0,140})/g)) {
      if (/course\.glyph|c\.glyph|i\.glyph|l\.glyph/.test(m[0])) assert.ok(/data-logo/.test(m[0]), `${f}: a course badge without data-logo: ${m[0].slice(0, 90)}`);
    }
    for (const m of text.matchAll(/class="glyph"[^>]*>\$\{course\.glyph\}/g)) assert.ok(/data-logo/.test(m[0]), `${f}: ${m[0]}`);
  }
});

test('credits and the Terms page mention that the logos belong to their owners', () => {
  const credits = fs.readFileSync(path.join(ROOT, 'docs/CREDITS.md'), 'utf8');
  assert.match(credits, /Devicon/);
  assert.match(credits, /MIT/);
  assert.match(credits, /trademarks/i);
  assert.match(fs.readFileSync(path.join(ROOT, 'js/ui/legal.js'), 'utf8'), /Names and logos/);
});
