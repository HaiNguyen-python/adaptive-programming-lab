/**
 * What the chatbot tutor knows about the learner: a short profile built from the learner's progress, so Nova can
 * adapt (personalise) its replies. Names are never included. Also holds what the current screen adds (for example
 * the code and error in the Playground).
 *
 * Added for personalising: the goal the learner chose, the verdict on how well their confidence matches their results
 * (js/insights.js), how many ideas are about to fade, and the notes in Nova's notebook (js/engine/nova-notes.js; none
 * when the learner switched the notebook off). All short and non-identifying.
 */
import { strength, isDue } from './engine/mastery.js';
import { streak, levelInfo } from './engine/rewards.js';
import { GOAL_OPTIONS } from './engine/recommend.js';
import { computeInsights } from './insights.js';
import { notesForTutor } from './engine/nova-notes.js';

let screen = { screen: 'learn' };
/** Screens call this to tell the tutor what the learner is looking at. */
export function setScreenContext(ctx) { screen = { ...ctx }; focus = null; }
/** The lesson the learner looked at on this screen (set by the lesson sheet). Never sent to the tutor; it only picks what a shortcut opens. */
let focus = null;
export function setLessonFocus(lessonId) { focus = lessonId || null; }
export const lessonFocus = () => focus;
export const screenContext = () => ({ ...screen });

/** The profile sent with each tutor message. `catalog` is { courses, findLesson }; `now` in milliseconds. */
export function tutorProfile(state, catalog, now) {
  const course = catalog.courses().find((c) => c.id === state.course) || catalog.courses()[0];
  const done = Object.entries(state.lessons || {}).filter(([, l]) => l && l.done).sort((a, b) => b[1].done - a[1].done);
  const title = (id) => { const l = catalog.findLesson(id); return l ? l.title : id; };
  const next = course ? course.lessons.find((l) => !(state.lessons[l.id] && state.lessons[l.id].done)) : null;
  const learned = Object.entries(state.concepts || {}).filter(([, c]) => c && c.stage >= 1);
  const weak = learned
    .map(([id, c]) => ({ id, s: strength(c, now), due: isDue(c, now), misses: (c.checks || []).filter((x) => !x.ok).length }))
    .sort((a, b) => a.s - b.s)
    .slice(0, 4)
    .filter((x) => x.s < 0.8 || x.misses > 0)
    .map((x) => ({ lesson: title(x.id), remembered: `${Math.round(x.s * 100)}%`, missedChecks: x.misses }));
  const helps = (state.counters && state.counters.helps) || {};
  // The numbers come from the same code as the Me page; a catalogue without units (a test) just leaves them out.
  let ins = null;
  try { ins = computeInsights({ state, courses: catalog.courses(), now }); } catch { /* optional */ }
  const goal = GOAL_OPTIONS.find((g) => g.id === state.goal);
  const notes = notesForTutor(state);
  return {
    course: course ? { title: course.title, language: course.lang } : null,
    level: levelInfo(state.xp || 0).level,
    streakDays: streak(state, now).count,
    lessonsDone: done.length,
    recentLessons: done.slice(0, 6).map(([id]) => title(id)),
    nextLesson: next ? { title: next.title, goals: next.goals } : null,
    ideasToRevisit: weak,
    goal: goal ? goal.label : null,
    confidenceVerdict: ins ? ins.calibration.verdict : null,
    ideasAboutToFade: ins ? ins.atRisk.length : null,
    notes,
    helpUsedSoFar: { hints: helps.hint || 0, explainHints: helps.explain || 0, workedExamples: helps.worked || 0 },
    screen: screenContext(),
  };
}
