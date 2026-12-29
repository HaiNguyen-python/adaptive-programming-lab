/** Homework and the start-of-session briefing (pure parts). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanItems, homeworkStatus, isFor, dueText, sortForStudent, suggestItems, reminderText, gradeRows, gradeCsv, spreadWeeks } from '../js/engine/homework-core.js';
import { lastSession, planFor, planMinutes, stepDone, cheer, shouldBrief } from '../js/engine/briefing.js';
import { dayKey } from '../js/engine/mastery.js';

const D = 86400000;
const NOW = new Date(2026, 11, 29, 15).getTime();
const ok = (t, good = true) => ({ t, ok: good, role: 'extra' });
const hw = (o = {}) => ({ id: 'h1', title: 'T', items: [{ k: 'lesson', c: 'python', l: 'a' }, { k: 'practice', c: 'python', l: 'b' }], assign_to: null, due_at: new Date(NOW + D).toISOString(), created_at: new Date(NOW - D).toISOString(), ...o });
const lesson = (id, n = 10) => ({ id, title: id.toUpperCase(), steps: Array(n).fill({}), unitId: 'u' });

test('items are cleaned: bad ones and repeats go', () => {
  assert.deepEqual(cleanItems([{ k: 'lesson', c: 'p', l: 'a' }, { k: 'lesson', c: 'p', l: 'a' }, { k: 'x', c: 'p', l: 'a' }, null, { k: 'practice', c: 'p', l: 'a' }]).map((x) => x.k), ['lesson', 'practice']);
  assert.deepEqual(cleanItems('no'), []);
});

test('status: practice counts only answers after it was set', () => {
  const s = { lessons: { a: { done: NOW - 5 * D } }, concepts: { b: { checks: [ok(NOW - 3 * D), ok(NOW - 1000), ok(NOW - 900, false), ok(NOW - 800)] } } };
  let st = homeworkStatus(hw(), s, NOW);
  assert.equal(st.done, 1); assert.equal(st.complete, false); assert.equal(st.overdue, false);
  s.concepts.b.checks.push(ok(NOW - 700));
  st = homeworkStatus(hw(), s, NOW);
  assert.equal(st.complete, true); assert.equal(st.late, false); assert.equal(st.at, NOW - 700);
  assert.equal(homeworkStatus(hw({ due_at: new Date(NOW - 5000).toISOString() }), s, NOW).late, true);
  assert.equal(homeworkStatus(hw({ due_at: new Date(NOW - 5000).toISOString() }), {}, NOW).overdue, true);
  assert.equal(homeworkStatus(hw(), null, NOW).done, 0);
});

test('who it is for, due words, order', () => {
  assert.equal(isFor(hw(), 'x'), true);
  assert.equal(isFor(hw({ assign_to: ['y'] }), 'x'), false);
  assert.equal(dueText(new Date(NOW + D).toISOString(), NOW), 'Due tomorrow');
  assert.equal(dueText(new Date(NOW - D).toISOString(), NOW), 'Was due yesterday');
  assert.equal(dueText(null, NOW), 'No due date');
  const done = hw({ id: 'd', items: [{ k: 'lesson', c: 'p', l: 'a' }] });
  const list = sortForStudent([done, hw({ id: 'late', due_at: null }), hw({ id: 'soon' })], { lessons: { a: { done: NOW } } }, NOW);
  assert.deepEqual(list.map((x) => x.hw.id), ['soon', 'late', 'd']);
});

test('ideas for the class and the reminder text', () => {
  const course = { lessons: [lesson('a'), lesson('b')] };
  const s = suggestItems(course, [{ lessons: { a: { done: 1 } }, concepts: { a: { checks: [ok(1, false)] } } }, { lessons: { a: { done: 1 } } }], NOW);
  assert.equal(s.next.id, 'b'); assert.equal(s.weak[0].lesson.id, 'a');
  const t = reminderText({ hw: hw(), lines: ['Lesson: A'], due: 'Due tomorrow', missing: ['An'], url: 'u' });
  assert.match(t, /Homework: T\n- Lesson: A\nDue tomorrow\nStill to do it: An\nu/);
});

test('last session and the plan', () => {
  const y = NOW - D;
  const state = { onboarded: true, days: { [dayKey(y)]: 40, [dayKey(NOW)]: 5 }, lessons: { a: { done: y } }, concepts: { a: { checks: [ok(y, false), ok(y + 5)] }, b: { checks: [ok(y)] } } };
  const last = lastSession(state, NOW);
  assert.equal(last.days, 1); assert.deepEqual(last.lessons, ['a']); assert.deepEqual(last.shaky, ['a']); assert.equal(last.right, 2);
  assert.equal(lastSession({ days: {} }, NOW), null);
  const src = { due: 12, homework: [{ hw: { id: 'h' }, item: { k: 'lesson', l: 'z' }, lesson: lesson('z') }], next: lesson('n'), mistakes: 3, practice: ['a'], daily: true };
  for (const m of [10, 20, 30]) { const p = planFor(m, src); assert.ok(p.length >= 1 && p.length <= 6); assert.ok(planMinutes(p) <= m * 1.15); assert.equal(p[0].k, 'memory'); }
  assert.deepEqual(planFor(20, { due: 0, homework: [], next: null, mistakes: 0, daily: false }), []);
  assert.equal(stepDone({ k: 'memory', n: 5, from: 12 }, state, NOW, { due: 7 }), true);
  assert.equal(stepDone({ k: 'lesson', id: 'n' }, state, NOW, {}), false);
  assert.equal(stepDone({ k: 'practice', id: 'a', t: NOW }, state, NOW, {}), false);
  assert.equal(cheer({ state, now: NOW, last, titleOf: (x) => x }).length, 2);
  assert.equal(shouldBrief(state, NOW), true);
  assert.equal(shouldBrief({ ...state, study: {} }, NOW), false);
  assert.equal(shouldBrief({ ...state, brief: { day: dayKey(NOW), t: NOW - 1000 } }, NOW), false);
  assert.equal(shouldBrief({ onboarded: true, days: {} }, NOW), false);
});

test('grade sheet and weekly plan', () => {
  const list = [hw({ items: [{ k: 'lesson', c: 'p', l: 'a' }], feedback: [{ user_id: 'x', stars: 4 }] }), hw({ id: 'h2', title: 'Only "Y"', assign_to: ['y'] })];
  const states = new Map([['x', { lessons: { a: { done: NOW - 5 } }, concepts: { a: { checks: [ok(NOW - 9), ok(NOW - 8, false)] } } }]]);
  const rows = gradeRows(list, [{ user_id: 'x', display_name: '=X' }, { user_id: 'y', display_name: 'Y' }], states, NOW);
  assert.deepEqual([rows[0].done, rows[0].given, rows[0].score, rows[0].stars, rows[0].cells[1]], [1, 1, 0.5, 4, null]);
  assert.equal(rows[1].given, 2);
  const csv = gradeCsv(list, rows);
  assert.match(csv, /"Only ""Y"""/); assert.match(csv, /'=X,1,1,50%,4,done \(50%\),/);
  const plan = spreadWeeks([{ k: 'lesson', c: 'p', l: 'a' }, { k: 'lesson', c: 'p', l: 'b' }], NOW);
  assert.equal(plan.length, 2); assert.equal(Math.round((plan[1].dueAt - plan[0].dueAt) / D), 7);
});
