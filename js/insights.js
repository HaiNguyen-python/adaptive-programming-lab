/**
 * Learning analytics for one learner, computed on the device from their own data (pure and tested).
 *
 * Inputs: the saved state, the loaded courses and, when available, the event log (item results with times).
 * Output: a plain object the Me page and the coach read: how well the learner's ideas are remembered now and in
 * the next days (from the personal memory model), which ideas are about to fade, pace and a finish estimate,
 * when the learner answers best, how much help they need over time, and how well their confidence matches.
 */
import { dayKey, daysLater, isDue } from './engine/mastery.js';
import { getModel, predictRecall, modelQuality } from './engine/forecast.js';
import { calibration, allChecks } from './engine/calibration.js';
import { streak } from './engine/rewards.js';
import { allPaths, suggestAfter } from './paths.js';
import { goalFirst } from './engine/recommend.js';

const DAY = 86400000;
const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
const round = (x, d = 0) => (x === null ? null : Math.round(x * 10 ** d) / 10 ** d);

export const RISK_BELOW = 0.65;
export const HORIZON_DAYS = 3;
export const PARTS_OF_DAY = [
  { id: 'morning', label: 'morning', from: 5, to: 12 },
  { id: 'afternoon', label: 'afternoon', from: 12, to: 17 },
  { id: 'evening', label: 'evening', from: 17, to: 22 },
  { id: 'night', label: 'late evening', from: 22, to: 29 }, // 22:00 to 04:59
];
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const partOf = (hour) => PARTS_OF_DAY.find((p) => (hour >= p.from && hour < p.to) || (hour + 24 >= p.from && hour + 24 < p.to));

/** Lessons of every course with their title, unit and course, for lookups. */
function lessonIndex(courses) {
  const idx = new Map();
  for (const c of courses) for (const u of c.units || []) for (const l of u.lessons) idx.set(l.id, { title: l.title, unit: u, course: c });
  return idx;
}

/** Ideas the learner has learned, with the chance each is still remembered now and in HORIZON_DAYS days. */
export function recallRows(state, courses, now) {
  const model = getModel(state);
  const idx = lessonIndex(courses);
  const rows = [];
  for (const [id, c] of Object.entries(state.concepts || {})) {
    if (!c || !(c.stage >= 1)) continue;
    const info = idx.get(id);
    rows.push({
      id, title: info ? info.title : id, unitId: info ? info.unit.id : null, courseId: info ? info.course.id : null,
      now: predictRecall(model, c, now), soon: predictRecall(model, c, now + HORIZON_DAYS * DAY),
      due: isDue(c, now), stage: c.stage,
    });
  }
  return rows;
}

/** Average chance of remembering, for each of the next `days` days, if the learner does no checks in between. */
export function forecastCurve(state, now, days = 14) {
  const model = getModel(state);
  const cs = Object.values(state.concepts || {}).filter((c) => c && c.stage >= 1);
  if (!cs.length) return [];
  const out = [];
  for (let d = 0; d <= days; d++) out.push({ day: d, value: mean(cs.map((c) => predictRecall(model, c, now + d * DAY))) });
  return out;
}

/** Lessons finished per week over the last four weeks, and a finish estimate for a course. */
export function pace(state, course, now) {
  const from = now - 28 * DAY;
  const finished = Object.values(state.lessons || {}).filter((l) => l && l.done && !l.testedOut && l.done >= from && l.done <= now).length;
  const perWeek = finished / 4;
  const left = course ? course.lessons.filter((l) => !(state.lessons[l.id] && state.lessons[l.id].done)).length : null;
  const weeks = perWeek > 0 && left !== null && finished >= 2 ? left / perWeek : null;
  return { finished, perWeek: round(perWeek, 1), left, weeks: weeks === null ? null : Math.max(1, Math.ceil(weeks)) };
}

/** Activity: active days lately, the best weekday, and days since the learner last learned. */
export function activity(state, now) {
  let active14 = 0;
  const byDay = Array(7).fill(0);
  for (let o = 0; o < 56; o++) {
    const t = daysLater(now, -o);
    const xp = (state.days && state.days[dayKey(t)]) || 0;
    if (o < 14 && xp > 0) active14++;
    byDay[(new Date(t).getDay() + 6) % 7] += xp;
  }
  const total = byDay.reduce((s, x) => s + x, 0);
  const best = byDay.indexOf(Math.max(...byDay));
  let since = null;
  for (let o = 0; o < 400; o++) if (((state.days && state.days[dayKey(daysLater(now, -o))]) || 0) > 0) { since = o; break; }
  return { active14, bestWeekday: total >= 100 ? best : null, byWeekday: byDay, daysSince: since };
}

