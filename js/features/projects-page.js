/**
 * The project page: #/project/<courseId>/<stepId>. The learner's own program, one step per unit (see
 * docs/PROJECTS_BRIEF.md). Lazy-loaded by js/features/projects.js. Grading is the `write` item grader
 * (js/engine/grade.js) plus the step's `shows` lines (js/features/projects-core.js).
 */
import { h, md, mdInline, plural, formatDate } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { createEditor } from '../lib/editor.js';
import { store, save } from '../store.js';
import { now, log } from '../app.js';
import * as catalog from '../catalog.js';
import { run, runtimeStatus, warmUp } from '../run/runners.js';
import { itemView } from '../ui/items.js';
import { bar, codeBlock, outputPanel, errorHelp, confirmSheet, toast } from '../ui/common.js';
import { featuresOn } from './registry.js';
import { loadProject, hasProject, projectHref } from './projects.js';
import {
  RUN_LANGS, projectSummary, startCode, saveDraft, recordPass, noteTry, previousReference, projectData, gradeStep, stepItem,
} from './projects-core.js';

const FILE = { python: 'project.py', javascript: 'project.js', typescript: 'project.ts', react: 'App.jsx', sql: 'project.sql', web: 'page.html' };

function parseHash() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  return { courseId: (parts[1] || '').replace(/[^a-z0-9-]/g, ''), stepId: (parts[2] || '').replace(/[^a-z0-9-]/g, '') };
}

function failureList(failures) {
  const box = h('div.tests');
  for (const f of failures) {
    if (f.type === 'output') {
      box.append(h('div.diff', h('div', h('b', 'Your program printed'), h('pre', f.got === '' ? '(nothing)' : f.got)),
        h('div', h('b', 'It should print'), h('pre', f.expected))));
    } else if (f.type === 'check') {
      box.append(h('div.test.is-bad', { html: iconSvg('x') }, h('span', h('code.inline-code', f.call), ` should give ${f.expected}, but gave ${f.got === undefined ? 'nothing' : f.got}.`)));
    } else if (f.type !== 'error') box.append(h('div.test.is-bad', { html: iconSvg('x') }, mdInline(f.msg)));
  }
  return box;
}

const emptyPage = (root, title, text) => root.replaceChildren(h('div.page.stack-l',
  h('h1', title), md(text), h('div', h('a.btn.btn--ghost', { href: '#/learn', html: iconSvg('left') }, 'Back to learning'))));

export async function projectPage(root) {
  const state = store.state;
  if (!featuresOn(state)) { emptyPage(root, 'Projects are not available here', 'Projects are switched off during a study.'); return; }
  const { courseId: wanted, stepId } = parseHash();
  const courseId = wanted || state.course;
  if (!hasProject(courseId)) {
    emptyPage(root, 'No project for this course yet', 'Projects are for courses whose code runs in your browser. Pick one of those courses to build your own program, step by step.');
    return;
  }
  root.replaceChildren(h('div.page', h('p.muted', 'Loading your project…')));
  try { await catalog.loadCatalog([courseId]); } catch { /* the course may still be cached */ }
  const project = await loadProject(courseId);
  const course = catalog.getCourse(courseId);
  if (!project) { emptyPage(root, 'This project could not be loaded', 'Check your internet connection and try again.'); return; }
  if (!root.isConnected) return;
  const lang = course ? course.lang : 'python';
  warmUp(lang);
  const sum = projectSummary(state, course, project);
  const entry = sum.list.find((x) => x.step.id === stepId) || sum.next || sum.list[sum.list.length - 1];
  log('fx_projects_opened', { course: courseId, step: entry.step.id, status: entry.status, done: sum.done });

  const rerender = () => { if (root.isConnected) projectPage(root); };
  const go = (id) => { const href = projectHref(courseId, id); if (location.hash === href) rerender(); else location.hash = href; };

  const page = h('div.page.page--wide.stack-l.fx-proj-page', { 'data-accent': course ? course.accent : null });
  page.append(
    h('a.fx-proj-back', { href: '#/learn', html: iconSvg('left') }, h('span', course ? `${course.title} course map` : 'Back to learning')),
    h('header.fx-proj-head',
      h('p.fx-proj-kicker', 'Your own project'),
      h('h1', project.title),
      md(project.premise, 'fx-proj-premise'),
      h('div.fx-proj-progress', bar(sum.total ? sum.done / sum.total : 0), h('span.small.muted', `${sum.done} of ${plural(sum.total, 'step')} done`))),
    h('div.fx-proj-grid',
      h('section.fx-proj-main.stack', { 'aria-label': `Step ${entry.step.index + 1}` }, stepPanel({ state, course, project, entry, lang, rerender, go })),
      h('aside.fx-proj-aside.stack', { 'aria-label': 'Steps of your project' }, stepList({ state, course, project, sum, current: entry.step.id, go }))));
  root.replaceChildren(page);
}

