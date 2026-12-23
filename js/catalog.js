/** The loaded courses and quick lookups into them. */
import { COURSES } from '../content/index.js';
import { normalizeCourse } from './engine/content.js';

const cache = new Map();
const lessonIndex = new Map();

async function loadCourse(meta) {
  if (cache.has(meta.id)) return;
  try {
    const raw = (await meta.load()).default;
    const course = normalizeCourse(meta, raw);
    course.units = course.units.filter((u) => u.lessons.length);
    cache.set(meta.id, course);
    for (const lesson of course.lessons) lessonIndex.set(lesson.id, { lesson, course });
  } catch (e) {
    console.error(`Could not load the ${meta.title} course`, e);
  }
}

const listeners = new Set();
/** Called once the courses loaded in the background have arrived. */
export function onCatalogChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
let rest = null;

/** Load every course now. A course that fails to load, or has no lessons, is simply not offered. */
export async function loadAll() {
  await Promise.all(COURSES.map(loadCourse));
  return courses();
}

/**
 * Load the courses the learner needs first (for example the current course), show the app, and load the other
 * courses a moment later in the background (22 courses are a few megabytes). Without `first`, load everything.
 */
export async function loadCatalog(first = null) {
  const wanted = (first || []).filter(Boolean);
  if (!wanted.length) return loadAll();
  await Promise.all(COURSES.filter((m) => wanted.includes(m.id)).map(loadCourse));
  if (!rest) {
    // The other courses load once the first screen is drawn and the browser is idle (at most about 2 s later),
    // so the start stays light on slower devices.
    rest = new Promise((resolve) => setTimeout(() => {
      if (typeof requestIdleCallback === 'function') requestIdleCallback(() => resolve(), { timeout: 1500 }); else resolve();
    }, 800))
      .then(() => loadAll())
      .then(() => { for (const fn of [...listeners]) { try { fn(); } catch { /* ignore */ } } });
  }
  return courses();
}

/** Course names, colours and taglines, available without loading any lessons (for the welcome screen). */
export const courseMetas = () => COURSES;

export const courses = () => COURSES.map((m) => cache.get(m.id)).filter((c) => c && c.lessons.length);
export const getCourse = (id) => { const c = cache.get(id); return c && c.lessons.length ? c : null; };
export const findLesson = (id) => (lessonIndex.get(id) ? lessonIndex.get(id).lesson : null);
export const courseOf = (lessonId) => (lessonIndex.get(lessonId) ? lessonIndex.get(lessonId).course : null);
export const allLessonIds = () => [...lessonIndex.keys()];
