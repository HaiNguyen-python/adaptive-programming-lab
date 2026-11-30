/**
 * Daily challenge and mistake notebook.
 *
 * Both use practice steps from lessons (never pool items), so the unaided memory checks still meet questions the
 * learner has not practised with feedback. Neither gives Nova help, so the help-policy data stays clean.
 */
import { dayKey, daysLater } from './mastery.js';
import { isItem } from './content.js';

export const DAILY_XP = 15;
export const MAX_MISTAKES = 100;
const DAILY_KINDS = ['predict', 'spot', 'fill', 'mcq'];

/** A small stable hash (FNV-1a) so everyone gets the same pick for the same day and lesson set. */
function hash(s) {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
  return x >>> 0;
}

/**
 * Today's challenge for a course: a practice step from a lesson the learner has finished (or the first lesson if
 * none), chosen by the date. Returns { item, lessonId } or null.
 */
export function dailyPick(course, state, now, exclude = new Set()) {
  if (!course) return null;
  const done = course.lessons.filter((l) => state.lessons[l.id] && state.lessons[l.id].done);
  // Nothing finished yet: the first lesson. Otherwise only finished lessons without an unaided check due.
  const lessons = done.length ? done.filter((l) => !exclude.has(l.id)) : course.lessons.slice(0, 1);
  const cands = [];
  for (const l of lessons) for (const s of l.steps) if (isItem(s) && DAILY_KINDS.includes(s.kind)) cands.push({ item: s, lessonId: l.id });
  if (!cands.length) return null;
  cands.sort((a, b) => (a.item.id < b.item.id ? -1 : 1));
  return cands[hash(`${dayKey(now)}|${course.id}`) % cands.length];
}

export function dailyState(state) {
  if (!state.daily || typeof state.daily !== 'object') state.daily = { last: null, streak: 0, best: 0, total: 0 };
  return state.daily;
}

/** Days in a row with the daily challenge solved (today counts if solved; otherwise the run lives until midnight). */
export function dailyStreak(state, now) {
  const d = dailyState(state);
  if (!d.last) return 0;
  if (d.last === dayKey(now) || d.last === dayKey(daysLater(now, -1))) return d.streak;
  return 0;
}

export const dailyDoneToday = (state, now) => dailyState(state).last === dayKey(now);
/** Tried today but not solved (one attempt a day: after two misses the answer was shown). */
export const dailyTriedToday = (state, now) => dailyState(state).tried === dayKey(now) && !dailyDoneToday(state, now);

/** Mark today's challenge as solved. Returns true the first time today. */
export function markDaily(state, now) {
  const d = dailyState(state);
  const today = dayKey(now);
  if (d.last === today) return false;
  d.streak = d.last === dayKey(daysLater(now, -1)) ? d.streak + 1 : 1;
  d.best = Math.max(d.best, d.streak);
  d.total = (d.total || 0) + 1;
  d.last = today;
  return true;
}

// ---------------------------------------------------------------- mistake notebook

export function addMistake(state, { itemId, lessonId }, now) {
  if (!Array.isArray(state.mistakes)) state.mistakes = [];
  const old = state.mistakes.find((m) => m.itemId === itemId);
  if (old) { old.t = now; old.n = (old.n || 1) + 1; return; }
  state.mistakes.push({ itemId, lessonId, t: now, n: 1 });
  if (state.mistakes.length > MAX_MISTAKES) state.mistakes.splice(0, state.mistakes.length - MAX_MISTAKES);
}

export function clearMistake(state, itemId) {
  if (!Array.isArray(state.mistakes)) return false;
  const i = state.mistakes.findIndex((m) => m.itemId === itemId);
  if (i < 0) return false;
  state.mistakes.splice(i, 1);
  return true;
}

/** The notebook entries whose lesson and step still exist, newest first, with the step attached. */
export function notebook(state, findLesson) {
  const out = [];
  for (const m of (state.mistakes || []).slice().reverse()) {
    const lesson = findLesson(m.lessonId);
    const item = lesson && lesson.steps.find((s) => s.id === m.itemId);
    if (item) out.push({ ...m, item, lesson });
  }
  return out;
}
