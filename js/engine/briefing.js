/**
 * The start-of-session briefing (pure): what the learner did last time, a ready plan for today that fits the time
 * they have, and a few true words to start on. Built only from the saved progress; no page, no clock of its own.
 */
import { dayKey, daysLater } from './mastery.js';
import { streak } from './rewards.js';
import { dailyDoneToday, dailyTriedToday } from './habits.js';

export const MINUTES = [10, 20, 30];
const PER_QUESTION = 0.7;   // minutes for one question answered from memory

/** Lessons and unaided answers of one day. */
function activityOn(state, key) {
  const lessons = Object.entries(state.lessons || {})
    .filter(([, r]) => r && r.done && !r.testedOut && dayKey(r.done) === key).sort((a, b) => a[1].done - b[1].done).map(([id]) => id);
  let right = 0; let total = 0;
  const ideas = [];
  for (const [id, c] of Object.entries(state.concepts || {})) {
    const xs = ((c && c.checks) || []).filter((x) => x && typeof x.t === 'number' && dayKey(x.t) === key);
    if (!xs.length) continue;
    right += xs.filter((x) => x.ok).length; total += xs.length;
    ideas.push({ id, ok: !!xs[xs.length - 1].ok, missed: xs.some((x) => !x.ok), t: xs[xs.length - 1].t });
  }
  ideas.sort((a, b) => a.t - b.t);
  return { lessons, right, total, ideas };
}

/**
 * The last session before today: { key, days (ago), xp, lessons: [id], right, total, strong: [id], shaky: [id] }.
 * null when the learner has never learned before today.
 */
export function lastSession(state, now) {
  const today = dayKey(now);
  const key = Object.entries(state.days || {}).filter(([d, xp]) => xp > 0 && d < today).map(([d]) => d).sort().pop();
  if (!key) return null;
  const a = activityOn(state, key);
  let days = 1;
  while (days < 4000 && dayKey(daysLater(now, -days)) !== key) days += 1;
  return {
    key, days, xp: state.days[key], lessons: a.lessons, right: a.right, total: a.total,
    strong: a.ideas.filter((x) => x.ok && !x.missed).map((x) => x.id),
    shaky: a.ideas.filter((x) => x.missed).map((x) => x.id),
  };
}

/** What was learned today so far (for the closing words). */
export const todaySoFar = (state, now) => ({ ...activityOn(state, dayKey(now)), xp: (state.days || {})[dayKey(now)] || 0 });

export const lessonMinutes = (lesson) => Math.max(3, Math.round(lesson.steps.length * 0.55));

/**
 * Today's plan for `minutes`, in the order that helps learning most: wake up older ideas from memory, do what the
 * teacher set, then something new, then look back at mistakes. `src` says what is available:
 *   { due, homework: [{ hw, item, lesson, title }], next: lesson | null, mistakes, practice: [lessonId], daily: bool }
 * Always at least one step when anything is available. Each step: { k, n?, id?, min, ... }.
 */
export function planFor(minutes, src) {
  const all = [];
  if (src.due) { const n = Math.min(src.due, minutes <= 10 ? 5 : 8); all.push({ k: 'memory', n, from: src.due, min: Math.max(1, Math.ceil(n * PER_QUESTION)) }); }
  for (const h of src.homework || []) all.push({ k: 'homework', id: h.item.l, kind: h.item.k, hw: h.hw.id, min: h.item.k === 'practice' ? 4 : lessonMinutes(h.lesson) });
  if (src.next && !(src.homework || []).some((h) => h.item.k === 'lesson' && h.item.l === src.next.id)) all.push({ k: 'lesson', id: src.next.id, min: lessonMinutes(src.next) });
  if (src.mistakes) { const n = Math.min(src.mistakes, 5); all.push({ k: 'notebook', n, from: src.mistakes, min: Math.max(1, Math.ceil(n * PER_QUESTION)) }); }
  for (const id of src.practice || []) if (!(src.homework || []).some((h) => h.item.l === id)) all.push({ k: 'practice', id, min: 4 });
  if (src.daily) all.push({ k: 'daily', min: 1 });
  const out = [];
  let sum = 0;
  for (const st of all) {
    if (out.length && sum + st.min > minutes * 1.15) continue;
    out.push(st); sum += st.min;
    if (out.length >= 6) break;
  }
  return out;
}
export const planMinutes = (steps) => steps.reduce((n, s) => n + s.min, 0);

/** Has this step of today's plan been done? `cur`: { due, mistakes, homeworkDone(hwId, lessonId, kind) }. */
export function stepDone(step, state, now, cur) {
  if (step.k === 'memory') return cur.due <= Math.max(0, step.from - step.n);
  if (step.k === 'notebook') return cur.mistakes <= Math.max(0, step.from - step.n);
  if (step.k === 'daily') return dailyDoneToday(state, now) || dailyTriedToday(state, now);
  if (step.k === 'homework') return cur.homeworkDone(step.hw, step.id, step.kind);
  if (step.k === 'practice') return ((((state.concepts || {})[step.id] || {}).checks) || []).filter((x) => x && x.t >= (step.t || 0)).length >= 4;
  const r = (state.lessons || {})[step.id];
  return !!(r && r.done);
}

const list = (names) => (names.length <= 1 ? names[0] || '' : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
export { list as joinNames };

/**
 * Two short, true sentences to start on, from what really happened. `titleOf(id)` gives a lesson's title;
 * `unitLeft` is { title, left } for the unit the learner is in.
 */
export function cheer({ state, now, last, titleOf, unitLeft = null }) {
  const st = streak(state, now);
  const out = [];
  if (!last) return ['Everyone who can code started with one small program.', 'Take your time today. Trying and missing is part of how it works.'];
  if (last.days >= 7) out.push(`It has been ${last.days} days, and everything you learned is still here.`, 'We start with a few things you already know, then go on.');
  else if (last.shaky.length) out.push(`${titleOf(last.shaky[0])} gave you some trouble last time. That is where the learning happens.`, 'Meeting it again today is what makes it stay.');
  else if (last.total >= 4 && last.right === last.total) out.push(`You answered all ${last.total} questions right on your own last time.`, 'You are ready for something new.');
  else if (last.lessons.length) out.push(`Last time you finished ${list(last.lessons.slice(-2).map(titleOf))}.`, 'Today builds right on top of that.');
  else out.push('Last time you kept old ideas alive, which is harder than learning new ones.', 'Let\'s use them today.');
  if (last.days < 7) {
    if (st.count >= 3) out[1] = `${st.count} days in a row so far. A short session is enough to make it ${st.count + 1}.`;
    else if (unitLeft && unitLeft.left > 0 && unitLeft.left <= 2) out[1] = unitLeft.left === 1 ? `One more lesson and you have finished ${unitLeft.title}.` : `Two more lessons and you have finished ${unitLeft.title}.`;
  }
  return out;
}

/** Should the briefing open by itself? Once per visit, and not again within three hours on the same day. */
export function shouldBrief(state, now) {
  if (!state || state.study || !state.onboarded) return false;
  if (!Object.values(state.days || {}).some((xp) => xp > 0)) return false;
  const b = state.brief;
  return !(b && b.day === dayKey(now) && now - (b.t || 0) < 3 * 3600000);
}
export const agoText = (days) => (days === 0 ? 'earlier today' : days === 1 ? 'yesterday' : days < 7 ? `${days} days ago` : days < 14 ? 'last week' : days < 60 ? `${Math.round(days / 7)} weeks ago` : `${Math.round(days / 30)} months ago`);
