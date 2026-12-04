// Guided projects (docs/PROJECTS_BRIEF.md, "Guided projects"): the format of every guided project file, items that the
// app's own grader accepts, unlock and done state, saved progress, old saved state, and the page in jsdom.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement', 'Event']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.requestAnimationFrame = () => 0;
dom.window.matchMedia = dom.window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { COURSES } = await import('../content/index.js');
const { PROJECTS } = await import('../content/projects/index.js');
const { normalizeCourse } = await import('../js/engine/content.js');
const { gradeFill, gradeOrder, gradeSpot, gradePredict, gradeMcq } = await import('../js/engine/grade.js');
const core = await import('../js/features/projects-core.js');

const files = readdirSync(path.join(ROOT, 'content', 'projects')).filter((f) => f.endsWith('.js') && f !== 'index.js');
const load = async (f) => (await import(pathToFileURL(path.join(ROOT, 'content', 'projects', f)).href)).default;
async function loadCourse(id) {
  const meta = COURSES.find((c) => c.id === id);
  return normalizeCourse(meta, (await meta.load()).default);
}

// ---------------------------------------------------------------- format

test('GUIDED_COURSES matches the course languages, and no course is both kinds', () => {
  for (const [id, lang] of Object.entries(core.GUIDED_COURSES)) {
    const meta = COURSES.find((c) => c.id === id);
    assert.ok(meta, `${id} is a course`);
    assert.equal(meta.lang, lang, `${id}: language`);
    assert.ok(!core.BROWSER_COURSES.includes(id), `${id} is not a browser course`);
  }
  assert.equal(core.programLang('linux'), 'shell');
  assert.equal(core.programLang('git'), 'shell');
  assert.equal(core.programLang('c'), 'c');
});

