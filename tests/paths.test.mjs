import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;

const { PATHS, pathProgress, allPaths, activePath, suggestAfter, finishedAnyPath } = await import('../js/paths.js');
const { newState } = await import('../js/engine/state.js');
const { checkBadges } = await import('../js/engine/rewards.js');
const { computeInsights } = await import('../js/insights.js');
const { coachCards } = await import('../js/engine/coach.js');
const { store } = await import('../js/store.js');
const catalog = await import('../js/catalog.js');
const { COURSES } = await import('../content/index.js');

const mk = (id, n) => ({ id, title: id.toUpperCase(), glyph: id.slice(0, 2), accent: 'sky', lessons: Array.from({ length: n }, (_, i) => ({ id: `${id}-${i}`, title: `L${i}` })), units: [] });
const courses = ['web', 'javascript', 'sql', 'python', 'ai'].map((id) => mk(id, 3));
const progressFor = (state) => (c) => { const done = c.lessons.filter((l) => state.lessons[l.id] && state.lessons[l.id].done).length; return { done, total: c.lessons.length, ratio: done / c.lessons.length }; };
const finish = (s, id, n = 3) => { for (let i = 0; i < n; i++) s.lessons[`${id}-${i}`] = { done: 1 }; };
const fresh = () => newState({ id: 'p', name: 'T', color: 'sky', code: 'L-AAAAAA', createdAt: 0 });

test('every course in the registry is on at least one path, and path ids resolve', () => {
  const ids = new Set(COURSES.map((c) => c.id));
  const onPath = new Set(PATHS.flatMap((p) => p.courses));
  for (const p of PATHS) for (const id of p.courses) assert.ok(ids.has(id), `${p.id}: unknown course ${id}`);
  for (const id of ids) assert.ok(onPath.has(id), `course ${id} is on no learning path`);
  assert.equal(new Set(PATHS.map((p) => p.id)).size, PATHS.length);
  const web = PATHS.find((p) => p.id === 'web').courses;
  assert.ok(web.indexOf('javascript') < web.indexOf('react') && web.indexOf('react') < web.indexOf('fullstack'), 'full-stack comes after JavaScript and React');
});

test('path progress: order, status, totals and the next course', () => {
  const s = fresh();
  finish(s, 'web'); s.lessons['javascript-0'] = { done: 1 };
  const web = pathProgress(PATHS.find((p) => p.id === 'web'), courses, progressFor(s));
  assert.deepEqual(web.items.map((i) => i.id), ['web', 'javascript', 'sql'], 'only loaded courses, in path order');
  assert.deepEqual(web.items.map((i) => i.status), ['done', 'current', 'later']);
  assert.equal(web.next, 'javascript');
  assert.equal(web.done, 4);
  assert.equal(web.total, 9);
  assert.ok(Math.abs(web.ratio - 4 / 9) < 1e-9);
  assert.equal(web.finished, false);
});

test('active path is the furthest unfinished one; finished paths are detected', () => {
  const s = fresh();
  assert.equal(activePath(allPaths(courses, progressFor(s))), null, 'nothing started');
  finish(s, 'python'); s.lessons['sql-0'] = { done: 1 };
  let paths = allPaths(courses, progressFor(s));
  assert.equal(activePath(paths).id, 'data-ai');
  finish(s, 'sql'); finish(s, 'ai');
  paths = allPaths(courses, progressFor(s));
  assert.equal(paths.find((p) => p.id === 'data-ai').finished, true);
  assert.equal(finishedAnyPath(paths), true);
  assert.notEqual(activePath(paths)?.id, 'data-ai', 'a finished path is no longer active');
});

test('after finishing a course, the path suggests the next one', () => {
  const s = fresh();
  finish(s, 'web');
  const paths = allPaths(courses, progressFor(s));
  const sug = suggestAfter('web', paths);
  assert.equal(sug.course.id, 'javascript');
  assert.equal(sug.path.id, 'web');
  assert.equal(suggestAfter('javascript', paths), null, 'not finished yet');
  finish(s, 'javascript'); finish(s, 'sql');
  assert.equal(suggestAfter('web', allPaths(courses, progressFor(s))), null, 'web path has nothing else loaded');
});

test('badge for finishing a whole path', () => {
  const s = fresh();
  const cat = courses.map((c) => ({ ...c, units: [] }));
  assert.equal(checkBadges(s, 1, cat).some((b) => b.id === 'path-walker'), false);
  finish(s, 'python'); finish(s, 'sql'); finish(s, 'ai');
  assert.equal(checkBadges(s, 2, cat).some((b) => b.id === 'path-walker'), true);
});

test('coach: a finished course gets a "start the next one" card that switches the course', () => {
  const s = fresh();
  s.course = 'web';
  finish(s, 'web');
  s.days['2026-11-18'] = 20;
  const cat = courses.map((c) => ({ ...c, units: [{ id: `${c.id}-u`, title: 'U', lessons: c.lessons }] }));
  const ins = computeInsights({ state: s, courses: cat, now: new Date(2026, 10, 18, 12).getTime() });
  assert.equal(ins.nextCourse.id, 'javascript');
  const [card] = coachCards(ins, s, new Date(2026, 10, 18, 12).getTime(), { max: 1 });
  assert.match(card.id, /^next-course-/);
  assert.equal(card.action.kind, 'course');
  assert.equal(card.action.courseId, 'javascript');
  assert.match(card.text, /Web developer/);
});

test('the paths view lists every path with course buttons and a start button, and picking works', async () => {
  await catalog.loadAll();
  const { pathsView } = await import('../js/ui/paths-ui.js');
  store.state = fresh();
  store.state.course = 'python';
  const picked = [];
  const el = pathsView({ onPick: (id) => picked.push(id) });
  document.body.append(el);
  const cards = el.querySelectorAll('section.path-card');
  assert.ok(cards.length >= 4);
  assert.match(el.textContent, /Web developer/);
  const first = el.querySelector('.path-step');
  first.click();
  assert.equal(picked.length, 1);
  el.querySelector('.btn--primary').click();
  assert.equal(picked.length, 2);
  assert.ok(!/NaN|undefined/.test(el.innerHTML));
  assert.ok([...el.querySelectorAll('.path-step')].every((b) => b.getAttribute('aria-label')), 'every step button has a label');
  el.remove();
});
