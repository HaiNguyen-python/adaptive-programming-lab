import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newConcept, markLearned, applyMemoryCheck, daysLater, daysBetween, intervalFor, interleave, easeOf, strength, EASE,
} from '../js/engine/mastery.js';

const T0 = new Date(2026, 10, 2, 9, 0).getTime();
const HOUR = 3600000;

/** A concept that has just passed its one-week check (stage 3). */
function atStage3(conf1 = null, conf2 = null) {
  const c = newConcept();
  markLearned(c, T0);
  applyMemoryCheck(c, true, daysLater(T0, 1) + HOUR, { conf: conf1 });
  applyMemoryCheck(c, true, daysLater(T0, 8) + HOUR, { conf: conf2 });
  return c;
}

test('without confidence the gaps are the fixed ones (1, 7, 21)', () => {
  const c = atStage3();
  assert.equal(c.stage, 3);
  assert.equal(daysBetween(c.last, c.due), 21);
  assert.equal(easeOf(c), 1);
});

test('the first two gaps never change with confidence', () => {
  const c = newConcept();
  markLearned(c, T0);
  const r1 = applyMemoryCheck(c, true, daysLater(T0, 1) + HOUR, { conf: 5 });
  assert.equal(r1.nextInDays, 7, 'next-day pass is always followed by the one-week check');
  const r2 = applyMemoryCheck(c, true, daysLater(T0, 8) + HOUR, { conf: 5 });
  assert.equal(r2.after, 3);
  assert.ok(r2.nextInDays > 21, 'only after the one-week check does a strong memory get a longer gap');
});

test('sure passes stretch the gap, shaky passes and misses shrink it, within limits', () => {
  const strong = atStage3(5, 5);
  assert.equal(strong.ease, Math.round(EASE.up * EASE.up * 1000) / 1000);
  assert.equal(daysBetween(strong.last, strong.due), Math.round(21 * strong.ease));

  const shaky = atStage3(2, 1);
  assert.ok(shaky.ease < 1);
  assert.ok(daysBetween(shaky.last, shaky.due) < 21);
  assert.ok(daysBetween(shaky.last, shaky.due) > 7, 'never shorter than the one-week gap');

  const c = atStage3();
  for (let i = 0; i < 30; i++) applyMemoryCheck(c, false, c.due + HOUR);
  assert.equal(c.ease, EASE.min);
  const d = atStage3();
  for (let i = 0; i < 30; i++) applyMemoryCheck(d, true, d.due + HOUR, { conf: 5 });
  assert.equal(d.ease, EASE.max);
});

test('a miss still goes back one stage and is checked again tomorrow', () => {
  const c = atStage3(5, 5);
  const r = applyMemoryCheck(c, false, c.due + HOUR);
  assert.deepEqual([r.before, r.after, r.nextInDays], [3, 2, 1]);
  assert.ok(c.ease < EASE.up * EASE.up);
});

test('old saved concepts without ease keep working', () => {
  const old = { pL: 0.6, stage: 3, best: 3, due: T0, learned: T0, last: T0, checks: [], seen: {} };
  assert.equal(easeOf(old), 1);
  assert.equal(intervalFor(3, easeOf(old)), 21);
  assert.ok(strength(old, T0 + 86400000) > 0);
  assert.equal(easeOf({ ease: NaN }), 1);
  assert.equal(easeOf({ ease: 99 }), EASE.max);
  const r = applyMemoryCheck(old, true, T0 + 9 * HOUR, { conf: 4 });
  assert.equal(r.after, 4);
});

test('intervalFor leaves stages 0 to 2 alone and clamps ease', () => {
  assert.deepEqual([0, 1, 2].map((s) => intervalFor(s, 1.5)), [0, 1, 7]);
  assert.equal(intervalFor(4, 10), Math.round(60 * EASE.max));
  assert.equal(intervalFor(3, 0), Math.round(21 * EASE.min));
});

test('a strong memory fades more slowly in the strength estimate', () => {
  const a = atStage3(); const b = atStage3(5, 5);
  const later = daysLater(a.last, 30);
  assert.ok(strength(b, later) > strength(a, later));
});

test('interleave mixes groups, keeps priority order and loses nothing', () => {
  const group = (id) => id[0];
  const out = interleave(['a1', 'a2', 'a3', 'b1', 'c1', 'b2'], group);
  assert.deepEqual(out, ['a1', 'b1', 'a2', 'c1', 'a3', 'b2']);
  assert.deepEqual([...out].sort(), ['a1', 'a2', 'a3', 'b1', 'b2', 'c1']);
  assert.deepEqual(interleave(['a1', 'a2', 'a3'], group), ['a1', 'a2', 'a3'], 'one group stays in priority order');
  assert.deepEqual(interleave([], group), []);
  const before = ['x1', 'y1'];
  interleave(before, group);
  assert.deepEqual(before, ['x1', 'y1'], 'does not change its input');
});
