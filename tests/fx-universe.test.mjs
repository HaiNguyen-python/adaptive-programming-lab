// The Coding Universe: every course is a planet with a name, a look, a landmark and Nova's arrival line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSES } from '../content/index.js';
import { PLANETS, planetOf, planetSvg, shipSvg, UNIVERSE } from '../js/lib/planets.js';

test('every course has its own planet with a unique name and an arrival line', () => {
  const names = new Set();
  for (const c of COURSES) {
    const p = PLANETS[c.id];
    assert.ok(p, `${c.id} has a planet`);
    assert.ok(p.name && !names.has(p.name), `${c.id}: unique planet name`);
    names.add(p.name);
    assert.ok(typeof p.arrive === 'string' && p.arrive.length > 20, `${c.id}: Nova's arrival line`);
    for (const k of ['base', 'deep', 'landC', 'light', 'glow']) assert.match(p[k], /^#[0-9a-f]{6}$/i, `${c.id}.${k} is a colour`);
  }
  assert.equal(Object.keys(PLANETS).length, COURSES.length, 'no planets left over for removed courses');
});

test('planet drawings are well-formed SVG with nothing that runs or loads', () => {
  for (const c of COURSES) {
    const svg = planetSvg(c.id, { size: 120, spin: true });
    assert.match(svg, /^<svg [^>]*viewBox="-30 -30 260 260"/);
    assert.match(svg, /<\/svg>$/);
    assert.doesNotMatch(svg, /<script|on[a-z]+=|href=|NaN|undefined/i, `${c.id}: clean SVG`);
    assert.ok(svg.length < 12000, `${c.id}: small (${svg.length} characters)`);
  }
  // Same course, same drawing (seeded), apart from the unique gradient ids.
  const strip = (s) => s.replace(/pl\d+/g, 'pl');
  assert.equal(strip(planetSvg('python')), strip(planetSvg('python')));
  assert.doesNotMatch(shipSvg(), /<script|on[a-z]+=/i);
});

test('an unknown course still gets a planet, and the universe has a story frame', () => {
  const p = planetOf('cobol');
  assert.ok(p.name.includes('COBOL'));
  assert.match(planetSvg('cobol'), /^<svg/);
  assert.ok(UNIVERSE.title.includes('Nova') && UNIVERSE.premise.length > 100);
});

test('every course has an illustrated planet picture, big and small, kept light', async () => {
  const { existsSync, statSync } = await import('node:fs');
  const { planetImageUrl } = await import('../js/lib/planets.js');
  for (const c of COURSES) {
    for (const small of [false, true]) {
      const file = new URL(`../${planetImageUrl(c.id, small)}`, import.meta.url);
      assert.ok(existsSync(file), `${c.id}: ${planetImageUrl(c.id, small)}`);
      assert.ok(statSync(file).size < (small ? 15000 : 120000), `${c.id}: picture is small enough`);
    }
  }
});

test('every picture button used on the Universe page exists and is small', async () => {
  const { readFileSync, existsSync, statSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/features/universe-page.js', import.meta.url), 'utf8');
  const names = new Set([...src.matchAll(/(?:pic\(|icon: )'([a-z]+)'/g)].map((m) => m[1]));
  assert.ok(names.size >= 20, `found ${names.size} picture names`);
  for (const n of names) {
    const file = new URL(`../assets/img/ui/${n}.webp`, import.meta.url);
    assert.ok(existsSync(file), `assets/img/ui/${n}.webp`);
    assert.ok(statSync(file).size < 20000, `${n}.webp is small`);
  }
});
