// End-to-end check of the learning analytics: a simulated learner works through real course content with the real
// tutor engine over several simulated days, and every number the app shows or exports is compared with what
// really happened (the "truth" the simulation keeps on its own).
process.env.TZ = 'Europe/Helsinki'; // day boundaries are local; fix the zone (with summer time) so results are stable

import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSES } from '../content/index.js';
import { normalizeCourse, isBuildItem } from '../js/engine/content.js';
import { makeRng } from '../js/engine/rng.js';
import { newState } from '../js/engine/state.js';
import { dayKey, daysBetween, daysLater, dueConcepts } from '../js/engine/mastery.js';
import { armState } from '../js/engine/help-policy.js';
import {
  startLesson, startReview, startDaily, startNotebook, startPlacement, current, advance, ensureFinished,
  recordItem, requestHelp, needsConfidence, summarize,
} from '../js/engine/tutor.js';
import { streak, weekReport, levelInfo } from '../js/engine/rewards.js';
import { calibration, allChecks } from '../js/engine/calibration.js';
import { startUnitTest, testStatus, learningGain } from '../js/engine/unit-tests.js';
import { dailyPick, dailyStreak, dailyDoneToday, notebook, markDaily } from '../js/engine/habits.js';
import { eventsCsv, decisionsCsv, checkRows, checksCsv, buildJson, EVENT_COLUMNS, DECISION_COLUMNS, CHECK_COLUMNS } from '../js/export.js';
import { activityWeeks, keepLevels, accuracyTrend, unitProgress } from '../js/progress-stats.js';
import { studentSummary, classCsv } from '../js/class-stats.js';
import { eventRow, rebuildExports, participantStatus, conditionBalance } from '../js/research-data.js';
import { weekStart, weeklyXp } from '../js/leagues.js';

const DAY = 86400000;

async function loadCourse(id) {
  const meta = COURSES.find((c) => c.id === id);
  return normalizeCourse(meta, (await meta.load()).default);
}
const python = await loadCourse('python');
const javascript = await loadCourse('javascript');
const sql = await loadCourse('sql');
const CATALOG = [python, javascript, sql];
const byId = Object.assign({}, ...CATALOG.map((c) => c.byId));
const findLesson = (id) => byId[id];

/** Local time on day `d` of the simulation (day 0 is Monday 2 November 2026). */
const T = (d, h = 9, m = 0) => new Date(2026, 10, 2 + d, h, m).getTime();

// ---------------------------------------------------------------- the simulated device

/** The app's log path: js/app.js log() adds `shift`, js/log.js logEvent() sets real time and keeps data.t as clockT. */
function recorder(profileId) {
  const events = [];
  const clock = { now: 0, shift: 0 };
  const log = (type, data = {}) => {
    const { p, t, type: ignored, ...rest } = { ...data, shift: clock.shift || undefined };
    events.push(JSON.parse(JSON.stringify({ ...rest, ...(t !== undefined ? { clockT: t } : {}), p: profileId, t: clock.now - clock.shift * DAY, type })));
  };
  return { events, clock, log };
}

function makeWorld({ code, study = null, seed = 1, shift = 0 }) {
  const state = newState({ id: `id-${code}`, name: 'Sim', color: 'ember', code, createdAt: T(0, 8) });
  state.onboarded = true;
  state.course = 'python';
  state.study = study;
  const rec = recorder(state.profile.id);
  rec.clock.shift = shift;
  return {
    state, rec, rng: makeRng(seed), sessions: [],
    truth: { items: [], decisions: [], mistakes: new Set(), cleared: 0, done: new Set(), dailyDays: [], xp: 0, outcomes: [] },
  };
}
const at = (w, t) => { w.rec.clock.now = t; };

/**
 * Answer one item the way the player would. plan: {} clean | { miss } | { help: n } | { walk } | { skip } | { wrong }
 * (solo items: wrong or right), conf for rated items.
 */
function runItem(w, session, e, plan) {
  const { state, rec, truth } = w;
  const now = rec.clock.now;
  const lesson = findLesson(e.lessonId);
  const it = { fails: 0, hintsUsed: 0, workedUsed: false, helps: [] };
  let attempts = 1; let firstTry = true; let correct = true; let walkthrough = false; let skipped = false;
  if (e.solo) { firstTry = correct = !plan.wrong; } else if (plan.skip) { firstTry = false; correct = false; skipped = true; } else if (plan.help) {
    it.fails = 1; firstTry = false;
    for (let i = 0; i < plan.help; i++) {
      const r = requestHelp({ session, state, lesson, entry: e, item: it, now, rng: w.rng, log: rec.log, shift: rec.clock.shift });
      assert.ok(r, `help is available on ${e.item.id}`);
      it.helps.push(r.decision.arm);
      if (r.decision.arm === 'worked') it.workedUsed = true; else it.hintsUsed++;
      truth.decisions.push({ id: r.decision.id, lessonId: e.lessonId, session: session.id, day: dayKey(now) });
    }
    attempts = 2;
  } else if (plan.walk) {
    attempts = 3; firstTry = false; walkthrough = true;
    state.counters.helps.walkthrough++;
    rec.log('walkthrough', { session: session.id, itemId: e.item.id, lessonId: e.lessonId, fails: 2, helps: 0 });
  } else if (plan.miss) { attempts = 2; firstTry = false; }
  const conf = needsConfidence(e, state.settings) ? (plan.conf ?? 3) : null;
  const res = recordItem({ session, state, now, log: rec.log, outcome: { firstTry, correct, attempts, helps: it.helps, walkthrough, skipped, conf, ms: 5000 } });
  const helped = it.helps.length > 0 || walkthrough;
  truth.items.push({ t: now, day: dayKey(now), session: session.id, kind: session.type, role: e.role, solo: e.solo, lessonId: e.lessonId, itemId: e.item.id, firstTry, correct, attempts, skipped, helped, conf, xp: res.xp });
  if (!e.solo && ['practice', 'notebook', 'daily'].includes(e.role)) {
    if (!firstTry && e.role === 'practice') truth.mistakes.add(e.item.id);
    else if (firstTry && !helped && truth.mistakes.delete(e.item.id)) truth.cleared++;
  }
  rec.clock.now += 60000; // a minute per question
  return res;
}

