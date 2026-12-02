// The pages search engines and AI answer engines read (courses/, sitemap.xml, robots.txt, llms.txt and the
// links in index.html) are generated from the course content: they must match it. Fix: npm run build:seo
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, loadCourses } from '../tools/build-seo.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const files = await build();
const norm = (s) => s.replace(/\r\n/g, '\n');
/** A lesson title as the page shows it: escaped, with `code` marks as <code>. */
const shown = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  .replace(/`([^`]+)`/g, '<code>$1</code>');

test('generated SEO files are up to date (run npm run build:seo)', () => {
  for (const [rel, text] of files) {
    const p = path.join(ROOT, rel);
    assert.ok(fs.existsSync(p), `${rel} is missing`);
    assert.equal(norm(fs.readFileSync(p, 'utf8')), norm(text), `${rel} is out of date`);
  }
});

test('every course has its own page with title, canonical, structured data and every lesson', async () => {
  const courses = await loadCourses();
  const sitemap = files.get('sitemap.xml');
  for (const c of courses) {
    const html = files.get(`courses/${c.id}/index.html`);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://coding\\.haiedutech\\.com/courses/${c.id}/">`));
    assert.match(html, /<title>Learn .+ \| Code Lab<\/title>/);
    assert.equal((html.match(/<h1>/g) || []).length, 1);
    assert.ok(html.includes('"@type":"Course"'));
    assert.equal((html.match(/<ol>/g) || []).length, c.units.length);
    for (const u of c.units) for (const l of u.lessons) assert.ok(html.includes(`<li>${shown(l.title)}</li>`), `${c.id}: ${l.title}`);
    for (const m of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)) JSON.parse(m[1]);
    assert.ok(sitemap.includes(`<loc>https://coding.haiedutech.com/courses/${c.id}/</loc>`));
    assert.ok(files.get('index.html').includes(`href="courses/${c.id}/"`), `${c.id} is linked from the home page`);
  }
});

test('course pages run no scripts, and robots.txt points to the sitemap', () => {
  // Only structured data: no lesson text can turn into code on these pages.
  for (const [rel, text] of files) {
    if (!rel.startsWith('courses/')) continue;
    assert.equal((text.match(/<script/g) || []).length, (text.match(/<script type="application\/ld\+json">/g) || []).length, rel);
  }
  assert.ok(files.get('robots.txt').includes('Sitemap: https://coding.haiedutech.com/sitemap.xml'));
  const home = files.get('index.html').match(/<script type="application\/ld\+json">(.*?)<\/script>/);
  assert.equal(JSON.parse(home[1])['@type'], 'WebApplication');
});
