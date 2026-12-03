// Interview practice: which code can be explained, the self-check rubric, picking a snippet, the saved history
// (state.fx.interview), the hooks (off in a study) and one full session on the page with a fake clock-free flow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/#/interview' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = () => 0;
dom.window.matchMedia = dom.window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
globalThis.fetch = async () => { throw new Error('no network in this test'); };

const core = await import('../js/features/nova-interview-core.js');
const catalog = await import('../js/catalog.js');
const { store } = await import('../js/store.js');
const { newState } = await import('../js/engine/state.js');
const { registry, collect } = await import('../js/features/registry.js');
await import('../js/features/interview.js');
await catalog.loadAll();

const python = catalog.getCourse('python');
const web = catalog.getCourse('web');
const withSnippets = python.lessons.find((l) => core.snippetsOf(l).some((s) => s.kind === 'predict'));
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

function learner(done = []) {
  const s = newState({ id: 'p1', name: 'Mia', color: 'sky', code: 'L-ABCDEF', createdAt: Date.now() });
  s.course = 'python';
  done.forEach((id, i) => { s.lessons[id] = { done: 1000 + i, runs: 1 }; });
  return s;
}

test('snippets: predict and teach cards of the lesson steps only, never the memory-check pool', () => {
  const lesson = {
    id: 'L', lang: 'python', goals: ['g'],
    steps: [
      { id: 'L.s0', kind: 'teach', title: 'Loops', text: 'A loop repeats. It stops at the end.', code: 'for x in xs:\n    print(x)' },
      { id: 'L.s1', kind: 'predict', code: 'print(1 + 1)', explain: 'Adds first, then prints 2.' },
      { id: 'L.s2', kind: 'predict', code: 'print(3)' },                              // no explain: no rubric
      { id: 'L.s3', kind: 'teach', text: 'git', code: 'git add .\ngit commit', norun: true }, // not runnable
      { id: 'L.s4', kind: 'teach', text: 'one line', code: 'x = 1' },                   // too short to explain
      { id: 'L.s5', kind: 'teach', text: 'long', code: Array(30).fill('x = 1').join('\n') },
      { id: 'L.s6', kind: 'fill', code: 'a ___ b', explain: 'e' },
    ],
    pool: [{ id: 'L.p0', kind: 'predict', code: 'print(5)', explain: 'secret' }],
  };
  const s = core.snippetsOf(lesson);
  assert.deepEqual(s.map((x) => x.id), ['L.s0', 'L.s1']);
  assert.equal(s[0].explain, 'A loop repeats. It stops at the end.');
  assert.equal(core.snippetsOf(lesson), s, 'cached per lesson');
  assert.deepEqual(core.snippetsOf(null), []);
  assert.ok(withSnippets, 'the Python course has explainable code');
  assert.equal(core.interviewCourse(python), true);
  assert.equal(core.interviewCourse(web), false, 'HTML pages are not "explain this code" material');
  assert.equal(core.interviewCourse(null), false);
});

