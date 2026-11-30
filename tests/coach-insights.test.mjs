import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, repairState } from '../js/engine/state.js';
import { newConcept, markLearned, applyMemoryCheck, daysLater, strength, dayKey } from '../js/engine/mastery.js';
import {
  newModel, getModel, featuresOf, predictFeatures, predictRecall, learnFromCheck, modelQuality, MAX_HISTORY,
} from '../js/engine/forecast.js';
import { startReview, current, recordItem } from '../js/engine/tutor.js';
import { computeInsights, bestTimeOfDay, independence, pace, activity, coachFacts, RISK_BELOW } from '../js/insights.js';
import { coachCards, dismissCard, SNOOZE_DAYS } from '../js/engine/coach.js';
import {
  ensureQuests, questProgress, completeQuests, weekKey, weekStartTs, QUEST_XP, QUEST_BONUS_XP,
} from '../js/engine/quests.js';
import { checkBadges, BADGES } from '../js/engine/rewards.js';
import { coachNote, setClientFactory } from '../js/ai.js';

const DAY = 86400000;
const HOUR = 3600000;
const NOW = new Date(2026, 10, 18, 18, 0).getTime(); // Wednesday 18 Nov 2026, 18:00
const profile = () => ({ id: 'p1', name: 'Test', color: 'ember', code: 'L-ABCDEF', createdAt: NOW });
const fresh = () => newState(profile());

const COURSES = [{
  id: 'py', title: 'Python', lessons: [], units: [
    { id: 'u1', title: 'First steps', lessons: ['a', 'b', 'c'].map((x) => ({ id: `l-${x}`, title: `Lesson ${x}` })) },
    { id: 'u2', title: 'Loops', lessons: ['d', 'e'].map((x) => ({ id: `l-${x}`, title: `Lesson ${x}` })) },
  ],
}];
COURSES[0].lessons = COURSES[0].units.flatMap((u) => u.lessons);

/** A learned idea at a given stage, last checked `ago` days before NOW. */
function learnedConcept(state, id, { stage = 2, ago = 1, pL = 0.7, checks = [] } = {}) {
  const c = newConcept(pL);
  c.stage = stage; c.best = stage; c.learned = NOW - (ago + 1) * DAY; c.last = NOW - ago * DAY; c.lastCheck = c.last;
  c.due = daysLater(NOW, 1); c.checks = checks;
  state.concepts[id] = c;
  return c;
}

// ---------------------------------------------------------------- forecast model

test('the model starts equal to the half-life estimate', () => {
  const s = fresh();
  const c = learnedConcept(s, 'l-a', { stage: 3, ago: 10 });
  const m = getModel(s);
  const p = predictRecall(m, c, NOW);
  assert.ok(Math.abs(p - Math.min(0.98, Math.max(0.02, strength(c, NOW)))) < 1e-9);
});

test('the model learns a fast forgetter and a slow forgetter, and beats the fixed estimate', () => {
  const simulate = (truth) => {
    const s = fresh();
    const m = getModel(s);
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 160; i++) {
      const c = learnedConcept(s, 'l-a', { stage: 2, ago: 2 + (i % 5), pL: 0.6 });
      const x = featuresOf(c, NOW);
      learnFromCheck(m, x, rnd() < truth, NOW + i);
    }
    return { m, p: predictFeatures(m, featuresOf(learnedConcept(s, 'l-a', { stage: 2, ago: 4, pL: 0.6 }), NOW)) };
  };
  const slow = simulate(0.95);
  const fast = simulate(0.25);
  assert.ok(slow.p > fast.p + 0.2, `slow ${slow.p} vs fast ${fast.p}`);
  assert.ok(fast.p < 0.5 && slow.p > 0.6, 'moves towards the learner, without jumping to the extremes');
  const q = modelQuality(fast.m);
  assert.equal(q.n, MAX_HISTORY);
  assert.ok(q.better, 'personal model has a lower error than the fixed estimate for this learner');
});

test('predictions stay in range and a damaged model is repaired', () => {
  const s = fresh();
  s.model = { w: [NaN, 1], hist: 'x' };
  const m = getModel(s);
  assert.equal(m.w.length, newModel().w.length);
  const c = learnedConcept(s, 'l-a', { stage: 5, ago: 0 });
  for (let i = 0; i < 400; i++) learnFromCheck(m, featuresOf(c, NOW), i % 2 === 0, NOW);
  assert.ok(m.w.every((w) => Math.abs(w) <= 4));
  for (const days of [0, 1, 30, 4000]) {
    const p = predictRecall(m, c, NOW + days * DAY);
    assert.ok(p >= 0.02 && p <= 0.98 && Number.isFinite(p));
  }
  assert.equal(modelQuality(newModel()).better, null);
});

