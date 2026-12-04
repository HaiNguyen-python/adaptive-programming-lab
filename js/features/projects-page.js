/**
 * The project page: #/project/<courseId>/<stepId>. The learner's own program, one step per unit (see
 * docs/PROJECTS_BRIEF.md). Lazy-loaded by js/features/projects.js. Grading is the `write` item grader
 * (js/engine/grade.js) plus the step's `shows` lines (js/features/projects-core.js). Guided projects (courses without
 * a runner in the browser) show the program after the step and ask its items with the normal item views instead.
 */
import { h, md, mdInline, plural, formatDate } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { createEditor } from '../lib/editor.js';
import { highlightLines } from '../lib/highlight.js';
import { store, save } from '../store.js';
import { now, log, rng } from '../app.js';
import * as catalog from '../catalog.js';
import { run, runtimeStatus, warmUp } from '../run/runners.js';
import { itemView } from '../ui/items.js';
import { defaultWhy } from '../ui/player.js';
import { bar, codeBlock, outputPanel, errorHelp, confirmSheet, toast } from '../ui/common.js';
import { featuresOn } from './registry.js';
import { loadProject, hasProject, projectHref } from './projects.js';
import {
  RUN_LANGS, projectSummary, startCode, saveDraft, recordPass, noteTry, previousReference, projectData, gradeStep, stepItem,
  programLang, newLines, guidedWork, recordGuidedAnswer, noteGuidedHint,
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
    } else if (f.type === 'check' && f.msg) {
      box.append(h('div.test.is-bad', { html: iconSvg('x') }, md(f.msg, 'grow')));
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
    emptyPage(root, 'No project for this course yet', 'This course does not have a project yet. Pick another course to build your own program, step by step.');
    return;
  }
  root.replaceChildren(h('div.page', h('p.muted', 'Loading your project…')));
  try { await catalog.loadCatalog([courseId]); } catch { /* the course may still be cached */ }
  const project = await loadProject(courseId);
  const course = catalog.getCourse(courseId);
  if (!project) { emptyPage(root, 'This project could not be loaded', 'Check your internet connection and try again.'); return; }
  if (!root.isConnected) return;
  const lang = course ? course.lang : 'python';
  if (!project.guided) warmUp(lang);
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
  if (project.guided) return status === 'done' ? guidedDonePanel(ctx, head) : guidedPanel(ctx, head);
  if (status === 'done') return donePanel(ctx, head);
  return workPanel(ctx, head);
}

// ---------------------------------------------------------------- guided steps (courses without a runner)

/** The whole program after a step, read-only, with the lines this step adds marked (and scrolled into view). */
function programView(project, step) {
  const lang = programLang(project.course);
  // The first version of a program is all new: nothing to mark then.
  const before = previousReference(project, step.index);
  const fresh = new Set(String(before).trim() ? newLines(before, step.program) : []);
  const html = highlightLines(step.program, lang);
  const rows = html.map((line, i) => h(`span.fx-proj-line${fresh.has(i) ? '.is-new' : ''}`,
    fresh.has(i) ? h('span.sr', 'New: ') : null, h('span', { html: line || ' ' })));
  const pre = h('pre.code.fx-proj-program', { tabindex: '0', 'aria-label': `Your program after step ${step.index + 1}${fresh.size ? `, ${plural(fresh.size, 'new line')} marked` : ''}` }, h('code', rows));
  const first = [...fresh][0];
  if (first !== undefined && first > 4) {
    // Show the first new line near the top of the box once the page is drawn.
    setTimeout(() => { const el = rows[first]; if (el && pre.isConnected) pre.scrollTop = Math.max(0, el.offsetTop - pre.offsetTop - 48); }, 0);
  }
  return h('div.fx-proj-program-wrap', pre);
}

function programCard(project, step, title, note) {
  const marked = !!String(previousReference(project, step.index)).trim();
  return h('div.card.stack',
    h('div.fx-proj-file', h('span', h('b', title)), h('span.small.muted', note)),
    programView(project, step),
    marked ? h('p.tiny.muted.fx-proj-legend', h('span.fx-proj-legend-mark', { 'aria-hidden': 'true' }), 'New in this step') : null);
}