test('rubric: three points built from the item explanation and the lesson goals and concept', () => {
  const snippet = { kind: 'predict', code: 'nums = []\nfor n in nums:\n    print(10 / n)', explain: 'The loop runs once for each number.' };
  const lesson = { concept: 'looping over a list', goals: ['Repeat a step for each item.', 'Use `range()`'] };
  const r = core.buildRubric(snippet, lesson);
  assert.deepEqual(r.map((x) => x.key), ['what', 'why', 'edge']);
  assert.equal(r[0].look, 'The loop runs once for each number.');
  assert.match(r[1].look, /looping over a list/);
  assert.match(r[1].look, /Repeat a step for each item; Use `range\(\)`/);
  assert.match(r[2].look, /empty list/);
  assert.match(r[2].look, /zero/);
  const teach = core.buildRubric({ kind: 'teach', code: 'x = 1\ny = 2', explain: 'First. Second! Third? Fourth.' }, {});
  assert.equal(teach[0].look, 'First. Second! Third?', 'a teach card gives its first sentences');
  assert.ok(teach[1].look.length > 0, 'a lesson without goals still has a point');
  assert.match(teach[2].look, /unusual input/);
  for (const p of [...r, ...teach]) { assert.ok(p.label && p.ask && p.look); assert.doesNotMatch(`${p.label} ${p.ask} ${p.look}`, /—|n't/); }
  assert.equal(core.scoreOf([true, false, true]), 2);
  assert.equal(core.scoreOf(null), 0);
});

test('history: created on first save in an old state, capped, text cut, summary for Me', () => {
  const s = learner();
  delete s.fx;
  assert.deepEqual(core.readInterview(s), { timer: true, sessions: [] }, 'reading creates nothing');
  assert.equal(s.fx, undefined);
  const e = core.recordSession(s, { t: 5, lessonId: 'L', itemId: 'L.s1', course: 'python', ms: 61234.4, timed: true, overTime: false, checks: [true, 0, 'yes'], text: 'x'.repeat(3000) });
  assert.equal(e.score, 2);
  assert.deepEqual(e.checks, [true, false, true]);
  assert.equal(e.ms, 61234);
  assert.equal(e.text.length, core.MAX_TEXT);
  assert.equal(s.fx.interview.timer, true);
  for (let i = 0; i < 60; i++) core.recordSession(s, { t: 10 + i, lessonId: `L${i % 3}`, itemId: `i${i}`, checks: [], text: '' });
  assert.equal(s.fx.interview.sessions.length, core.MAX_SESSIONS);
  assert.equal(s.fx.interview.sessions.at(-1).t, 69, 'the newest are kept');
  assert.equal(core.recordSession(s, { t: 1, timed: false, overTime: true }).overTime, false, 'over time only when timed');
  const sum = core.interviewSummary(s);
  assert.equal(sum.count, core.MAX_SESSIONS);
  assert.equal(sum.last, 1);
  assert.equal(core.interviewSummary(learner()).count, 0);
  s.fx.interview = 'broken';
  assert.deepEqual(core.interviewData(s).sessions, [], 'a broken value is replaced');
  assert.equal(core.clock(120), '2:00');
  assert.equal(core.clock(59.2), '1:00');
  assert.equal(core.clock(-3), '0:00');
});

test('picking: finished lessons of code courses only; a piece never practised first, else the oldest', () => {
  const pyDone = python.lessons.slice(0, 4).map((l) => l.id);
  const s = learner([...pyDone, web.lessons[0].id]);
  const list = core.interviewLessons(s, catalog);
  assert.ok(list.length >= 1);
  assert.ok(list.every((x) => x.course.id === 'python'));
  assert.equal(list[0].lesson.id, [...pyDone].reverse().find((id) => core.snippetsOf(catalog.findLesson(id)).length), 'newest first');
  const one = [{ lesson: withSnippets, course: python }];
  const all = core.snippetsOf(withSnippets);
  const sessions = all.slice(1).map((x, i) => ({ itemId: x.id, t: 100 + i }));
  assert.equal(core.pickSnippet(one, sessions, () => 0.99).snippet.id, all[0].id, 'the one never practised');
  const every = all.map((x, i) => ({ itemId: x.id, t: 100 - i }));
  assert.equal(core.pickSnippet(one, every).snippet.id, all.at(-1).id, 'else the one practised longest ago');
  assert.equal(core.pickSnippet([], []), null);
  assert.equal(core.lessonHasInterview(s, withSnippets, python), !!s.lessons[withSnippets.id]);
});

test('hooks: a button on finished lessons of code courses, a Me card, and nothing in a study', () => {
  const s = learner([withSnippets.id]);
  assert.ok(registry.pages.interview, 'the page is registered');
  const btns = collect('lessonActions', { state: s, course: python, lesson: withSnippets, status: 'done', close() {} });
  const btn = btns.find((b) => b.classList.contains('fx-interview-btn'));
  assert.ok(btn);
  assert.equal(btn.getAttribute('href'), `#/interview/${withSnippets.id}`);
  assert.equal(collect('lessonActions', { state: s, course: python, lesson: withSnippets, status: 'open', close() {} }).filter((b) => b.classList.contains('fx-interview-btn')).length, 0, 'not before the lesson is done');
  assert.equal(collect('lessonActions', { state: s, course: web, lesson: web.lessons[0], status: 'done', close() {} }).filter((b) => b.classList.contains('fx-interview-btn')).length, 0);
  const card = collect('meCards', { state: s }).find((c) => c.classList.contains('fx-interview-card'));
  assert.match(card.textContent, /Interview practice/);
  s.study = { id: 'x' };
  assert.deepEqual(collect('meCards', { state: s }), []);
  assert.deepEqual(collect('lessonActions', { state: s, course: python, lesson: withSnippets, status: 'done', close() {} }), []);
});

test('page: choose, explain, check three points, save; the history keeps it and the timer can be off', async () => {
  const s = learner([withSnippets.id]);
  s.fx = { interview: { timer: false, sessions: [] } };
  store.state = s;
  location.hash = `#/interview/${withSnippets.id}`;
  const el = document.getElementById('app');
  const { interviewPage } = await import('../js/features/nova-interview-page.js');
  await interviewPage(el);
  assert.equal($('.fx-interview-select').value, withSnippets.id, 'the lesson from the link is chosen');
  assert.equal($('.fx-interview-switch input').checked, false);
  $$('button').find((b) => b.textContent === 'Start').click();
  assert.equal($('.fx-interview-clock'), null, 'no timer when it is off');
  assert.ok($('pre.code'), 'the code is shown');
  assert.equal($('pre.out'), null, 'the output (the answer of a predict card) is not shown');
  const check = $$('button').find((b) => b.textContent === 'Check my explanation');
  assert.equal(check.disabled, true);
  const input = $('.fx-interview-input');
  input.value = 'It loops over the list and prints each item. Empty list: nothing happens.';
  input.dispatchEvent(new dom.window.Event('input'));
  assert.equal(check.disabled, false);
  check.click();
  const points = $$('.fx-interview-point');
  assert.equal(points.length, 3);
  points[0].click(); points[2].click();
  assert.equal(points[0].getAttribute('aria-pressed'), 'true');
  assert.match(el.textContent, /You checked 2 of 3 points/);
  $$('button').find((b) => b.textContent === 'Save and finish').click();
  const saved = s.fx.interview.sessions;
  assert.equal(saved.length, 1);
  assert.equal(saved[0].lessonId, withSnippets.id);
  assert.equal(saved[0].score, 2);
  assert.equal(saved[0].timed, false);
  assert.match(saved[0].text, /Empty list/);
  assert.match(el.textContent, /2 of 3/);
  await tick(30);
  assert.match(el.textContent, /sign in/i, 'no account: Nova feedback is explained, not offered');
  assert.ok($('.fx-interview-history'), 'the history shows the session');
});