function stepList({ state, course, project, sum, current, go }) {
  const d = projectData(state, project.course) || { done: {} };
  const items = sum.list.map(({ step, status, unit }) => {
    const n = step.index + 1;
    const unitNo = course ? course.units.indexOf(unit) + 1 : n;
    const sub = status === 'done' ? `Done ${d.done[step.id] && d.done[step.id].at ? formatDate(d.done[step.id].at) : ''}`.trim()
      : status === 'ready' ? 'Ready for you' : status === 'waiting' ? 'After the step before' : `Opens after unit ${unitNo}`;
    return h(`li.fx-proj-step.is-${status}${step.id === current ? '.is-current' : ''}`,
      h('button', { type: 'button', 'aria-current': step.id === current ? 'step' : null, onclick: () => go(step.id), html: iconSvg(status === 'done' ? 'check' : status === 'ready' ? 'wrench' : 'lock') },
        h('span', h('b', `${n}. ${step.title}`), h('small', sub))));
  });
  return [h('div.card.stack', h('h2.h3', 'Steps'), h('ol.fx-proj-steps', items))];
}

function stepPanel(ctx) {
  const { course, project, entry } = ctx;
  const { step, status, unit, lessonsLeft } = entry;
  const n = step.index + 1;
  const head = [
    h('p.fx-proj-kicker', `Step ${n} of ${project.steps.length}`),
    h('h2', step.title),
    md(step.goal, 'fx-proj-goal'),
  ];
  if (status === 'locked') {
    const unitNo = course && unit ? course.units.indexOf(unit) + 1 : null;
    return [h('div.card.stack', ...head,
      h('div.callout', h('b', 'Not open yet. '), unitNo
        ? `This step opens when you finish unit ${unitNo}, ${unit.title}${lessonsLeft ? ` (${plural(lessonsLeft, 'lesson')} left)` : ''}. It uses what that unit teaches.`
        : 'This step opens when you finish the lessons of its unit.'),
      h('div', h('a.btn.btn--ghost.btn--sm', { href: '#/learn' }, 'Go to the lessons')))];
  }
  if (status === 'waiting') {
    return [h('div.card.stack', ...head,
      h('div.callout', h('b', 'One step at a time. '), 'Each step builds on your program from the step before. Finish that step first.'),
      h('div', h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => ctx.go(project.steps[step.index - 1].id) }, 'Go to the step before')))];
  }
  if (status === 'done') return donePanel(ctx, head);
  return workPanel(ctx, head);
}

function donePanel({ state, project, entry, lang, go }, head) {
  const { step } = entry;
  const d = projectData(state, project.course);
  const info = d.done[step.id] || {};
  const parts = [h('div.card.stack', ...head,
    h('div.fx-proj-done', { html: iconSvg('check') }, h('span', `You finished this step${info.at ? ` on ${formatDate(info.at)}` : ''}${info.tries ? `, after ${plural(info.tries, 'check')}` : ''}.`)),
    h('details.fx-proj-task', h('summary', 'The task'), md(step.prompt)))];
  if (d.codeStep === step.id && d.code) {
    parts.push(h('div.card.stack', h('h3', 'Your program so far'), md('This is your own code from the last step you finished. The next step starts from it.', 'small.muted'), codeBlock(d.code, lang === 'web' ? 'web' : lang)));
  }
  const next = project.steps[step.index + 1];
  if (next) parts.push(h('div', h('button.btn.btn--ghost', { type: 'button', onclick: () => go(next.id) }, `Next: ${next.title}`)));
  return parts;
}

