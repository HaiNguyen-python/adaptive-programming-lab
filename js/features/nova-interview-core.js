// Interview practice: the pure logic (no DOM, no storage calls), tested by tests/fx-nova-interview.test.mjs.
// Which code a learner can explain, the self-check rubric, and the saved history (state.fx.interview).

export const INTERVIEW_SECONDS = 120;
export const MAX_SESSIONS = 50;
export const MAX_TEXT = 1000;
const MAX_LINES = 18;

/** Courses whose snippets are program code (HTML pages and terminal commands are not "explain this code" material). */
const NOT_CODE = ['web', 'shell'];
export const interviewCourse = (course) => !!course && !NOT_CODE.includes(course.lang);

const asText = (v) => (Array.isArray(v) ? v.join('\n') : typeof v === 'string' ? v : '');
const lineCount = (code) => code.split('\n').length;

const cache = new WeakMap();
/**
 * The pieces of code in a lesson that a learner can explain: the code of its predict cards (with their `explain`)
 * and of its teach cards (with their text). Only the lesson's own steps, never its pool: pool items are the unaided
 * memory checks, and their explanations must stay unseen. Cached per lesson object.
 */
export function snippetsOf(lesson) {
  if (!lesson || !Array.isArray(lesson.steps)) return [];
  if (cache.has(lesson)) return cache.get(lesson);
  const out = [];
  for (const st of lesson.steps) {
    const code = asText(st.code).trim();
    if (!code || lineCount(code) > MAX_LINES || st.norun || st.error) continue;
    if (st.kind === 'predict' && st.explain) {
      out.push({ id: st.id, lessonId: lesson.id, kind: 'predict', code, explain: String(st.explain), lang: st.lang || lesson.lang || '' });
    } else if (st.kind === 'teach' && st.text && lineCount(code) >= 2) {
      out.push({ id: st.id, lessonId: lesson.id, kind: 'teach', code, explain: String(st.text), title: st.title || '', lang: st.lang || lesson.lang || '' });
    }
  }
  cache.set(lesson, out);
  return out;
}

const isDone = (state, id) => !!(state && state.lessons && state.lessons[id] && state.lessons[id].done);

/** True when this finished lesson of a code course has something to explain. */
export function lessonHasInterview(state, lesson, course) {
  return !!lesson && isDone(state, lesson.id) && interviewCourse(course) && snippetsOf(lesson).length > 0;
}

/**
 * Finished lessons with snippets, newest first: [{ lesson, course }]. `catalog` is { findLesson, courseOf }; lessons
 * of courses that are not loaded yet are left out (they appear once the catalog has them).
 */
export function interviewLessons(state, catalog) {
  const done = Object.entries((state && state.lessons) || {}).filter(([, l]) => l && l.done).sort((a, b) => b[1].done - a[1].done);
  const out = [];
  for (const [id] of done) {
    const lesson = catalog.findLesson(id);
    const course = lesson ? catalog.courseOf(id) : null;
    if (lesson && course && interviewCourse(course) && snippetsOf(lesson).length) out.push({ lesson, course });
  }
  return out;
}

/**
 * Pick a snippet: one never practised if there is one (random among them), else the one practised longest ago.
 * `lessons` is [{ lesson, course }]; returns { snippet, lesson, course } or null.
 */
export function pickSnippet(lessons, sessions = [], rand = Math.random) {
  const all = lessons.flatMap(({ lesson, course }) => snippetsOf(lesson).map((snippet) => ({ snippet, lesson, course })));
  if (!all.length) return null;
  const last = new Map();
  for (const s of sessions) if (s && s.itemId) last.set(s.itemId, Math.max(last.get(s.itemId) || 0, s.t || 0));
  const fresh = all.filter((x) => !last.has(x.snippet.id));
  if (fresh.length) return fresh[Math.min(fresh.length - 1, Math.floor(rand() * fresh.length))];
  return all.reduce((a, b) => (last.get(b.snippet.id) < last.get(a.snippet.id) ? b : a));
}

