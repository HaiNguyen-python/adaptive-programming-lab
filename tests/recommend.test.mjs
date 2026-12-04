import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSES } from '../content/index.js';
import { PATHS } from '../js/paths.js';
import { newState, repairState } from '../js/engine/state.js';
import { GOAL_OPTIONS, WELCOME_GOALS, recommend, goalFirst, pathOfGoal, isGoal } from '../js/engine/recommend.js';

const metas = COURSES.map(({ id, title }) => ({ id, title }));

test('every goal gives an existing course, an existing path and a plain reason', () => {
  assert.ok(WELCOME_GOALS.length >= 5 && WELCOME_GOALS.length <= 7, 'the welcome list stays short');
  assert.equal(new Set(GOAL_OPTIONS.map((g) => g.id)).size, GOAL_OPTIONS.length);
  for (const g of GOAL_OPTIONS) {
    const r = recommend(g.id, metas);
    assert.equal(r.goal, g.id);
    assert.ok(metas.some((c) => c.id === r.course.id), g.id);
    assert.ok(PATHS.some((p) => p.id === r.path.id), g.id);
    assert.ok(r.reason.length > 20 && !/—|–|n't/.test(r.reason), r.reason);
    assert.equal(r.steps[0].id, g.course, `${g.id}: the order starts with the first course`);
    assert.equal(r.steps.length, g.steps.length, `${g.id}: every course in the order exists`);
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

test('saved goals from earlier versions stay valid', () => {
  for (const id of ['web', 'data-ai', 'apps', 'machine', 'teamwork', 'try']) assert.ok(isGoal(id), id);
  assert.ok(!WELCOME_GOALS.some((g) => g.id === 'machine'), 'machine is kept but no longer offered');
  assert.equal(recommend('machine', metas).course.id, 'c');
});

test('career goals start where the career course needs them to', () => {
  const at = (goal) => recommend(goal, metas);
  assert.deepEqual(at('data-ai').steps.map((c) => c.id), ['python', 'dataeng']);
  assert.deepEqual(at('security').steps.map((c) => c.id), ['python', 'security'], 'the security course needs basic Python');
  assert.deepEqual(at('teamwork').steps.map((c) => c.id), ['javascript', 'git', 'typescript', 'swe'], 'swe needs TypeScript, which builds on JavaScript');
  assert.deepEqual(at('games').steps.map((c) => c.id), ['javascript', 'gamedev']);
  for (const g of WELCOME_GOALS) {
    const path = PATHS.find((p) => p.id === g.path);
    assert.ok(g.steps.slice(1).some((id) => path.courses.includes(id)) || path.courses.includes(g.course), `${g.id}: the path fits the goal`);
  }
});

test('after a course, suggestions follow the goal steps even across paths', async () => {
  const { suggestAfter } = await import('../js/paths.js');
  const item = (id, finished) => ({ id, title: id, finished });
  const paths = [
    { id: 'web', title: 'Web developer', items: [item('web', false), item('javascript', true), item('git', false)] },
    { id: 'apps', title: 'Apps and games', items: [item('java', false), item('gamedev', false)] },
    { id: 'data-ai', title: 'Data and AI', items: [item('python', true), item('dsa', false), item('dataeng', false)] },
    { id: 'systems', title: 'Systems and speed', items: [item('c', false), item('security', false)] },
  ];
  const games = suggestAfter('javascript', goalFirst(paths, 'games'));
  assert.equal(games.course.id, 'gamedev');
  assert.equal(games.path.title, 'Make games');
  assert.equal(suggestAfter('python', goalFirst(paths, 'security')).course.id, 'security');
  assert.equal(suggestAfter('python', goalFirst(paths, 'data-ai')).course.id, 'dataeng');
  // Without a goal the paths decide as before.
  assert.equal(suggestAfter('javascript', goalFirst(paths, null)).course.id, 'git');
  // "Just try coding" has one step only: no goal path, the path order decides.
  assert.equal(goalFirst(paths, 'try')[0].id, 'data-ai');
});
