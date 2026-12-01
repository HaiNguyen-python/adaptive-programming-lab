// Practise this idea, and what to look at again: engine logic and jsdom renders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
dom.window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true });
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};
dom.window.matchMedia = dom.window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));

const { store } = await import('../js/store.js');
const catalog = await import('../js/catalog.js');
const { newState } = await import('../js/engine/state.js');
const { newConcept } = await import('../js/engine/mastery.js');
const { now } = await import('../js/app.js');
const { startLessonPractice, startRedo, current, recordItem } = await import('../js/engine/tutor.js');
const { missedItems, answerText } = await import('../js/engine/missed.js');
const learn = await import('../js/ui/learn.js');

await catalog.loadAll();
const DAY = 86400000;
const course = catalog.courses().find((c) => c.id === 'python');
const lesson = course.lessons[1];

function learner(due = 5) {
  const s = newState({ id: 'p1', name: 'Mia', color: 'sky', code: 'L-ABCDEF', createdAt: Date.now() });
  s.course = 'python';
  const t = now();
  for (const l of course.lessons.slice(0, 3)) {
    s.lessons[l.id] = { done: t - 3 * DAY, runs: 1 };
    const c = newConcept(0.4);
    c.stage = 1; c.best = 1; c.learned = t - 3 * DAY; c.last = t - 2 * DAY; c.lastCheck = c.last; c.due = t + due * DAY;
    s.concepts[l.id] = c;
  }
  return s;
}

function answerAll(session, state) {
  const ctx = { state, findLesson: catalog.findLesson, now: now(), rng: Math.random };
  let xp = 0;
  while (session.queue[session.pos] && session.queue[session.pos].type === 'item') {
    current(session, ctx);
    xp += recordItem({ session, state, now: now(), outcome: { firstTry: true, correct: true, attempts: 1, helps: [] } }).xp;
    session.pos++;
  }
  return xp;
}

test('startLessonPractice: about five items of this lesson, mixed kinds, unseen first, no schedule change', () => {
  const state = learner();
  const c = state.concepts[lesson.id];
  const before = { due: c.due, stage: c.stage, lastCheck: c.lastCheck };
  const seenId = lesson.pool[0].id;
  c.seen[seenId] = now() - DAY;
  const s = startLessonPractice({ state, lesson, now: now() });
  const items = s.queue.filter((e) => e.type === 'item');
  assert.equal(items.length, 5);
  assert.ok(items.every((e) => e.lessonId === lesson.id && e.role === 'extra' && e.solo && e.item.lessonId === lesson.id));
  assert.equal(new Set(items.map((e) => e.item.id)).size, 5);
  assert.ok(new Set(items.map((e) => e.item.kind)).size >= 2, 'kinds are mixed');
  const unseenPool = lesson.pool.filter((p) => p.id !== seenId).length;
  if (unseenPool >= 5) assert.ok(!items.some((e) => e.item.id === seenId), 'an unseen item is used before a seen one');
  assert.equal(s.queue.at(-1).type, 'summary');
  assert.equal(c.due, before.due);
  assert.equal(c.stage, before.stage);
  assert.equal(c.lastCheck, before.lastCheck);
  answerAll(s, state);
  assert.equal(c.due, before.due, 'answering does not move the memory-check date');
  assert.equal(c.stage, before.stage);
});

test('startLessonPractice is not offered when locked, due, unfinished or in a study', () => {
  assert.equal(startLessonPractice({ state: learner(), lesson, now: now(), locked: true }), null, 'unit test due');
  assert.equal(startLessonPractice({ state: learner(-1), lesson, now: now() }), null, 'memory check due');
  const fresh = newState({ id: 'p2', name: 'Z', color: 'sky', code: 'L-ABCDEG', createdAt: Date.now() });
  assert.equal(startLessonPractice({ state: fresh, lesson, now: now() }), null, 'not finished');
  const st = learner();
  st.study = { cond: 'x' };
  assert.equal(startLessonPractice({ state: st, lesson, now: now() }), null, 'off in studies');
});