/** Edge cases worth thinking about, guessed from the code (plain words, never the answer). */
export function edgeIdeas(code) {
  const c = String(code || '');
  const ideas = [];
  if (/\[\s*\]|\blist\b|\barray\b|\[\d|\.length|len\(|\bfor\b|\.map\(|\.forEach\(|\bwhile\b/i.test(c)) ideas.push('an empty list or a list with only one item');
  if (/\/(?![/*])|%|\bdiv\b/.test(c.replace(/\/\/.*$/gm, '').replace(/<\/?\w[^>]*>/g, ''))) ideas.push('a zero where the code divides');
  if (/["'`]/.test(c)) ideas.push('an empty text or text with spaces or capital letters');
  if (/\bif\b|\?|\bswitch\b|\bmatch\b|\bcase\b|\bwhen\b/.test(c)) ideas.push('a value exactly on the border of a condition (for example equal instead of bigger)');
  if (/\bNone\b|\bnull\b|\bundefined\b|\bnil\b|NULL|Option|\?\?/.test(c)) ideas.push('a missing value');
  if (/\bWHERE\b|\bJOIN\b|\bGROUP BY\b/i.test(c)) ideas.push('a table with no matching rows, or a NULL value');
  if (!ideas.length) ideas.push('an unusual input, such as an empty value, a negative number or a very large number');
  return ideas.slice(0, 2);
}

const firstSentences = (text, n = 2) => {
  const plain = String(text || '').replace(/\n{2,}/g, ' ').replace(/\s+/g, ' ').trim();
  const parts = plain.match(/[^.!?]+[.!?]+(\s|$)/g) || [plain];
  return parts.slice(0, n).join('').trim();
};

/**
 * The self-check rubric for a snippet: three points (what it does, why it works, an edge case), built from the item's
 * own explanation (`explain`, or the teach card's text) and the lesson's goals and concept. [{ key, label, ask, look }]
 */
export function buildRubric(snippet, lesson) {
  const goals = ((lesson && lesson.goals) || []).filter(Boolean);
  const concept = lesson && lesson.concept ? `The idea of this lesson: ${lesson.concept}.` : '';
  const what = snippet.kind === 'predict' ? String(snippet.explain || '') : firstSentences(snippet.explain, 3);
  const goalText = goals.length ? `In this lesson you learned to: ${goals.slice(0, 3).map((g) => g.replace(/\.$/, '')).join('; ')}.` : '';
  return [
    { key: 'what', label: 'What it does', ask: 'Did you say what the code does, step by step, and what it shows or returns?', look: what || 'Compare with the lesson: what happens on each line?' },
    { key: 'why', label: 'Why it works', ask: 'Did you name the idea that makes it work, in your own words?', look: [concept, goalText].filter(Boolean).join('\n\n') || 'Name the rule of the language that makes this work.' },
    { key: 'edge', label: 'An edge case', ask: 'Did you name one case where the code could behave differently?', look: `For example: ${edgeIdeas(snippet.code).join(', or ')}.` },
  ];
}

/** Points the learner gave themselves: 0 to 3. */
export const scoreOf = (checks) => (Array.isArray(checks) ? checks.slice(0, 3).filter(Boolean).length : 0);

/** The saved interview data, created when first needed (old saved states have no state.fx). */
export function interviewData(state) {
  state.fx = state.fx || {};
  const d = state.fx.interview && typeof state.fx.interview === 'object' ? state.fx.interview : (state.fx.interview = {});
  if (!Array.isArray(d.sessions)) d.sessions = [];
  if (typeof d.timer !== 'boolean') d.timer = true;
  return d;
}

/** Read without creating anything (for render functions). */
export function readInterview(state) {
  const d = state && state.fx && state.fx.interview;
  return { timer: d && typeof d.timer === 'boolean' ? d.timer : true, sessions: d && Array.isArray(d.sessions) ? d.sessions : [] };
}

/**
 * Save one finished session; keeps the newest MAX_SESSIONS. The learner's text is cut to MAX_TEXT characters.
 * Returns the saved entry.
 */
export function recordSession(state, { t, lessonId, itemId, course, ms, timed, overTime, checks, text }) {
  const d = interviewData(state);
  const entry = {
    t, lessonId, itemId, course: course || undefined,
    ms: Math.max(0, Math.round(ms || 0)),
    timed: !!timed,
    overTime: !!(timed && overTime),
    checks: [0, 1, 2].map((i) => !!(checks && checks[i])),
    score: scoreOf(checks),
    text: String(text || '').slice(0, MAX_TEXT),
  };
  d.sessions.push(entry);
  if (d.sessions.length > MAX_SESSIONS) d.sessions.splice(0, d.sessions.length - MAX_SESSIONS);
  return entry;
}

/** Short facts for the Me card. */
export function interviewSummary(state) {
  const { sessions } = readInterview(state);
  const last = sessions.length ? sessions[sessions.length - 1] : null;
  return { count: sessions.length, last: last ? last.t : null, lessons: new Set(sessions.map((s) => s.lessonId)).size };
}

/** m:ss */
export const clock = (seconds) => { const s = Math.max(0, Math.ceil(seconds)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
