/**
 * XP, levels, streaks and badges.
 *
 * Rewards are tuned to the behaviours the research links to durable learning: solving without help
 * earns more than solving with help, and passing a memory check a day or a week later earns the most.
 */
import { dayKey, daysLater } from './mastery.js';
import { calibration, allChecks } from './calibration.js';
import { allPaths, finishedAnyPath } from '../paths.js';

export const XP = {
  firstTry: 10,
  retry: 6,
  helped: 4,
  walkthrough: 1,
  soloCheck: 12,
  memoryNextDay: 15,
  memoryWeek: 20,
  checkTried: 2,
  lessonDone: 20,
  lessonAgain: 8,
};

export const GOALS = [
  { xp: 20, label: 'Easy going', note: 'about 5 minutes a day' },
  { xp: 50, label: 'Steady', note: 'about 10 minutes a day' },
  { xp: 100, label: 'Serious', note: 'about 20 minutes a day' },
];

/** Level n starts at 60 * (n - 1) squared XP. */
export function levelInfo(xp) {
  const level = Math.floor(Math.sqrt(xp / 60)) + 1;
  const from = 60 * (level - 1) ** 2;
  const to = 60 * level ** 2;
  return { level, from, to, progress: (xp - from) / (to - from) };
}

export function addXp(state, amount, now) {
  if (!amount) return;
  state.xp += amount;
  const k = dayKey(now);
  state.days[k] = (state.days[k] || 0) + amount;
}

export const xpToday = (state, now) => state.days[dayKey(now)] || 0;

/** Was this day kept: learned something, or covered by a streak freeze? */
const kept = (state, key) => !!state.days[key] || !!(state.freeze && state.freeze.used.includes(key));

/** Days in a row with any XP (or a streak freeze). Today counts if done; otherwise the streak lives until midnight. */
export function streak(state, now) {
  const doneToday = !!state.days[dayKey(now)];
  let count = 0;
  let offset = doneToday ? 0 : -1;
  while (kept(state, dayKey(daysLater(now, offset)))) { count++; offset--; }
  return { count, doneToday, freezes: state.freeze ? state.freeze.have : 0 };
}

export const MAX_FREEZES = 2;

/**
 * Streak freezes: every 7 days in a row earns one (at most 2 saved). If a learner misses a day (or two) and has
 * enough freezes, they are used up automatically for those days, so one busy day does not break a long streak.
 * Call once when the app opens and after earning XP. Returns { earned, used } for a friendly message.
 */
export function updateFreezes(state, now) {
  if (!state.freeze) state.freeze = { have: 0, used: [], earnedAt: 0 };
  const f = state.freeze;
  let used = 0;
  // Missed days just before today (not today: it is still open).
  const missed = [];
  for (let o = -1; o >= -MAX_FREEZES; o--) {
    const k = dayKey(daysLater(now, o));
    if (kept(state, k)) break;
    missed.push(k);
  }
  const before = dayKey(daysLater(now, -missed.length - 1));
  if (missed.length && missed.length <= f.have && kept(state, before)) {
    for (const k of missed) { f.used.push(k); f.have--; used++; }
  }
  // One freeze for every full week of the current streak (counted once per milestone).
  let earned = 0;
  const run = streak(state, now).count;
  if (run < f.earnedAt) f.earnedAt = 0; // a new streak started
  while (f.earnedAt + 7 <= run) {
    f.earnedAt += 7;
    if (f.have < MAX_FREEZES) { f.have++; earned++; }
  }
  if (f.used.length > 60) f.used = f.used.slice(-60);
  return { earned, used };
}

/** This week (the last 7 days) and the 7 days before: XP, days learned, lessons finished, memory checks passed. */
export function weekReport(state, now) {
  const span = (fromOffset, toOffset) => {
    const from = daysLater(now, fromOffset);
    const to = daysLater(now, toOffset);
    let xp = 0;
    let days = 0;
    for (let o = fromOffset; o < toOffset; o++) { const v = state.days[dayKey(daysLater(now, o))] || 0; xp += v; if (v > 0) days++; }
    const lessons = Object.values(state.lessons).filter((l) => l && l.done && !l.testedOut && l.done >= from && l.done < to).length;
    let checks = 0;
    for (const c of Object.values(state.concepts)) for (const k of (c && c.checks) || []) if (k.ok && (k.role === 'memory' || k.role === 'warmup') && k.t >= from && k.t < to) checks++;
    return { xp, days, lessons, checks };
  };
  return { week: span(-6, 1), last: span(-13, -6) };
}

