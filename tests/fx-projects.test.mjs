// Projects and the portfolio (docs/PROJECTS_BRIEF.md): the format of every project file, the JavaScript references
// graded for real, unlock logic, saving, the portfolio link round trip, and the cards and pages in jsdom.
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
const core = await import('../js/features/projects-core.js');
const link = await import('../js/features/portfolio-link.js');
const { runJs } = await import('../tools/jsrun.mjs');

const files = readdirSync(path.join(ROOT, 'content', 'projects')).filter((f) => f.endsWith('.js') && f !== 'index.js');
const load = async (f) => (await import(pathToFileURL(path.join(ROOT, 'content', 'projects', f)).href)).default;
async function loadCourse(id) {
  const meta = COURSES.find((c) => c.id === id);
  return normalizeCourse(meta, (await meta.load()).default);
}

// ---------------------------------------------------------------- format

test('every project file follows the format and matches its course', async () => {
  assert.ok(files.length >= 2, 'at least the python and gamedev projects');
  for (const f of files) {
    const id = f.replace(/\.js$/, '');
    const raw = await load(f);
    assert.equal(raw.course, id, `${f}: course matches the file name`);
    assert.ok(PROJECTS[id], `${f}: listed in content/projects/index.js`);
    if (raw.guided) {
      // Guided projects have their own format test (tests/fx-projects-guided.test.mjs).
      assert.ok(core.GUIDED_COURSES[id], `${f}: guided projects are for courses without a browser runner`);
      continue;
    }
    assert.ok(core.BROWSER_COURSES.includes(id), `${f}: the course runs in the browser`);
    assert.ok(typeof raw.title === 'string' && raw.title.length > 0 && raw.title.length <= 40, `${f}: title`);
    assert.ok(typeof raw.premise === 'string' && raw.premise.length > 0, `${f}: premise`);
    const course = await loadCourse(id);
    const unitIds = course.units.map((u) => u.id);
    const project = core.normalizeProject(raw);
    assert.deepEqual(project.steps.map((s) => s.unitId), unitIds, `${f}: one step per unit, in order`);
    assert.equal(new Set(project.steps.map((s) => s.id)).size, project.steps.length, `${f}: unique step ids`);
    for (const s of project.steps) {
      for (const k of ['id', 'title', 'goal', 'prompt']) assert.ok(typeof s[k] === 'string' && s[k].trim(), `${s.id}: ${k}`);
      assert.equal((s.hints || []).length, 2, `${s.id}: two hints`);
      assert.ok(s.reference.trim(), `${s.id}: reference`);
      assert.ok((s.checks || []).length || (s.shows || []).length || s.expectOutput !== undefined, `${s.id}: something to check`);
      for (const r of [...(s.mustUse || []), ...(s.mustNotUse || [])]) { assert.ok(r.re && r.msg); new RegExp(r.re, r.flags || ''); }
      for (const r of s.shows || []) if (typeof r !== 'string') { assert.ok(r.re && r.msg); new RegExp(r.re, r.flags || 'm'); }
      for (const t of [s.title, s.goal, s.prompt, ...s.hints]) {
        assert.ok(!/—/.test(t), `${s.id}: no em dash`);
        assert.ok(!/\b\w+n't\b/i.test(t.split('`').filter((_, i) => i % 2 === 0).join(' ')), `${s.id}: no contractions`);
      }
      assert.ok(!/Math\.random\s*\(/.test(s.reference), `${s.id}: deterministic`);
    }
  }
});

test('JavaScript project references pass their own step and the previous reference fails it', async () => {
  for (const f of files) {
    const id = f.replace(/\.js$/, '');
    const meta = COURSES.find((c) => c.id === id);
    if (meta.lang !== 'javascript') continue;
    const project = core.normalizeProject(await load(f));
    if (project.guided) continue; // the Git course is JavaScript, but its guided project is a list of commands
    const asRun = (r) => ({ ...r, err: r.err ? { name: r.err, message: r.msg } : null });
    for (const step of project.steps) {
      const calls = (step.checks || []).map((c) => c.call);
      const good = core.gradeStep(step, step.reference, asRun(runJs(step.reference, { checks: calls })), 'javascript', project);
      assert.ok(good.passed, `${step.id}: ${JSON.stringify(good.failures)}`);
      const prev = core.previousReference(project, step.index);
      const bad = core.gradeStep(step, prev, asRun(runJs(prev, { checks: calls })), 'javascript', project);
      assert.ok(!bad.passed, `${step.id}: the step before already passes`);
    }
  }
});

test('shows lines: exact lines or patterns, and a cheat that prints the answer is caught by mustNotUse', () => {
  const step = { index: 0, shows: ['Total: 3', { re: '^Hi .+!$', msg: 'Say hi.' }], checks: [], mustNotUse: [{ re: 'print\\("Total: 3"\\)', msg: 'Work it out.' }] };
  assert.ok(core.gradeStep(step, 'x', { out: 'Hi Sam!\nTotal: 3\n', err: null, results: [] }).passed);
  const missing = core.gradeStep(step, 'x', { out: 'Total: 3 \nHello\n', err: null, results: [] });
  assert.equal(missing.passed, false);
  assert.deepEqual(missing.failures.map((f) => f.msg), ['Say hi.']);
  const cheat = core.gradeStep(step, 'print("Total: 3")', { out: 'Hi A!\nTotal: 3\n', err: null, results: [] });
  assert.deepEqual(cheat.failures.map((f) => f.msg), ['Work it out.']);
  const crash = core.gradeStep(step, 'x', { out: '', err: { name: 'NameError', message: 'x' }, results: [] });
  assert.equal(crash.failures[0].type, 'error');
});

// ---------------------------------------------------------------- unlock logic and saving

const fakeProject = core.normalizeProject({
  course: 'demo', title: 'Demo', premise: 'p', starter: ['# start'],
  steps: [
    { id: 'd-p1', unitId: 'd-u1', title: 'One', goal: 'g', prompt: 'p', hints: ['a', 'b'], reference: ['print(1)'], shows: ['1'] },
    { id: 'd-p2', unitId: 'd-u2', title: 'Two', goal: 'g', prompt: 'p', hints: ['a', 'b'], reference: ['print(1)', 'print(2)'], shows: ['2'] },
    { id: 'd-p3', unitId: 'd-u3', title: 'Three', goal: 'g', prompt: 'p', hints: ['a', 'b'], reference: ['print(1)', 'print(2)', 'print(3)'], shows: ['3'] },
  ],
});
const fakeCourse = { id: 'demo', units: [1, 2, 3].map((n) => ({ id: `d-u${n}`, title: `Unit ${n}`, lessons: [{ id: `d-l${n}a` }, { id: `d-l${n}b` }] })) };
const learner = () => ({ lessons: {}, profile: { id: 'p' } });

test('a step opens when its unit is finished and the step before is done', () => {
  const s = learner();
  const statuses = () => core.stepStatuses(s, fakeCourse, fakeProject).map((x) => x.status);
  assert.deepEqual(statuses(), ['locked', 'locked', 'locked']);
  s.lessons['d-l1a'] = { done: 1 };
  assert.deepEqual(statuses(), ['locked', 'locked', 'locked'], 'half a unit is not enough');
  assert.equal(core.stepStatuses(s, fakeCourse, fakeProject)[0].lessonsLeft, 1);
  s.lessons['d-l1b'] = { done: 1 };
  assert.deepEqual(statuses(), ['ready', 'locked', 'locked']);
  for (const id of ['d-l2a', 'd-l2b', 'd-l3a', 'd-l3b']) s.lessons[id] = { done: 1 };
  assert.deepEqual(statuses(), ['ready', 'waiting', 'waiting'], 'steps go in order');
  core.recordPass(s, fakeProject, fakeProject.steps[0], 'print(1)', { at: 5 });
  assert.deepEqual(statuses(), ['done', 'ready', 'waiting']);
  const sum = core.projectSummary(s, fakeCourse, fakeProject);
  assert.equal(sum.done, 1);
  assert.equal(sum.next.step.id, 'd-p2');
  assert.equal(sum.finished, false);
});

test('without the loaded course only finished steps are known; an old state without fx works', () => {
  const s = learner();
  assert.equal(core.projectData(s, 'demo'), null);
  assert.deepEqual(core.stepStatuses(s, null, fakeProject).map((x) => x.status), ['locked', 'locked', 'locked']);
  assert.deepEqual(core.doneCounts(s), {});
  assert.deepEqual(core.doneCounts(null), {});
  assert.equal(core.startCode(s, fakeProject, fakeProject.steps[0]), '# start');
});

test('saving: drafts, the learner code carries to the next step, reset to the example, tries and history', () => {
  const s = learner();
  const [one, two] = fakeProject.steps;
  core.saveDraft(s, fakeProject, one, '# start\nprint(1)  # mine');
  assert.equal(core.startCode(s, fakeProject, one), '# start\nprint(1)  # mine');
  assert.equal(core.noteTry(s, fakeProject, one, 'try').tries, 1);
  assert.equal(core.noteTry(s, fakeProject, one, 'hint').hints, 1);
  core.recordPass(s, fakeProject, one, 'print("my own")\nprint(1)', { at: 10, tries: 2, hints: 1 });
  const d = s.fx.projects.demo;
  assert.equal(d.draft, null, 'the draft of a passed step is cleared');
  assert.deepEqual(d.done['d-p1'], { at: 10, tries: 2, hints: 1 });
  assert.equal(core.startCode(s, fakeProject, two), 'print("my own")\nprint(1)', 'the next step starts from the learner code');
  assert.equal(core.previousReference(fakeProject, 1), 'print(1)', 'reset uses the reference of the step before');
  core.recordPass(s, fakeProject, one, 'again', { at: 11 });
  assert.equal(d.history.length, 1, 'a step is recorded once');
  assert.equal(d.history[0].lines, 2);
  assert.deepEqual(core.doneCounts(s), { demo: 1 });
  core.saveDraft(s, fakeProject, two, 'x'.repeat(20000));
  assert.ok(d.draft.code.length <= 12000, 'saved code is capped');
  assert.ok(JSON.stringify(s.fx).length < 20000, 'the saved project stays small');
});

// ---------------------------------------------------------------- portfolio link

test('portfolio link: round trip, short, and only clean summary data', () => {
  const ids = COURSES.map((c) => c.id);
  const sum = link.buildSummary({ name: '  Ana​  María ', projects: { python: { done: 4, total: 11 }, gamedev: { done: 8, total: 8 }, zz: { done: 0, total: 3 } }, certs: ['python', 'python', 'BAD id'], at: Date.UTC(2026, 11, 3) });
  assert.equal(sum.n, 'Ana María');
  assert.deepEqual(sum.p, [['gamedev', 8, 8], ['python', 4, 11]]);
  assert.deepEqual(sum.c, ['python']);
  assert.equal(sum.d, '2026-12-03');
  const code = link.encodePortfolio(sum);
  assert.match(code, /^[A-Za-z0-9_-]+$/);
  assert.ok(code.length < 160, `short link code (${code.length})`);
  assert.deepEqual(link.decodePortfolio(code, ids), sum);
  assert.ok(link.portfolioUrl(sum, 'https://example.test/app/').startsWith('https://example.test/app/#/portfolio/'));
});

test('portfolio link: broken or hostile codes are refused or cleaned', () => {
  const ids = COURSES.map((c) => c.id);
  assert.equal(link.decodePortfolio('', ids), null);
  assert.equal(link.decodePortfolio('not base64!', ids), null);
  assert.equal(link.decodePortfolio('abc', ids), null);
  assert.equal(link.decodePortfolio(link.encodePortfolio({ v: 2, n: 'x' }), ids), null);
  const evil = link.encodePortfolio({ v: 1, n: '<img src=x onerror=alert(1)>'.repeat(3), p: [['python', 3, 2], ['nope', 1, 1], ['gamedev', -1, 5], ['java', 1.5, 2]], c: ['python', 'x/y'], d: 'yesterday' });
  const got = link.decodePortfolio(evil, ids);
  assert.equal(got.n.length, link.MAX_NAME, 'the name is cut (it is shown as text, never as markup)');
  assert.deepEqual(got.p, [['python', 3, 3]], 'unknown courses and bad numbers are dropped');
  assert.deepEqual(got.c, ['python']);
  assert.equal(got.d, null);
});

// ---------------------------------------------------------------- cards and pages (jsdom)

const { store } = await import('../js/store.js');
const catalog = await import('../js/catalog.js');
const { newState } = await import('../js/engine/state.js');
const { collect, registry } = await import('../js/features/registry.js');
await import('../js/features/index.js');
await catalog.loadCatalog(['python']);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
// Other growth features add their own elements to the same hooks: keep only the project ones.
const mine = (els) => els.filter((el) => el.classList && (el.classList.contains('fx-proj-card') || el.classList.contains('fx-proj-holder')));
const { loadProject } = await import('../js/features/projects.js');

function pythonLearner(unitsDone) {
  const s = newState({ id: 'p1', name: 'Mia', color: 'sky', code: 'L-ABCDEF', createdAt: Date.now() });
  s.course = 'python';
  s.onboarded = true;
  const course = catalog.getCourse('python');
  for (const u of course.units.slice(0, unitsDone)) for (const l of u.lessons) s.lessons[l.id] = { done: Date.now(), runs: 1 };
  return { s, course };
}

test('course map cards: ready after the unit, locked before, nothing in a study or for a course without a project', async () => {
  const { s, course } = pythonLearner(1);
  store.state = s;
  const first = mine(collect('unitExtras', { state: s, course, unit: course.units[0], index: 0 }));
  assert.equal(first.length, 1);
  document.body.append(...first);
  await tick(20);
  const card1 = document.querySelector('.fx-proj-card');
  assert.ok(card1 && card1.classList.contains('is-ready'), 'unit 1 finished: its step is ready');
  assert.match(card1.querySelector('a').getAttribute('href'), /^#\/project\/python\/py-p1$/);
  const second = mine(collect('unitExtras', { state: s, course, unit: course.units[1], index: 1 }))[0];
  assert.ok(second.classList.contains('is-locked'), 'cached project: rendered at once');
  assert.equal(second.querySelector('a'), null, 'a locked step has no button');
  s.study = { id: 'S1' };
  assert.deepEqual(collect('unitExtras', { state: s, course, unit: course.units[0], index: 0 }), []);
  delete s.study;
  const fake = { id: 'no-such-course', units: [{ id: 'j-u1', lessons: [] }] };
  assert.deepEqual(mine(collect('unitExtras', { state: s, course: fake, unit: fake.units[0], index: 0 })), []);
  document.body.replaceChildren();
});

test('side card and Today item point at the open step', async () => {
  await loadProject('python');
  const { s, course } = pythonLearner(2);
  store.state = s;
  const side = collect('sideCards', { state: s, course }).find((el) => el.classList.contains('fx-proj-side'));
  assert.ok(side);
  assert.match(side.textContent, /0\/11/);
  const today = collect('todayItems', { state: s, course }).find((it) => it.title === 'Grow your project');
  assert.equal(today.sub, 'Open your stand');
});

test('the project page shows the task, the editor with the starter code, and hints only after a check', async () => {
  const { s } = pythonLearner(1);
  store.state = s;
  location.hash = '#/project/python/py-p1';
  const root = document.createElement('main');
  document.body.append(root);
  await registry.pages.project(root);
  await tick(20);
  assert.match(root.querySelector('h1').textContent, /snack stand/i);
  assert.match(root.textContent, /Open your stand/);
  const ta = root.querySelector('textarea');
  assert.equal(ta.value, '# My snack stand\n');
  const hint = [...root.querySelectorAll('button')].find((b) => /Hint/.test(b.textContent));
  assert.equal(hint.disabled, true);
  // Typing saves a draft (after a short pause).
  ta.value = '# My snack stand\nstand = "Moon"\n';
  ta.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await tick(500);
  assert.equal(s.fx.projects.python.draft.code, '# My snack stand\nstand = "Moon"\n');
  // A locked step explains what opens it.
  location.hash = '#/project/python/py-p3';
  await registry.pages.project(root);
  assert.match(root.textContent, /opens when you finish unit 3/);
  root.remove();
});

test('portfolio: Me card lists finished steps, and the shared page renders only the link data', async () => {
  const { s, course } = pythonLearner(1);
  store.state = s;
  const project = core.normalizeProject((await import('../content/projects/python.js')).default);
  core.recordPass(s, project, project.steps[0], 'print("x")', { at: Date.now() });
  const card = collect('meCards', { state: s }).find((el) => el.classList.contains('fx-port-card'));
  document.body.append(card);
  await tick(20);
  assert.match(card.textContent, /Your own snack stand/);
  assert.match(card.textContent, /Open your stand/);
  assert.match(card.textContent, /Nothing is shared until you press/);
  assert.ok(course);
  card.remove();

  const code = link.encodePortfolio(link.buildSummary({ name: '<b>Sam</b>', projects: { python: { done: 1, total: 11 } }, certs: [] }));
  location.hash = `#/portfolio/${code}`;
  assert.ok(registry.openPages.has('portfolio'), 'the shared page opens without a learner and in a study');
  const root = document.createElement('main');
  document.body.append(root);
  store.state = null;
  await registry.pages.portfolio(root);
  await tick(20);
  assert.match(root.querySelector('h1').textContent, /<b>Sam<\/b>'s coding portfolio/, 'the name is text, not markup');
  assert.equal(root.querySelector('h1 b'), null);
  assert.match(root.textContent, /1 of 11 steps/);
  assert.match(root.textContent, /Open your stand/);
  location.hash = '#/portfolio/@@@';
  await registry.pages.portfolio(root);
  assert.match(root.textContent, /This link does not work/);
  root.remove();
});
