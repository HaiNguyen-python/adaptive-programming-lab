/**
 * Fields of ICT work, each with a ladder of three levels:
 *   beginner      the languages and tools a newcomer starts with,
 *   foundations   the field's core ideas (the field courses),
 *   professional  deeper courses for people who work, or want to work, in the field.
 * Like paths, fields are advice, never a lock: every course stays open. A course can sit in several fields, and its
 * level belongs to the field (the Linux course is a beginner course for security, a foundation for DevOps).
 * Courses that are not in the catalog (or not loaded yet) are left out when the ladder is shown.
 */
export const LEVELS = [
  { id: 'beginner', label: 'Beginner', blurb: 'Start here if you are new to coding.' },
  { id: 'foundations', label: 'Foundations', blurb: 'The core ideas of the field.' },
  { id: 'professional', label: 'Professional', blurb: 'Deeper courses for people who work in the field.' },
];

export const FIELDS = [
  {
    id: 'data-ai', title: 'Data & AI engineering', icon: 'bolt',
    blurb: 'Move, clean and model data, then build, test and run machine learning and AI features.',
    levels: { beginner: ['python', 'sql'], foundations: ['dsa', 'ai', 'dataeng'], professional: ['datapro', 'mleng'] },
  },
  {
    id: 'software', title: 'Software engineering', icon: 'layout',
    blurb: 'Design, test and change real software with a team: architecture, APIs, tests and code quality.',
    levels: { beginner: ['javascript', 'typescript', 'git'], foundations: ['swe', 'fullstack', 'dsa'], professional: ['backend', 'quality'] },
  },
  {
    id: 'security', title: 'Cybersecurity', icon: 'shield',
    blurb: 'Protect people, applications, networks and cloud systems, and find trouble early.',
    levels: { beginner: ['python', 'linux'], foundations: ['security'], professional: ['appsec', 'netsec'] },
  },
  {
    id: 'devops', title: 'Cloud & DevOps', icon: 'wrench',
    blurb: 'Ship and run software: containers, pipelines, cloud infrastructure and keeping systems healthy.',
    levels: { beginner: ['python'], foundations: ['linux', 'git'], professional: ['containers', 'cloudops'] },
  },
  {
    id: 'web', title: 'Web development', icon: 'tent',
    blurb: 'From your first page to interactive apps with a server behind them.',
    levels: { beginner: ['web', 'javascript'], foundations: ['typescript', 'react', 'fullstack'], professional: [] },
  },
  {
    id: 'games', title: 'Game development', icon: 'play',
    blurb: 'Game loops, movement, collisions and the polish that makes games feel good.',
    levels: { beginner: ['javascript'], foundations: ['gamedev'], professional: [] },
  },
  {
    id: 'apps', title: 'Apps for phones and computers', icon: 'layout',
    blurb: 'The languages behind Android, iPhone and desktop apps.',
    levels: { beginner: ['java', 'csharp'], foundations: ['kotlin', 'swift'], professional: [] },
  },
  {
    id: 'systems', title: 'Systems programming', icon: 'wrench',
    blurb: 'Close to the machine: memory, speed and safe concurrency.',
    levels: { beginner: ['c'], foundations: ['go', 'rust'], professional: [] },
  },
];

/**
 * One field as it is shown: its levels with the courses that exist, each with progress.
 * courses: the catalog's courses; progressOf(course) gives { done, total, ratio } (courseProgress in engine/tutor.js).
 */
export function fieldLadder(field, courses, progressOf) {
  const byId = new Map(courses.map((c) => [c.id, c]));
  const levels = LEVELS.map((lv) => ({
    ...lv,
    items: (field.levels[lv.id] || []).map((id) => byId.get(id)).filter(Boolean).map((c) => {
      const p = progressOf(c);
      return { id: c.id, title: c.title, glyph: c.glyph, accent: c.accent, done: p.done, total: p.total, ratio: p.ratio, finished: p.total > 0 && p.done >= p.total };
    }),
  })).filter((lv) => lv.items.length);
  const all = levels.flatMap((lv) => lv.items);
  const next = all.find((i) => !i.finished) || null;
  return { id: field.id, title: field.title, icon: field.icon, blurb: field.blurb, levels, next: next ? next.id : null, hasProfessional: levels.some((lv) => lv.id === 'professional') };
}

/** Every field that has at least one course; fields with professional courses first (in their given order). */
export function allFields(courses, progressOf) {
  const list = FIELDS.map((f) => fieldLadder(f, courses, progressOf)).filter((f) => f.levels.length);
  return [...list.filter((f) => f.hasProfessional), ...list.filter((f) => !f.hasProfessional)];
}

/** The levels a course has across fields, for example ['beginner'] for Python or ['professional'] for ML engineering. */
export function levelsOf(courseId) {
  const out = new Set();
  for (const f of FIELDS) for (const lv of LEVELS) if ((f.levels[lv.id] || []).includes(courseId)) out.add(lv.id);
  return LEVELS.map((lv) => lv.id).filter((id) => out.has(id));
}

/** Professional courses that are being written and not in the catalog yet (tests/fields.test.mjs allows only these). */
export const PLANNED_COURSES = ['datapro', 'mleng', 'backend', 'quality', 'appsec', 'netsec', 'containers', 'cloudops'];
