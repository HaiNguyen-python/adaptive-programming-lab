// Cooperative class goals (js/features/class-goals*.js, js/class-stats.js weekCounts). No network: fetch is faked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement', 'navigator']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
if (!dom.window.matchMedia) dom.window.matchMedia = () => ({ matches: false, addEventListener() {} });

const { weekStartUtc, weekCounts } = await import('../js/class-stats.js');
const { weekStart } = await import('../js/leagues.js');
const core = await import('../js/features/class-goals-core.js');
const { collect } = await import('../js/features/registry.js');
const { classGoalNotices } = await import('../js/features/class-goals.js');
const { goalBlock } = await import('../js/features/class-goals-ui.js');
const { newState } = await import('../js/engine/state.js');
const { store } = await import('../js/store.js');

const { METRICS, goalView, teacherView, suggestedTarget, cleanTarget, goalTitle, syncGoals, setGoal, goalStatus, isMissingBackend, backend } = core;
// Thursday 3 December 2026, 12:00 UTC. The week starts on Monday 30 November.
const NOW = Date.UTC(2026, 11, 3, 12, 0, 0);
const DAY = 86400000;
const fresh = () => newState({ id: 'c1', name: 'Ana', color: 'sky', code: 'L-CCCCCC', createdAt: 0 });
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const SHAME = /only|just|behind|lazy|last|worst|should have|not enough|fail/i;

test('the goal week is the league week (Monday, UTC)', () => {
  for (const t of [NOW, Date.UTC(2026, 10, 30, 0, 0, 1), Date.UTC(2026, 11, 6, 23, 59), Date.UTC(2027, 0, 1, 8)]) assert.equal(weekStartUtc(t), weekStart(t));
  assert.equal(weekStartUtc(NOW), '2026-11-30');
  assert.equal(new Date(`${weekStartUtc(NOW)}T00:00:00Z`).getUTCDay(), 1);
});

test('week counts: memory checks, lessons and learning days of this week only', () => {
  const s = fresh();
  const from = Date.parse(`${weekStartUtc(NOW)}T00:00:00Z`);
  s.concepts = {
    a: { checks: [{ t: from + 3600000, role: 'memory', ok: true }, { t: from + 7200000, role: 'warmup', ok: false }, { t: from + 7300000, role: 'final', ok: true }, { t: from - DAY, role: 'memory', ok: true }] },
    b: { checks: [{ t: NOW - 1000, role: 'memory', ok: false }] },
    c: null,
  };
  s.lessons = { x: { done: from + 1000 }, y: { done: from - 1000 }, z: { done: 1 }, w: {} };
  s.days = {};
  for (let i = 0; i < 9; i++) s.days[new Date(NOW - i * DAY).toISOString().slice(0, 10)] = i === 1 ? 0 : 10;
  const c = weekCounts(s, NOW);
  assert.equal(c.week, weekStartUtc(NOW));
  assert.equal(c.checks, 3, 'memory and warm-up checks, right or wrong; not lesson checks or last week');
  assert.equal(c.lessons, 1);
  assert.ok(c.days >= 2 && c.days <= 4, `days ${c.days}`);
  assert.deepEqual(weekCounts({}, NOW), { week: c.week, checks: 0, lessons: 0, days: 0 }, 'an empty or old state works');
  assert.deepEqual(weekCounts(null, NOW).checks, 0);
});

test('titles, targets and suggestions', () => {
  assert.equal(goalTitle({ metric: 'checks', target: 200 }), 'Our class answers 200 memory checks this week');
  assert.equal(goalTitle({ metric: 'lessons', target: 30 }), 'Our class finishes 30 lessons this week');
  assert.equal(goalTitle({ metric: 'days', target: 1 }), 'Our class collects 1 learning day this week');
  assert.equal(cleanTarget('12.4'), 12);
  assert.equal(cleanTarget(0), null);
  assert.equal(cleanTarget('abc'), null);
  assert.equal(cleanTarget(1e9), core.MAX_TARGET);
  assert.equal(suggestedTarget('checks', 20), 200);
  assert.equal(suggestedTarget('lessons', 7), 20);
  assert.equal(suggestedTarget('days', 0), 3);
  for (const m of Object.values(METRICS)) for (const n of [0, 1, 5, 33]) assert.ok(suggestedTarget(m.id, n) >= 1);
});

