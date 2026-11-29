// Streak freezes, the weekly report, classroom summaries, and unit tests that stay on the first five pool items.
import test from 'node:test';
import assert from 'node:assert/strict';
import { streak, updateFreezes, weekReport } from '../js/engine/rewards.js';
import { dayKey, daysLater, newConcept } from '../js/engine/mastery.js';
import { studentSummary, classCsv } from '../js/class-stats.js';
import { testItem } from '../js/engine/unit-tests.js';

const noon = new Date(2026, 11, 20, 12, 0, 0).getTime();
const k = (o) => dayKey(daysLater(noon, o));
const base = () => ({ days: {}, lessons: {}, concepts: {}, counters: { items: 0, firstTry: 0 }, tests: {}, settings: { weeklyDays: 5 } });

test('a week in a row earns a freeze, once', () => {
  const s = base();
  for (let o = -6; o <= 0; o++) s.days[k(o)] = 10;
  assert.equal(streak(s, noon).count, 7);
  assert.deepEqual(updateFreezes(s, noon), { earned: 1, used: 0 });
  assert.deepEqual(updateFreezes(s, noon), { earned: 0, used: 0 }); // idempotent
  assert.equal(s.freeze.have, 1);
});

test('a missed day uses a freeze and keeps the streak; without a freeze it breaks', () => {
  const s = base();
  for (let o = -9; o <= -2; o++) s.days[k(o)] = 10; // learned until the day before yesterday, missed yesterday
  s.freeze = { have: 1, used: [], earnedAt: 7 };
  assert.equal(streak(s, noon).count, 0);
  const r = updateFreezes(s, noon);
  assert.equal(r.used, 1);
  assert.equal(s.freeze.have, 0);
  assert.equal(streak(s, noon).count, 9); // 8 learning days plus the frozen one
  const t = base();
  for (let o = -9; o <= -2; o++) t.days[k(o)] = 10;
  updateFreezes(t, noon);
  assert.equal(streak(t, noon).count, 0);
});

test('two missed days need two freezes; three missed days cannot be covered', () => {
  const s = base();
  for (let o = -9; o <= -3; o++) s.days[k(o)] = 10;
  s.freeze = { have: 2, used: [], earnedAt: 7 };
  assert.equal(updateFreezes(s, noon).used, 2);
  const t = base();
  for (let o = -9; o <= -4; o++) t.days[k(o)] = 10;
  t.freeze = { have: 2, used: [], earnedAt: 7 };
  assert.equal(updateFreezes(t, noon).used, 0);
});

test('week report compares the last 7 days with the 7 before', () => {
  const s = base();
  s.days[k(0)] = 30; s.days[k(-3)] = 20; s.days[k(-8)] = 15;
  s.lessons.a = { done: daysLater(noon, -2) + 1000 };
  s.lessons.b = { done: daysLater(noon, -10) + 1000 };
  const c = newConcept();
  c.checks.push({ t: daysLater(noon, -1) + 5000, ok: true, role: 'memory' }, { t: daysLater(noon, -1) + 6000, ok: false, role: 'memory' }, { t: daysLater(noon, -9), ok: true, role: 'warmup' });
  s.concepts.a = c;
  const r = weekReport(s, noon);
  assert.deepEqual(r.week, { xp: 50, days: 2, lessons: 1, checks: 1 });
  assert.deepEqual(r.last, { xp: 15, days: 1, lessons: 1, checks: 1 });
});

test('student summary for teachers', () => {
  const s = base();
  s.xp = 120;
  s.days[k(-1)] = 40;
  s.lessons['py-print'] = { done: noon - 86400000 };
  s.concepts['py-print'] = { ...newConcept(), best: 3, stage: 3, learned: noon - 10 * 86400000, due: noon + 86400000, last: noon - 86400000 };
  s.counters = { items: 10, firstTry: 7 };
  s.tests = { 'py-u1': { pre: { right: 1, total: 4 }, post: { right: 3, total: 4 } } };
  const courses = [{ id: 'python', title: 'Python', lessons: [{ id: 'py-print', title: 'Say hello' }, { id: 'py-variables', title: 'Variables' }] }];
  const m = studentSummary(s, noon, courses);
  assert.equal(m.lessons, 1);
  assert.equal(m.xp, 120);
  assert.equal(m.lastActive, k(-1));
  assert.equal(m.keptWeek, 1);
  assert.equal(m.firstTry, 0.7);
  assert.deepEqual(m.courses, [{ id: 'python', title: 'Python', done: 1, total: 2 }]);
  assert.deepEqual(m.tests, { pre: 0.25, post: 0.75 });
  const csv = classCsv([{ member: { display_name: 'Mia, "the coder"', joined_at: '2026-12-01T10:00:00Z' }, summary: m }, { member: { display_name: 'Leo' }, summary: null }]);
  assert.match(csv, /^student,joined,/);
  assert.match(csv, /"Mia, ""the coder""",2026-12-01/);
  assert.match(csv, /Leo,,,,,,,,,,,no progress shared yet,/);
});

test('unit tests always choose from the first five pool items, even when a lesson has ten', () => {
  const five = { id: 'py-x', pool: [0, 1, 2, 3, 4].map((i) => ({ i })) };
  const ten = { id: 'py-x', pool: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => ({ i })) };
  for (const code of ['AB12', 'ZZ99', 'Q7']) {
    for (const kind of ['pre', 'post', 'delayed']) assert.equal(testItem(code, ten, kind).i, testItem(code, five, kind).i);
    const picks = ['pre', 'post', 'delayed'].map((kind) => testItem(code, ten, kind).i);
    assert.equal(new Set(picks).size, 3);
  }
});
