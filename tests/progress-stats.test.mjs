import test from 'node:test';
import assert from 'node:assert/strict';
import { activityWeeks, keepLevels, accuracyTrend, unitProgress } from '../js/progress-stats.js';
import { dayKey } from '../js/engine/mastery.js';

const now = new Date(2026, 10, 29, 12).getTime(); // a Sunday
const DAY = 86400000;

test('activity calendar: 16 weeks of 7 days, ending this week, future days empty', () => {
  const state = { days: { [dayKey(now)]: 40, [dayKey(now - DAY)]: 10 } };
  const w = activityWeeks(state, now, 16);
  assert.equal(w.length, 16);
  assert.ok(w.every((x) => x.length === 7));
  const flat = w.flat();
  assert.equal(flat.find((d) => d.key === dayKey(now)).xp, 40);
  assert.equal(flat.filter((d) => d.xp > 0).length, 2);
});

test('keep levels count learned, next day and week', () => {
  assert.deepEqual(keepLevels({ concepts: { a: { stage: 1, best: 1 }, b: { stage: 2, best: 2 }, c: { stage: 3, best: 3 }, d: { stage: 0 } } }), { learned: 1, nextDay: 1, week: 1 });
});

test('accuracy trend: first-try share per day, null on empty days', () => {
  const ev = [
    { type: 'item_result', t: now, firstTry: true }, { type: 'item_result', t: now, firstTry: false },
    { type: 'item_result', t: now - 2 * DAY, firstTry: true }, { type: 'attempt', t: now, correct: true },
  ];
  const tr = accuracyTrend(ev, now, 14);
  assert.equal(tr.length, 14);
  assert.equal(tr[13].value, 0.5);
  assert.equal(tr[11].value, 1);
  assert.equal(tr[12].value, null);
});

test('unit progress counts done and kept lessons', () => {
  const course = { units: [{ title: 'U1', lessons: [{ id: 'a' }, { id: 'b' }] }] };
  const state = { lessons: { a: { done: 1 }, b: { done: 2 } }, concepts: { a: { best: 3 }, b: { best: 1 } } };
  assert.deepEqual(unitProgress(state, course), [{ title: 'U1', n: 2, done: 2, kept: 1 }]);
});
