// Memory map page, the due banner and the Me cards, rendered with jsdom on the real Python course.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/#/memory-map/python' });
for (const k of ['window', 'document', 'location', 'history', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement']) {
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
const { newConcept, daysLater } = await import('../js/engine/mastery.js');
const { now } = await import('../js/app.js');
const { registry, collect } = await import('../js/features/registry.js');
await import('../js/features/memory-map.js');
await import('../js/features/due.js');
const { reminderText } = await import('../js/features/due.js');
await catalog.loadAll();

const DAY = 86400000;

function learner() {
  const s = newState({ id: 'p1', name: 'Mia', color: 'sky', code: 'L-ABCDEF', createdAt: Date.now() });
  s.course = 'python';
  const course = catalog.getCourse('python');
  const t = now();
  course.lessons.slice(0, 4).forEach((l, i) => {
    s.lessons[l.id] = { done: t - 9 * DAY, runs: 1 };
    const c = newConcept(0.9);
    c.stage = 2; c.best = 2; c.learned = t - 9 * DAY; c.last = t - DAY; c.lastCheck = c.last;
    c.due = i === 0 ? daysLater(t, -1) : daysLater(t, 3 + i);
    if (i === 3) { c.pL = 0.3; c.last = t - 8 * DAY; }
    s.concepts[l.id] = c;
  });
  return { s, course };
}

test('the memory map page shows stars by unit, the summary in words and the honest estimate line', async () => {
  const { s, course } = learner();
  store.state = s;
  const root = document.createElement('main');
  document.body.append(root);
  await registry.pages['memory-map'](root);
  const text = root.textContent;
  assert.match(text, /Memory map/);
  assert.match(text, /4 ideas|idea/);
  assert.match(text, /ready to check/);
  assert.match(text, /an estimate from your checks|estimate from your checks/i);
  const tiles = root.querySelectorAll('.mm-tile');
  assert.equal(tiles.length, 4);
  for (const b of root.querySelectorAll('.mm-tile-btn')) {
    assert.equal(b.getAttribute('type'), 'button');
    assert.match(b.getAttribute('aria-label'), /(Strong|Fading|Ready to check), about \d+% remembered/);
  }
  assert.ok(root.querySelector('.mm-tile--due'));
  assert.ok(root.querySelector('.mm-tile--fading'));
  assert.match(root.querySelector('.mm-unit h2').textContent, new RegExp(`Unit 1: ${course.units[0].title}`));
  // Opening a fading star offers a quick practice; a due star offers the memory check.
  root.querySelector('.mm-tile--fading .mm-tile-btn').click();
  let sheet = document.querySelector('.sheet');
  assert.match(sheet.textContent, /Quick practice/);
  assert.doesNotMatch(sheet.textContent, /Take the memory check/);
  sheet.querySelector('.icon-btn').click();
  root.querySelector('.mm-tile--due .mm-tile-btn').click();
  sheet = document.querySelector('.sheet');
  assert.match(sheet.textContent, /Take the memory check/);
  assert.doesNotMatch(sheet.textContent, /Quick practice/);
  sheet.querySelector('.icon-btn').click();
  root.remove();
});

test('the due banner names the lessons, has one button, and is absent when nothing is due', () => {
  const { s, course } = learner();
  store.state = s;
  const notices = collect('notices', { state: s, course });
  const due = notices.find((n) => n.classList.contains('notice--due'));
  assert.ok(due);
  assert.match(due.textContent, new RegExp(`Due today: ${course.lessons[0].title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  assert.equal(due.querySelectorAll('button').length, 1);
  due.querySelector('button').click();
  const sheet = document.querySelector('.sheet');
  assert.match(sheet.textContent, /Start the memory checks/);
  assert.match(sheet.textContent, /Add to my calendar/);
  sheet.querySelector('.icon-btn').click();

  s.concepts[course.lessons[0].id].due = daysLater(now(), 2);
  assert.ok(!collect('notices', { state: s, course }).some((n) => n.classList.contains('notice--due')));
});

test('features are off in a study: no banner, no cards, and the reminder file has no lesson list', () => {
  const { s, course } = learner();
  s.study = { id: 'x' };
  store.state = s;
  assert.deepEqual(collect('notices', { state: s, course }), []);
  assert.deepEqual(collect('meCards', { state: s }), []);
  const { text, dueDays } = reminderText(s, '18:00');
  assert.equal(dueDays.length, 0);
  assert.ok(!text.includes('RECURRENCE-ID'));
});

test('Me cards: the memory map card and the calendar card; the reminder lists the due lessons', () => {
  const { s, course } = learner();
  store.state = s;
  const cards = collect('meCards', { state: s });
  assert.ok(cards.some((c) => c.classList.contains('mm-me') && /Open the memory map/.test(c.textContent)));
  assert.ok(cards.some((c) => c.classList.contains('due-me')));
  const side = collect('sideCards', { state: s, course });
  assert.ok(side.some((c) => c.classList.contains('mm-side')));
  const { text, dueDays } = reminderText(s, '18:00');
  assert.ok(dueDays.length >= 2);
  assert.ok(text.replace(/\r\n /g, '').includes(course.lessons[0].title.replace(/[\\;,]/g, (m) => `\\${m}`)));
});