/** Play a session to the end. planFor(entry, session) returns the plan for each item. */
function play(w, session, planFor = () => ({}), course = python) {
  const ctx = () => ({ session, state: w.state, course, now: w.rec.clock.now, catalog: CATALOG, findLesson, rng: w.rng, log: w.rec.log });
  let guard = 0;
  for (let e = current(session, ctx()); e && e.type !== 'summary'; e = current(session, ctx())) {
    if (e.type === 'item') runItem(w, session, e, planFor(e, session) || {});
    advance(ctx());
    if (++guard > 300) throw new Error('session did not end');
  }
  ensureFinished(ctx());
  assert.ok(session.done, 'session finished');
  w.sessions.push(session);
  w.truth.xp += session.xp;
  if (session.type === 'lesson') w.truth.done.add(session.lessonId);
  if (session.type === 'daily' && session.outcome.daily) w.truth.dailyDays.push(dayKey(session.startedAt));
  return session;
}

const lessonSession = (w, lesson, planFor, course = python) => play(w, startLesson({ state: w.state, course, lesson, now: w.rec.clock.now, log: w.rec.log }), planFor, course);
const reviewSession = (w, planFor) => play(w, startReview({ state: w.state, lessonIds: CATALOG.flatMap((c) => c.lessons.map((l) => l.id)), now: w.rec.clock.now, log: w.rec.log }), planFor);
const testSession = (w, unit, kind, plans) => play(w, startUnitTest({ state: w.state, course: python, unit, kind, now: w.rec.clock.now, log: w.rec.log }),
  (e) => plans[unit.lessons.findIndex((l) => l.id === e.lessonId)]);
const dailySession = (w, planFor, course = python) => {
  const pick = dailyPick(course, w.state, w.rec.clock.now);
  assert.ok(pick, 'there is a daily challenge');
  return play(w, startDaily({ pick, courseId: course.id, now: w.rec.clock.now, log: w.rec.log }), planFor, course);
};
const notebookSession = (w, planFor) => play(w, startNotebook({ entries: notebook(w.state, findLesson), now: w.rec.clock.now, log: w.rec.log }), planFor);

/** What a daily challenge or a notebook session must never touch. */
const untouchable = (state) => JSON.stringify({
  concepts: Object.fromEntries(Object.entries(state.concepts).map(([id, c]) => [id, { stage: c.stage, best: c.best, due: c.due, learned: c.learned, last: c.last, lastCheck: c.lastCheck, checks: c.checks.length }])),
  decisions: state.decisions, bandit: state.bandit, helps: state.counters.helps, tests: state.tests,
});

/** Minimal RFC 4180 reader for the exported CSV. */
function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (ch !== '\r') cell += ch;
  }
  row.push(cell); rows.push(row);
  const [head, ...body] = rows;
  return { head, rows: body.map((r) => { assert.equal(r.length, head.length, 'every row has every column'); return Object.fromEntries(head.map((h, i) => [h, r[i]])); }) };
}

// ---------------------------------------------------------------- the main learner: two weeks with Python unit 1

const A = makeWorld({ code: 'L-E2E001', study: { id: 'pilot', pid: 'P01', cond: 'adaptive' }, seed: 7 });
const U1 = python.units[0];
const [L1, L2, L3, L4] = U1.lessons;
const firstAfter = (lesson, pred, after = -1) => lesson.steps.find((s, i) => i > after && pred(s));
const buildWithHints = (s) => isBuildItem(s) && s.hints && s.hints.length > 0;
const L1pred = firstAfter(L1, (s) => s.kind === 'predict');
const L1fill = firstAfter(L1, buildWithHints);
const L1order = firstAfter(L1, (s) => s.kind === 'order' && s !== L1fill);
const L2walk = firstAfter(L2, buildWithHints);
const L2miss = firstAfter(L2, (s) => s.kind === 'predict', L2.steps.indexOf(L2walk));
const L2help = L2.steps.filter(buildWithHints).at(-1);
for (const s of [L1pred, L1fill, L1order, L2walk, L2miss, L2help]) assert.ok(s, 'unit 1 has the steps the scenario needs');

const snap = {};
// Day 0, Monday: unit pre-test, two lessons, the daily challenge and the mistake notebook.
at(A, T(0, 9));
const preS = testSession(A, U1, 'pre', [{ conf: 2 }, { wrong: true, conf: 4 }, { conf: 5 }, { wrong: true, conf: 1 }]);
at(A, T(0, 9, 10));
const s1 = lessonSession(A, L1, (e) => {
  if (e.item.id === L1pred.id) return { miss: true };
  if (e.item.id === L1fill.id) return { help: 1 };
  if (e.item.id === L1order.id) return { skip: true };
  return { helpcheck: { conf: 4 }, retry: { wrong: true, conf: 5 }, final: { conf: 3 } }[e.role];
});
snap.afterL1Mistakes = [...A.state.mistakes.map((m) => m.itemId)];
at(A, T(0, 9, 40));
const s2 = lessonSession(A, L2, (e) => {
  if (e.item.id === L2walk.id) return { walk: true };
  if (e.item.id === L2miss.id) return { miss: true };
  if (e.item.id === L2help.id) return { help: 1 };
  return { retry: { conf: 4 }, final: { wrong: true, conf: 5 } }[e.role];
});
at(A, T(0, 10, 30));
snap.beforeDaily0 = untouchable(A.state);
snap.eventsBeforeDaily0 = A.rec.events.length;
const d0 = dailySession(A);
snap.afterDaily0 = untouchable(A.state);
snap.daily0Events = A.rec.events.slice(snap.eventsBeforeDaily0);
at(A, T(0, 10, 40));
const d0again = dailySession(A); // a second daily the same day: no second mark, no extra XP
at(A, T(0, 11));
snap.notebookEntries = notebook(A.state, findLesson).map((e) => e.itemId);
snap.beforeNotebook = untouchable(A.state);
snap.clearedBeforeNotebook = A.state.counters.cleared;
snap.eventsBeforeNotebook = A.rec.events.length;
const nb = notebookSession(A, (e) => (e.item.id === snap.notebookEntries[1] ? { miss: true } : {}));
snap.afterNotebook = untouchable(A.state);
snap.notebookEvents = A.rec.events.slice(snap.eventsBeforeNotebook);
snap.weeklyXpDay0 = weeklyXp(A.state, T(0, 23));