test('every guided project file follows the format', async () => {
  const guided = [];
  for (const f of files) {
    const raw = await load(f);
    if (raw.guided) guided.push([f, raw]);
  }
  assert.ok(guided.some(([f]) => f === 'c.js'), 'the C pilot is guided');
  for (const [f, raw] of guided) {
    const id = f.replace(/\.js$/, '');
    assert.equal(raw.course, id);
    assert.ok(PROJECTS[id], `${f}: listed in content/projects/index.js`);
    assert.ok(core.GUIDED_COURSES[id], `${f}: a course without a browser runner`);
    const course = await loadCourse(id);
    const project = core.normalizeProject(raw);
    assert.equal(project.guided, true);
    assert.deepEqual(project.steps.map((s) => s.unitId), course.units.map((u) => u.id), `${f}: one step per unit, in order`);
    for (const s of project.steps) {
      for (const k of ['id', 'title', 'goal', 'prompt']) assert.ok(typeof s[k] === 'string' && s[k].trim(), `${s.id}: ${k}`);
      assert.ok(s.program.trim(), `${s.id}: program`);
      assert.equal(s.reference, s.program, `${s.id}: reference mirrors program`);
      assert.equal(s.hints, undefined, `${s.id}: no step hints`);
      assert.ok(s.items.length >= 2 && s.items.length <= 4, `${s.id}: 2 to 4 items`);
      assert.ok(s.items.filter((it) => it.kind === 'mcq').length <= 1, `${s.id}: at most one mcq`);
      assert.ok(core.newLines(core.previousReference(project, s.index), s.program).length > 0, `${s.id}: adds new lines`);
      s.items.forEach((it, k) => {
        assert.equal(it.id, `${s.id}.i${k}`);
        assert.equal(it.lang, it.shell ? 'shell' : core.GUIDED_COURSES[id], `${it.id}: language`);
        assert.ok(['fill', 'predict', 'spot', 'order', 'mcq'].includes(it.kind), `${it.id}: kind`);
        for (const t of [it.prompt, it.explain, ...(it.hints || [])]) {
          assert.ok(!/—/.test(t), `${it.id}: no em dash`);
          assert.ok(!/\b\w+n't\b/i.test(String(t).split('`').filter((_, i) => i % 2 === 0).join(' ')), `${it.id}: no contractions`);
        }
      });
    }
  }
});

test('the right answer of every guided item passes the app grader', async () => {
  for (const f of files) {
    const raw = await load(f);
    if (!raw.guided) continue;
    for (const s of core.normalizeProject(raw).steps) {
      for (const it of s.items) {
        if (it.kind === 'fill') assert.ok(gradeFill(it, it.blanks.map((b) => b[0])).correct, it.id);
        if (it.kind === 'order') assert.ok(gradeOrder(it, it.lines).correct, it.id);
        if (it.kind === 'spot') assert.ok(gradeSpot(it, it.bugLine), it.id);
        if (it.kind === 'predict') assert.ok(gradePredict(it, it.answer), it.id);
        if (it.kind === 'mcq') assert.ok(gradeMcq(it, it.options.findIndex((o) => o.ok)), it.id);
      }
    }
  }
});

// ---------------------------------------------------------------- logic

const demo = core.normalizeProject({
  course: 'c', guided: true, title: 'Demo', premise: 'p',
  steps: [
    { id: 'd-p1', unitId: 'd-u1', title: 'One', goal: 'g', prompt: 'p', program: ['int a = 1;'],
      items: [{ kind: 'predict', code: 'x', answer: '1', explain: 'e' }, { kind: 'mcq', prompt: 'q', options: [{ t: 'a', ok: true }, { t: 'b', why: 'w' }], explain: 'e' }] },
    { id: 'd-p2', unitId: 'd-u2', title: 'Two', goal: 'g', prompt: 'p', program: ['int a = 1;', '', 'int b = 2;'],
      items: [{ kind: 'predict', code: 'x', answer: '2', explain: 'e' }, { kind: 'fill', code: '___', blanks: ['b'], bank: ['b', 'c'], hints: ['h1', 'h2'], explain: 'e' }] },
  ],
});
const demoCourse = { id: 'c', units: [1, 2].map((n) => ({ id: `d-u${n}`, title: `Unit ${n}`, lessons: [{ id: `d-l${n}` }] })) };
const learner = () => ({ lessons: {}, profile: { id: 'p' } });

test('normalizing: program joined, items normalized like lesson steps', () => {
  const [one, two] = demo.steps;
  assert.equal(two.program, 'int a = 1;\n\nint b = 2;');
  assert.equal(one.items[0].mode, 'type');
  assert.equal(one.items[0].lessonId, 'd-p1');
  assert.deepEqual(two.items[1].blanks, [['b']]);
  assert.deepEqual(two.items[1].hints, ['h1', 'h2'], 'fill items keep their hints');
  assert.deepEqual(core.newLines(one.program, two.program), [2], 'only the added line is new; empty lines never are');
  assert.deepEqual(core.newLines('x\nx', 'x\nx\nx'), [2], 'repeated lines are counted');
});

test('a guided step opens with its unit and is done when every item is solved, retries allowed', () => {
  const s = learner();
  const statuses = () => core.stepStatuses(s, demoCourse, demo).map((x) => x.status);
  assert.deepEqual(statuses(), ['locked', 'locked']);
  s.lessons['d-l1'] = { done: 1 };
  s.lessons['d-l2'] = { done: 1 };
  assert.deepEqual(statuses(), ['ready', 'waiting']);
  const [one] = demo.steps;
  let r = core.recordGuidedAnswer(s, demo, one, 'd-p1.i0', false, { at: 1 });
  assert.equal(r.finished, false);
  assert.deepEqual(r.work.solved, []);
  r = core.recordGuidedAnswer(s, demo, one, 'd-p1.i0', true, { at: 2 });
  assert.deepEqual(r.work.solved, ['d-p1.i0']);
  assert.deepEqual(statuses(), ['ready', 'waiting'], 'one item left');
  core.noteGuidedHint(s, demo, one);
  r = core.recordGuidedAnswer(s, demo, one, 'd-p1.i1', true, { at: 3 });
  assert.equal(r.finished, true);
  assert.equal(r.fresh, true);
  assert.deepEqual(statuses(), ['done', 'ready']);
  assert.deepEqual(s.fx.projects.c.done['d-p1'], { at: 3, tries: 3, hints: 1 });
  assert.equal(s.fx.projects.c.history.length, 1);
  assert.equal(s.fx.projects.c.history[0].lines, 1);
  // Answering again later does not record the step twice.
  r = core.recordGuidedAnswer(s, demo, one, 'd-p1.i1', true, { at: 4 });
  assert.equal(r.fresh, false);
  assert.equal(s.fx.projects.c.history.length, 1);
  assert.deepEqual(s.fx.projects.c.done['d-p1'], { at: 3, tries: 3, hints: 1 });
  assert.deepEqual(core.doneCounts(s), { c: 1 }, 'the portfolio counts guided steps like other steps');
});

test('saved progress: unknown item ids are ignored, and old or broken saved state works', () => {
  const s = learner();
  const [one] = demo.steps;
  assert.deepEqual(core.guidedWork(s, demo, one), { solved: [], tries: 0, hints: 0 }, 'no fx at all');
  s.fx = { projects: { c: { done: {}, code: null, draft: null, history: [] } } };
  assert.deepEqual(core.guidedWork(s, demo, one), { solved: [], tries: 0, hints: 0 }, 'a project saved before guided steps existed');
  s.fx.projects.c.guided = { 'd-p1': { solved: ['d-p1.i0', 'd-p1.i9', 'gone'], tries: '2' } };
  assert.deepEqual(core.guidedWork(s, demo, one), { solved: ['d-p1.i0'], tries: 2, hints: 0 });
  core.recordGuidedAnswer(s, demo, one, 'not-an-item', true, { at: 1 });
  assert.deepEqual(core.guidedWork(s, demo, one).solved, ['d-p1.i0'], 'an id that is not an item of the step is not saved as solved');
  s.fx.projects.c.guided = 'broken';
  assert.deepEqual(core.guidedWork(s, demo, one).solved, []);
  core.projectData(s, 'c', true);
  assert.deepEqual(s.fx.projects.c.guided, {}, 'a broken guided entry is repaired');
  core.recordGuidedAnswer(s, demo, one, 'd-p1.i1', true, { at: 5 });
  assert.deepEqual(core.guidedWork(s, demo, one).solved, ['d-p1.i1']);
  assert.ok(JSON.stringify(s.fx).length < 2000, 'guided progress stays small');
});

// ---------------------------------------------------------------- the page (jsdom)

const { store } = await import('../js/store.js');
const catalog = await import('../js/catalog.js');
const { newState } = await import('../js/engine/state.js');
const { registry, collect } = await import('../js/features/registry.js');
await import('../js/features/index.js');
await catalog.loadCatalog(['c']);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

function cLearner(unitsDone) {
  const s = newState({ id: 'p2', name: 'Ola', color: 'sky', code: 'L-ABCDEG', createdAt: Date.now() });
  s.course = 'c';
  s.onboarded = true;
  for (const u of catalog.getCourse('c').units.slice(0, unitsDone)) for (const l of u.lessons) s.lessons[l.id] = { done: Date.now(), runs: 1 };
  return s;
}

test('the guided page shows the program and the questions; a right answer is saved', async () => {
  const s = cLearner(1);
  store.state = s;
  location.hash = '#/project/c/c-p1';
  const root = document.createElement('main');
  document.body.append(root);
  await registry.pages.project(root);
  await tick(20);
  assert.match(root.querySelector('h1').textContent, /aquarium/i);
  assert.ok(root.querySelector('.fx-proj-program'), 'the program is shown');
  assert.match(root.querySelector('.fx-proj-program').textContent, /Welcome to Bubble Bay/);
  assert.equal(root.querySelectorAll('.fx-proj-line.is-new').length, 0, 'step 1 marks nothing: it is all new');
  const qs = root.querySelectorAll('.fx-proj-q');
  assert.equal(qs.length, 3);
  const q = qs[1];
  const ta = q.querySelector('textarea');
  ta.value = '12 litres each';
  ta.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  q.querySelector('.btn--primary').click();
  await tick(20);
  assert.ok(q.classList.contains('is-solved'));
  assert.deepEqual(s.fx.projects.c.guided['c-p1'].solved, ['c-p1.i1']);
  assert.match(root.textContent, /1 of 3 questions answered/);
  // Step 2 is locked until unit 2 is done; with it done, its new lines are marked.
  location.hash = '#/project/c/c-p2';
  await registry.pages.project(root);
  assert.match(root.textContent, /opens when you finish unit 2/);
  for (const l of catalog.getCourse('c').units[1].lessons) s.lessons[l.id] = { done: Date.now(), runs: 1 };
  s.fx.projects.c.done['c-p1'] = { at: Date.now(), tries: 3, hints: 0 };
  await registry.pages.project(root);
  await tick(20);
  assert.ok(root.querySelectorAll('.fx-proj-line.is-new').length > 5, 'new lines of step 2 are marked');
  root.remove();
});

test('the course map card of a guided step says Start', async () => {
  const s = cLearner(1);
  store.state = s;
  const course = catalog.getCourse('c');
  const els = collect('unitExtras', { state: s, course, unit: course.units[0], index: 0 });
  document.body.append(...els);
  await tick(30);
  const card = document.querySelector('.fx-proj-card');
  assert.ok(card && card.classList.contains('is-ready'));
  assert.equal(card.querySelector('a').textContent, 'Start');
  document.body.replaceChildren();
});