/** First-try accuracy by part of the day, from item results. Needs enough answers in at least two parts. */
export function bestTimeOfDay(events, minEach = 10) {
  const per = new Map(PARTS_OF_DAY.map((p) => [p.id, { right: 0, total: 0 }]));
  for (const e of events || []) {
    if (e.type !== 'item_result' || e.skipped || !Number.isFinite(e.t)) continue;
    const p = partOf(new Date(e.t).getHours());
    const v = per.get(p.id);
    v.total++;
    if (e.firstTry) v.right++;
  }
  const rows = PARTS_OF_DAY.map((p) => ({ id: p.id, label: p.label, total: per.get(p.id).total, accuracy: per.get(p.id).total ? per.get(p.id).right / per.get(p.id).total : null }))
    .filter((r) => r.total >= minEach);
  if (rows.length < 2) return { rows, best: null, gap: null };
  const sorted = [...rows].sort((a, b) => b.accuracy - a.accuracy);
  return { rows, best: sorted[0], gap: sorted[0].accuracy - sorted[sorted.length - 1].accuracy };
}

/**
 * Independence: the share of practice questions the learner solved without any help, for the last two weeks and
 * the two weeks before. Rising means the learner leans on help less.
 */
export function independence(events, now) {
  const win = (from, to) => {
    const rs = (events || []).filter((e) => e.type === 'item_result' && !e.solo && e.role === 'practice' && !e.skipped && e.t >= from && e.t < to);
    const clean = rs.filter((e) => e.firstTry && !(e.helps && e.helps.length) && !e.walkthrough).length;
    return { n: rs.length, share: rs.length ? clean / rs.length : null };
  };
  const recent = win(now - 14 * DAY, now + DAY);
  const before = win(now - 28 * DAY, now - 14 * DAY);
  const change = recent.n >= 8 && before.n >= 8 ? recent.share - before.share : null;
  return { recent, before, change };
}

/** Units ranked by how well their ideas are remembered (units with at least two learned ideas). */
export function unitFocus(rows, courses) {
  const titles = new Map();
  for (const c of courses) for (const u of c.units || []) titles.set(u.id, { title: u.title, course: c.title });
  const per = new Map();
  for (const r of rows) {
    if (!r.unitId) continue;
    if (!per.has(r.unitId)) per.set(r.unitId, []);
    per.get(r.unitId).push(r.now);
  }
  return [...per.entries()].filter(([, v]) => v.length >= 2)
    .map(([id, v]) => ({ id, ...(titles.get(id) || { title: id, course: '' }), ideas: v.length, recall: mean(v) }))
    .sort((a, b) => a.recall - b.recall);
}

/** Everything the Me page and the coach need. `events` may be null when the log is not available. */
export function computeInsights({ state, courses, now, events = null }) {
  const rows = recallRows(state, courses, now);
  const course = courses.find((c) => c.id === state.course) || courses[0] || null;
  const atRisk = rows.filter((r) => r.soon < RISK_BELOW).sort((a, b) => a.soon - b.soon);
  const st = streak(state, now);
  const checks = allChecks(state);
  const progressOf = (c) => { const done = c.lessons.filter((l) => state.lessons[l.id] && state.lessons[l.id].done).length; return { done, total: c.lessons.length, ratio: c.lessons.length ? done / c.lessons.length : 0 }; };
  const nextCourse = course ? suggestAfter(course.id, goalFirst(allPaths(courses, progressOf), state.goal)) : null;
  return {
    nextCourse: nextCourse ? { path: nextCourse.path.title, id: nextCourse.course.id, title: nextCourse.course.title } : null,
    learned: rows.length,
    memoryScore: rows.length ? round(mean(rows.map((r) => r.now)) * 100) : null,
    memorySoon: rows.length ? round(mean(rows.map((r) => r.soon)) * 100) : null,
    rows,
    atRisk,
    curve: forecastCurve(state, now),
    pace: pace(state, course, now),
    activity: activity(state, now),
    streak: st,
    timeOfDay: events ? bestTimeOfDay(events) : { rows: [], best: null, gap: null },
    independence: events ? independence(events, now) : { recent: { n: 0, share: null }, before: { n: 0, share: null }, change: null },
    calibration: calibration(checks),
    focus: unitFocus(rows, courses),
    model: modelQuality(getModel(state)),
    course: course ? { id: course.id, title: course.title } : null,
  };
}

/**
 * The aggregated numbers that may be sent to the AI coach. No names, no code, no answers: only counts and rates.
 */
export function coachFacts(ins) {
  return {
    course: ins.course ? ins.course.title : null,
    ideasLearned: ins.learned,
    rememberedNowPercent: ins.memoryScore,
    rememberedInThreeDaysPercent: ins.memorySoon,
    ideasAboutToFade: ins.atRisk.length,
    streakDays: ins.streak.count,
    activeDaysInLast14: ins.activity.active14,
    daysSinceLastLearned: ins.activity.daysSince,
    lessonsPerWeek: ins.pace.perWeek,
    weeksToFinishCourse: ins.pace.weeks,
    confidenceVerdict: ins.calibration.verdict,
    soloAnswersWithoutHelpChange: ins.independence.change === null ? null : round(ins.independence.change * 100),
    bestPartOfDay: ins.timeOfDay.best ? ins.timeOfDay.best.label : null,
    weakestUnit: ins.focus[0] ? ins.focus[0].title : null,
  };
}