// Day 1, Tuesday: the next-day memory checks (one kept, one missed) and the daily challenge.
at(A, T(1, 9));
const r1 = reviewSession(A, (e) => (e.lessonId === L1.id ? { conf: 4 } : { wrong: true, conf: 5 }));
at(A, T(1, 9, 30));
const d1 = dailySession(A);
snap.dailyStreakDay2 = dailyStreak(A.state, T(2, 20)); // day 2 is skipped: the run lives until midnight
snap.dailyStreakDay3Before = dailyStreak(A.state, T(3, 8));

// Day 3, Thursday (day 2 skipped): daily (streak starts again), the last two lessons (with a warmup), the post-test.
at(A, T(3, 18));
const d3 = dailySession(A);
at(A, T(3, 18, 10));
const s3 = lessonSession(A, L3, (e) => ({ warmup: { conf: 3 }, final: { conf: 4 } }[e.role]));
at(A, T(3, 18, 40));
const s4 = lessonSession(A, L4, (e) => (e.role === 'final' ? { conf: 4 } : {}));
snap.postStatus = testStatus(A.state, U1, A.rec.clock.now).next;
at(A, T(3, 19, 30));
const postS = testSession(A, U1, 'post', [{ conf: 4 }, { conf: 4 }, { wrong: true, conf: 4 }, { conf: 4 }]);
snap.weeklyXpDay3 = weeklyXp(A.state, T(3, 23));
snap.weeklyXpDay8Morning = weeklyXp(A.state, T(8, 8));
snap.delayedStatusDay9 = testStatus(A.state, U1, T(9, 12));

// Day 8, Tuesday of the next week: the one-week check of lesson 1 and next-day checks of lessons 3 and 4.
at(A, T(8, 9));
const r8 = reviewSession(A, () => ({ conf: 4 }));
// Day 10, Thursday: the delayed unit test, and the one-week check of lesson 2 is missed.
at(A, T(10, 12));
const delS = testSession(A, U1, 'delayed', [{ wrong: true, conf: 3 }, { conf: 4 }, { wrong: true, conf: 5 }, { conf: 2 }]);
at(A, T(10, 12, 30));
const r10 = reviewSession(A, () => ({ wrong: true, conf: 2 }));
const END = T(10, 23);

const D1 = A.state.decisions.find((d) => d.lessonId === L1.id);
const D2 = A.state.decisions.find((d) => d.lessonId === L2.id);
const EV = A.rec.events;
const soloTruth = A.truth.items.filter((x) => x.solo && x.role !== 'placement');

test('the scenario played as planned', () => {
  assert.equal(A.state.decisions.length, 2);
  assert.equal(A.truth.decisions.length, 2);
  assert.deepEqual(A.state.tests[U1.id].pre && [A.state.tests[U1.id].pre.right, A.state.tests[U1.id].pre.total], [2, 4]);
  assert.equal(s2.inserted, 2, 'lesson 2 used both inserted checks before the help request');
  assert.ok(!s2.queue.some((q) => q.role === 'helpcheck'), 'so the help in lesson 2 got no helpcheck');
  assert.equal(r1.results.length, 2);
  assert.deepEqual(s3.results.filter((r) => r.role === 'warmup').map((r) => r.lessonId), [L2.id]);
  assert.equal(snap.postStatus, 'post');
  assert.deepEqual(r8.results.map((r) => r.lessonId).sort(), [L1.id, L3.id, L4.id].sort());
  assert.deepEqual(r10.results.map((r) => r.lessonId), [L2.id]);
  assert.equal(snap.delayedStatusDay9.next, 'delayed');
  assert.equal(snap.delayedStatusDay9.due, false, 'the delayed test is not due before 7 days');
  assert.equal(snap.delayedStatusDay9.dueAt, T(10, 0));
});

// ---------------------------------------------------------------- help decisions and the bandit

test('help decisions get proximal, next-day and one-week outcomes at the right times', () => {
  assert.equal(D1.proximal, 1);
  assert.equal(D1.proximalRole, 'helpcheck');
  assert.equal(D1.proximalAt > D1.t && D1.proximalAt < T(0, 9, 40), true);
  assert.equal(D1.nextDay, 1);
  assert.equal(D1.nextDayGap, 1);
  assert.equal(D1.week, 1);
  assert.equal(D1.weekGap, 8);
  assert.equal(D2.proximal, 0, 'the lesson\'s final check is the first unaided check after the help');
  assert.equal(D2.proximalRole, 'final');
  assert.equal(D2.nextDay, 0);
  assert.equal(D2.nextDayGap, 1);
  assert.equal(D2.week, 0, 'the warmup on day 3 was still a stage-1 check; the stage-2 check is on day 10');
  assert.equal(D2.weekGap, daysBetween(T(0), T(10)));
  for (const d of A.state.decisions) {
    assert.equal(d.cond, 'adaptive');
    assert.equal(d.policy, 'thompson-floor-1');
    assert.ok(Math.abs(Object.values(d.probs).reduce((s, p) => s + p, 0) - 1) < 0.001, 'propensities sum to 1');
    for (const a of d.arms) assert.ok(d.probs[a] >= d.floor - 1e-9, 'every arm keeps the floor');
  }
});