const FEEDBACK_ICON = { ok: 'check', bad: 'x', info: 'info' };
const feedbackBox = (kind, title, ...body) => h(`div.feedback.fx-proj-fb.is-${kind}`, { role: 'status' },
  h('div.feedback-title', { html: iconSvg(FEEDBACK_ICON[kind]) }, h('span', title)), h('div.stack', body));

/** One item of a guided step, graded by the normal item view (js/ui/items.js). Retries are always allowed. */
function guidedQuestion(ctx, item, k, total, onSolved) {
  const { state, project, entry } = ctx;
  const { step } = entry;
  let view = null;
  let busy = false;
  let solved = false;
  let fails = 0;
  let hintsShown = 0;
  const hints = item.hints || [];
  const fb = h('div', { 'aria-live': 'polite' });
  const hintBox = h('div.stack');
  const checkBtn = h('button.btn.btn--primary.btn--sm', { type: 'button', html: iconSvg('check'), disabled: true }, 'Check');
  const hintBtn = hints.length ? h('button.btn.btn--quiet.btn--sm', { type: 'button', html: iconSvg('bulb'), disabled: true, title: 'Hints open after your first try' }, 'Hint') : null;
  const card = h('section.card.stack.fx-proj-q', { 'aria-label': `Question ${k + 1} of ${total}` });

  async function doCheck() {
    if (busy || solved || !view || !view.ready()) return;
    busy = true;
    checkBtn.disabled = true;
    let res;
    try { res = await view.check(); } catch { res = { correct: false, unavailable: true }; }
    busy = false;
    if (res.unavailable) {
      fb.replaceChildren(feedbackBox('info', 'This could not be checked', md(res.why || 'Please try again.')));
      checkBtn.disabled = !view.ready();
      return;
    }
    const r = recordGuidedAnswer(state, project, step, item.id, !!res.correct, { at: now() });
    save();
    log('fx_projects_item', { course: project.course, step: step.id, item: item.id, kind: item.kind, correct: !!res.correct, attempt: fails + 1 });
    if (res.correct) {
      solved = true;
      view.finish(true);
      card.classList.add('is-solved');
      checkBtn.remove();
      if (hintBtn) hintBtn.remove();
      fb.replaceChildren(feedbackBox('ok', fails ? 'You got there!' : 'Correct!', md(item.explain)));
      onSolved(r);
      return;
    }
    fails++;
    view.retry(res);
    fb.replaceChildren(feedbackBox('bad', 'Not yet', md(res.why || defaultWhy(item, res)), res.detail || null, md('Take another look at the new lines of your program, then try again.', 'small')));
    if (hintBtn && hintsShown < hints.length) { hintBtn.disabled = false; hintBtn.title = ''; }
    checkBtn.disabled = !view.ready();
  }

  view = itemView(item, { rng, course: ctx.course || {}, onChange: () => { if (view && !solved) checkBtn.disabled = busy || !view.ready(); }, onSubmit: () => doCheck() });
  checkBtn.addEventListener('click', doCheck);
  if (hintBtn) {
    hintBtn.addEventListener('click', () => {
      if (hintsShown >= hints.length) return;
      hintsShown++;
      hintBox.append(h('div.fx-proj-hint', { html: iconSvg('bulb') }, h('div', h('b', `Hint ${hintsShown}`), md(hints[hintsShown - 1]))));
      noteGuidedHint(state, project, step);
      save();
      log('fx_projects_hint', { course: project.course, step: step.id, item: item.id, n: hintsShown });
      if (hintsShown >= hints.length) { hintBtn.disabled = true; hintBtn.textContent = 'No more hints'; }
    });
  }
  card.append(
    h('p.fx-proj-kicker', `Question ${k + 1} of ${total}`),
    md(item.prompt, 'prompt'),
    view.el,
    h('div.run-row', checkBtn, hintBtn),
    hintBox,
    fb);
  return card;
}