test('features never include the answer: they are the same before and after learning from it', () => {
  const s = fresh();
  const c = learnedConcept(s, 'l-a');
  const x = featuresOf(c, NOW);
  const copy = [...x];
  learnFromCheck(getModel(s), x, true, NOW);
  assert.deepEqual(x, copy);
});

test('a memory check logs a forecast and trains the model; the schedule is unchanged by the model', () => {
  const run = (trainFirst) => {
    const s = fresh();
    const lesson = { id: 'l-a', pool: [{ id: 'l-a.p0', kind: 'mcq', options: [{ t: 'a', ok: true }, { t: 'b' }] }] };
    const c = learnedConcept(s, 'l-a', { stage: 1, ago: 1 });
    c.due = NOW - HOUR;
    if (trainFirst) { const m = getModel(s); for (let i = 0; i < 50; i++) learnFromCheck(m, featuresOf(c, NOW), false, NOW); }
    const session = startReview({ state: s, lessonIds: ['l-a'], now: NOW });
    current(session, { state: s, findLesson: () => lesson, now: NOW, rng: () => 0.1 });
    const res = recordItem({ session, state: s, now: NOW, outcome: { firstTry: true, correct: true, attempts: 1, helps: [], conf: 3, ms: 900 } });
    return { s, res, c };
  };
  const a = run(false);
  const b = run(true);
  assert.ok(a.res.pred > 0 && a.res.pred < 1);
  assert.ok(b.res.pred < a.res.pred, 'a model that has seen many misses predicts a lower chance');
  assert.equal(getModel(a.s).n, 1);
  assert.deepEqual([a.c.stage, a.c.due], [b.c.stage, b.c.due], 'the review schedule does not depend on the model');
  assert.equal(a.res.memory.after, 2);
  assert.equal(a.res.memory.nextInDays, 7);
});

// ---------------------------------------------------------------- insights

test('insights: memory score, ideas about to fade, curve and focus unit', () => {
  const s = fresh();
  s.course = 'py';
  learnedConcept(s, 'l-a', { stage: 3, ago: 1 });
  learnedConcept(s, 'l-b', { stage: 1, ago: 5, pL: 0.3 });
  learnedConcept(s, 'l-d', { stage: 1, ago: 6, pL: 0.2 });
  learnedConcept(s, 'l-e', { stage: 4, ago: 2 });
  const ins = computeInsights({ state: s, courses: COURSES, now: NOW });
  assert.equal(ins.learned, 4);
  assert.ok(ins.memoryScore > 0 && ins.memoryScore <= 100);
  assert.ok(ins.memorySoon <= ins.memoryScore);
  assert.ok(ins.atRisk.length >= 1 && ins.atRisk.every((r) => r.soon < RISK_BELOW));
  assert.deepEqual(ins.atRisk.map((r) => r.soon), [...ins.atRisk.map((r) => r.soon)].sort((a, b) => a - b));
  assert.equal(ins.curve.length, 15);
  assert.ok(ins.curve[14].value < ins.curve[0].value, 'forecast falls over time without checks');
  assert.equal(ins.rows.find((r) => r.id === 'l-b').title, 'Lesson b');
  assert.ok(ins.focus.length >= 1 && ins.focus[0].recall <= (ins.focus[1] || ins.focus[0]).recall);
  const facts = coachFacts(ins);
  assert.equal(JSON.stringify(facts).includes('Test'), false, 'no name in the facts');
  assert.equal(facts.course, 'Python');
});

test('insights: empty learner gives empty, safe numbers', () => {
  const ins = computeInsights({ state: fresh(), courses: COURSES, now: NOW });
  assert.equal(ins.learned, 0);
  assert.equal(ins.memoryScore, null);
  assert.deepEqual(ins.curve, []);
  assert.equal(ins.pace.weeks, null);
  assert.equal(ins.activity.daysSince, null);
});

