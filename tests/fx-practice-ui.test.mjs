// The Practice hub in a page (jsdom): the nav entry and page, the four mode cards, the Learn notice (after 3 lessons),
// the bug collection filled from itemChecked events, a bug marked fixed in a bug hunt, a mixed drill opening in the
// normal player, and nothing at all in a study.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement', 'history']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
dom.window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true });
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};
dom.window.matchMedia = dom.window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
dom.window.HTMLElement.prototype.scrollIntoView = () => {};

const { store } = await import('../js/store.js');
const catalog = await import('../js/catalog.js');
const { newState } = await import('../js/engine/state.js');
const { newConcept } = await import('../js/engine/mastery.js');
const { now } = await import('../js/app.js');
const { registry, collect, emitFeature } = await import('../js/features/registry.js');
await import('../js/features/practice.js');
await catalog.loadAll();

const DAY = 86400000;
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const course = catalog.courses().find((c) => c.id === 'python');

function learner(done = 4) {
  const s = newState({ id: 'p1', name: 'Mia', color: 'sky', code: 'L-ABCDEF', createdAt: Date.now() });
  s.course = 'python';
  s.onboarded = true;
  const t = now();
  for (const l of course.lessons.slice(0, done)) {
    s.lessons[l.id] = { done: t - 3 * DAY, runs: 1 };
    const c = newConcept(0.6);
    c.stage = 1; c.best = 1; c.learned = t - 3 * DAY; c.last = t - 2 * DAY; c.lastCheck = c.last; c.due = t + 5 * DAY;
    s.concepts[l.id] = c;
  }
  return s;
}

test('registers one nav entry and the #/practice page', () => {
  assert.deepEqual(registry.nav.filter((n) => n.id === 'practice'), [{ id: 'practice', label: 'Practice', icon: 'target' }]);
  assert.equal(typeof registry.pages.practice, 'function');
  assert.ok(!registry.openPages.has('practice'), 'not open in a study');
});

test('the page shows the four modes with why they help, the current course first', async () => {
  store.state = learner(4);
  const el = document.createElement('div');
  document.getElementById('app').replaceChildren(el);
  await registry.pages.practice(el);
  const text = el.textContent;
  for (const t of ['2-minute practice', 'Unlimited practice', 'Which idea fits?', 'Your bug collection']) assert.ok(text.includes(t), t);
  for (const t of ['retrieval', 'interleaving', 'learn from mistakes']) assert.ok(text.includes(t), t);
  assert.ok(text.includes('4 ideas ready'));
  assert.equal(el.querySelectorAll('.fxp-lesson').length, 4);
  assert.ok(text.includes('Only your own code is kept'));
  for (const b of el.querySelectorAll('button')) assert.equal(b.getAttribute('type'), 'button');
  // A memory check due: that lesson waits.
  store.state.concepts[course.lessons[0].id].due = now() - 1000;
  await registry.pages.practice(el);
  assert.ok(el.textContent.includes('3 ideas ready, 1 waiting for a memory check first'));
  assert.ok(el.textContent.includes('A memory check is ready'));
});

test('a learner with nothing finished gets a friendly way back to Learn', async () => {
  store.state = learner(0);
  const el = document.createElement('div');
  await registry.pages.practice(el);
  assert.ok(el.textContent.includes('Finish your first lesson'));
  assert.ok(el.querySelector('a[href="#/learn"]'));
});

test('the 2-minute notice: only after 3 finished lessons, and never in a study', () => {
  store.state = learner(2);
  assert.equal(collect('notices', { state: store.state, course }).filter((n) => n.classList.contains('notice--fxp')).length, 0);
  store.state = learner(3);
  assert.equal(collect('notices', { state: store.state, course }).filter((n) => n.classList.contains('notice--fxp')).length, 1);
  store.state.study = { code: 'S1', pid: 'P01' };
  assert.equal(collect('notices', { state: store.state, course }).length, 0);
});

