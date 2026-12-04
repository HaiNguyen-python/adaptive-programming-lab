/**
 * Smart start: from what a new learner wants to do, recommend one learning path and one starting course, with one
 * plain sentence on why. Pure and deterministic: the same goal and the same list of courses always give the same
 * answer, and only courses that exist in the list are ever recommended.
 */
import { PATHS } from '../paths.js';

/**
 * The goals a learner can pick, in the order they are shown. `course` is where that goal starts, `steps` the
 * suggested order of courses for the goal (shown after the choice), `path` the learning path that suggestions on
 * Learn follow. Goals with `hidden: true` are no longer offered but stay valid, so goals saved earlier still work.
 * Ids are saved and logged: never rename or remove one.
 */
export const GOAL_OPTIONS = [
  { id: 'web', label: 'Build websites', sub: 'Pages, styles and things that move', icon: 'tent', path: 'web', course: 'web', steps: ['web', 'javascript', 'react'],
    reason: 'Websites start with HTML and CSS, and you see your page change on the screen from the first lesson.' },
  { id: 'data-ai', label: 'Work with data and AI', sub: 'Data, smart programs and the pipelines that feed them', icon: 'bolt', path: 'data-ai', course: 'python', steps: ['python', 'dataeng'],
    reason: 'Python is clear to read and widely used for data and AI. The Data Engineering & AI course is in Python too, so Python comes first.' },
  { id: 'apps', label: 'Make apps', sub: 'Programs for phones and computers', icon: 'layout', path: 'apps', course: 'java', steps: ['java', 'kotlin'],
    reason: 'Java teaches the ideas behind many apps: objects, rules and clear structure.' },
  { id: 'games', label: 'Make games', sub: 'Game loops, movement and collisions', icon: 'play', path: 'apps', course: 'javascript', steps: ['javascript', 'gamedev'],
    reason: 'The Game Development course is written in JavaScript, so you learn JavaScript first and then the ideas behind 2D games.' },
  { id: 'security', label: 'Protect systems and people', sub: 'Passwords, safe code and spotting trouble', icon: 'shield', path: 'systems', course: 'python', steps: ['python', 'security'],
    reason: 'The Cybersecurity course builds every idea in small Python programs, so the basics of Python come first.' },
  { id: 'teamwork', label: 'Build software in a team', sub: 'Git, types, tests and code review', icon: 'users', path: 'web', course: 'javascript', steps: ['javascript', 'git', 'typescript', 'swe'],
    reason: 'The Software Engineering course uses TypeScript, and TypeScript builds on JavaScript. So you start with JavaScript, then add Git and TypeScript.' },
  { id: 'try', label: 'Just try coding', sub: 'No plan yet, that is fine', icon: 'spark', path: 'data-ai', course: 'python', steps: ['python'],
    reason: 'Python is friendly and short to write, so it is a gentle way to find out if you like coding.' },
  // No longer offered (the list is kept short), still valid for goals saved before.
  { id: 'machine', hidden: true, label: 'Get close to the machine', sub: 'How computers really work inside', icon: 'wrench', path: 'systems', course: 'c', steps: ['c', 'rust'],
    reason: 'C shows you memory and speed up close, which is the base for everything fast.' },
];

/** The goals shown in the welcome question (at most 7). */
export const WELCOME_GOALS = GOAL_OPTIONS.filter((g) => !g.hidden);

export const DEFAULT_GOAL = 'try';
export const goalIds = () => GOAL_OPTIONS.map((g) => g.id);
export const goalOption = (id) => GOAL_OPTIONS.find((g) => g.id === id) || null;
export const isGoal = (id) => typeof id === 'string' && !!goalOption(id);

/**
 * Recommend a start. `courses`: the courses that exist (anything with an `id`, such as the course list of the app).
 * Returns { goal, known, path: { id, title } | null, course: <the entry of `courses`> | null, reason, steps }.
 * `steps`: the suggested order for the goal as entries of `courses`, starting with `course` (missing courses left out).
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
  const steps = course ? [course, ...(opt.steps || []).map((id) => byId.get(id)).filter((c) => c && c !== course)] : [];
  return { goal: opt.id, known, path: path ? { id: path.id, title: path.title } : null, course, reason, steps };
}

/** The path id a saved goal points to (null when there is no goal). */
export function pathOfGoal(goal) {
  const opt = isGoal(goal) ? goalOption(goal) : null;
  return opt ? opt.path : null;
}

/**
 * The paths with the learner's goal first, so suggestions follow the goal. Order is otherwise kept.
 * The goal's own suggested order (`steps`, for example JavaScript then Game Development) comes first of all, as a
 * path of its own named after the goal: a goal's steps can cross paths (JavaScript is on the web path, Game
 * Development on the apps path), and without this a learner who wants to make games would be sent on along the web
 * path after JavaScript. Its items are taken from the progress of the paths given, so courses not loaded are left out.
 */
export function goalFirst(paths, goal) {
  const id = pathOfGoal(goal);
  if (!id) return paths;
  const ordered = [...paths.filter((p) => p.id === id), ...paths.filter((p) => p.id !== id)];
  const opt = goalOption(goal);
  const byId = new Map();
  for (const p of paths) for (const i of p.items || []) if (!byId.has(i.id)) byId.set(i.id, i);
  const items = (opt.steps || []).map((c) => byId.get(c)).filter(Boolean);
  if (items.length < 2) return ordered;
  return [{ id: `goal-${opt.id}`, title: opt.label, items }, ...ordered];
}