test('help_outcome events match the decisions and the bandit holds exactly those updates', () => {
  const outs = EV.filter((e) => e.type === 'help_outcome');
  const fromDecisions = A.state.decisions.flatMap((d) => ['proximal', 'nextDay', 'week'].map((k) => ({ decision: d.id, kind: k, value: d[k] })));
  assert.deepEqual(outs.map((e) => ({ decision: e.decision, kind: e.kind, value: e.value })).sort((a, b) => (a.decision + a.kind).localeCompare(b.decision + b.kind)),
    fromDecisions.sort((a, b) => (a.decision + a.kind).localeCompare(b.decision + b.kind)));
  const expected = {};
  for (const d of A.state.decisions) if (d.arms.length > 1) armState(expected, d.key);
  const weight = { proximal: 1, nextDay: 0.5, week: 1 };
  for (const e of outs) {
    const d = A.state.decisions.find((x) => x.id === e.decision);
    const st = armState(expected, d.key);
    st[d.arm][0] += e.value * weight[e.kind];
    st[d.arm][1] += (1 - e.value) * weight[e.kind];
  }
  assert.deepEqual(A.state.bandit, expected);
  assert.equal(EV.filter((e) => e.type === 'help_decision').length, 2);
  const helps = { hint: 0, explain: 0, worked: 0, walkthrough: 1 };
  for (const d of A.state.decisions) helps[d.arm]++;
  assert.deepEqual(A.state.counters.helps, helps);
});

// ---------------------------------------------------------------- daily challenge and mistake notebook

test('the daily challenge and the notebook create no help decisions or checks and move no due dates', () => {
  assert.equal(snap.afterDaily0, snap.beforeDaily0);
  assert.equal(snap.afterNotebook, snap.beforeNotebook);
  for (const evs of [snap.daily0Events, snap.notebookEvents]) {
    assert.ok(!evs.some((e) => e.type === 'help_decision' || e.type === 'help_outcome'));
    assert.ok(evs.filter((e) => e.type === 'item_result').every((e) => e.solo === false && e.memory === null));
  }
  assert.equal(checkRows(A.state, snap.daily0Events.concat(snap.notebookEvents)).length, 0, 'no unaided-check rows');
  for (const s of [d0, d0again, d1, d3, nb]) assert.ok(s.results.every((r) => !r.solo && !r.memory));
});

test('practice missed on the first try goes to the notebook; right first time without help clears it', () => {
  assert.deepEqual(new Set(snap.afterL1Mistakes), new Set([L1pred.id, L1fill.id, L1order.id]));
  assert.deepEqual(new Set(A.state.mistakes.map((m) => m.itemId)), A.truth.mistakes);
  assert.equal(A.state.counters.cleared, A.truth.cleared);
  assert.ok(A.truth.cleared >= snap.notebookEntries.length - 1);
  assert.equal(A.state.counters.cleared - snap.clearedBeforeNotebook, Math.min(8, snap.notebookEntries.length) - 1, 'all notebook redos but the missed one cleared');
  assert.ok(A.state.mistakes.some((m) => m.itemId === snap.notebookEntries[1]), 'the missed redo stays in the notebook');
  assert.equal(A.state.mistakes.find((m) => m.itemId === snap.notebookEntries[1]).n, 1, 'a notebook miss does not count as a new mistake');
  assert.ok(nb.results.filter((r) => r.cleared).length === nb.results.length - 1);
});

test('daily streak across days: same day once, a skipped day keeps the run until midnight, then it restarts', () => {
  assert.equal(d0.outcome.daily, true);
  assert.equal(d0again.outcome.daily, undefined, 'only the first daily of a day counts');
  assert.equal(d0again.xp, d0again.results.reduce((s, r) => s + r.xp, 0), 'no daily bonus the second time');
  assert.equal(d0.xp, d0.results.reduce((s, r) => s + r.xp, 0) + 15);
  assert.equal(d1.outcome.daily, true);
  assert.equal(snap.dailyStreakDay2, 2);
  assert.equal(snap.dailyStreakDay3Before, 0);
  assert.deepEqual(A.state.daily, { last: dayKey(T(3)), streak: 1, best: 2, total: 3, tried: dayKey(T(3)) });
  assert.equal(dailyDoneToday(A.state, T(3, 23)), true);
  assert.equal(dailyStreak(A.state, T(4, 12)), 1);
  assert.equal(dailyStreak(A.state, T(5, 0, 1)), 0);
  // markDaily on its own, across a month boundary
  const s = { daily: { last: null, streak: 0, best: 0, total: 0 } };
  assert.equal(markDaily(s, new Date(2026, 10, 30, 23, 59).getTime()), true);
  assert.equal(markDaily(s, new Date(2026, 11, 1, 0, 1).getTime()), true);
  assert.deepEqual(s.daily, { last: '2026-12-01', streak: 2, best: 2, total: 2 });
});

// ---------------------------------------------------------------- exports

test('eventsCsv has a row for every event, with no undefined or NaN', () => {
  const csv = eventsCsv(A.state, EV);
  assert.doesNotMatch(csv, /undefined|NaN/);
  const { head, rows } = parseCsv(csv);
  assert.deepEqual(head, EVENT_COLUMNS);
  assert.equal(rows.length, EV.length);
  rows.forEach((r, i) => {
    assert.equal(r.type, EV[i].type);
    assert.equal(r.t, String(EV[i].t));
    assert.equal(r.time, new Date(EV[i].t).toISOString());
    assert.deepEqual([r.learner, r.study, r.pid, r.cond], ['L-E2E001', 'pilot', 'P01', 'adaptive']);
  });
  const results = rows.filter((r) => r.type === 'item_result');
  assert.equal(results.length, A.truth.items.length);
  results.forEach((r, i) => {
    const x = A.truth.items[i];
    assert.equal(r.itemId, x.itemId);
    assert.equal(r.role, x.role);
    assert.equal(r.firstTry, String(x.firstTry));
    assert.equal(r.conf, x.conf === null ? '' : String(x.conf));
    assert.equal(r.xp, String(x.xp));
  });
});