test('missed items: first-try misses only, short answers, redo session is small and never moves dates', () => {
  const state = learner();
  const steps = lesson.steps.filter((x) => ['mcq', 'predict', 'fill', 'spot', 'write', 'order'].includes(x.kind));
  const s = { queue: steps.slice(0, 4).map((item) => ({ type: 'item', item, lessonId: lesson.id, role: 'practice', solo: false })), results: [] };
  s.results = [
    { itemId: steps[0].id, lessonId: lesson.id, firstTry: true, attempts: 1, helps: [] },
    { itemId: steps[1].id, lessonId: lesson.id, firstTry: false, attempts: 2, helps: [] },
    { itemId: steps[2].id, lessonId: lesson.id, firstTry: false, attempts: 0, skipped: true, helps: [] },
    { itemId: steps[3].id, lessonId: lesson.id, firstTry: false, attempts: 3, helps: ['hint'] },
  ];
  const m = missedItems({ session: s, state });
  assert.deepEqual(m.map((x) => x.item.id), [steps[1].id, steps[3].id]);
  assert.ok(m.every((x) => x.prompt.length > 0 && x.prompt.length < 160));
  assert.deepEqual(missedItems({ session: s, state: { study: {} } }), []);
  assert.equal(answerText({ kind: 'write', solution: 'a\nb\nc\nd\ne' }), null, 'long solutions are not shown');
  assert.equal(answerText({ kind: 'write', solution: 'print(1)' }), 'print(1)');
  const due = state.concepts[lesson.id].due;
  const r = startRedo({ state, items: m, now: now(), findLesson: catalog.findLesson });
  const entries = r.queue.filter((e) => e.type === 'item');
  assert.ok(entries.length >= 1 && entries.length <= 4);
  assert.ok(entries.every((e) => e.role === 'extra' && e.capXp === 2));
  const xp = answerAll(r, state);
  assert.ok(xp <= 2 * entries.length, 'XP stays small');
  assert.equal(state.concepts[lesson.id].due, due);
  const st = learner();
  st.study = {};
  assert.equal(startRedo({ state: st, items: m, now: now() }), null);
});

test('lesson sheet shows Practise this idea for a finished, unlocked lesson, and hides it otherwise', () => {
  const layer = document.getElementById('layer');
  store.state = learner();
  learn.lessonSheet(course, lesson);
  const btn = document.querySelector('.practise-go');
  assert.ok(btn, 'button is shown');
  assert.match(btn.textContent, /Practise this idea/);
  layer.replaceChildren();
  store.state = learner(-1);
  learn.lessonSheet(course, lesson);
  assert.ok(!document.querySelector('.practise-go'), 'hidden when a memory check is due');
  layer.replaceChildren();
  const st = learner();
  st.study = { cond: 'x' };
  store.state = st;
  learn.lessonSheet(course, lesson);
  assert.ok(!document.querySelector('.practise-go'), 'hidden in a study');
  layer.replaceChildren();
  store.state = learner();
  learn.lessonSheet(course, course.lessons[5]);
  assert.ok(!document.querySelector('.practise-go'), 'hidden for a lesson that is not finished');
});

test('lesson summary lists missed items with a retry button, and hides it in a study', async () => {
  const { openPlayer } = await import('../js/ui/player.js');
  const { startLesson } = await import('../js/engine/tutor.js');
  const steps = lesson.steps.filter((x) => ['mcq', 'predict', 'fill', 'spot'].includes(x.kind));
  const build = (state) => {
    const s = startLesson({ state, course, lesson, now: now() });
    s.queue = [...steps.slice(0, 3).map((item) => ({ type: 'item', item, lessonId: lesson.id, role: 'practice', solo: false })), { type: 'summary' }];
    s.pos = 3;
    s.results = steps.slice(0, 3).map((item, i) => ({ itemId: item.id, lessonId: lesson.id, kind: item.kind, role: 'practice', solo: false, firstTry: i === 0, correct: true, attempts: i === 0 ? 1 : 2, helps: [], walkthrough: false, skipped: false, xp: 0 }));
    return s;
  };
  store.state = learner();
  const p = openPlayer({ session: build(store.state), course });
  const box = document.querySelector('.player .missed');
  assert.ok(box, 'section is shown');
  assert.match(box.textContent, /What to look at again/);
  assert.match(box.textContent, /Missing a question first is normal: trying again from memory is what makes it stick\./);
  assert.equal(box.querySelectorAll('.missed-item').length, 2);
  assert.match(box.querySelector('.missed-go').textContent, /Try the missed ones again/);
  assert.ok(!/undefined|NaN/.test(box.textContent));
  p.close();
  const st = learner();
  st.study = { cond: 'x' };
  store.state = st;
  const p2 = openPlayer({ session: build(st), course });
  assert.ok(!document.querySelector('.player .missed'), 'hidden in a study');
  p2.close();
});
