/**
 * What a teacher sees about one student, worked out from the student's cloud progress (the same state the app
 * keeps). Pure functions, so they are easy to test.
 */
import { dueConcepts, strength, dayKey, daysLater } from './engine/mastery.js';
import { keepLevels } from './progress-stats.js';

/**
 * studentSummary(state, now, courses) -> {
 *   xp, lessons, lastActive (YYYY-MM-DD or null), activeDays7, keptWeek, firstTry (0..1 or null),
 *   due, courses: [{ id, title, done, total }], weak: [{ lessonId, title, strength }], tests: { pre, post } (0..1 or null)
 * }
 * `courses` are the loaded course objects (with lessons).
 */
export function studentSummary(state, now, courses) {
  const s = state || {};
  const lessons = s.lessons || {};
  const concepts = s.concepts || {};
  const done = Object.keys(lessons).filter((id) => lessons[id] && lessons[id].done);
  const days = Object.entries(s.days || {}).filter(([, xp]) => xp > 0).map(([d]) => d).sort();
  // The last 7 local days (today and the 6 before), the same window as the learner's week report.
  const weekAgo = dayKey(daysLater(now, -6));
  const counters = s.counters || {};
  const byCourse = courses.map((c) => ({ id: c.id, title: c.title, done: c.lessons.filter((l) => done.includes(l.id)).length, total: c.lessons.length }))
    .filter((c) => c.done > 0)
    .sort((a, b) => b.done - a.done);
  const titles = new Map(courses.flatMap((c) => c.lessons.map((l) => [l.id, l.title])));
  const weak = done
    .filter((id) => concepts[id])
    .map((id) => ({ lessonId: id, title: titles.get(id) || id, strength: strength(concepts[id], now) }))
    .sort((a, b) => a.strength - b.strength)
    .slice(0, 3)
    .filter((w) => w.strength < 0.7);
  let preR = 0; let preT = 0; let postR = 0; let postT = 0;
  for (const t of Object.values(s.tests || {})) {
    if (t && t.pre && t.post) { preR += t.pre.right; preT += t.pre.total; postR += t.post.right; postT += t.post.total; }
  }
  return {
    xp: s.xp || 0,
    lessons: done.length,
    lastActive: days.length ? days[days.length - 1] : null,
    activeDays7: days.filter((d) => d >= weekAgo).length,
    keptWeek: keepLevels(s).week,
    firstTry: counters.items ? counters.firstTry / counters.items : null,
    due: dueConcepts(s, now, done).length,
    courses: byCourse,
    weak,
    tests: preT && postT ? { pre: preR / preT, post: postR / postT } : null,
  };
}

/** A CSV of a class (one row per student) for spreadsheets. */
export function classCsv(rows) {
  // Student names are typed by students: a leading = + - @ would run as a formula when a teacher opens the file in a spreadsheet.
  const esc = (v) => {
    let t = v === null || v === undefined ? '' : String(v);
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const head = ['student', 'joined', 'last_active', 'active_days_last_7', 'xp', 'lessons_done', 'kept_a_week', 'right_first_try', 'memory_checks_due', 'unit_test_before', 'unit_test_after', 'courses', 'ideas_to_revisit'];
  const lines = rows.map(({ member, summary: m }) => [
    member.display_name, member.joined_at ? member.joined_at.slice(0, 10) : '', m ? m.lastActive : '', m ? m.activeDays7 : '', m ? m.xp : '',
    m ? m.lessons : '', m ? m.keptWeek : '', m && m.firstTry !== null ? Math.round(m.firstTry * 100) + '%' : '', m ? m.due : '',
    m && m.tests ? Math.round(m.tests.pre * 100) + '%' : '', m && m.tests ? Math.round(m.tests.post * 100) + '%' : '',
    m ? m.courses.map((c) => `${c.title} ${c.done}/${c.total}`).join('; ') : 'no progress shared yet',
    m ? m.weak.map((w) => w.title).join('; ') : '',
  ].map(esc).join(','));
  return [head.join(','), ...lines].join('\n') + '\n';
}

// ---------------------------------------------------------------- cooperative class goals (js/features/class-goals.js)

/** Monday 00:00 UTC of the current week as 'YYYY-MM-DD' (the same week as the leagues, js/leagues.js weekStart). */
export function weekStartUtc(now) {
  const d = new Date(now);
  const day = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10);
}

/**
 * What one learner did in the current goal week, from their own progress: memory checks answered (next-day and
 * one-week checks, right or wrong), lessons finished, and days with any learning. Counted from the week's Monday
 * (UTC, as the server counts weeks) up to `now`. Pure.
 */
export function weekCounts(state, now) {
  const s = state || {};
  const week = weekStartUtc(now);
  const from = Date.parse(`${week}T00:00:00Z`);
  let checks = 0;
  for (const c of Object.values(s.concepts || {})) {
    for (const x of (c && Array.isArray(c.checks) ? c.checks : [])) {
      if (x && (x.role === 'memory' || x.role === 'warmup') && typeof x.t === 'number' && x.t >= from && x.t <= now) checks += 1;
    }
  }
  let lessons = 0;
  for (const l of Object.values(s.lessons || {})) {
    if (l && typeof l.done === 'number' && l.done >= from && l.done <= now) lessons += 1;
  }
  const firstDay = [dayKey(from), dayKey(now)].sort()[0];
  const today = dayKey(now);
  let days = 0;
  for (const [k, xp] of Object.entries(s.days || {})) if (xp > 0 && k >= firstDay && k <= today) days += 1;
  return { week, checks, lessons, days: Math.min(days, 7) };
}
