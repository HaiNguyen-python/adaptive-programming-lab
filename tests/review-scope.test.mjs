// A memory check started from a lesson checks that lesson's course only, with the opened lesson first.
// (Bug, Dec 2026: "Take the memory check" on a Python lesson opened Linux questions about echo.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newState } from '../js/engine/state.js';
import { getConcept } from '../js/engine/mastery.js';
import { startReview } from '../js/engine/tutor.js';

const T = new Date(2026, 11, 14, 10).getTime();
function stateWith(due) {
  const s = newState({ id: 'p1', name: 'Test', color: 'ember', code: 'L-TEST01', createdAt: T - 9e8 });
  for (const [id, ago] of due) { const c = getConcept(s, id); c.stage = 1; c.best = 1; c.learned = T - 9e8; c.last = T - 9e8; c.due = T - ago; }
  return s;
}

test('the opened lesson comes first, other courses stay out', () => {
  const s = stateWith([['lx-terminal', 5e8], ['lx-echo', 4e8], ['py-print', 1e8], ['py-variables', 2e8]]);
  const review = startReview({ state: s, lessonIds: ['py-print', 'py-variables'], now: T, first: 'py-print' });
  const ids = review.queue.filter((e) => e.type !== 'summary').map((e) => e.lessonId || (e.item && e.lessonId) || e.id);
  assert.deepEqual(review.queue.slice(0, -1).map((e) => e.lessonId ?? e.conceptId ?? e.id).length, 2);
  assert.ok(!JSON.stringify(review.queue).includes('lx-'), 'no Linux checks in a Python review');
  assert.ok(JSON.stringify(review.queue[0]).includes('py-print'), 'the opened lesson is checked first');
  assert.equal(ids.length, 2);
});

test('without a first lesson the order is still most overdue first', () => {
  const s = stateWith([['py-print', 1e8], ['py-variables', 2e8]]);
  const review = startReview({ state: s, lessonIds: ['py-print', 'py-variables'], now: T });
  assert.ok(JSON.stringify(review.queue[0]).includes('py-variables'));
});

test('lesson and notes sheets start a course-scoped memory check', () => {
  const src = readFileSync(new URL('../js/ui/learn.js', import.meta.url), 'utf8');
  const map = readFileSync(new URL('../js/features/memory-map-page.js', import.meta.url), 'utf8');
  assert.equal((src.match(/launchReview\(\{ course, lesson \}\)/g) || []).length, 2, 'lesson sheet and notes sheet');
  assert.ok(map.includes('launchReview({ course, lesson })') && map.includes('launchReview({ course })'));
});
