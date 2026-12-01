/**
 * Celebration milestones: level ups, new badges, streak milestones and finished courses.
 *
 * Pure: take a snapshot of the learner before a session and after it, and get the list of moments worth a
 * short celebration. Each one is shown only once (remembered in state.milestones), at most two per session, and
 * never in a research study (celebrations must not influence study results).
 */
import { levelInfo, streak, BADGES } from './rewards.js';

export const STREAK_MARKS = [3, 7, 14, 30];
export const MAX_PER_SESSION = 2;

/** The badges that a streak milestone already celebrates. */
const STREAK_BADGES = new Set(['streak-3', 'streak-7', 'streak-30']);

const isDone = (state, id) => !!(state.lessons && state.lessons[id] && state.lessons[id].done);

/** What matters for milestones, at one moment. catalog: the loaded courses (may be empty). */
export function snapshot(state, now, catalog = []) {
  return {
    level: levelInfo(state.xp || 0).level,
    badges: Object.keys(state.badges || {}),
    streak: streak(state, now).count,
    courses: catalog.filter((c) => c.lessons && c.lessons.length && c.lessons.every((l) => isDone(state, l.id))).map((c) => c.id),
  };
}

/**
 * The milestones between two snapshots, most important first, at most MAX_PER_SESSION.
 * Each: { id, kind: 'course' | 'level' | 'streak' | 'badge', ... }. Empty in a study and for ids shown before.
 */
export function detectMilestones(before, after, state, catalog = []) {
  if (!before || !after || state.study) return [];
  const shown = state.milestones || {};
  const found = [];
  const add = (m) => { if (!shown[m.id] && !found.some((f) => f.id === m.id)) found.push(m); };

  for (const id of after.courses) {
    if (before.courses.includes(id)) continue;
    const course = catalog.find((c) => c.id === id);
    add({ id: `course:${id}`, kind: 'course', courseId: id, title: course ? course.title : '' });
  }
  if (after.level > before.level) add({ id: `level:${after.level}`, kind: 'level', level: after.level });
  const crossed = STREAK_MARKS.filter((n) => before.streak < n && after.streak >= n);
  // Only the highest mark crossed counts.
  if (crossed.length) add({ id: `streak:${crossed[crossed.length - 1]}`, kind: 'streak', days: crossed[crossed.length - 1] });
  const covered = new Set(found.some((f) => f.kind === 'course') ? ['trail-blazer'] : []);
  if (crossed.length) for (const b of STREAK_BADGES) covered.add(b);
  for (const id of after.badges) {
    if (before.badges.includes(id) || covered.has(id)) continue;
    const badge = BADGES.find((b) => b.id === id);
    if (badge) add({ id: `badge:${id}`, kind: 'badge', badgeId: id, name: badge.name, how: badge.how, icon: badge.icon });
  }
  return found.slice(0, MAX_PER_SESSION);
}

/** Remember that these were shown, so they never come back. Returns the same state. */
export function markShown(state, list, now) {
  if (!state.milestones || typeof state.milestones !== 'object') state.milestones = {};
  for (const m of list) state.milestones[m.id] = now;
  return state;
}

/** The words for a milestone, in the app's plain warm style. */
export function milestoneText(m) {
  switch (m.kind) {
    case 'level': return { kicker: 'Level up', big: String(m.level), line: `You reached level ${m.level}. Steady practice adds up.` };
    case 'streak': return { kicker: 'Streak', big: String(m.days), line: m.days >= 30 ? `${m.days} days in a row. That is a real habit now.` : `${m.days} days in a row. Small steps, every day.` };
    case 'course': return { kicker: 'Course complete', big: '', line: `You finished ${m.title || 'the course'}. Nova is proud of you.` };
    default: return { kicker: 'New badge', big: '', line: `${m.name}. ${m.how}` };
  }
}