test('decisionsCsv has one complete row per decision', () => {
  const csv = decisionsCsv(A.state);
  assert.doesNotMatch(csv, /undefined|NaN/);
  const { head, rows } = parseCsv(csv);
  assert.deepEqual(head, DECISION_COLUMNS);
  assert.equal(rows.length, 2);
  const r1 = rows.find((r) => r.id === D1.id);
  assert.deepEqual([r1.proximal, r1.proximalRole, r1.nextDay, r1.nextDayGap, r1.week, r1.weekGap], ['1', 'helpcheck', '1', '1', '1', '8']);
  assert.deepEqual([r1.cond, r1.pid, r1.lessonId, r1.time], ['adaptive', 'P01', L1.id, new Date(D1.t).toISOString()]);
  assert.deepEqual(JSON.parse(r1.probs), D1.probs);
  const r2 = rows.find((r) => r.id === D2.id);
  assert.deepEqual([r2.proximal, r2.proximalRole, r2.nextDay, r2.week], ['0', 'final', '0', '0']);
});

test('checkRows: one row per unaided check, matching what happened and the concept record', () => {
  const rows = checkRows(A.state, EV);
  assert.equal(rows.length, soloTruth.length);
  const recorded = allChecks(A.state);
  assert.equal(recorded.length, rows.length, 'every check is in the concept record too');
  rows.forEach((r, i) => {
    const x = soloTruth[i];
    assert.equal(r.itemId, x.itemId);
    assert.equal(r.role, x.role);
    assert.equal(r.conf, x.conf);
    assert.equal(r.correct, x.firstTry ? 1 : 0);
    const c = recorded.find((k) => k.t === x.t);
    assert.ok(c, 'concept check with the same time');
    assert.equal(r.afterHelp, c.afterHelp ? 1 : 0, `afterHelp of the ${r.role} check on ${r.lessonId} agrees with the engine`);
    assert.equal(r.stageBefore, c.stage);
    if (r.role === 'memory' || r.role === 'warmup') {
      assert.equal(r.gapDays, c.gap);
      assert.equal(typeof r.stageAfter, 'number');
    } else {
      assert.equal(r.gapDays, '');
      assert.equal(r.stageAfter, r.stageBefore, 'only memory checks change the stage');
    }
  });
  const pick = (lessonId, role) => rows.filter((r) => r.lessonId === lessonId && r.role === role);
  assert.deepEqual(pick(L1.id, 'helpcheck').map((r) => r.afterHelp), [1]);
  assert.deepEqual(pick(L1.id, 'final').map((r) => r.afterHelp), [1]);
  assert.deepEqual(pick(L2.id, 'retry').map((r) => r.afterHelp), [1, 1], 'a walkthrough is help too, as in the engine');
  assert.deepEqual(pick(L1.id, 'memory').map((r) => [r.stageBefore, r.stageAfter, r.gapDays]), [[1, 2, 1], [2, 3, 7]]);
  assert.deepEqual(pick(L2.id, 'memory').map((r) => [r.stageBefore, r.stageAfter, r.gapDays]), [[1, 1, 1], [2, 1, 7]]);
  assert.deepEqual(pick(L2.id, 'warmup').map((r) => [r.stageBefore, r.stageAfter, r.gapDays]), [[1, 2, 2]]);
  assert.deepEqual(rows.filter((r) => r.role.startsWith('test-')).map((r) => r.afterHelp), Array(12).fill(0));
  const csv = checksCsv(A.state, EV);
  assert.doesNotMatch(csv, /undefined|NaN/);
  assert.deepEqual(parseCsv(csv).head, CHECK_COLUMNS);
});

test('buildJson totals match the state', () => {
  const j = buildJson(A.state, EV, new Date(END));
  assert.equal(j.events.length, EV.length);
  assert.ok(j.events.every((e) => !('p' in e)), 'the local profile id is left out');
  assert.equal(j.totals.xp, A.truth.xp);
  assert.equal(j.totals.lessonsDone, 4);
  assert.equal(j.clockShifted, false);
  assert.equal(j.decisions.length, 2);
  assert.equal(j.study.pid, 'P01');
});

// ---------------------------------------------------------------- XP, days, streak, week report, badges

const xpByDay = () => {
  const m = {};
  for (const s of A.sessions) m[dayKey(s.startedAt)] = (m[dayKey(s.startedAt)] || 0) + s.xp;
  return m;
};

test('XP per day and in total equal what the sessions earned', () => {
  assert.equal(A.state.xp, A.truth.xp);
  assert.deepEqual(A.state.days, xpByDay());
  assert.deepEqual(Object.keys(A.state.days).sort(), [0, 1, 3, 8, 10].map((d) => dayKey(T(d))));
  const lv = levelInfo(A.state.xp);
  assert.ok(lv.from <= A.state.xp && A.state.xp < lv.to && lv.progress >= 0 && lv.progress < 1);
  assert.deepEqual([levelInfo(0).level, levelInfo(59).level, levelInfo(60).level, levelInfo(4859).level, levelInfo(4860).level], [1, 1, 2, 9, 10]);
});

