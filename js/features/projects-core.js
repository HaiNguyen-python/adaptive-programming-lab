/**
 * Projects: pure logic shared by the app (js/features/projects.js), the verifier (tools/verify-projects.mjs) and the
 * tests. No DOM, no storage access beyond the state object that is passed in. Format: docs/PROJECTS_BRIEF.md.
 */
import { gradeWriteRun, normOut } from '../engine/grade.js';

/** Courses whose language runs in the browser, so a project can be run and checked there. */
export const BROWSER_COURSES = ['python', 'javascript', 'typescript', 'sql', 'web', 'react', 'ai', 'dsa', 'fullstack', 'dataeng', 'security', 'swe', 'gamedev'];
/** Languages graded from a program run ({ out, err, results }); `shows` works for these. */
export const RUN_LANGS = ['python', 'javascript', 'typescript', 'react'];

/** Code fields may be written as an array of lines. */
export const joinCode = (v) => (Array.isArray(v) ? v.join('\n') : String(v ?? ''));

/** A project file as the app uses it: code fields joined, each step knows its index. */
export function normalizeProject(raw) {
  const p = { ...raw, starter: joinCode(raw.starter || ''), steps: [] };
  (raw.steps || []).forEach((s, i) => {
    p.steps.push({ ...s, index: i, reference: joinCode(s.reference), expectOutput: s.expectOutput === undefined ? undefined : joinCode(s.expectOutput) });
  });
  return p;
}

/** The program a step starts from in the example track: the previous step's reference (or the project starter). */
export const previousReference = (project, index) => (index <= 0 ? project.starter : project.steps[index - 1].reference);

/** A `write` item made from a step, so the normal grader (js/engine/grade.js) can check it. */
export function stepItem(step, lang, project) {
  return {
    kind: 'write', id: `project:${step.id}`, lang,
    prompt: step.prompt,
    starter: previousReference(project, step.index),
    solution: step.reference,
    expectOutput: step.expectOutput,
    checks: step.checks || [],
    mustUse: step.mustUse || [],
    mustNotUse: step.mustNotUse || [],
    hints: step.hints || [],
    actions: step.actions, show: step.show, verify: step.verify, ordered: step.ordered,
  };
}

/** Lines of the output that `shows` asks for and that are missing. Returns failures like gradeWriteRun's. */
export function showsFailures(step, out) {
  const text = normOut(out);
  const lines = text.split('\n');
  const failures = [];
  for (const rule of step.shows || []) {
    if (typeof rule === 'string') {
      if (!lines.includes(normOut(rule))) failures.push({ type: 'shows', line: rule, msg: `Your program should print this line: \`${rule}\`` });
    } else if (!new RegExp(rule.re, rule.flags || 'm').test(text)) failures.push({ type: 'shows', msg: rule.msg });
  }
  return failures;
}

/**
 * Grade a learner's program for a step from a run result ({ out, err, results }), exactly like a `write` item
 * (expected output, checks, mustUse / mustNotUse), plus the step's `shows` lines.
 */
export function gradeStep(step, source, run, lang = 'python', project = null) {
  const item = stepItem(step, lang, project || { starter: '', steps: [step] });
  const g = gradeWriteRun(item, source, run);
  if (run.err) return g;
  const failures = [...g.failures, ...showsFailures(step, run.out)];
  return { passed: failures.length === 0, failures };
}

// ---------------------------------------------------------------- saved progress (state.fx.projects)

const MAX_CODE = 12000;
const MAX_HISTORY = 50;
const clip = (code) => String(code || '').slice(0, MAX_CODE);

/** The saved project of a course. With create, makes state.fx.projects[courseId] when missing. */
export function projectData(state, courseId, create = false) {
  if (!state) return null;
  if (!create) return (state.fx && state.fx.projects && state.fx.projects[courseId]) || null;
  state.fx = state.fx || {};
  state.fx.projects = state.fx.projects || {};
  const all = state.fx.projects;
  if (!all[courseId] || typeof all[courseId] !== 'object') all[courseId] = { done: {}, code: null, draft: null, history: [] };
  const d = all[courseId];
  d.done = d.done && typeof d.done === 'object' ? d.done : {};
  d.history = Array.isArray(d.history) ? d.history : [];
  return d;
}

