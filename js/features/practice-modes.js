/**
 * Practice hub: starting each mode (browser only, loaded lazily). Every mode builds a drill with startDrill and opens
 * it in the normal player. Only finished lessons are used, never one with a memory check due or otherwise locked
 * (lockedFor in js/ui/learn.js), and never this learner's unit-test items.
 */
import { h, md } from '../lib/dom.js';
import { nova } from '../lib/art.js';
import { store, save } from '../store.js';
import { now, log, rng } from '../app.js';
import * as catalog from '../catalog.js';
import { startDrill, startReview, isDone, testItemsFor } from '../engine/tutor.js';
import { dueConcepts, strength, dayKey } from '../engine/mastery.js';
import { openPlayer } from '../ui/player.js';
import { lockedFor, unitGroupOf, currentCourse } from '../ui/learn.js';
import { run, warmUp } from '../run/runners.js';
import { openSheet, toast } from '../ui/common.js';
import { practiceData, ratingOf, openBugs, itemIn, bugEntries, GYM_SIZE, QUICK_SIZE } from './practice-data.js';
import { gymEntries } from './practice-gym.js';
import { pickConfusable, mixEntries } from './practice-mix.js';
import { VARIANT_LANGS } from './practice-variants.js';

/** May this lesson be practised now? Finished, and not waiting for a memory check, a unit test or a study check. */
export const canPractise = (state, lesson) => !!lesson && isDone(state, lesson.id) && !lockedFor(state, lesson);

/** This learner's unit-test items for these lessons: never shown in practice, so the tests stay a clean measure. */
export const reservedFor = (state, lessons) => new Set(lessons.flatMap((l) => testItemsFor(state, l)));

/**
 * Run code for real in the browser, for checking variants. Short time limits: variants are small programs. When the
 * learner skips the wait or time runs out (for example Python is still loading), the run counts as unavailable and
 * the lesson's own questions are used instead.
 */
function makeRunner(course, stop) {
  return async (lang, code) => {
    let timer = null;
    const gaveUp = new Promise((resolve) => { timer = setInterval(() => { if (stop()) resolve(null); }, 150); });
    try {
      const r = await Promise.race([run(lang, code, lang === 'sql' ? { seed: (course && course.db) || '' } : { timeoutMs: 2500 }), gaveUp]);
      return { out: (r && r.out) || '', err: r ? r.err : null, unavailable: !r || !!r.unavailable };
    } finally { clearInterval(timer); }
  };
}

// The items asked most recently per lesson (this visit only), so "Again" brings different ones first.
const recentByLesson = new Map();
const recentFor = (lessonId) => recentByLesson.get(lessonId) || new Set();
function remember(lessonId, entries) {
  const s = new Set(entries.map((e) => e.item.fx && e.item.fx.base).filter(Boolean));
  recentByLesson.set(lessonId, s);
}

/** A small "getting questions ready" sheet. The learner can skip the wait and get the lesson's own questions. */
function waitSheet() {
  const state = { skipped: false };
  const sheet = openSheet({
    title: 'Getting your questions ready',
    body: h('div.help-kind', nova('think', store.state.profile.color),
      md('Nova is making new versions of your questions and running each one, so every answer is the real output. The first time can take a few seconds.')),
    foot: [h('button.btn.btn--ghost', { type: 'button', onclick: () => { state.skipped = true; } }, 'Skip the wait')],
    dismissable: false,
  });
  return { close: () => sheet.close(), skipped: () => state.skipped };
}

function open(session, course, { again } = {}) {
  save();
  openPlayer({ session, course, onClose: (s) => { if (s && s.fxAgain && again) setTimeout(again, 60); } });
}

/** Unlimited practice on one idea: 5 questions near the learner's level; "Again" gives 5 more. */
export async function launchGym(lesson, { from = 'hub', n = GYM_SIZE } = {}) {
  const state = store.state;
  if (!canPractise(state, lesson)) { toast('This idea is not ready for practice right now.', 'info'); return; }
  const course = catalog.courseOf(lesson.id);
  const runnable = VARIANT_LANGS.includes(course ? course.lang : '');
  if (runnable) warmUp(course.lang);
  const wait = runnable ? waitSheet() : null;
  let built;
  const deadline = Date.now() + 15000;
  const stop = () => (wait && wait.skipped()) || Date.now() > deadline;
  try {
    built = await gymEntries(lesson, {
      state, n, rng, runner: runnable ? makeRunner(course, stop) : null, reserved: reservedFor(state, [lesson]), recent: recentFor(lesson.id),
      deadline, clock: () => (wait && wait.skipped() ? Infinity : Date.now()),
    });
  } finally { if (wait) wait.close(); }
  if (!built.entries.length) { toast('There is nothing to practise in this lesson yet.', 'info'); return; }
  remember(lesson.id, built.entries);
  const p = practiceData(state);
  p.sessions++;
  const session = startDrill({ kind: 'practice-gym', title: 'Unlimited practice', entries: built.entries, now: now(), log,
    meta: { lessonId: lesson.id, before: ratingOf(state, lesson.id), variants: built.variants } });
  log('fx_practice_start', { mode: 'gym', from, course: course ? course.id : null, lessonId: lesson.id, items: built.entries.length, variants: built.variants, runner: built.runnerDown ? 'down' : 'ok' });
  open(session, course, { again: () => launchGym(catalog.findLesson(lesson.id), { from: 'again' }) });
}

