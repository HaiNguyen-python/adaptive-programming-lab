/**
 * The numbers and words for the Continue hero on the Learn page. Pure: no page, no clock of its own.
 * The greeting follows the time of day and a break, and it never nags: a missed day is never mentioned as a loss.
 */
import { dayKey, daysLater } from './mastery.js';
import { xpToday, streak } from './rewards.js';

/** After this many days without learning the greeting says "Welcome back". */
export const BREAK_DAYS = 3;

/** Days since the learner last earned XP: 0 when they learned today, null when they never did. */
export function daysAway(state, now) {
  for (let o = 0; o < 400; o++) if ((state.days[dayKey(daysLater(now, -o))] || 0) > 0) return o;
  return null;
}

/** 'Welcome' before the first lesson, 'Welcome back' after a break, else a greeting for the time of day. */
export function greetingWord({ hour, away = 0, started = true }) {
  if (!started) return 'Welcome';
  if (away !== null && away >= BREAK_DAYS) return 'Welcome back';
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/** A first name worth saying: the default name "Learner" is left out. */
export const friendlyName = (name) => {
  const n = String(name || '').trim().split(/\s+/)[0] || '';
  return n && n.toLowerCase() !== 'learner' ? n : '';
};

const clamp01 = (x) => (Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0);

/** The ring for the course: finished lessons out of all lessons. */
export function courseRing(done, total) {
  const ratio = total > 0 ? clamp01(done / total) : 0;
  return { done, total, ratio, pct: Math.round(ratio * 100) };
}

/** The ring for today's goal. The ring stops at full; `today` keeps counting as a bonus. */
export function goalRing(today, goal) {
  const g = goal > 0 ? goal : 50;
  const ratio = clamp01(today / g);
  return { today, goal: g, ratio, pct: Math.round(ratio * 100), reached: today >= g, left: Math.max(0, g - today) };
}

/**
 * Everything the hero shows. `course` and `next` come from the catalog (next is null when the course is finished).
 * mode: 'new' (nothing learned yet), 'break' (away for a few days), 'goal' (today's goal reached),
 * 'done' (course finished) or 'continue'.
 */
export function heroModel({ state, course, next, now }) {
  const hour = new Date(now).getHours();
  const away = daysAway(state, now);
  const lessonsDone = course ? course.lessons.filter((l) => state.lessons[l.id] && state.lessons[l.id].done).length : 0;
  const started = !!(state.xp || lessonsDone || away !== null);
  const goal = goalRing(xpToday(state, now), state.settings.dailyGoal);
  const ring = courseRing(lessonsDone, course ? course.lessons.length : 0);
  const st = streak(state, now);
  let mode = 'continue';
  if (!next) mode = 'done';
  else if (!started) mode = 'new';
  else if (away !== null && away >= BREAK_DAYS) mode = 'break';
  else if (goal.reached) mode = 'goal';
  const word = greetingWord({ hour, away, started });
  const who = friendlyName(state.profile && state.profile.name);
  const greeting = who ? `${word}, ${who}` : word;
  let line;
  if (mode === 'done') line = 'Memory checks keep it fresh. Quick fire keeps it fast.';
  else if (mode === 'new') line = 'One short lesson is a good way to begin.';
  else if (mode === 'break') line = 'Your ideas are still here. A short lesson is a gentle way back.';
  else if (mode === 'goal') line = 'Daily goal reached. Anything more is a bonus.';
  else if (goal.today > 0) line = `${goal.left} XP to go for today's goal.`;
  else line = st.count >= 2 ? `One lesson today keeps your ${st.count}-day streak going.` : 'A short lesson today is a good step.';
  const button = mode === 'done' ? 'See your certificate' : mode === 'new' ? 'Start the first lesson' : mode === 'break' ? 'Pick up where I stopped' : 'Continue';
  return { mode, greeting, line, button, course: ring, goal, away, streak: st.count };
}