const lessonDone = (state, id) => !!(state && state.lessons && state.lessons[id] && state.lessons[id].done);

/**
 * Status of every step: 'done', 'ready' (unit finished and the step before is done), 'waiting' (unit finished but
 * an earlier step is not done yet) or 'locked' (the unit's lessons are not all finished). Without the loaded course
 * the unit check cannot be made, so only finished steps are known and the rest count as locked.
 */
export function stepStatuses(state, course, project) {
  const d = projectData(state, project.course) || { done: {} };
  let prevDone = true;
  return project.steps.map((step) => {
    const unit = course && course.units ? course.units.find((u) => u.id === step.unitId) : null;
    const unitDone = !!unit && unit.lessons.length > 0 && unit.lessons.every((l) => lessonDone(state, l.id));
    let status;
    if (d.done[step.id]) status = 'done';
    else if (!unitDone) status = 'locked';
    else status = prevDone ? 'ready' : 'waiting';
    prevDone = status === 'done';
    return { step, status, unit, lessonsLeft: unit ? unit.lessons.filter((l) => !lessonDone(state, l.id)).length : null };
  });
}

/** Summary for cards: steps done, the total, and the first step that is not done (with its status). */
export function projectSummary(state, course, project) {
  const list = stepStatuses(state, course, project);
  const done = list.filter((x) => x.status === 'done').length;
  const next = list.find((x) => x.status !== 'done') || null;
  return { done, total: list.length, next, list, finished: done === list.length && list.length > 0 };
}

/**
 * The code a step starts with: the learner's draft for this step, else the learner's own code from the last
 * finished step, else the example program from the end of the previous step (or the project starter).
 */
export function startCode(state, project, step) {
  const d = projectData(state, project.course);
  if (d && d.draft && d.draft.step === step.id && typeof d.draft.code === 'string') return d.draft.code;
  if (step.index > 0 && d && typeof d.code === 'string' && d.codeStep === project.steps[step.index - 1].id) return d.code;
  return previousReference(project, step.index);
}

/** Keep the learner's work in progress for a step. */
export function saveDraft(state, project, step, code) {
  const d = projectData(state, project.course, true);
  d.draft = { step: step.id, code: clip(code) };
  return d;
}

/** A passed step: keep the learner's code as the start of the next step and add the step to the history. */
export function recordPass(state, project, step, code, { at, tries = 1, hints = 0 } = {}) {
  const d = projectData(state, project.course, true);
  if (d.done[step.id]) return d;
  d.done[step.id] = { at, tries, hints };
  d.code = clip(code);
  d.codeStep = step.id;
  if (d.draft && d.draft.step === step.id) d.draft = null;
  d.history.push({ step: step.id, at, tries, hints, lines: String(code || '').split('\n').filter((l) => l.trim()).length });
  if (d.history.length > MAX_HISTORY) d.history = d.history.slice(-MAX_HISTORY);
  return d;
}

/** Count tries and hints on the step in progress (kept until the step is passed). */
export function noteTry(state, project, step, kind) {
  const d = projectData(state, project.course, true);
  if (!d.work || d.work.step !== step.id) d.work = { step: step.id, tries: 0, hints: 0 };
  if (kind === 'try') d.work.tries++;
  if (kind === 'hint') d.work.hints++;
  return d.work;
}

/** Finished steps of every course in the saved state: { courseId: count }. Works without any content loaded. */
export function doneCounts(state) {
  const out = {};
  const all = (state && state.fx && state.fx.projects) || {};
  for (const [id, d] of Object.entries(all)) {
    const n = d && d.done ? Object.keys(d.done).length : 0;
    if (n) out[id] = n;
  }
  return out;
}
