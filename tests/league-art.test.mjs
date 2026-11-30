import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { leagueEmblem } from '../js/lib/league-art.js';

const parse = (s) => new (new JSDOM('').window.DOMParser)().parseFromString(s, 'image/svg+xml');

test('every tier and locked variant is well-formed SVG with a label', () => {
  for (let t = 0; t < 6; t++) for (const locked of [false, true]) {
    const s = leagueEmblem(t, { size: 34, locked });
    const d = parse(s);
    assert.equal(d.getElementsByTagName('parsererror').length, 0, `tier ${t}`);
    assert.match(d.documentElement.getAttribute('aria-label'), /league emblem/);
    assert.equal(d.documentElement.getAttribute('role'), 'img');
    assert.ok(!/undefined|NaN/.test(s));
  }
});

test('ids are unique across emblems and decorative mode hides from AT', () => {
  const all = [0, 1, 2, 3, 4, 5, 0, 5].map((t, i) => leagueEmblem(t, { locked: i % 2 === 1 })).join('');
  const ids = [...all.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  const doc = new JSDOM(`<body>${all}</body>`).window.document;
  assert.equal(doc.querySelectorAll('svg').length, 8);
  assert.match(leagueEmblem(1, { decorative: true }), /aria-hidden="true"/);
});

test('out-of-range tiers and bad sizes fall back safely', () => {
  for (const t of [-1, 6, 2.5, undefined, null, 'x', NaN]) {
    const s = leagueEmblem(t, { size: NaN });
    assert.match(s, /Bronze league emblem/);
    assert.ok(!/undefined|NaN/.test(s));
    assert.equal(parse(s).getElementsByTagName('parsererror').length, 0);
  }
});