/** A question answered before: shown answered, with the answer and the explanation. */
function solvedQuestion(item, k, total) {
  const view = itemView(item, { rng, course: {}, onChange: () => {}, onSubmit: () => {} });
  const sol = view.solution ? view.solution() : null;
  return h('section.card.stack.fx-proj-q.is-solved', { 'aria-label': `Question ${k + 1} of ${total}, answered` },
    h('p.fx-proj-kicker', `Question ${k + 1} of ${total}`, h('span.fx-proj-q-done', { html: iconSvg('check') }, 'Answered')),
    md(item.prompt, 'prompt'),
    sol ? h('div.stack', h('div.small.muted', item.kind === 'spot' ? 'The fixed line:' : 'The answer:'), sol) : null,
    md(item.explain, 'small'));
}

function guidedPanel(ctx, head) {
  const { state, project, entry, rerender } = ctx;
  const { step } = entry;
  const items = step.items || [];
  const work = guidedWork(state, project, step);
  const done = new Set(work.solved);
  const count = h('span.small.muted', { 'aria-live': 'polite' });
  let solvedNow = done.size;
  const paintCount = () => { count.textContent = `${solvedNow} of ${plural(items.length, 'question')} answered`; };
  paintCount();
  const end = h('div', { 'aria-live': 'polite' });
  const onSolved = (r) => {
    solvedNow = r.work.solved.length;
    paintCount();
    if (!r.fresh) return;
    const d = projectData(state, project.course, true);
    log('fx_projects_step_done', { course: project.course, step: step.id, tries: d.done[step.id].tries, hints: d.done[step.id].hints, guided: true });
    const finished = project.steps.every((s) => d.done[s.id]);
    if (finished) log('fx_projects_finished', { course: project.course, steps: project.steps.length });
    toast(finished ? 'Your project is finished. Well done!' : 'Step done. Your project grew.', 'check');
    end.replaceChildren(h('div.fx-proj-success', { role: 'status' },
      h('span', { 'aria-hidden': 'true', html: iconSvg('trophy') }),
      h('div.grow', h('b', finished ? 'You finished your project.' : 'You understand every new line.'),
        h('p', finished ? 'Every step is done. It is in your portfolio on the Me page.' : 'This step is done. The next one opens when you finish its unit.')),
      h('button.btn.btn--primary.btn--sm', { type: 'button', onclick: rerender }, 'Continue')));
  };
  const questions = items.map((item, k) => (done.has(item.id) ? solvedQuestion(item, k, items.length) : guidedQuestion(ctx, item, k, items.length, onSolved)));
  return [
    h('div.card.stack', ...head, md(step.prompt, 'fx-proj-prompt')),
    programCard(project, step, 'Your program', step.index ? 'After this step' : 'Your first version'),
    h('div.fx-proj-qhead', h('h3', 'Questions about the new code'), count),
    md('Answer every question to finish this step. You can try again as often as you like.', 'small.muted'),
    ...questions,
    end,
  ];
}

function guidedDonePanel({ state, project, entry, go }, head) {
  const { step } = entry;
  const d = projectData(state, project.course);
  const info = d.done[step.id] || {};
  const out = step.output === undefined ? null : (Array.isArray(step.output) ? step.output.join('\n') : String(step.output));
  const parts = [
    h('div.card.stack', ...head,
      h('div.fx-proj-done', { html: iconSvg('check') }, h('span', `You finished this step${info.at ? ` on ${formatDate(info.at)}` : ''}.`)),
      h('details.fx-proj-task', h('summary', 'The story of this step'), md(step.prompt))),
    programCard(project, step, 'Your program', `After step ${step.index + 1}`),
  ];
  if (out !== null) parts.push(h('div.card.stack', h('h3', 'What it prints'), outputPanel(out)));
  parts.push(h('details.card.fx-proj-task', h('summary', `The ${plural((step.items || []).length, 'question')} of this step`),
    h('div.stack', (step.items || []).map((item, k) => solvedQuestion(item, k, step.items.length)))));
  const next = project.steps[step.index + 1];
  if (next) parts.push(h('div', h('button.btn.btn--ghost', { type: 'button', onclick: () => go(next.id) }, `Next: ${next.title}`)));
  return parts;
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
