// Growth feature: your own project per course. See docs/GROWTH_BRIEF.md and docs/PROJECTS_BRIEF.md.
// In each course with a browser runtime the learner builds one program of their own that grows one step per unit.
// A step opens when the unit's lessons are finished, starts from the learner's own code of the step before, and is
// checked like a `write` item. This module only adds light cards; the project page is lazy-loaded.
import { register, registerPage } from './registry.js';
import { h, plural } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { bar } from '../ui/common.js';
import { PROJECTS } from '../../content/projects/index.js';
import { normalizeProject, projectSummary } from './projects-core.js';

const cache = new Map();   // courseId -> normalized project (or null when it failed to load)
const loading = new Map(); // courseId -> Promise

export const hasProject = (courseId) => !!PROJECTS[courseId];
export const cachedProject = (courseId) => cache.get(courseId) || null;

/** Load a course's project file once. Resolves to the normalized project, or null when there is none. */
export function loadProject(courseId) {
  if (!hasProject(courseId)) return Promise.resolve(null);
  if (cache.has(courseId)) return Promise.resolve(cache.get(courseId));
  if (!loading.has(courseId)) {
    loading.set(courseId, PROJECTS[courseId]()
      .then((m) => { const p = normalizeProject(m.default); cache.set(courseId, p); return p; })
      .catch((e) => { console.error(`Could not load the ${courseId} project`, e); cache.set(courseId, null); return null; }));
  }
  return loading.get(courseId);
}

export const projectHref = (courseId, stepId) => `#/project/${courseId}${stepId ? `/${stepId}` : ''}`;

/**
 * Render with the project when it is loaded; otherwise return an empty placeholder that is filled in once the
 * project file arrives (the hooks are synchronous, the content is loaded on demand).
 */
function withProject(courseId, build) {
  const p = cachedProject(courseId);
  if (p) return build(p);
  if (cache.has(courseId)) return null;
  const holder = h('div.fx-proj-holder');
  loadProject(courseId).then((proj) => {
    if (!proj || !holder.isConnected) { holder.remove(); return; }
    const el = build(proj);
    if (el) holder.replaceWith(el); else holder.remove();
  });
  return holder;
}

const STATUS_TEXT = {
  done: 'Done',
  ready: 'Ready for you',
  waiting: 'Opens after the step before',
  locked: 'Locked',
};

function unitCard(state, course, unit, project) {
  const sum = projectSummary(state, course, project);
  const entry = sum.list.find((x) => x.step.unitId === unit.id);
  if (!entry) return null;
  const { step, status, lessonsLeft } = entry;
  const n = step.index + 1;
  let text;
  if (status === 'done') text = 'You added this to your project.';
  else if (status === 'ready') text = step.goal;
  else if (status === 'waiting') text = 'Finish the project step before this one first.';
  else text = lessonsLeft ? `Finish the ${plural(lessonsLeft, 'lesson')} left in this unit to open it.` : 'Finish the lessons of this unit to open it.';
  const icon = status === 'done' ? 'check' : status === 'ready' ? 'wrench' : 'lock';
  const open = status === 'ready' || status === 'done';
  return h(`div.fx-proj-card.is-${status}`,
    h('span.fx-proj-icon', { 'aria-hidden': 'true', html: iconSvg(icon) }),
    h('div.grow',
      h('p.fx-proj-kicker', `Your project, step ${n} of ${project.steps.length}`, h('span.sr', `. ${STATUS_TEXT[status]}.`)),
      h('h3.fx-proj-title', step.title),
      h('p.fx-proj-text', text)),
    open ? h('a.btn.btn--sm', { href: projectHref(course.id, step.id), class: status === 'ready' ? 'btn--primary' : 'btn--ghost', 'aria-label': `${status === 'ready' ? (project.guided ? 'Start' : 'Build') : 'See'} project step ${n}: ${step.title}` }, status === 'ready' ? (project.guided ? 'Start' : 'Build it') : 'See it') : null);
}

register('unitExtras', ({ state, course, unit }) => {
  if (!course || !hasProject(course.id)) return null;
  return withProject(course.id, (p) => unitCard(state, course, unit, p));
});

function sideCard(state, course, project) {
  const sum = projectSummary(state, course, project);
  const next = sum.next;
  let line;
  if (sum.finished) line = 'You finished your project. Well done!';
  else if (next.status === 'ready') line = `Next: ${next.step.title}. It is ready for you.`;
  else if (next.status === 'locked') line = `Step ${next.step.index + 1} opens when you finish unit ${course.units.findIndex((u) => u.id === next.step.unitId) + 1}.`;
  else line = `Next: ${next.step.title}.`;
  return h('div.side-card.fx-proj-side',
    h('div.side-row', h('span', 'Your project'), h('b', `${sum.done}/${sum.total}`)),
    h('p.fx-proj-side-title', project.title),
    bar(sum.total ? sum.done / sum.total : 0),
    h('p', line),
    h('a.side-link', { href: projectHref(course.id, next && next.status === 'ready' ? next.step.id : null) }, sum.done ? 'Open your project' : 'See your project'));
}

register('sideCards', ({ state, course }) => {
  if (!course || !hasProject(course.id)) return null;
  return withProject(course.id, (p) => sideCard(state, course, p));
});

// "Today's plan": only when a project step really is open (the unit is finished and the step is not done yet).
register('todayItems', ({ state, course }) => {
  if (!course || !hasProject(course.id)) return null;
  const p = cachedProject(course.id);
  if (!p) { loadProject(course.id); return null; }
  const next = projectSummary(state, course, p).next;
  if (!next || next.status !== 'ready') return null;
  return { icon: 'wrench', title: 'Grow your project', sub: next.step.title, go: () => { location.hash = projectHref(course.id, next.step.id); } };
});

registerPage('project', (el) => import('./projects-page.js').then((m) => m.projectPage(el)));
