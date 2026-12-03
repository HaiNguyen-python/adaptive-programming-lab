// Tests for the research design rules in README ("How the research shows up in the app") that an audit found the
// code did not fully follow: XP for solving alone, clean unit tests, delayed outcomes, the study practice hold,
// no badges in a study, the help checks and the answer guard on AI help.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSES } from '../content/index.js';
import u1 from '../content/python/u1-first-steps.js';
import { normalizeCourse } from '../js/engine/content.js';
import { makeRng } from '../js/engine/rng.js';
import { daysLater, startOfDay } from '../js/engine/mastery.js';
import { contextKey } from '../js/engine/help-policy.js';
import { checkBadges } from '../js/engine/rewards.js';
import { newState } from '../js/engine/state.js';
import {
  startLesson, startReview, current, recordItem, advance, testItemsFor, studyHoldsPractice, MAX_HELPCHECKS,
} from '../js/engine/tutor.js';
import { leaksAnswer } from '../js/ai.js';

const meta = COURSES.find((c) => c.id === 'python');
const course = normalizeCourse(meta, { units: [u1] });
const findLesson = (id) => course.byId[id];
const T0 = new Date(2026, 10, 2, 10, 0, 0).getTime();
const at = (days, hour = 10) => startOfDay(daysLater(T0, days)) + hour * 3600000;

function freshState(code = 'L-TEST01') {
  const s = newState({ id: 'p1', name: 'Test', color: 'ember', code, createdAt: T0 });
  s.onboarded = true;
  s.course = 'python';
  return s;
}

const clean = { firstTry: true, correct: true, attempts: 1, helps: [], walkthrough: false, skipped: false, ms: 4000 };
const missed = { firstTry: false, correct: true, attempts: 2, helps: [], walkthrough: false, skipped: false, ms: 9000 };
const helped = { firstTry: false, correct: true, attempts: 2, helps: ['hint'], walkthrough: false, skipped: false, ms: 9000 };

function play(session, state, now, answer, seed = 1) {
  const rng = makeRng(seed);
  const ctx = () => ({ session, state, course, now, catalog: [course], findLesson, rng });
  let guard = 0;
  for (let e = current(session, ctx()); e && e.type !== 'summary'; e = current(session, ctx())) {
    if (e.type === 'item') recordItem({ session, state, outcome: { ...answer(e), conf: e.solo ? 4 : null }, now });
    advance(ctx());
    if (++guard > 300) throw new Error('session did not end');
  }
  return session;
}

const xpOf = (session) => session.results.reduce((a, r) => a + r.xp, 0);

test('XP: solving alone pays more than missing first, which pays more than help (extra checks included)', () => {
  const lesson = course.lessons[1];
  const runWith = (practiceAnswer) => {
    const state = freshState();
    const s = play(startLesson({ state, course, lesson, now: T0 }), state, T0, (e) => (e.solo ? clean : practiceAnswer));
    return xpOf(s);
  };
  const alone = runWith(clean);
  const afterMiss = runWith(missed);
  const withHelp = runWith(helped);
  assert.ok(alone > afterMiss, `alone ${alone} > missed first ${afterMiss}`);
  assert.ok(afterMiss > withHelp, `missed first ${afterMiss} > with help ${withHelp}`);
});

test('help checks have their own budget: help after two retries still gets a solo check next', () => {
  const state = freshState();
  const lesson = course.lessons[1];
  let n = 0;
  // The first two practice items are missed (two retries), every later one is solved with help.
  const s = play(startLesson({ state, course, lesson, now: T0 }), state, T0, (e) => (e.solo ? clean : (n++ < 2 ? missed : helped)));
  assert.equal(s.inserted, 2);
  assert.ok(s.helpchecks >= 1 && s.helpchecks <= MAX_HELPCHECKS);
  s.results.forEach((r, i) => {
    if (r.helps.length && i + 1 < s.results.length && s.helpchecks < MAX_HELPCHECKS) {
      assert.equal(s.results[i + 1].role, 'helpcheck', 'the item after help is a solo check');
    }
  });
});

test('lesson and review checks never show the learner\'s own unit-test or one-week-test items', () => {
  for (let k = 0; k < 40; k++) {
    const state = freshState(`L-T${String(k).padStart(5, '0')}`);
    for (const lesson of course.lessons) {
      const reserved = testItemsFor(state, lesson);
      assert.equal(reserved.length, 2);
      const s = play(startLesson({ state, course, lesson, now: T0 }), state, T0, (e) => (e.solo ? clean : missed), k);
      for (const q of s.queue) if (q.item && q.item.pool) assert.ok(!reserved.includes(q.item.id), `${lesson.id}: ${q.item.id} is a test item`);
    }
    const r = play(startReview({ state, lessonIds: course.lessons.map((l) => l.id), now: at(1) }), state, at(1), () => clean, k);
    for (const q of r.queue) if (q.item) assert.ok(!testItemsFor(state, findLesson(q.lessonId)).includes(q.item.id));
  }
});