test('pace and finish estimate', () => {
  const s = fresh();
  for (const [i, id] of ['l-a', 'l-b', 'l-c', 'l-d'].entries()) s.lessons[id] = { done: NOW - (i + 1) * 3 * DAY, runs: 1 };
  const p = pace(s, COURSES[0], NOW);
  assert.equal(p.finished, 4);
  assert.equal(p.perWeek, 1);
  assert.equal(p.left, 1);
  assert.equal(p.weeks, 1);
  s.lessons['l-a'].testedOut = true;
  assert.equal(pace(s, COURSES[0], NOW).finished, 3, 'tested-out lessons do not count as pace');
  assert.equal(pace(fresh(), COURSES[0], NOW).weeks, null);
});

test('activity: days since, active days and best weekday', () => {
  const s = fresh();
  s.days[dayKey(NOW - 2 * DAY)] = 300;
  s.days[dayKey(NOW - 9 * DAY)] = 100;
  const a = activity(s, NOW);
  assert.equal(a.daysSince, 2);
  assert.equal(a.active14, 2);
  assert.equal(typeof a.bestWeekday, 'number');
  assert.equal(activity(fresh(), NOW).bestWeekday, null);
});

test('best time of day needs enough answers in two parts of the day', () => {
  const at = (h) => new Date(2026, 10, 10, h, 30).getTime();
  const ev = [];
  for (let i = 0; i < 12; i++) ev.push({ type: 'item_result', t: at(9), firstTry: i < 11 });
  for (let i = 0; i < 12; i++) ev.push({ type: 'item_result', t: at(20), firstTry: i < 7 });
  const r = bestTimeOfDay(ev);
  assert.equal(r.best.id, 'morning');
  assert.ok(r.gap > 0.3);
  assert.equal(bestTimeOfDay(ev.slice(0, 12)).best, null, 'one part of the day is not enough');
  assert.equal(bestTimeOfDay([{ type: 'item_result', t: at(2), firstTry: true }]).best, null);
  const night = bestTimeOfDay([...Array(10)].map(() => ({ type: 'item_result', t: at(23), firstTry: true })).concat([...Array(10)].map(() => ({ type: 'item_result', t: at(3), firstTry: false })), ev));
  assert.ok(night.rows.some((x) => x.id === 'night' && x.total === 20), '23:00 and 03:00 are both late evening');
});

test('independence compares the last two weeks with the two before', () => {
  const ev = [];
  const mk = (daysAgo, clean) => ({ type: 'item_result', solo: false, role: 'practice', t: NOW - daysAgo * DAY, firstTry: clean, helps: clean ? [] : ['hint'] });
  for (let i = 0; i < 10; i++) ev.push(mk(20, i < 4));   // before: 40%
  for (let i = 0; i < 10; i++) ev.push(mk(5, i < 8));    // recent: 80%
  const r = independence(ev, NOW);
  assert.ok(Math.abs(r.change - 0.4) < 1e-9);
  assert.equal(independence(ev.slice(10), NOW).change, null, 'not enough earlier answers');
});

// ---------------------------------------------------------------- goals

test('weekly goals: three goals chosen from the learner state, kept for the week', () => {
  const s = fresh();
  const q = ensureQuests(s, NOW);
  assert.deepEqual(q.items.map((x) => x.kind), ['days', 'lessons', 'solo']);
  assert.equal(q.items[0].target, 3, 'a new learner starts with a small days goal');
  assert.equal(ensureQuests(s, NOW + DAY), q, 'same week, same goals');
  const s2 = fresh();
  s2.lessons['l-a'] = { done: NOW }; for (const id of ['l-a', 'l-b', 'l-c']) learnedConcept(s2, id);
  s2.mistakes = [1, 2, 3, 4, 5].map((n) => ({ itemId: `i${n}`, lessonId: 'l-a', t: NOW, n: 1 }));
  assert.deepEqual(ensureQuests(s2, NOW).items.map((x) => [x.kind, x.target]), [['days', 5], ['rescue', 3], ['notebook', 5]]);
  assert.equal(weekKey(NOW), dayKey(weekStartTs(NOW)));
  assert.equal(new Date(weekStartTs(NOW)).getDay(), 1, 'weeks start on Monday');
});