export const BADGES = [
  { id: 'first-spark', name: 'First spark', how: 'Finish your first lesson.', icon: 'spark' },
  { id: 'on-your-own', name: 'On your own', how: 'Answer 10 questions right on the first try, with no help.', icon: 'solo' },
  { id: 'bounce-back', name: 'Bounce back', how: 'Get 5 questions right after a miss, without asking for help.', icon: 'bounce' },
  { id: 'own-words', name: 'In your own words', how: 'Explain 5 hints in your own words.', icon: 'pencil' },
  { id: 'still-there', name: 'Still there', how: 'Pass a memory check the day after a lesson.', icon: 'flame' },
  { id: 'built-to-last', name: 'Built to last', how: 'Remember an idea one week later.', icon: 'lantern' },
  { id: 'keeper', name: 'Keeper of the flame', how: 'Remember 5 ideas one week later.', icon: 'campfire' },
  { id: 'good-judge', name: 'Good judge', how: 'Over 10 solo checks, your confidence matches your results.', icon: 'scale' },
  { id: 'streak-3', name: 'Three in a row', how: 'Learn 3 days in a row.', icon: 'streak' },
  { id: 'streak-7', name: 'A full week', how: 'Learn 7 days in a row.', icon: 'streak' },
  { id: 'streak-30', name: 'Thirty days', how: 'Learn 30 days in a row.', icon: 'streak' },
  { id: 'camp-reached', name: 'Camp reached', how: 'Finish every lesson in a unit.', icon: 'tent' },
  { id: 'trail-blazer', name: 'Trail blazer', how: 'Finish a whole course.', icon: 'trophy' },
  { id: 'two-trails', name: 'Two trails', how: 'Finish lessons in two different courses.', icon: 'paths' },
  { id: 'tinkerer', name: 'Tinkerer', how: 'Run your own code 10 times in the playground.', icon: 'wrench' },
  { id: 'daily-first', name: 'Daily habit', how: 'Solve a daily challenge.', icon: 'calendar' },
  { id: 'daily-7', name: 'Seven sunrises', how: 'Solve the daily challenge 7 days in a row.', icon: 'calendar' },
  { id: 'fixer', name: 'Fixer', how: 'Clear 10 questions from your mistake notebook.', icon: 'book' },
  { id: 'builder', name: 'Builder', how: 'Finish a capstone project unit.', icon: 'code' },
  { id: 'polyglot', name: 'Polyglot', how: 'Finish lessons in three different courses.', icon: 'paths' },
  { id: 'fifty', name: 'Fifty lessons', how: 'Finish 50 lessons.', icon: 'award' },
  { id: 'level-10', name: 'Level 10', how: 'Reach level 10.', icon: 'bolt' },
  { id: 'climber', name: 'Climber', how: 'Move up a league.', icon: 'trophy' },
  { id: 'path-walker', name: 'Path walker', how: 'Finish every course on a learning path.', icon: 'trophy' },
  { id: 'goal-getter', name: 'Goal getter', how: 'Finish all three weekly goals in one week.', icon: 'award' },
  { id: 'steady-climber', name: 'Steady climber', how: 'Finish all weekly goals in 4 different weeks.', icon: 'trophy' },
];

/**
 * Award any badges that are now earned. catalog: the loaded courses (for unit and course badges).
 * Returns the newly earned badges.
 */
export function checkBadges(state, now, catalog = []) {
  // No badges in a study: some depend on the kinds of help a condition can give (five self-explanations is only
  // reachable when the policy may choose them), so they would reward one condition more than the other.
  if (state.study) return [];
  const done = (id) => !!(state.lessons[id] && state.lessons[id].done);
  const concepts = Object.values(state.concepts);
  const c = state.counters;
  const lessonsDone = Object.keys(state.lessons).filter(done).length;
  const s = streak(state, now).count;
  const recent = allChecks(state).filter((x) => x.conf).slice(-10);
  const cal = calibration(recent);
  const coursesTouched = catalog.filter((course) => course.lessons.some((l) => done(l.id))).length;
  const earned = {
    'first-spark': lessonsDone >= 1,
    'on-your-own': c.firstTry >= 10,
    'bounce-back': c.comeback >= 5,
    'own-words': c.explains >= 5,
    'still-there': concepts.some((x) => x.best >= 2),
    'built-to-last': concepts.some((x) => x.best >= 3),
    keeper: concepts.filter((x) => x.best >= 3).length >= 5,
    'good-judge': recent.length >= 10 && cal.absError <= 0.25,
    'streak-3': s >= 3,
    'streak-7': s >= 7,
    'streak-30': s >= 30,
    'camp-reached': catalog.some((course) => course.units.some((u) => u.lessons.length && u.lessons.every((l) => done(l.id)))),
    'trail-blazer': catalog.some((course) => course.lessons.length && course.lessons.every((l) => done(l.id))),
    'two-trails': coursesTouched >= 2,
    tinkerer: c.runs >= 10,
    'daily-first': !!(state.daily && state.daily.total >= 1),
    'daily-7': !!(state.daily && state.daily.best >= 7),
    fixer: (c.cleared || 0) >= 10,
    builder: catalog.some((course) => course.units.some((u) => u.lessons.length && u.lessons.some((l) => /capstone/.test(l.id)) && u.lessons.every((l) => done(l.id)))),
    polyglot: coursesTouched >= 3,
    fifty: lessonsDone >= 50,
    'level-10': levelInfo(state.xp).level >= 10,
    climber: !!(state.league && state.league.promoted),
    'path-walker': finishedAnyPath(allPaths(catalog, (co) => { const d = co.lessons.filter((l) => done(l.id)).length; return { done: d, total: co.lessons.length, ratio: co.lessons.length ? d / co.lessons.length : 0 }; })),
    'goal-getter': (c.questWeeks || 0) >= 1,
    'steady-climber': (c.questWeeks || 0) >= 4,
  };
  const fresh = [];
  for (const b of BADGES) {
    if (earned[b.id] && !state.badges[b.id]) { state.badges[b.id] = now; fresh.push(b); }
  }
  return fresh;
}
