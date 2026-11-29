/** Numbers behind the progress charts on the Me page (pure, tested). */
import { dayKey, daysLater } from './engine/mastery.js';

const DAY = 86400000;

/**
 * XP per day for the last `weeks` weeks, as weeks of 7 days (Monday first), oldest week first.
 * Days are stepped as local calendar days, so a summer-time change does not skip or repeat a day.
 */
export function activityWeeks(state, now, weeks = 16) {
  const dow = (new Date(now).getDay() + 6) % 7; // Monday = 0
  const first = -(dow + (weeks - 1) * 7);
  const out = [];
  for (let w = 0; w < weeks; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const t = daysLater(now, first + w * 7 + d);
      days.push({ key: dayKey(t), xp: t > now ? null : (state.days && state.days[dayKey(t)]) || 0 });
    }
    out.push(days);
  }
  return out;
}

/** How the learner's ideas are kept: counts of learned only, kept the next day, kept a week. */
export function keepLevels(state) {
  const out = { learned: 0, nextDay: 0, week: 0 };
  for (const c of Object.values(state.concepts || {})) {
    if (!c || !c.stage) continue;
    const best = Math.min(3, c.best || 0);
    if (best >= 3) out.week += 1; else if (best === 2) out.nextDay += 1; else out.learned += 1;
  }
  return out;
}

/**
 * Share of questions answered right on the first try, per day for the last `days` days (null on days without any).
 * Event times are real times; `shift` (the clock testing tool, in days) moves them onto the app clock of `now`.
 */
export function accuracyTrend(events, now, days = 14) {
  const per = new Map();
  for (const e of events || []) {
    if (e.type !== 'item_result' || e.skipped) continue;
    const k = dayKey(e.t + (e.shift || 0) * DAY);
    const v = per.get(k) || { right: 0, total: 0 };
    v.total += 1;
    if (e.firstTry) v.right += 1;
    per.set(k, v);
  }
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const k = dayKey(daysLater(now, -i));
    const v = per.get(k);
    out.push({ key: k, value: v && v.total ? v.right / v.total : null, total: v ? v.total : 0 });
  }
  return out;
}

/** Per unit of a course: lessons done and lessons kept for a week. */
export function unitProgress(state, course) {
  return course.units.map((u) => {
    const n = u.lessons.length;
    const done = u.lessons.filter((l) => state.lessons[l.id] && state.lessons[l.id].done).length;
    const kept = u.lessons.filter((l) => state.concepts[l.id] && (state.concepts[l.id].best || 0) >= 3).length;
    return { title: u.title, n, done, kept };
  });
}