test('weekly goals: progress counts real learning events, pays once, then a bonus', () => {
  const s = fresh();
  s.lessons['l-a'] = { done: NOW - 9 * DAY };
  ensureQuests(s, NOW);
  assert.equal(s.quests.items[0].target, 5);
  // days: XP on Monday, Tuesday, Wednesday of this week
  const mon = weekStartTs(NOW);
  for (let o = 0; o < 3; o++) s.days[dayKey(daysLater(mon, o))] = 20;
  const days = s.quests.items.find((x) => x.kind === 'days');
  assert.deepEqual([questProgress(s, days, NOW).value, questProgress(s, days, NOW).done], [3, false]);
  assert.equal(completeQuests(s, NOW), null, 'nothing complete, nothing paid');
  const xp0 = s.xp;
  s.days[dayKey(daysLater(mon, 3))] = 5; // Thursday is in the future of NOW: does not count
  assert.equal(questProgress(s, days, NOW).value, 3);
  // lessons goal
  const lessons = s.quests.items.find((x) => x.kind === 'lessons');
  s.lessons['l-b'] = { done: NOW - HOUR }; s.lessons['l-c'] = { done: NOW - HOUR };
  s.lessons['l-d'] = { done: NOW - HOUR, testedOut: true };
  assert.equal(questProgress(s, lessons, NOW).value, 2, 'tested-out lessons and last week do not count');
  let paid = completeQuests(s, NOW);
  assert.deepEqual([paid.done, paid.allDone, paid.xp], [['lessons'], false, QUEST_XP]);
  assert.equal(completeQuests(s, NOW), null, 'paid only once');
  // solo goal
  s.counters.firstTry += 10;
  s.days[dayKey(daysLater(mon, 3))] = 0; for (let o = 3; o < 5; o++) s.days[dayKey(daysLater(mon, o))] = 0;
  paid = completeQuests(s, NOW);
  assert.deepEqual(paid.done, ['solo']);
  // finish the days goal with two more days (counted up to now): move NOW-based days
  const later = daysLater(mon, 4) + 18 * HOUR;
  s.days[dayKey(daysLater(mon, 3))] = 20; s.days[dayKey(daysLater(mon, 4))] = 20;
  paid = completeQuests(s, later);
  assert.deepEqual([paid.done, paid.allDone, paid.xp], [['days'], true, QUEST_XP + QUEST_BONUS_XP]);
  assert.equal(s.counters.questWeeks, 1);
  assert.equal(s.xp - xp0, QUEST_XP * 3 + QUEST_BONUS_XP);
  assert.equal(completeQuests(s, later), null);
  // a new week starts new goals; the old week is not repaid
  assert.notEqual(ensureQuests(s, later + 7 * DAY).week, weekKey(later));
});

test('weekly goals: off in studies and for old saves without the field', () => {
  const s = fresh();
  s.study = { id: 'st', pid: 'x', cond: 'adaptive' };
  assert.equal(ensureQuests(s, NOW), null);
  assert.equal(completeQuests(s, NOW), null);
  const old = repairState({ profile: profile(), xp: 10, v: 3 });
  assert.equal(old.quests, null);
  assert.deepEqual(old.coach, { dismissed: {} });
  assert.equal(repairState({ profile: profile(), quests: 'broken' }).quests, null);
  assert.equal(repairState({ profile: profile(), coach: { dismissed: 5 } }).coach.dismissed.constructor, Object);
});

test('badges for finishing weekly goals', () => {
  const s = fresh();
  assert.ok(BADGES.some((b) => b.id === 'goal-getter') && BADGES.some((b) => b.id === 'steady-climber'));
  s.counters.questWeeks = 1;
  assert.deepEqual(checkBadges(s, NOW, []).map((b) => b.id).filter((x) => /goal|steady/.test(x)), ['goal-getter']);
  s.counters.questWeeks = 4;
  assert.deepEqual(checkBadges(s, NOW, []).map((b) => b.id).filter((x) => /goal|steady/.test(x)), ['steady-climber']);
});

// ---------------------------------------------------------------- coach cards

const insightsFor = (s, events = null) => computeInsights({ state: s, courses: COURSES, now: NOW, events });

test('coach: a welcome back card after a break, with a warm-up action', () => {
  const s = fresh();
  learnedConcept(s, 'l-a'); s.days[dayKey(NOW - 6 * DAY)] = 50;
  const cards = coachCards(insightsFor(s), s, NOW);
  assert.equal(cards[0].id, 'comeback');
  assert.equal(cards[0].action.kind, 'warmup');
  assert.match(cards[0].text, /6 days/);
  assert.equal(cards.some((c) => c.id === 'rescue'), false, 'no second nag after a break');
});

