/**
 * Learning paths: a recommended order through the courses for a goal. A path is only advice, never a lock: every
 * course stays open. Progress along a path is the share of its lessons the learner has finished.
 */

export const PATHS = [
  {
    id: 'web', title: 'Web developer', icon: 'tent',
    blurb: 'From your first page to a small web app with a server, data and security.',
    courses: ['web', 'javascript', 'git', 'sql', 'typescript', 'react', 'fullstack'],
  },
  {
    id: 'data-ai', title: 'Data and AI', icon: 'bolt',
    blurb: 'Write Python, ask questions of data and see how machines learn.',
    courses: ['python', 'dsa', 'sql', 'ai'],
  },
  {
    id: 'systems', title: 'Systems and speed', icon: 'wrench',
    blurb: 'Get close to the machine: memory, performance, safe concurrency and the Linux command line.',
    courses: ['c', 'go', 'rust', 'linux'],
  },
  {
    id: 'apps', title: 'Apps and games', icon: 'play',
    blurb: 'Build apps for phones, desktops and games with the languages behind them.',
    courses: ['java', 'kotlin', 'swift', 'csharp'],
  },
];

/**
 * Progress along one path.
 * courses: the loaded courses; progressOf(course) gives { done, total, ratio } (see courseProgress in engine/tutor.js).
 * Courses that are not loaded are left out. `next` is the first course not yet finished.
 */
export function pathProgress(path, courses, progressOf) {
  const byId = new Map(courses.map((c) => [c.id, c]));
  const items = path.courses.map((id) => byId.get(id)).filter(Boolean).map((c) => {
    const p = progressOf(c);
    return { id: c.id, title: c.title, glyph: c.glyph, accent: c.accent, done: p.done, total: p.total, ratio: p.ratio, finished: p.total > 0 && p.done >= p.total };
  });
  const current = items.find((i) => !i.finished) || null;
  for (const i of items) i.status = i.finished ? 'done' : i === current ? 'current' : 'later';
  const done = items.reduce((s, i) => s + i.done, 0);
  const total = items.reduce((s, i) => s + i.total, 0);
  return { id: path.id, title: path.title, blurb: path.blurb, icon: path.icon, items, done, total, ratio: total ? done / total : 0, next: current ? current.id : null, finished: items.length > 0 && !current };
}

export const allPaths = (courses, progressOf) => PATHS.map((p) => pathProgress(p, courses, progressOf)).filter((p) => p.items.length);

/** The path the learner has gone furthest on and not finished (null when none has been started). */
export function activePath(paths) {
  const started = paths.filter((p) => p.done > 0 && !p.finished);
  return started.sort((a, b) => b.ratio - a.ratio)[0] || null;
}

/**
 * When the learner has finished `courseId`, which course would a path suggest next?
 * Returns { path, course } or null (not finished, or nothing left on any path that contains it).
 */
export function suggestAfter(courseId, paths) {
  for (const p of paths) {
    const at = p.items.findIndex((i) => i.id === courseId);
    if (at < 0 || !p.items[at].finished) continue;
    const next = p.items.slice(at + 1).find((i) => !i.finished) || p.items.slice(0, at).find((i) => !i.finished);
    if (next) return { path: p, course: next };
  }
  return null;
}

/** Has the learner finished every course on at least one path? (for a badge) */
export const finishedAnyPath = (paths) => paths.some((p) => p.finished);