test('member view: shared total, own part, kind words, nobody else\'s number', () => {
  const row = { class_id: 'k1', class_name: '7B', metric: 'checks', target: 200, total: 120, helpers: 9, members: 20, mine: 10 };
  const v = goalView(row, { checks: 14 });
  assert.equal(v.mine, 14, 'the fresh local count is used when it is newer');
  assert.equal(v.total, 124);
  assert.equal(v.others, 110);
  assert.equal(v.reached, false);
  assert.match(v.text, /Together 124 of 200\. You added 14\. 76 to go\./);
  assert.ok(!('rows' in v) && !('names' in v));
  const zero = goalView({ ...row, mine: 0 }, { checks: 0 });
  assert.match(zero.text, /Every memory check you do adds to it/);
  assert.ok(!SHAME.test(zero.text) && !SHAME.test(zero.helpersText), zero.text);
  const start = goalView({ ...row, total: 0, helpers: 0, mine: 0 }, { checks: 0 });
  assert.match(start.text, /The week has just started/);
  assert.equal(start.helpersText, '');
  const done = goalView({ ...row, total: 230 }, null);
  assert.equal(done.reached, true);
  assert.equal(done.ratio, 1);
  assert.match(done.text, /reached the goal.*Well done, everyone/);
  assert.equal(goalView({ ...row, metric: 'nope' }), null);
  assert.equal(goalView({ ...row, target: 0 }), null);
  assert.equal(goalView(null), null);
  // A first contribution not yet on the server counts as one more helper.
  assert.equal(goalView({ ...row, mine: 0, helpers: 3 }, { checks: 2 }).helpers, 4);
  for (const m of Object.keys(METRICS)) {
    const t = goalView({ ...row, metric: m, mine: 0 }, {}).text;
    assert.ok(!/—|n't/.test(t) && !SHAME.test(t), t);
  }
});

test('teacher view', () => {
  const v = teacherView({ metric: 'lessons', target: 30, total: 12, helpers: 5, members: 18 });
  assert.equal(v.title, 'Our class finishes 30 lessons this week');
  assert.equal(v.text, '12 of 30 so far this week.');
  assert.equal(v.helpersText, '5 of 18 students helped this week.');
  assert.equal(teacherView({ metric: 'lessons', target: 30, total: 31, helpers: 5, members: 18 }).reached, true);
  assert.equal(teacherView(false), null);
});

test('server calls: send counts, read goals, and stop quietly when the backend is missing', async () => {
  const s = fresh();
  s.lessons = { x: { done: NOW - 1000 } };
  const calls = [];
  const okApi = async (path, opts) => { calls.push([path, opts.body]); return [{ class_id: 'k1', class_name: '7B', metric: 'lessons', target: 30, total: 3, helpers: 2, members: 5, mine: 1 }, { metric: 'bad' }, null]; };
  const rows = await syncGoals(okApi, s, NOW);
  assert.equal(rows.length, 1);
  assert.equal(calls[0][0], 'rpc/codelab_class_goal_sync');
  assert.deepEqual(calls[0][1], { p_week: weekStartUtc(NOW), p_checks: 0, p_lessons: 1, p_days: 0 });
  assert.equal(await syncGoals(okApi, { ...s, study: { id: 'S1' } }, NOW), null, 'never in a study');
  assert.equal(await syncGoals(async () => { throw new Error('offline'); }, s, NOW), null);
  assert.equal(backend.missing, false, 'a network error is not a missing backend');
  assert.equal(await goalStatus(async () => [], 'k1'), false, 'no goal set');
  assert.ok(isMissingBackend(new Error('Could not find the function public.codelab_class_goal_sync(p_days, p_week) in the schema cache')));
  assert.ok(isMissingBackend(new Error('relation "public.codelab_class_goals" does not exist')));
  await assert.rejects(setGoal(okApi, 'k1', 'checks', 0), /above 0/);
  await assert.rejects(setGoal(okApi, 'k1', 'nope', 5), /above 0/);
  await setGoal(okApi, 'k1', 'checks', '150');
  assert.deepEqual(calls.at(-1), ['rpc/codelab_set_class_goal', { p_class: 'k1', p_metric: 'checks', p_target: 150 }]);
  await setGoal(okApi, 'k1', null, null);
  assert.deepEqual(calls.at(-1)[1], { p_class: 'k1', p_metric: null, p_target: null });
  let n = 0;
  const missing = async () => { n += 1; throw new Error('Could not find the function public.codelab_class_goal_sync in the schema cache'); };
  assert.equal(await syncGoals(missing, s, NOW), null);
  assert.equal(backend.missing, true);
  assert.equal(await syncGoals(missing, s, NOW), null);
  assert.equal(await goalStatus(missing, 'k1'), null);
  assert.equal(n, 1, 'asked once, then quiet for the session');
  backend.missing = false;
  await assert.rejects(setGoal(missing, 'k1', 'checks', 5), /not switched on/);
  backend.missing = false;
});

test('Learn notice: nothing in a study or without an account; the cached goal with a bar when there is one', async () => {
  const s = fresh();
  s.onboarded = true;
  store.state = s;
  assert.equal(classGoalNotices({ state: s }), null, 'no account, no notice');
  assert.deepEqual(collect('notices', { state: { ...s, study: { id: 'S1' } } }), [], 'off in a study');

  localStorage.setItem('hcl.account', JSON.stringify({ access: 't', refresh: 'r', expires: Date.now() + 3600000, email: 'a@b.c', userId: 'u1' }));
  const sent = [];
  globalThis.fetch = async (url, opts) => {
    sent.push([String(url), JSON.parse(opts.body || 'null')]);
    return { ok: true, status: 200, json: async () => [{ class_id: 'k1', class_name: '7B', metric: 'checks', target: 50, total: 20, helpers: 4, members: 12, mine: 0 }] };
  };
  const el = classGoalNotices({ state: s });
  assert.ok(el && el.hidden, 'hidden until goals are known');
  document.body.append(el);
  await tick();
  assert.equal(el.hidden, false);
  assert.match(sent[0][0], /rpc\/codelab_class_goal_sync$/);
  const row = el.querySelector('.notice');
  assert.match(row.textContent, /Our class answers 50 memory checks this week/);
  assert.match(row.textContent, /7B\. Together 20 of 50/);
  const bar = row.querySelector('[role="progressbar"]');
  assert.equal(bar.getAttribute('aria-valuenow'), '20');
  assert.equal(row.querySelector('button').getAttribute('type'), 'button');
  assert.equal(s.fx.class.week, weekStartUtc(Date.now()));
  assert.equal(s.fx.class.goals.length, 1);
  // The next render uses the cache at once, without asking the server again.
  const again = classGoalNotices({ state: s });
  assert.equal(again.hidden, false);
  assert.equal(sent.length, 1);
  el.remove();
  localStorage.removeItem('hcl.account');
});

test('a goal block shows the learner\'s part only with a legend', () => {
  const v = goalView({ class_id: 'k', class_name: 'C', metric: 'days', target: 40, total: 10, helpers: 3, members: 8, mine: 2 }, { days: 2 });
  const b = goalBlock(v);
  assert.equal(b.querySelectorAll('.fx-class-bar > i').length, 2);
  assert.match(b.textContent, /Your part/);
  assert.match(b.textContent, /3 people have helped so far/);
  const none = goalBlock(goalView({ class_id: 'k', class_name: 'C', metric: 'days', target: 40, total: 10, helpers: 3, members: 8, mine: 0 }, { days: 0 }));
  assert.equal(none.querySelectorAll('.fx-class-bar > i').length, 1);
  assert.doesNotMatch(none.textContent, /Your part/);
});