test('a delayed outcome goes only to help given before that check', () => {
  const state = freshState();
  const lesson = course.lessons[0];
  play(startLesson({ state, course, lesson, now: T0 }), state, T0, () => clean);
  const key = contextKey('low', 1);
  const decision = (id, t, stage) => ({ id, t, stage, lessonId: lesson.id, sessionId: 'x', key, arm: 'hint', proximal: 1, nextDay: null, week: null });
  const learning = decision('dA', T0, 0);
  state.decisions.push(learning);
  play(startReview({ state, lessonIds: [lesson.id], now: at(1) }), state, at(1), () => clean);
  assert.equal(learning.nextDay, 1);
  // "Practise again" on day 3, after the next-day check was passed: the lesson is at stage 2.
  const replay = decision('dB', at(3), state.concepts[lesson.id].stage);
  assert.equal(replay.stage, 2);
  state.decisions.push(replay);
  play(startReview({ state, lessonIds: [lesson.id], now: at(8) }), state, at(8), () => clean);
  assert.equal(learning.week, 1, 'help while learning gets the one-week check');
  assert.equal(replay.week, null, 'help given after the next-day check does not get it as a one-week outcome');
  assert.equal(replay.nextDay, null);
});

test('in a study a finished lesson waits for its one-week checks before practice', () => {
  const state = freshState();
  const lesson = course.lessons[0];
  play(startLesson({ state, course, lesson, now: T0 }), state, T0, () => clean);
  assert.equal(studyHoldsPractice(state, lesson.id, lesson.unitId), false, 'outside a study nothing is held');
  state.study = { id: 'S1', pid: 'P01', cond: 'adaptive' };
  assert.equal(studyHoldsPractice(state, course.lessons[1].id, lesson.unitId), false, 'a lesson not yet done can be started');
  assert.equal(studyHoldsPractice(state, lesson.id, lesson.unitId), true);
  state.concepts[lesson.id].checks.push({ t: at(8), ok: true, role: 'memory', stage: 2 });
  assert.equal(studyHoldsPractice(state, lesson.id, lesson.unitId), false, 'open after the one-week check');
  state.tests = { [lesson.unitId]: { post: { t: at(2) } } };
  assert.equal(studyHoldsPractice(state, lesson.id, lesson.unitId), true, 'held while the unit\'s one-week test is pending');
  state.tests[lesson.unitId].delayed = { t: at(9) };
  assert.equal(studyHoldsPractice(state, lesson.id, lesson.unitId), false);
});

test('no badges in a study', () => {
  const state = freshState();
  play(startLesson({ state, course, lesson: course.lessons[0], now: T0 }), state, T0, () => clean);
  state.badges = {};
  assert.ok(checkBadges(state, T0, [course]).length > 0, 'outside a study the first lesson earns a badge');
  state.badges = {};
  state.study = { id: 'S1', pid: 'P01', cond: 'fixed' };
  assert.deepEqual(checkBadges(state, T0, [course]), []);
});

test('AI help may not name a blank\'s answer, give an order task but one line, or quote short solution lines', () => {
  const fill = { kind: 'fill', prompt: 'Join the tables.', code: 'SELECT *\nFROM orders AS o\nJOIN products AS p\n___ o.product_id = ___;', blanks: [['ON'], ['p.id']] };
  assert.equal(leaksAnswer('The first blank is ON and the second blank is p.id.', fill), true);
  assert.equal(leaksAnswer('Which keyword links two tables? Which column of products matches the order?', fill), false);
  const order = { kind: 'order', lines: ['a = 1', 'b = 2', 'print(a + b)'] };
  assert.equal(leaksAnswer('a = 1\nb = 2', order), true);
  assert.equal(leaksAnswer('Make the values before you use them.', order), false);
  const write = { kind: 'write', solution: 'price = 9\ntickets = 4\nprint(price * tickets)', starter: '' };
  assert.equal(leaksAnswer('Start with price = 9.', write), true);
  assert.equal(leaksAnswer('Store both numbers first, then multiply them.', write), false);
});

test('asking Nova during an exercise counts as help: less XP than solving alone', () => {
  const lesson = course.lessons[1];
  const runWith = (practiceAnswer) => {
    const state = freshState();
    const s = play(startLesson({ state, course, lesson, now: T0 }), state, T0, (e) => (e.solo ? clean : practiceAnswer));
    return s;
  };
  const alone = runWith(clean);
  const chatted = runWith({ ...clean, chat: true });
  const practice = chatted.results.filter((r) => r.role === 'practice');
  assert.ok(practice.length > 0);
  const xpAlone = alone.results.find((r) => r.role === 'practice').xp;
  for (const r of practice) {
    assert.equal(r.chat, true);
    assert.ok(r.xp < xpAlone, `asked Nova ${r.xp} < alone ${xpAlone}`);
  }
  assert.ok(xpOf(alone) > xpOf(chatted), 'solving alone pays more than solving after asking Nova');
});
