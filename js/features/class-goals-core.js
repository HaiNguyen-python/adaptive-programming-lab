/**
 * Cooperative class goals: the pure parts and the calls to the server (see js/features/class-goals.js for the
 * screens and supabase/class-goals.sql for the backend).
 *
 * A teacher sets one weekly goal for a class, for example "200 memory checks this week". Every member's own week
 * counts (js/class-stats.js weekCounts) are sent to the server, which adds them up. Members get back only the class
 * total, how many classmates helped and their own part: never another member's number, and nobody is ranked.
 * Progress starts again every Monday (UTC, the same week as the leagues); the goal itself stays until the teacher
 * changes it.
 *
 * The backend is optional: when the SQL functions are not deployed, every call here returns null and the screens
 * show nothing (members) or one quiet line (teachers). Never used in a study.
 */
import { weekCounts } from '../class-stats.js';

/** The kinds of goal a teacher can pick. `each` is a gentle suggestion per student for one week. */
export const METRICS = {
  checks: { id: 'checks', label: 'Memory checks', one: 'memory check', many: 'memory checks', each: 10, does: 'answers' },
  lessons: { id: 'lessons', label: 'Lessons', one: 'lesson', many: 'lessons', each: 3, does: 'finishes' },
  days: { id: 'days', label: 'Learning days', one: 'learning day', many: 'learning days', each: 3, does: 'collects' },
};
export const METRIC_IDS = Object.keys(METRICS);
export const MAX_TARGET = 100000;

export const isMetric = (m) => typeof m === 'string' && Object.prototype.hasOwnProperty.call(METRICS, m);
const count = (n, m) => `${n} ${n === 1 ? METRICS[m].one : METRICS[m].many}`;

/** A whole number between 1 and MAX_TARGET, or null for anything that is not a usable target. */
export function cleanTarget(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.min(n, MAX_TARGET);
}

/** A friendly suggested target: the per-student amount times the class size, rounded to a tidy number. */
export function suggestedTarget(metric, students) {
  const m = METRICS[isMetric(metric) ? metric : 'checks'];
  const raw = Math.max(1, students || 1) * m.each;
  const step = raw >= 100 ? 10 : raw >= 20 ? 5 : 1;
  return Math.max(step, Math.round(raw / step) * step);
}

/** "Our class answers 200 memory checks this week" */
export function goalTitle(goal) {
  if (!goal || !isMetric(goal.metric)) return 'Class goal';
  const m = METRICS[goal.metric];
  return `Our class ${m.does} ${count(goal.target, goal.metric)} this week`;
}

/**
 * What a member sees. `row`: one class from the server ({ class_id, class_name, metric, target, total, helpers,
 * members, mine }). `local`: this learner's fresh week counts (they may be newer than what the server has), used for
 * "you added" and to keep the bar up to date. Returns null for a row that cannot be shown.
 */
export function goalView(row, local = null) {
  if (!row || !isMetric(row.metric)) return null;
  const target = cleanTarget(row.target);
  if (!target) return null;
  const sent = Math.max(0, Number(row.mine) || 0);
  const mine = local && Number.isFinite(local[row.metric]) ? Math.max(sent, local[row.metric]) : sent;
  const total = Math.max(0, Number(row.total) || 0) - sent + mine;
  const others = Math.max(0, total - mine);
  const members = Math.max(0, Number(row.members) || 0);
  const helpers = Math.min(members || Infinity, Math.max(0, Number(row.helpers) || 0) + (mine > 0 && sent === 0 ? 1 : 0));
  const reached = total >= target;
  const left = Math.max(0, target - total);
  let text;
  if (reached) text = `Your class reached the goal: ${count(total, row.metric)}. Well done, everyone.`;
  else if (mine > 0) text = `Together ${total} of ${target}. You added ${mine}. ${left} to go.`;
  else if (total > 0) text = `Together ${total} of ${target}. Every ${METRICS[row.metric].one} you do adds to it.`;
  else text = `The week has just started. Every ${METRICS[row.metric].one} anyone does adds to it.`;
  return {
    classId: row.class_id, className: String(row.class_name || 'Your class'), metric: row.metric, target, total, mine, others,
    helpers, members, reached, ratio: Math.min(1, total / target), mineRatio: Math.min(1, mine / target), left,
    title: goalTitle({ metric: row.metric, target }), text,
    helpersText: helpers ? `${helpers} ${helpers === 1 ? 'person has' : 'people have'} helped so far.` : '',
  };
}

/** The view for a teacher ({ metric, target, total, helpers, members } from the status call). */
export function teacherView(row) {
  if (!row || !isMetric(row.metric) || !cleanTarget(row.target)) return null;
  const target = cleanTarget(row.target);
  const total = Math.max(0, Number(row.total) || 0);
  const helpers = Math.max(0, Number(row.helpers) || 0);
  const members = Math.max(0, Number(row.members) || 0);
  return {
    metric: row.metric, target, total, helpers, members, reached: total >= target, ratio: Math.min(1, total / target),
    title: goalTitle({ metric: row.metric, target }),
    text: total >= target ? `Reached: ${count(total, row.metric)} together.` : `${total} of ${target} so far this week.`,
    helpersText: members ? `${helpers} of ${members} ${members === 1 ? 'student' : 'students'} helped this week.` : 'No students yet.',
  };
}

/** True when an error means the class goal functions are not on the server (not deployed yet). */
export function isMissingBackend(e) {
  const t = String((e && e.message) || e || '');
  return /could not find the function|schema cache|does not exist|PGRST202|HTTP 404/i.test(t);
}

// ---------------------------------------------------------------- server calls

/** Remembers in this session that the backend is missing, so the app does not ask again and again. */
export const backend = { missing: false };

/**
 * Send this learner's week counts and get every class goal of the classes they are in.
 * Returns an array of rows ([] when they are in no class with a goal), or null when it could not be done (no
 * backend, offline, signed out). `api` is account.js api (passed in so tests can fake it).
 */
export async function syncGoals(api, state, now) {
  if (backend.missing || !api || !state || state.study) return null;
  const c = weekCounts(state, now);
  try {
    const rows = await api('rpc/codelab_class_goal_sync', { method: 'POST', body: { p_week: c.week, p_checks: c.checks, p_lessons: c.lessons, p_days: c.days } });
    return Array.isArray(rows) ? rows.filter((r) => r && isMetric(r.metric)).slice(0, 10) : [];
  } catch (e) {
    if (isMissingBackend(e)) backend.missing = true;
    return null;
  }
}

/** The goal of one class for its teacher (or a member). Returns the row, false when no goal is set, or null on failure. */
export async function goalStatus(api, classId) {
  if (backend.missing) return null;
  try {
    const r = await api('rpc/codelab_class_goal_status', { method: 'POST', body: { p_class: classId } });
    const row = Array.isArray(r) ? r[0] : r;
    return row && isMetric(row.metric) ? row : false;
  } catch (e) {
    if (isMissingBackend(e)) backend.missing = true;
    return null;
  }
}

/** Set (or with target null, remove) a class goal. Throws a readable error. */
export async function setGoal(api, classId, metric, target) {
  const t = target === null ? null : cleanTarget(target);
  if (target !== null && (!isMetric(metric) || !t)) throw new Error('Choose a kind of goal and a number above 0.');
  try {
    await api('rpc/codelab_set_class_goal', { method: 'POST', body: { p_class: classId, p_metric: t ? metric : null, p_target: t } });
  } catch (e) {
    if (isMissingBackend(e)) { backend.missing = true; throw new Error('Class goals are not switched on for this app yet.'); }
    throw e;
  }
}
