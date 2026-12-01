/**
 * Smart start: from what a new learner wants to do, recommend one learning path and one starting course, with one
 * plain sentence on why. Pure and deterministic: the same goal and the same list of courses always give the same
 * answer, and only courses that exist in the list are ever recommended.
 */
import { PATHS } from '../paths.js';

/** The choices in the welcome question, in the order they are shown. `course` is where that goal starts. */
export const GOAL_OPTIONS = [
  { id: 'web', label: 'Build websites', sub: 'Pages, styles and things that move', icon: 'tent', path: 'web', course: 'web',
    reason: 'Websites start with HTML and CSS, and you see your page change on the screen from the first lesson.' },
  { id: 'data-ai', label: 'Work with data and AI', sub: 'Numbers, patterns and smart programs', icon: 'bolt', path: 'data-ai', course: 'python',
    reason: 'Python is clear to read and it is the main language for data and AI, so it is the best first step.' },
  { id: 'apps', label: 'Make apps and games', sub: 'Things people can play and use', icon: 'play', path: 'apps', course: 'java',
    reason: 'Java teaches the ideas behind many apps and games: objects, rules and clear structure.' },
  { id: 'machine', label: 'Get close to the machine', sub: 'How computers really work inside', icon: 'wrench', path: 'systems', course: 'c',
    reason: 'C shows you memory and speed up close, which is the base for everything fast.' },
  { id: 'teamwork', label: 'Learn teamwork tools like Git', sub: 'Save your work and share it safely', icon: 'paths', path: 'web', course: 'git',
    reason: 'Git saves every version of your work, lets you undo mistakes and lets a team build together.' },
  { id: 'try', label: 'Just try coding', sub: 'No plan yet, that is fine', icon: 'spark', path: 'data-ai', course: 'python',
    reason: 'Python is friendly and short to write, so it is a gentle way to find out if you like coding.' },
];

export const DEFAULT_GOAL = 'try';
export const goalIds = () => GOAL_OPTIONS.map((g) => g.id);
export const goalOption = (id) => GOAL_OPTIONS.find((g) => g.id === id) || null;
export const isGoal = (id) => typeof id === 'string' && !!goalOption(id);

/**
 * Recommend a start. `courses`: the courses that exist (anything with an `id`, such as the course list of the app).
 * Returns { goal, known, path: { id, title } | null, course: <the entry of `courses`> | null, reason }.
 * An unknown goal falls back to "just try coding". If the preferred course is missing, the first course of the
 * same path that exists is used, then the first course of the list.
 */
export function recommend(goal, courses = []) {
  const known = isGoal(goal);
  const opt = goalOption(known ? goal : DEFAULT_GOAL);
  const list = Array.isArray(courses) ? courses.filter((c) => c && c.id) : [];
  const byId = new Map(list.map((c) => [c.id, c]));
  const path = PATHS.find((p) => p.id === opt.path) || null;
  let course = byId.get(opt.course) || null;
  let reason = opt.reason;
  if (!course) {
    course = (path && path.courses.map((id) => byId.get(id)).find(Boolean)) || list[0] || null;
    if (course) reason = `${course.title} is a good first step towards this goal.`;
  }
  return { goal: opt.id, known, path: path ? { id: path.id, title: path.title } : null, course, reason };
}

/** The path id a saved goal points to (null when there is no goal). */
export function pathOfGoal(goal) {
  const opt = isGoal(goal) ? goalOption(goal) : null;
  return opt ? opt.path : null;
}

/** The paths with the learner's goal path first, so suggestions follow the goal. Order is otherwise kept. */
export function goalFirst(paths, goal) {
  const id = pathOfGoal(goal);
  if (!id) return paths;
  return [...paths.filter((p) => p.id === id), ...paths.filter((p) => p.id !== id)];
}