/** "Which idea fits?": two or three look-alike ideas of one course, mixed. */
export function launchMix(course, { from = 'hub' } = {}) {
  const state = store.state;
  const done = course.lessons.filter((l) => canPractise(state, l));
  const reserved = reservedFor(state, done);
  const p = practiceData(state);
  const group = pickConfusable(course, (l) => done.includes(l), rng, { reserved, avoid: p.lastMix ? [p.lastMix] : [] });
  if (!group) { toast('Finish two lessons from the same part of this course to mix them.', 'info'); return; }
  const entries = mixEntries(group, { rng, reserved, questions: 5 });
  if (!entries.length) return;
  p.lastMix = group.slice(0, 2).map((l) => l.id).sort().join('|');
  p.sessions++;
  const session = startDrill({ kind: 'practice-mix', title: 'Which idea fits?', entries, now: now(), log, meta: { lessons: group.map((l) => l.id) } });
  log('fx_practice_start', { mode: 'mix', from, course: course.id, lessons: group.map((l) => l.id), items: entries.length });
  open(session, course, { again: () => launchMix(catalog.getCourse(course.id) || course, { from: 'again' }) });
}

/** The bugs that can be fixed now (their lesson is finished and not locked), newest first. */
export function fixableBugs(state) {
  return openBugs(state, (lessonId, itemId) => itemIn(catalog.findLesson(lessonId), itemId), (lessonId) => canPractise(state, catalog.findLesson(lessonId)));
}

/** Bug hunt: the learner's own earlier wrong code, to find and fix with the same checks. */
export function launchBugs({ from = 'hub' } = {}) {
  const state = store.state;
  const list = fixableBugs(state);
  const entries = bugEntries(list, 4);
  if (!entries.length) { toast('No bugs to fix right now.', 'info'); return; }
  const first = entries.find((e) => e.lessonId);
  const course = first ? catalog.courseOf(first.lessonId) : null;
  practiceData(state).sessions++;
  const session = startDrill({ kind: 'practice-bugs', title: 'Bug hunt', entries, now: now(), log, meta: { bugs: list.slice(0, 4).map((x) => x.bug.id) } });
  log('fx_practice_start', { mode: 'bugs', from, items: entries.filter((e) => e.item).length });
  open(session, course, { again: () => launchBugs({ from: 'again' }) });
}

/** Lessons for quick questions: practisable ones of the course (or of every course), the most faded first. */
function quickLessons(state, course) {
  const t = now();
  const from = (c) => (c ? c.lessons.filter((l) => canPractise(state, l)) : []);
  let list = from(course);
  if (!list.length) list = catalog.courses().flatMap(from);
  return list.map((l) => ({ l, s: strength(state.concepts[l.id], t) })).sort((a, b) => a.s - b.s).map((x) => x.l);
}

/** Is there a 2-minute session to offer? 'memory', 'quick' or null. */
export function twoMinuteKind(state, course = currentCourse()) {
  if (dueConcepts(state, now(), catalog.allLessonIds()).length) return 'memory';
  return quickLessons(state, course).length ? 'quick' : null;
}

/**
 * 2-minute mode: one memory check if one is due (the normal review, one item), otherwise 3 quick questions from
 * the ideas that have faded the most.
 */
export async function launchTwoMinute({ from = 'hub', course = currentCourse() } = {}) {
  const state = store.state;
  const p = practiceData(state);
  if (dueConcepts(state, now(), catalog.allLessonIds()).length) {
    const session = startReview({ state, lessonIds: catalog.allLessonIds(), now: now(), log, max: 1, groupOf: unitGroupOf() });
    p.quickDay = dayKey(now());
    log('fx_practice_start', { mode: 'quick', what: 'memory', from });
    save();
    openPlayer({ session, course: null });
    return;
  }
  const lessons = quickLessons(state, course).slice(0, QUICK_SIZE);
  if (!lessons.length) { toast('Finish a lesson first, then quick practice opens.', 'info'); return; }
  const wait = lessons.some((l) => VARIANT_LANGS.includes(l.lang)) ? waitSheet() : null;
  const entries = [];
  let variants = 0;
  const deadline = Date.now() + 8000;
  const stop = () => (wait && wait.skipped()) || Date.now() > deadline;
  try {
    // One question from each of up to three ideas; with fewer ideas, the first ones give more.
    for (let k = 0; k < QUICK_SIZE && lessons.length; k++) {
      const lesson = lessons[k % lessons.length];
      const c = catalog.courseOf(lesson.id);
      const runnable = VARIANT_LANGS.includes(c ? c.lang : '');
      const used = new Set(entries.map((e) => e.item.fx && e.item.fx.base));
      const built = await gymEntries(lesson, {
        state, n: 1, rng, runner: runnable ? makeRunner(c, stop) : null, reserved: reservedFor(state, [lesson]), recent: used,
        deadline, clock: () => (wait && wait.skipped() ? Infinity : Date.now()),
      });
      for (const e of built.entries) if (!used.has(e.item.fx && e.item.fx.base)) entries.push(e);
      variants += built.variants;
    }
  } finally { if (wait) wait.close(); }
  if (!entries.length) { toast('There is nothing to practise right now.', 'info'); return; }
  p.quickDay = dayKey(now());
  p.sessions++;
  const session = startDrill({ kind: 'practice-quick', title: '2-minute practice', entries, now: now(), log, meta: { lessons: lessons.map((l) => l.id) } });
  log('fx_practice_start', { mode: 'quick', what: 'questions', from, items: entries.length, variants });
  open(session, catalog.courseOf(entries[0].lessonId) || course);
}