function workPanel(ctx, head) {
  const { state, project, entry, lang, rerender } = ctx;
  const { step } = entry;
  const begin = startCode(state, project, step);
  const startedFrom = begin;
  const out = h('div.stack', { 'aria-live': 'polite' });
  const status = h('span.small.muted', { 'aria-live': 'polite' });
  const hintBox = h('div.stack.fx-proj-hints');
  // Tries and hints on this step so far (kept across visits until the step is passed).
  const saved = (projectData(state, project.course) || {}).work;
  const before = saved && saved.step === step.id ? saved : { tries: 0, hints: 0 };
  let hintsShown = 0;
  let failedTries = before.tries;
  const showHint = (n) => hintBox.append(h('div.fx-proj-hint', { html: iconSvg('bulb') }, h('div', h('b', `Hint ${n}`), md((step.hints || [])[n - 1] || ''))));
  while (hintsShown < Math.min(before.hints, (step.hints || []).length)) showHint(++hintsShown);
  let saveTimer = null;
  const keep = (code) => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { saveDraft(state, project, step, code); save(); }, 400);
  };

  // SQL and HTML steps use the normal write item view (its result checks); the other languages use the editor here,
  // so the step's `shows` lines can be checked too.
  const useItemView = !RUN_LANGS.includes(lang);
  let editor;
  let view = null;
  if (useItemView) {
    const item = { ...stepItem(step, lang, project), starter: begin };
    view = itemView(item, { onChange: () => keep(view ? view.answerText().replace(/^Their code:\n/, '') : ''), course: ctx.course || {} });
    const ta = view.el.querySelector('textarea');
    editor = { el: view.el, getValue: () => (ta ? ta.value : ''), setValue: (v) => { if (ta) { ta.value = v; ta.dispatchEvent(new Event('input', { bubbles: true })); } } };
  } else {
    editor = createEditor({ value: begin, lang, label: `Your project code, step ${step.index + 1}`, onChange: (v) => keep(v) });
  }

  const waiting = () => (runtimeStatus(lang) === 'ready' ? 'Running…' : lang === 'python' ? 'Getting Python ready. The first time takes a few seconds…' : 'Getting ready…');
  const runOpts = () => (lang === 'react' ? { actions: step.actions, show: step.show } : { checks: (step.checks || []).map((c) => c.call) });

  function showRun(res) {
    out.replaceChildren();
    if (res.unavailable) { out.append(h('div.callout.callout--warn', res.why || (res.err && res.err.text) || 'This code cannot run here.')); return; }
    if (res.err) out.append(outputPanel(`${res.out || ''}${res.err.text || res.err.name}`, { error: true }), errorHelp(lang, res.err) || '');
    else out.append(outputPanel(String(res.out || '').replace(/\n$/, ''), lang === 'react' ? { label: 'The page shows' } : {}));
  }

  const runBtn = h('button.btn.btn--ghost.btn--sm', { type: 'button', html: iconSvg('play') }, 'Run');
  const checkBtn = h('button.btn.btn--primary.btn--sm', { type: 'button', html: iconSvg('check') }, 'Check');
  const hintBtn = h('button.btn.btn--quiet.btn--sm', { type: 'button', html: iconSvg('bulb'), disabled: true, title: 'Hints open after your first check' }, 'Hint');
  const resetBtn = h('button.btn.btn--quiet.btn--sm', { type: 'button', html: iconSvg('reset') }, step.index ? 'Start from the example' : 'Start again');
  if (hintsShown >= (step.hints || []).length && hintsShown > 0) hintBtn.textContent = 'No more hints';
  else if (failedTries > 0) { hintBtn.disabled = false; hintBtn.title = ''; }

  runBtn.addEventListener('click', async () => {
    runBtn.disabled = true;
    status.textContent = waiting();
    const res = await run(lang, editor.getValue(), lang === 'react' ? { actions: step.actions, show: step.show } : {});
    runBtn.disabled = false;
    status.textContent = '';
    showRun(res);
    log('fx_projects_run', { course: project.course, step: step.id, error: res.err ? String(res.err.name || 'error') : null });
  });

  checkBtn.addEventListener('click', async () => {
    const code = editor.getValue();
    checkBtn.disabled = true;
    runBtn.disabled = true;
    status.textContent = waiting();
    let passed = false;
    let failures = [];
    let why = '';
    if (view) {
      const r = await view.check();
      passed = !!r.correct;
      if (!passed) out.replaceChildren(r.detail || h('div.callout.callout--warn', r.why || 'Not yet. Read the task again.'));
    } else {
      const res = await run(lang, code, runOpts());
      if (res.unavailable) { showRun(res); checkBtn.disabled = false; runBtn.disabled = false; status.textContent = ''; return; }
      showRun(res);
      const g = gradeStep(step, code, res, lang, project);
      passed = g.passed;
      failures = g.failures;
      if (res.err) why = `Your program stopped with ${/^[AEIOU]/.test(res.err.name || '') ? 'an' : 'a'} \`${res.err.name}\`${res.err.line ? ` on line ${res.err.line}` : ''}. Read the message above, then look at that line.`;
    }
    status.textContent = '';
    // A check of the untouched starting code is not a real attempt: it does not count and does not open hints.
    const real = code.trim() !== String(startedFrom).trim();
    const work = real ? noteTry(state, project, step, 'try') : (projectData(state, project.course, true).work || { tries: 0, hints: 0 });
    log('fx_projects_check', { course: project.course, step: step.id, passed, attempt: work.step === step.id ? work.tries : 0, counted: real });
    if (passed) {
      const at = now();
      recordPass(state, project, step, code, { at, tries: Math.max(1, work.step === step.id ? work.tries : 1), hints: work.step === step.id ? work.hints : 0 });
      const d = projectData(state, project.course, true);
      d.work = null;
      save();
      log('fx_projects_step_done', { course: project.course, step: step.id, tries: d.done[step.id].tries, hints: d.done[step.id].hints });
      const finished = project.steps.every((s) => d.done[s.id]);
      if (finished) log('fx_projects_finished', { course: project.course, steps: project.steps.length });
      toast(finished ? 'Your project is finished. Well done!' : 'Step done. Your project grew.', 'check');
      out.append(h('div.fx-proj-success', { role: 'status' },
        h('span', { 'aria-hidden': 'true', html: iconSvg('trophy') }),
        h('div.grow', h('b', finished ? 'You finished your project.' : 'Your program does it all.'),
          h('p', finished ? 'Every step works. It is in your portfolio on the Me page.' : 'Your code is saved. The next step starts from it.')),
        h('button.btn.btn--primary.btn--sm', { type: 'button', onclick: rerender }, 'Continue')));
      runBtn.disabled = true;
      resetBtn.disabled = true;
      if (editor.el.querySelector('textarea')) editor.el.querySelector('textarea').readOnly = true;
      return;
    }
    checkBtn.disabled = false;
    runBtn.disabled = false;
    if (failures.length) out.append(failureList(failures));
    out.append(h('div.callout', h('b', 'Not yet. '), why || 'Your program runs, but something is still missing. The list above shows what.'));
    if (real) failedTries++;
    if (failedTries > 0 && hintsShown < (step.hints || []).length) { hintBtn.disabled = false; hintBtn.title = ''; }
  });

  hintBtn.addEventListener('click', () => {
    const hints = step.hints || [];
    if (hintsShown >= hints.length) return;
    showHint(++hintsShown);
    noteTry(state, project, step, 'hint');
    save();
    log('fx_projects_hint', { course: project.course, step: step.id, n: hintsShown });
    if (hintsShown >= hints.length) { hintBtn.disabled = true; hintBtn.textContent = 'No more hints'; }
  });

  resetBtn.addEventListener('click', async () => {
    const ok = await confirmSheet({
      title: step.index ? 'Start from the example?' : 'Start again?',
      text: step.index
        ? `Your code in the editor is replaced by the example program from the end of step ${step.index}. You can then add this step to it. Your finished steps stay finished.`
        : 'Your code in the editor is replaced by the empty start of the project.',
      yes: step.index ? 'Use the example' : 'Start again',
    });
    if (!ok) return;
    const code = previousReference(project, step.index);
    editor.setValue(code);
    saveDraft(state, project, step, code);
    save();
    out.replaceChildren();
    log('fx_projects_reset', { course: project.course, step: step.id });
  });

  const fromOwn = begin !== previousReference(project, step.index);
  return [
    h('div.card.stack', ...head, md(step.prompt, 'fx-proj-prompt')),
    h('div.stack.fx-proj-work',
      h('div.fx-proj-file', h('span', FILE[lang] || 'project'), h('span.small.muted', fromOwn ? 'Your own code' : step.index ? 'Starts from the example of the step before' : 'A fresh start')),
      view ? view.el : editor.el,
      h('div.run-row', view ? null : runBtn, checkBtn, hintBtn, resetBtn, status),
      out,
      hintBox,
      md('Run shows what your program prints. Check runs it with the tests for this step. Hints open after your first check. Your code is saved on this device as you type.', 'tiny.muted')),
  ];
}