test('bug collection from itemChecked: wrong write and fill answers are kept, fixed in a bug hunt', () => {
  store.state = learner(4);
  const state = store.state;
  const lesson = course.lessons[0];
  const write = lesson.steps.find((s) => s.kind === 'write');
  const session = { type: 'lesson', id: 's1', queue: [], results: [] };
  const entry = { type: 'item', item: write, lessonId: lesson.id, role: 'practice' };
  emitFeature('itemChecked', { state, session, entry, item: write, correct: false, attempt: 1, answer: 'Their code:\nprint(Hello)' });
  emitFeature('itemChecked', { state, session, entry, item: write, correct: false, attempt: 2, answer: 'Their code:\nprint(Hello)\n' });
  emitFeature('itemChecked', { state, session, entry, item: write, correct: true, attempt: 3, answer: 'Their code:\nprint("Hello")' });
  const bugs = state.fx.practice.bugs;
  assert.equal(bugs.length, 1, 'kept once');
  assert.equal(bugs[0].code, 'print(Hello)');
  assert.equal(bugs[0].itemId, write.id);
  assert.equal(bugs[0].lessonId, lesson.id);
  // Fixing it in a bug hunt marks it fixed; a wrong try there is not kept as a new bug.
  const drill = { type: 'drill', id: 's2', drill: { kind: 'practice-bugs' }, queue: [], results: [] };
  const fixItem = { ...write, id: `${write.id}~fix`, starter: bugs[0].code, fx: { bug: bugs[0].id, base: write.id } };
  emitFeature('itemChecked', { state, session: drill, entry: { ...entry, item: fixItem }, item: fixItem, correct: false, attempt: 1, answer: 'Their code:\nprint(Helo)' });
  assert.equal(state.fx.practice.bugs.length, 1);
  emitFeature('itemChecked', { state, session: drill, entry: { ...entry, item: fixItem }, item: fixItem, correct: true, attempt: 2, answer: 'Their code:\nprint("Hello")' });
  assert.ok(state.fx.practice.bugs[0].fixed, 'marked fixed');
  // In a study nothing is kept.
  const study = learner(4);
  study.study = { code: 'S1', pid: 'P01' };
  emitFeature('itemChecked', { state: study, session, entry, item: write, correct: false, attempt: 1, answer: 'Their code:\nx' });
  assert.equal(study.fx, undefined);
});

test('a gym answer moves the practice level for that lesson', () => {
  store.state = learner(4);
  const lesson = course.lessons[1];
  const item = lesson.pool[3];
  const session = { type: 'drill', drill: { kind: 'practice-gym' }, queue: [], results: [] };
  emitFeature('itemChecked', { state: store.state, session, entry: { lessonId: lesson.id, item }, item: { ...item, fx: { base: item.id, diff: 1000 } }, correct: true, attempt: 1, answer: '' });
  assert.ok(store.state.fx.practice.ratings[lesson.id].r > 1000);
  assert.equal(store.state.fx.practice.items[item.id].n, 1);
});

test('"Which idea fits?" opens a mixed drill in the normal player', async () => {
  store.state = learner(8);
  const el = document.createElement('div');
  document.getElementById('app').replaceChildren(el);
  await registry.pages.practice(el);
  const start = [...el.querySelectorAll('button')].find((b) => b.textContent === 'Start a mix');
  assert.ok(start && !start.disabled);
  start.click();
  await tick(60);
  const player = document.querySelector('.player');
  assert.ok(player, 'the player opened');
  assert.ok(player.textContent.includes('Which idea is the next question about?'));
  assert.equal(player.querySelectorAll('.opts .opt').length >= 2, true, 'the idea options are shown');
  player.querySelector('.icon-btn[aria-label="Close"]').click();
  await tick(30);
  const leave = [...document.querySelectorAll('#layer button')].find((b) => b.textContent === 'Leave');
  if (leave) leave.click();
  await tick(30);
});

test('"Again" on a practice summary uses finish() from the player, not a button lookup', () => {
  const state = learner(4);
  const session = { drill: { kind: 'practice-mix', meta: { lessons: [] } }, results: [{ itemId: 'a~idea', firstTry: true }] };
  let finished = 0;
  const el = registry.drillSummary['practice-mix']({ session, state, finish: () => { finished++; } });
  const again = [...el.querySelectorAll('button')].find((b) => b.textContent === 'Mix again');
  assert.ok(again, 'the Again button is shown');
  again.click();
  assert.equal(finished, 1);
  assert.equal(session.fxAgain, true, 'the mode starts more questions when the player closes');
  const old = registry.drillSummary['practice-mix']({ session: { ...session, fxLogged: true }, state });
  assert.equal(old.querySelector('button'), null, 'without finish() there is no Again button');
});