test('streak and week report', () => {
  assert.deepEqual(streak(A.state, END), { count: 1, doneToday: true, freezes: 0 });
  assert.equal(streak(A.state, T(1, 23)).count, 2);
  assert.equal(streak(A.state, T(2, 12)).count, 2, 'yesterday still counts until today ends');
  assert.equal(streak(A.state, T(4, 12)).count, 1, 'day 3 only: day 2 was skipped');
  assert.equal(streak(A.state, T(5, 12)).count, 0);
  const days = xpByDay();
  const k = (d) => days[dayKey(T(d))] || 0;
  const passes = (from, to) => soloTruth.filter((x) => (x.role === 'memory' || x.role === 'warmup') && x.firstTry && x.t >= T(from, 0) && x.t < T(to, 0)).length;
  const r = weekReport(A.state, END);
  assert.deepEqual(r.week, { xp: k(8) + k(10), days: 2, lessons: 0, checks: passes(4, 11) });
  assert.deepEqual(r.last, { xp: k(0) + k(1) + k(3), days: 3, lessons: 4, checks: passes(-3, 4) });
  assert.equal(r.week.checks, 3);
  assert.equal(r.last.checks, 2);
});

test('badges are awarded in the session where they were earned', () => {
  const firstWith = (id) => A.sessions.find((s) => s.outcome.badges.some((b) => b.id === id));
  assert.equal(firstWith('first-spark'), s1);
  assert.equal(firstWith('daily-first'), d0);
  assert.equal(firstWith('still-there'), r1);
  assert.equal(firstWith('camp-reached'), s4);
  assert.equal(firstWith('built-to-last'), r8);
  for (const id of ['streak-3', 'keeper', 'daily-7', 'fixer', 'builder', 'polyglot', 'two-trails', 'fifty', 'level-10']) assert.equal(A.state.badges[id], undefined, id);
});

// ---------------------------------------------------------------- calibration and unit tests

test('calibration equals the one computed from the rated checks that happened', () => {
  const truthCal = calibration(soloTruth.map((x) => ({ conf: x.conf, ok: x.firstTry })));
  assert.deepEqual(calibration(allChecks(A.state)), truthCal);
  assert.equal(truthCal.n, soloTruth.length);
  for (const s of A.sessions) {
    const sum = summarize(s);
    const solo = A.truth.items.filter((x) => x.session === s.id && x.solo);
    assert.deepEqual(sum.checks, { total: solo.length, right: solo.filter((x) => x.firstTry).length });
    assert.equal(sum.helpTotal, A.truth.items.filter((x) => x.session === s.id && x.helped).length);
  }
});

test('unit tests and learning gain', () => {
  const r = A.state.tests[U1.id];
  assert.deepEqual([r.pre.right, r.pre.total, r.post.right, r.post.total, r.delayed.right, r.delayed.total], [2, 4, 3, 4, 2, 4]);
  assert.deepEqual(r.pre.items.map((x) => x.conf), [2, 4, 5, 1]);
  const g = learningGain(r);
  assert.equal(g.pre, 0.5);
  assert.equal(g.post, 0.75);
  assert.equal(g.delayed, 0.5);
  assert.equal(g.gain, 0.25);
  assert.equal(g.normalisedGain, 0.5);
  assert.ok(Math.abs(g.kept - 2 / 3) < 1e-12);
  assert.equal(new Set([preS, postS, delS].flatMap((s) => s.results.map((x) => x.itemId))).size, 12, 'three different items per lesson');
  assert.equal(testStatus(A.state, U1, END).next, null);
});

// ---------------------------------------------------------------- progress charts

test('activity calendar, kept levels, accuracy trend and the skill map', () => {
  const weeks = activityWeeks(A.state, END, 4);
  const cells = weeks.flat();
  assert.equal(cells.length, 28);
  assert.equal(new Date(T(-14)).getDay(), 1);
  assert.deepEqual(cells.map((c) => c.key), Array.from({ length: 28 }, (_, i) => dayKey(T(-14 + i))), 'Monday first, consecutive days (the clocks changed on 25 Oct)');
  const days = xpByDay();
  cells.forEach((c, i) => assert.equal(c.xp, T(-14 + i, 0) > END ? null : days[c.key] || 0));
  assert.deepEqual(keepLevels(A.state), { learned: 0, nextDay: 3, week: 1 });
  const trend = accuracyTrend(EV, END, 14);
  assert.deepEqual(trend.map((p) => p.key), Array.from({ length: 14 }, (_, i) => dayKey(T(-3 + i))));
  for (const p of trend) {
    const items = A.truth.items.filter((x) => x.day === p.key && !x.skipped);
    assert.equal(p.total, items.length, p.key);
    assert.equal(p.value, items.length ? items.filter((x) => x.firstTry).length / items.length : null);
  }
  const units = unitProgress(A.state, python);
  assert.deepEqual(units[0], { title: U1.title, n: 4, done: 4, kept: 1 });
  assert.ok(units.slice(1).every((u) => u.done === 0 && u.kept === 0));
});

// ---------------------------------------------------------------- leagues

test('league week XP: Monday 00:00 UTC weeks', () => {
  assert.equal(weekStart(T(0, 12)), '2026-11-02');
  assert.equal(weekStart(T(6, 23, 30)), '2026-11-02', 'Sunday 23:30 in Helsinki is still Sunday in UTC');
  assert.equal(weekStart(T(7, 1)), '2026-11-02', 'Monday 01:00 in Helsinki is Sunday 23:00 UTC: the old week runs on');
  assert.equal(weekStart(T(7, 3)), '2026-11-09');
  const days = xpByDay();
  const k = (d) => days[dayKey(T(d))] || 0;
  assert.equal(snap.weeklyXpDay0, k(0));
  assert.equal(snap.weeklyXpDay3, k(0) + k(1) + k(3));
  assert.equal(snap.weeklyXpDay8Morning, 0, 'a new week starts from zero');
  assert.equal(weeklyXp(A.state, END), k(8) + k(10));
  assert.equal(weeklyXp(A.state, T(7, 1)), k(0) + k(1) + k(3), 'until the UTC week turns, the old week is reported');
});

// ---------------------------------------------------------------- teacher view

