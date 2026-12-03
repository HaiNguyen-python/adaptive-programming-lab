// Story mode: every story file matches its course's units and the text rules; the engine shows nothing for a course
// without a story, nothing in a study and nothing once the learner hid stories.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};
dom.window.matchMedia = dom.window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));

const { COURSES } = await import('../content/index.js');
const { store } = await import('../js/store.js');
const { newState } = await import('../js/engine/state.js');
const { collect } = await import('../js/features/registry.js');
const story = await import('../js/features/story.js');

const STORY_DIR = new URL('../content/stories/', import.meta.url);
const files = readdirSync(STORY_DIR).filter((f) => f.endsWith('.js'));

const words = (s) => s.replace(/[`*]/g, ' ').split(/\s+/).filter(Boolean).length;
const CONTRACTION = /\b\w+(n't|'re|'ve|'ll|'d|'m)\b|\b(it|that|there|here|what|let|he|she|who|where|how|everyone|nobody)'s\b/i;

/** Text rule problems in one piece of text (empty when it is fine). */
function textProblems(s) {
  const out = [];
  if (/[—–]/.test(s)) out.push('em or en dash');
  if (/[‘’“”]/.test(s)) out.push('curly quote');
  if (CONTRACTION.test(s)) out.push(`contraction: ${s.match(CONTRACTION)[0]}`);
  if (/<[a-z/]/i.test(s)) out.push('HTML');
  if (/(^|\n)\s*(#|-\s|\d+\.\s)/.test(s)) out.push('Markdown other than bold and code');
  if (/\s{2,}\S/.test(s.replace(/\n\n/g, ' '))) out.push('double space');
  return out;
}

test('story files exist only for real courses', () => {
  const ids = new Set(COURSES.map((c) => c.id));
  for (const f of files) assert.ok(ids.has(f.replace(/\.js$/, '')), `${f} is not a course id`);
});

for (const f of files) {
  const id = f.replace(/\.js$/, '');
  test(`story ${id}: chapters match the units and follow the text rules`, async () => {
    const s = (await import(new URL(f, STORY_DIR))).default;
    const meta = COURSES.find((c) => c.id === id);
    const raw = (await meta.load()).default;
    const unitIds = raw.units.map((u) => u.id);
    assert.equal(s.course, id);
    assert.ok(story.validStory(s, id), 'shape');
    assert.deepEqual(Object.keys(s.chapters), unitIds, 'one chapter per unit id, in order');
    assert.ok(s.title.length <= 40, `title "${s.title}" is longer than 40 characters`);
    assert.ok(s.premise.length >= 40 && s.premise.length <= 320, `premise length ${s.premise.length}`);
    const problems = [];
    const check = (where, text) => { for (const p of textProblems(text)) problems.push(`${where}: ${p}`); };
    check('title', s.title);
    check('premise', s.premise);
    for (const [uid, ch] of Object.entries(s.chapters)) {
      assert.ok(ch.title.length >= 3 && ch.title.length <= 40, `${uid} title length ${ch.title.length}`);
      const wi = words(ch.intro);
      const wo = words(ch.outro);
      if (wi < 60 || wi > 110) problems.push(`${uid} intro has ${wi} words (60 to 110)`);
      if (wo < 30 || wo > 70) problems.push(`${uid} outro has ${wo} words (30 to 70)`);
      check(`${uid} title`, ch.title);
      check(`${uid} intro`, ch.intro);
      check(`${uid} outro`, ch.outro);
    }
    assert.deepEqual(problems, []);
  });
}

// ---------------------------------------------------------------- the engine

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
function learner() {
  const s = newState({ id: 'p1', name: 'Mia', color: 'sky', code: 'L-ABCDEF', createdAt: Date.now() });
  delete s.fx; // an old saved state without state.fx must work
  return s;
}
const fakeCourse = (id, unitIds) => ({ id, title: id, units: unitIds.map((u) => ({ id: u, title: u, lessons: [{ id: `${u}-l1` }, { id: `${u}-l2` }] })) });
const anyStory = files.length ? files[0].replace(/\.js$/, '') : null;

test('a course without a story shows nothing', async () => {
  const state = learner();
  store.state = state;
  const course = fakeCourse('nostory', ['n-u1']);
  assert.equal(await story.loadStory('nostory'), null);
  assert.deepEqual(collect('unitExtras', { state, course, unit: course.units[0], index: 0 }), []);
  assert.deepEqual(collect('notices', { state, course }), []);
  assert.equal(await story.loadStory('../python'), null, 'odd ids are never imported');
});

test('nothing in a study, and nothing once stories are hidden', async (t) => {
  if (!anyStory) { t.skip('no story files yet'); return; }
  const s = await story.loadStory(anyStory);
  const course = fakeCourse(anyStory, Object.keys(s.chapters));
  const state = learner();
  state.study = { id: 'st1', pid: 'P1', cond: 'a' };
  store.state = state;
  assert.deepEqual(collect('unitExtras', { state, course, unit: course.units[0], index: 0 }), []);
  assert.deepEqual(collect('notices', { state, course }), []);
  assert.equal(story.chapterCard({ state, course, unit: course.units[0], index: 0 }), null);
  assert.equal(story.premiseNotice({ state, course }), null);
  assert.equal(state.fx, undefined, 'a study never writes story data');

  const free = learner();
  store.state = free;
  free.fx = { story: { off: true } };
  assert.deepEqual(collect('unitExtras', { state: free, course, unit: course.units[0], index: 0 }), []);
  assert.deepEqual(collect('notices', { state: free, course }), []);
  assert.equal(collect('meCards', { state: free }).length, 1, 'Me offers the way back');
});

test('chapter cards: intro before and during the unit, the ending once it is done', async (t) => {
  if (!anyStory) { t.skip('no story files yet'); return; }
  const s = await story.loadStory(anyStory);
  const course = fakeCourse(anyStory, Object.keys(s.chapters));
  const state = learner();
  store.state = state;
  const unit = course.units[0];
  const card = () => collect('unitExtras', { state, course, unit, index: 0 })[0];
  assert.match(card().textContent, /Chapter 1/);
  assert.match(card().textContent, /Read chapter/);
  assert.ok(card().textContent.includes(s.chapters[unit.id].title));
  assert.equal(story.chapterPhase(state, unit), 'before');
  state.lessons[unit.lessons[0].id] = { done: Date.now() };
  assert.equal(story.chapterPhase(state, unit), 'reading');
  state.lessons[unit.lessons[1].id] = { done: Date.now() };
  assert.equal(story.chapterPhase(state, unit), 'done');
  assert.match(card().textContent, /complete/);
  assert.match(card().textContent, /Read the ending/);
  story.markRead(state, `${unit.id}:end`);
  assert.match(card().textContent, /Read again/);
  assert.deepEqual(collect('meCards', { state }), []);
});

test('premise notice: offered once per course, gone after it was seen', async (t) => {
  if (!anyStory) { t.skip('no story files yet'); return; }
  const s = await story.loadStory(anyStory);
  const course = fakeCourse(anyStory, Object.keys(s.chapters));
  const state = learner();
  store.state = state;
  const n = collect('notices', { state, course });
  assert.equal(n.length, 1);
  assert.ok(n[0].textContent.includes(s.title));
  story.markSeen(state, anyStory);
  assert.deepEqual(collect('notices', { state, course }), []);
});

test('the read list is capped', () => {
  const state = learner();
  for (let i = 0; i < 450; i++) story.markRead(state, `u${i}`);
  assert.equal(state.fx.story.read.length, 400);
  assert.equal(story.wasRead(state, 'u449'), true);
  assert.equal(story.wasRead(state, 'u0'), false);
});

test('a story that is still loading fills its slot later', async () => {
  const state = learner();
  store.state = state;
  const fresh = await import(`../js/features/story.js?fresh=${Date.now()}`);
  const course = fakeCourse('nostory2', ['x-u1']);
  const el = fresh.chapterCard({ state, course, unit: course.units[0], index: 0 });
  assert.ok(el && el.classList.contains('story-slot'), 'an empty slot while loading');
  await tick(20);
  assert.equal(fresh.storyFor('nostory2'), null);
  assert.equal(fresh.chapterCard({ state, course, unit: course.units[0], index: 0 }), null);
});

test('the chapter sheet: intro first, the ending once the unit is done, and the switch that hides stories', async () => {
  const s = await story.loadStory('python');
  assert.ok(s, 'python has a story');
  const { openChapter, openPremise } = await import('../js/features/story-sheet.js');
  const course = fakeCourse('python', Object.keys(s.chapters));
  const state = learner();
  store.state = state;
  const unit = course.units[0];
  let sheet = openChapter({ story: s, course, unit, index: 0 });
  const text = () => document.querySelector('.sheet').textContent;
  assert.ok(text().includes(s.chapters[unit.id].title));
  assert.ok(!text().includes('Chapter complete'), 'no ending before the unit is done');
  [...document.querySelectorAll('.sheet button')].find((b) => b.textContent === 'Done reading').click();
  assert.equal(document.querySelector('.sheet'), null);
  assert.equal(story.wasRead(state, unit.id), true);
  for (const l of unit.lessons) state.lessons[l.id] = { done: Date.now() };
  sheet = openChapter({ story: s, course, unit, index: 0 });
  assert.ok(text().includes('Chapter complete'));
  sheet.close();
  openPremise({ story: s, course });
  assert.equal(state.fx.story.seen.python, 1);
  const sw = document.querySelector('.sheet .story-hide input[role="switch"]');
  assert.equal(sw.checked, true);
  sw.checked = false;
  sw.dispatchEvent(new dom.window.Event('change'));
  assert.equal(state.fx.story.off, true);
  assert.equal(document.querySelector('.sheet'), null);
  assert.deepEqual(collect('unitExtras', { state, course, unit, index: 0 }), []);
});