test('coach: fading ideas, kind streak reminder and cheering on progress', () => {
  const s = fresh();
  for (const id of ['l-a', 'l-b', 'l-c']) learnedConcept(s, id, { stage: 1, ago: 6, pL: 0.2 });
  for (let o = 1; o <= 4; o++) s.days[dayKey(NOW - o * DAY)] = 30;
  const ins = insightsFor(s);
  const ids = coachCards(ins, s, NOW, { max: 9 }).map((c) => c.id);
  assert.ok(ids.includes('rescue'));
  assert.ok(ids.includes('streak'), 'streak of 4 not yet kept today, after 16:00');
  const morning = new Date(2026, 10, 18, 9, 0).getTime();
  assert.equal(coachCards(ins, s, morning, { max: 9 }).some((c) => c.id === 'streak'), false);
  const streakCard = coachCards(ins, s, NOW, { max: 9 }).find((c) => c.id === 'streak');
  assert.equal(/lose|miss|fail|shame|disappoint/i.test(streakCard.text), false, 'never guilt');

  const ev = [];
  const mk = (daysAgo, clean) => ({ type: 'item_result', solo: false, role: 'practice', t: NOW - daysAgo * DAY, firstTry: clean, helps: clean ? [] : ['hint'] });
  for (let i = 0; i < 10; i++) ev.push(mk(20, i < 3), mk(4, i < 8));
  const cheer = coachCards(insightsFor(s, ev), s, NOW, { max: 9 }).find((c) => c.id === 'independence');
  assert.match(cheer.text, /80%.*30%/);
});

test('coach: closing a card hides it for three days, at most max cards', () => {
  const s = fresh();
  learnedConcept(s, 'l-a'); s.days[dayKey(NOW - 5 * DAY)] = 50;
  const ins = insightsFor(s);
  assert.equal(coachCards(ins, s, NOW)[0].id, 'comeback');
  dismissCard(s, 'comeback', NOW);
  assert.equal(coachCards(ins, s, NOW + DAY).some((c) => c.id === 'comeback'), false);
  assert.equal(coachCards(ins, s, NOW + (SNOOZE_DAYS + 0.1) * DAY).some((c) => c.id === 'comeback'), true);
  assert.ok(coachCards(ins, s, NOW, { max: 1 }).length <= 1);
});

test('coach: confidence advice follows the calibration verdict', () => {
  const s = fresh();
  const c = learnedConcept(s, 'l-a', { checks: Array.from({ length: 8 }, (_, i) => ({ t: NOW - i * HOUR, ok: false, conf: 5, role: 'memory' })) });
  s.days[dayKey(NOW)] = 10;
  const ids = coachCards(insightsFor(s), s, NOW, { max: 9 }).map((x) => x.id);
  assert.ok(ids.includes('calibration-over'));
  c.checks = Array.from({ length: 8 }, (_, i) => ({ t: NOW - i * HOUR, ok: true, conf: 1, role: 'memory' }));
  assert.ok(coachCards(insightsFor(s), s, NOW, { max: 9 }).some((x) => x.id === 'calibration-under'));
});

// ---------------------------------------------------------------- AI coach

test('AI coach: sends only aggregate numbers and returns a trimmed note', async () => {
  const sent = [];
  setClientFactory(async () => ({
    beta: { messages: { create: async (req) => {
      sent.push(req);
      return { stop_reason: 'end_turn', model: 'fake', usage: {}, content: [{ type: 'text', text: JSON.stringify({ summary: '  You kept   ideas for a week. ', tryNext: 'Try one memory check after breakfast.' }) }] };
    } } },
  }));
  const s = fresh();
  s.profile.name = 'Secret Name';
  learnedConcept(s, 'l-a');
  const facts = coachFacts(computeInsights({ state: s, courses: COURSES, now: NOW }));
  const note = await coachNote({ facts, model: 'claude-haiku-5-5' });
  assert.equal(note.summary, 'You kept ideas for a week.');
  assert.match(note.tryNext, /memory check/);
  const wire = JSON.stringify(sent[0]);
  assert.equal(wire.includes('Secret Name'), false);
  assert.equal(wire.includes('L-ABCDEF'), false);
  assert.ok(wire.includes('ideasLearned'));
  setClientFactory(async () => ({ beta: { messages: { create: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"summary":"","tryNext":"x"}' }] }) } } }));
  await assert.rejects(coachNote({ facts, model: 'm' }), /empty/);
  setClientFactory(null);
});

test('flame of recall: applyMemoryCheck still follows the fixed design with the model in play', () => {
  const c = newConcept();
  markLearned(c, NOW);
  assert.equal(applyMemoryCheck(c, true, daysLater(NOW, 1) + HOUR, { conf: 5 }).nextInDays, 7);
});