test('studentSummary and classCsv agree with the history', () => {
  const m = studentSummary(A.state, END, [python]);
  const attempted = A.truth.items.filter((x) => x.attempts > 0);
  assert.equal(m.xp, A.truth.xp);
  assert.equal(m.lessons, 4);
  assert.equal(m.lastActive, dayKey(T(10)));
  assert.equal(m.activeDays7, weekReport(A.state, END).week.days, 'the last 7 days, as in the week report');
  assert.equal(m.activeDays7, 2);
  assert.equal(m.keptWeek, 1);
  assert.equal(m.firstTry, attempted.filter((x) => x.firstTry && !x.helped).length / attempted.length);
  assert.equal(m.due, dueConcepts(A.state, END, U1.lessons.map((l) => l.id)).length);
  assert.equal(m.due, 0);
  assert.equal(studentSummary(A.state, T(11, 9), [python]).due, 1, 'the missed one-week check comes back the next day');
  assert.deepEqual(m.courses, [{ id: 'python', title: python.title, done: 4, total: python.lessons.length }]);
  assert.deepEqual(m.tests, { pre: 0.5, post: 0.75 });
  const csv = classCsv([{ member: { display_name: 'Sim', joined_at: '2026-11-01T10:00:00Z' }, summary: m }]);
  assert.doesNotMatch(csv, /undefined|NaN/);
  const line = csv.split('\n')[1].split(',');
  assert.deepEqual(line.slice(0, 11), ['Sim', '2026-11-01', dayKey(T(10)), '2', String(A.truth.xp), '4', '1', `${Math.round(m.firstTry * 100)}%`, '0', '50%', '75%']);
});

// ---------------------------------------------------------------- a second learner: placement (fixed condition)

const B = makeWorld({ code: 'L-E2E002', study: { id: 'pilot', pid: 'P02', cond: 'fixed' }, seed: 3 });
B.state.settings.helpMode = 'fixed';
at(B, T(9, 15));
const place = play(B, startPlacement({ course: python, now: B.rec.clock.now, log: B.rec.log }), (e) => (e.unitIdx === 0 ? {} : { wrong: true }));

test('a placement session: units passed are marked, but placement answers are not unaided-check data', () => {
  assert.equal(place.passedUnits, 1);
  assert.deepEqual(B.state.placement.python, { t: place.endedAt, units: 1 });
  for (const l of U1.lessons) {
    assert.equal(B.state.lessons[l.id].testedOut, true);
    assert.deepEqual(B.state.concepts[l.id].checks, []);
  }
  assert.equal(checkRows(B.state, B.rec.events).length, 0);
  assert.ok(B.rec.events.filter((e) => e.type === 'item_result').every((e) => e.role === 'placement' && e.conf === null));
  assert.deepEqual(keepLevels(B.state), { learned: 4, nextDay: 0, week: 0 });
  assert.deepEqual(unitProgress(B.state, python)[0], { title: U1.title, n: 4, done: 4, kept: 0 });
  assert.equal(B.state.xp, 0, 'placement earns no XP');
  assert.equal(dueConcepts(B.state, T(16, 9), U1.lessons.map((l) => l.id)).length, 4, 'memory checks a week later');
  assert.equal(calibration(allChecks(B.state)).n, 0);
});

// ---------------------------------------------------------------- research database round trip

test('research database: rebuilt exports, participant status and condition balance', () => {
  const toDb = (w, pid) => w.rec.events.map(eventRow).map((r) => ({ learner: w.state.profile.code, pid, t: new Date(r.t).toISOString(), type: r.type, data: r.d }));
  const snaps = [A, B].map((w) => ({ learner: w.state.profile.code, received_at: new Date(END).toISOString(), payload: buildJson(w.state, [], new Date(END)) }));
  const list = rebuildExports('pilot', snaps, [...toDb(A, 'P01'), ...toDb(B, 'P02')]);
  assert.equal(list.length, 2);
  const exA = list.find((x) => x.learner === 'L-E2E001');
  assert.equal(exA.events.length, EV.length);
  assert.deepEqual(checkRows(A.state, exA.events), checkRows(A.state, EV), 'the rebuilt events give the same unaided-check table');
  const rows = participantStatus(list, END);
  const a = rows.find((r) => r.pid === 'P01');
  const memory = soloTruth.filter((x) => x.role === 'memory' || x.role === 'warmup');
  assert.deepEqual(a, {
    pid: 'P01', learner: 'L-E2E001', cond: 'adaptive', lastActive: new Date(Math.max(...EV.map((e) => e.t))).toISOString(), daysSince: 0,
    events: EV.length, lessonsDone: 4, helpDecisions: 2, soloAfterHelp: 0.5, memoryChecks: memory.length,
    memoryPassed: memory.filter((x) => x.firstTry).length / memory.length, preTest: 0.5, postTest: 0.75, delayedTest: 0.5, notesOpened: 0, flags: '',
  });
  assert.equal(memory.length, 7);
  const b = rows.find((r) => r.pid === 'P02');
  assert.deepEqual([b.cond, b.daysSince, b.lessonsDone, b.helpDecisions, b.soloAfterHelp, b.memoryChecks, b.preTest], ['fixed', 1, 4, 0, null, 0, null]);
  assert.deepEqual(conditionBalance(rows), {
    adaptive: { participants: 1, activeLast3Days: 1, lessonsDone: 4 },
    fixed: { participants: 1, activeLast3Days: 1, lessonsDone: 4 },
  });
  assert.equal(participantStatus(list, T(13, 23)).find((r) => r.pid === 'P01').flags, 'inactive for 3 days');
});

// ---------------------------------------------------------------- the clock-shift testing tool

