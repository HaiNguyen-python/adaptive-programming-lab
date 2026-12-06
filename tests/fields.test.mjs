// Fields of ICT work with three levels (js/fields.js): every course id resolves, every course is in a field, the
// ladder leaves out courses that do not exist, and the course picker shows the fields first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement', 'history']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
dom.window.matchMedia = dom.window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));

const { FIELDS, LEVELS, fieldLadder, allFields, levelsOf, PLANNED_COURSES } = await import('../js/fields.js');
const { COURSES } = await import('../content/index.js');

test('every course id of a field exists (or is a planned professional course), and every course is in a field', () => {
  const ids = new Set(COURSES.map((c) => c.id));
  const inField = new Set();
  for (const f of FIELDS) {
    for (const lv of LEVELS) for (const id of f.levels[lv.id] || []) {
      inField.add(id);
      assert.ok(ids.has(id) || (lv.id === 'professional' && PLANNED_COURSES.includes(id)), `${f.id}: unknown course ${id}`);
    }
  }
  for (const id of ids) assert.ok(inField.has(id), `course ${id} is in no field`);
  for (const id of PLANNED_COURSES) assert.ok(!ids.has(id), `${id} is in the catalog now: remove it from PLANNED_COURSES`);
  for (const f of FIELDS) for (const k of Object.keys(f.levels)) assert.ok(LEVELS.some((lv) => lv.id === k), `${f.id}: unknown level ${k}`);
});

test('a ladder leaves out missing courses and empty levels, and points at the first unfinished course', () => {
  const mk = (id) => ({ id, title: id, glyph: id.slice(0, 2), accent: 'sky' });
  const progress = { python: { done: 3, total: 3, ratio: 1 }, sql: { done: 1, total: 4, ratio: 0.25 } };
  const of = (c) => progress[c.id] || { done: 0, total: 5, ratio: 0 };
  const lad = fieldLadder(FIELDS.find((f) => f.id === 'data-ai'), ['python', 'sql', 'ai'].map(mk), of);
  assert.deepEqual(lad.levels.map((l) => l.id), ['beginner', 'foundations'], 'no professional level when none of its courses exist');
  assert.equal(lad.levels[0].items[0].finished, true);
  assert.equal(lad.next, 'sql');
  const all = allFields(['python', 'datapro'].map(mk), of);
  assert.equal(all[0].hasProfessional, true, 'fields with professional courses come first');
  assert.deepEqual(levelsOf('linux'), ['beginner', 'foundations'], 'a course can have different levels in different fields');
});

test('the course picker opens on "By field" with the three levels', async () => {
  const catalog = await import('../js/catalog.js');
  const { store } = await import('../js/store.js');
  const { newState } = await import('../js/engine/state.js');
  await catalog.loadAll();
  store.state = newState({ id: 'p', name: 'T', color: 'sky', code: 'L-AAAAAA', createdAt: 0 });
  store.state.onboarded = true;
  const { coursePicker } = await import('../js/ui/learn.js');
  coursePicker();
  const tabs = [...document.querySelectorAll('.picker-tab')];
  assert.deepEqual(tabs.map((t) => t.textContent), ['By field', 'All courses', 'Learning paths']);
  assert.equal(tabs[0].getAttribute('aria-selected'), 'true');
  const fields = document.querySelector('.fields');
  assert.ok(fields && !fields.hidden, 'fields are shown first');
  const security = [...fields.querySelectorAll('.field-card')].find((c) => c.querySelector('h3').textContent === 'Cybersecurity');
  assert.ok(security, 'the Cybersecurity field is listed');
  assert.ok(security.querySelector('.field-level.is-beginner') && security.querySelector('.field-level.is-foundations'));
  tabs[1].click();
  assert.equal(fields.hidden, true);
  assert.equal(document.querySelector('.course-grid').hidden, false);
});
