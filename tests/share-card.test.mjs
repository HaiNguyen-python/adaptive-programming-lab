import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
const { buildSpec, drawShareCard, availableShares, SIZES, KINDS, APP_URL, shareButton } = await import('../js/ui/share-card.js');
const { store } = await import('../js/store.js');
const { newState } = await import('../js/engine/state.js');

/** A fake canvas context: records every fillText and counts other calls. */
function fakeCtx() {
  const texts = [];
  const grad = { addColorStop() {} };
  return new Proxy({}, {
    get(t, k) {
      if (k === 'texts') return texts;
      if (k === 'measureText') return (s) => ({ width: String(s).length * 14 });
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
      if (k === 'fillText') return (s, x, y) => { texts.push({ s, x, y }); };
      if (k in t) return t[k];
      return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}
const draw = (kind, data, opts = {}) => {
  const ctx = fakeCtx();
  const spec = buildSpec(kind, data, opts);
  drawShareCard(ctx, spec);
  return { ctx, spec, text: ctx.texts.map((t) => t.s).join('\n') };
};

test('each kind draws its numbers, the app name and the address', () => {
  const cases = [['streak', { days: 7 }, '7'], ['level', { level: 4, xp: 1200 }, 'Level reached'],
    ['badge', { name: 'Keeper of the flame', how: 'Remember 5 ideas.' }, 'Keeper of the flame'],
    ['course', { title: 'Python', lessons: 43 }, '43'], ['week', { days: 5, kept: 12, lessons: 8 }, 'My week of learning']];
  assert.deepEqual(cases.map((c) => c[0]), KINDS);
  for (const [kind, data, must] of cases) {
    const { text } = draw(kind, data);
    assert.ok(text.includes(must), `${kind}: ${must}`);
    assert.ok(text.includes('Adaptive Programming Lab'), kind);
    assert.ok(text.includes('coding.haiedutech.com'), kind);
    assert.ok(!/—/.test(text), kind);
  }
  assert.match(draw('week', { days: 5, kept: 12, lessons: 8 }).text, /5[\s\S]*12[\s\S]*8/);
  assert.equal(APP_URL, 'https://coding.haiedutech.com/');
});

test('both sizes are 1080 wide and the text stays inside the card', () => {
  assert.deepEqual([SIZES.square.w, SIZES.square.h, SIZES.story.w, SIZES.story.h], [1080, 1080, 1080, 1920]);
  for (const size of ['square', 'story']) {
    const { spec, ctx } = draw('streak', { days: 12 }, { size });
    assert.equal(spec.w, 1080);
    assert.equal(spec.h, size === 'story' ? 1920 : 1080);
    for (const t of ctx.texts) {
      assert.ok(t.y > 0 && t.y < spec.h, `${t.s} y=${t.y}`);
      assert.ok(t.x >= 0 && t.x <= spec.w);
    }
  }
  assert.equal(buildSpec('streak', { days: 1 }, { size: 'weird' }).h, 1080);
});

test('no name or learner code is drawn unless Show my name is on', () => {
  const opts = { name: 'Mia Example', accent: 'sky', color: 'sky' };
  for (const kind of KINDS) {
    const off = draw(kind, { days: 3, level: 2, xp: 10, name: 'x', how: 'y', title: 'Python', lessons: 3, kept: 1 }, { ...opts, showName: false });
    assert.ok(!/Mia/.test(off.text), kind);
    assert.ok(!/L-[A-Z0-9]{6}/.test(off.text) && !/@/.test(off.text), kind);
    assert.equal(off.spec.name, null);
  }
  const on = draw('streak', { days: 3 }, { ...opts, showName: true });
  assert.match(on.text, /By Mia Example/);
  assert.ok(!/L-[A-Z0-9]{6}/.test(on.text));
});

test('long text is shortened to fit and never contains undefined', () => {
  const { text, ctx } = draw('badge', { name: 'A very long badge name that goes on and on and on', how: 'word '.repeat(60) });
  assert.ok(!/undefined|NaN/.test(text));
  assert.ok(ctx.texts.every((t) => t.s.length < 120));
});

test('available cards depend on what the learner has done and are hidden in studies', () => {
  const s = newState({ id: 'p', name: 'Mia', color: 'sky', code: 'L-AAAAAA', createdAt: 1 });
  const courses = [{ id: 'python', title: 'Python', accent: 'sky', lessons: [{ id: 'l1' }] }];
  const t = new Date(2026, 5, 10, 12).getTime();
  assert.deepEqual(availableShares(s, courses, t).map((o) => o.kind), ['level']);
  s.xp = 100;
  s.days['2026-06-10'] = 50;
  s.lessons.l1 = { done: t };
  s.badges['first-spark'] = t;
  assert.deepEqual(availableShares(s, courses, t).map((o) => o.kind), ['streak', 'level', 'badge', 'course', 'week']);
  store.state = s;
  assert.ok(shareButton({ kind: 'streak' }));
  store.state = { ...s, study: { id: 'S1' } };
  assert.equal(shareButton({ kind: 'streak' }), null);
});