test('with the clock shifted, charts follow the app clock and exports flag the shift', () => {
  const C = makeWorld({ code: 'L-SHIFT1', seed: 11, shift: 3 });
  at(C, T(5, 10)); // the app clock; events carry the real time, three days earlier
  const fill = firstAfter(L1, buildWithHints);
  const s = lessonSession(C, L1, (e) => (e.item.id === fill.id ? { help: 1 } : {}));
  const ev = C.rec.events;
  assert.ok(ev.every((e) => e.shift === 3));
  const hd = ev.find((e) => e.type === 'help_decision');
  assert.equal(hd.clockT, C.state.decisions[0].t);
  assert.equal(hd.t, hd.clockT - 3 * DAY);
  assert.equal(C.state.decisions[0].shift, 3);
  assert.equal(buildJson(C.state, ev, new Date(T(2))).clockShifted, true);
  const today = accuracyTrend(ev, C.rec.clock.now, 14).at(-1);
  assert.equal(today.key, dayKey(T(5)));
  assert.equal(today.total, s.results.length, 'today\'s answers show on today (app clock), not three days earlier');
  assert.equal(checkRows(C.state, ev).every((r) => r.shift === 3), true);
  assert.deepEqual(C.state.days, { [dayKey(T(5))]: s.xp });
});

// ---------------------------------------------------------------- day boundaries with summer time

test('calendar and trend keep whole local days across the summer-time change', () => {
  for (const now of [new Date(2026, 2, 30, 0, 30).getTime(), new Date(2026, 6, 6, 0, 30).getTime(), new Date(2026, 9, 26, 23, 30).getTime()]) {
    const cells = activityWeeks({ days: {} }, now, 16).flat();
    const first = new Date(cells[0].key + 'T12:00:00');
    assert.equal(first.getDay(), 1, 'the calendar starts on a Monday');
    cells.forEach((c, i) => assert.equal(c.key, dayKey(daysLater(first.getTime(), i)), 'consecutive days, none missing or repeated'));
    assert.ok(cells.some((c) => c.key === dayKey(now) && c.xp === 0), 'today is in the calendar');
    const trend = accuracyTrend([], now, 14).map((p) => p.key);
    assert.deepEqual(trend, Array.from({ length: 14 }, (_, i) => dayKey(daysLater(now, i - 13))));
  }
  const spring = new Date(2026, 2, 30, 0, 30).getTime();
  const ev = [{ type: 'item_result', t: new Date(2026, 2, 29, 12).getTime(), firstTry: true }];
  assert.equal(accuracyTrend(ev, spring, 14).find((p) => p.key === '2026-03-29').total, 1, 'the day the clocks change is counted');
});

// ---------------------------------------------------------------- a busy learner: the newer badges

/** A capstone unit: by the course files (u11-capstone.js ...) its lessons are the *-capstone-* lessons. */
const isCapstone = (u) => /capstone/.test(u.id) || (u.lessons.length > 0 && u.lessons.every((l) => /capstone/.test(l.id)));
let P = null;
let builderSeen = null;

test('newer badges (daily-7, fixer, polyglot, fifty, level-10) appear exactly when earned', () => {
  P = makeWorld({ code: 'L-E2E003', seed: 5 });
  const expected = (w) => {
    const done = w.truth.done;
    const touched = CATALOG.filter((c) => c.lessons.some((l) => done.has(l.id))).length;
    const days = w.truth.dailyDays;
    let run = 0; let best = 0;
    days.forEach((d, i) => { run = i && days[i - 1] === dayKey(daysLater(new Date(d + 'T12:00:00').getTime(), -1)) ? run + 1 : 1; best = Math.max(best, run); });
    return {
      'daily-first': days.length >= 1,
      'daily-7': best >= 7,
      fixer: w.truth.cleared >= 10,
      'two-trails': touched >= 2,
      polyglot: touched >= 3,
      fifty: done.size >= 50,
      'level-10': levelInfo(w.truth.xp).level >= 10,
      'trail-blazer': python.lessons.every((l) => done.has(l.id)),
    };
  };
  const seen = {};
  const check = (s) => {
    const exp = expected(P);
    for (const [id, on] of Object.entries(exp)) {
      assert.equal(!!P.state.badges[id], on, `${id} after session ${P.sessions.length}`);
      assert.equal(s.outcome.badges.some((b) => b.id === id), on && !seen[id], `${id} awarded in this session`);
      if (on) seen[id] = true;
    }
    const capstoneDone = python.units.some((u) => isCapstone(u) && u.lessons.every((l) => P.truth.done.has(l.id)));
    if (capstoneDone && builderSeen === null) builderSeen = { expectedIn: P.sessions.length, awardedIn: null };
    if (builderSeen && builderSeen.awardedIn === null && s.outcome.badges.some((b) => b.id === 'builder')) builderSeen.awardedIn = P.sessions.length;
  };
  const missAll = (e) => (e.role === 'practice' ? { miss: true } : {});
  const queue = [...python.lessons.map((l) => [l, python]), ...javascript.lessons.slice(0, 7).map((l) => [l, javascript])];
  queue.splice(44, 0, [sql.lessons[0], sql]); // python, one JavaScript lesson, then SQL, then more JavaScript
  let day = 0;
  while (queue.length) {
    at(P, T(day, 8));
    check(dailySession(P));
    for (let n = 0; n < 8 && queue.length; n++) {
      const [lesson, course] = queue.shift();
      at(P, T(day, 9 + n));
      check(lessonSession(P, lesson, day === 0 && n < 3 ? missAll : undefined, course));
      if (day === 0 && n === 2) {
        assert.ok(P.state.mistakes.length >= 10, 'enough mistakes to clear');
        at(P, T(0, 12, 30)); check(notebookSession(P));
        assert.equal(P.state.badges.fixer, undefined, 'a notebook session holds 8 questions: not 10 yet');
        at(P, T(0, 12, 50)); check(notebookSession(P));
      }
    }
    day++;
  }
  assert.equal(P.state.counters.cleared, P.truth.cleared);
  assert.equal(P.truth.done.size, 51);
  for (const id of Object.keys(expected(P))) assert.ok(P.state.badges[id], `${id} earned by the end`);
  assert.ok(P.state.daily.best >= 7);
});

test('builder: finishing the capstone unit earns the badge', () => {
  assert.ok(P && builderSeen, 'the busy learner finished the Python capstone unit');
  assert.equal(builderSeen.awardedIn, builderSeen.expectedIn);
});
