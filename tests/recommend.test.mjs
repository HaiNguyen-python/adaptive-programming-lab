import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSES } from '../content/index.js';
import { PATHS } from '../js/paths.js';
import { newState, repairState } from '../js/engine/state.js';
import { GOAL_OPTIONS, recommend, goalFirst, pathOfGoal } from '../js/engine/recommend.js';

const metas = COURSES.map(({ id, title }) => ({ id, title }));

test('every goal gives an existing course, an existing path and a plain reason', () => {
  assert.ok(GOAL_OPTIONS.length >= 5 && GOAL_OPTIONS.length <= 6);
  for (const g of GOAL_OPTIONS) {
    const r = recommend(g.id, metas);
    assert.equal(r.goal, g.id);
    assert.ok(metas.some((c) => c.id === r.course.id), g.id);
    assert.ok(PATHS.some((p) => p.id === r.path.id), g.id);
    assert.ok(r.reason.length > 20 && !/—|–|n't/.test(r.reason), r.reason);
  }
});

test('the answer is deterministic and unknown goals fall back', () => {
  for (const g of GOAL_OPTIONS) assert.deepEqual(recommend(g.id, metas), recommend(g.id, metas));
  for (const bad of ['nope', '', null, undefined, 42]) {
    const r = recommend(bad, metas);
    assert.equal(r.known, false);
    assert.equal(r.goal, 'try');
    assert.ok(r.course);
  }
});

test('only courses that exist are recommended', () => {
  const some = metas.filter((c) => c.id !== 'python');
  const r = recommend('data-ai', some);
  assert.notEqual(r.course.id, 'python');
  assert.ok(some.some((c) => c.id === r.course.id));
  assert.equal(recommend('web', []).course, null);
});

test('goal path comes first and the goal is a defaulted field of the state', () => {
  const paths = PATHS.map((p) => ({ id: p.id }));
  assert.equal(goalFirst(paths, 'data-ai')[0].id, 'data-ai');
  assert.equal(goalFirst(paths, null), paths);
  assert.equal(pathOfGoal('machine'), 'systems');
  const s = newState({ id: 'x', name: 'A', color: 'sky', code: 'L-AAAAAA', createdAt: 1 });
  assert.equal(s.goal, null);
  const old = { ...s };
  delete old.goal;
  assert.equal(repairState(old).goal, null);
  assert.equal(repairState({ ...s, goal: 'web' }).goal, 'web');
  assert.equal(repairState({ ...s, goal: 7 }).goal, null);
});
