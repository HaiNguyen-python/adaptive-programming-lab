// Workplace missions (js/features/missions.js, content/missions/*.js): every step points to a real practice item of
// its unit or an earlier unit, the texts follow the rules, the unlock rule (unit done, no locked lesson), the saved
// record, and the cards: shown in normal learning, never in a study.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
dom.window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true });
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};
dom.window.matchMedia = dom.window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));

const { COURSES } = await import('../content/index.js');
const core = await import('../js/features/missions-core.js');
const catalog = await import('../js/catalog.js');
const { store } = await import('../js/store.js');
const { newState } = await import('../js/engine/state.js');
const { collect, registry } = await import('../js/features/registry.js');
await import('../js/features/missions.js');
await catalog.loadAll();

const CAREER = ['dataeng', 'security', 'swe', 'gamedev'];
const words = (s) => String(s).trim().split(/\s+/).filter(Boolean).length;
const CONTRACTION = /\b\w+n't\b|\b\w+'(re|ve|ll|d|m)\b|\b(it|that|there|what|let|he|she|who|here|where)'s\b/i;

for (const id of CAREER) {
  test(`${id}: 8 missions in unit order, every step a real practice item of its unit or an earlier one`, async () => {
    const data = (await import(`../content/missions/${id}.js`)).default;
    const raw = (await COURSES.find((c) => c.id === id).load()).default;
    assert.equal(data.course, id);
    const unitIds = raw.units.map((u) => u.id);
    assert.equal(data.missions.length, 8, '8 missions');
    assert.deepEqual(data.missions.map((m) => m.unitId), unitIds, 'one per unit, in unit order');
    const unitOf = new Map();
    raw.units.forEach((u, ui) => u.lessons.forEach((l) => unitOf.set(l.id, { lesson: l, ui })));
    const ids = new Set();
    data.missions.forEach((m, mi) => {
      assert.ok(m.id && !ids.has(m.id), `${m.id}: unique id`);
      ids.add(m.id);
      assert.ok(m.steps.length >= 3 && m.steps.length <= 4, `${m.id}: 3 or 4 steps`);
      const seen = new Set();
      for (const ref of m.steps) {
        const key = `${ref.lessonId}:${ref.pool ?? ''}:${ref.step ?? ''}`;
        assert.ok(!seen.has(key), `${m.id}: ${key} used once`);
        seen.add(key);
        assert.ok((ref.pool === undefined) !== (ref.step === undefined), `${m.id}: ${ref.lessonId} has pool or step`);
        const at = unitOf.get(ref.lessonId);
        assert.ok(at, `${m.id}: lesson ${ref.lessonId} exists in ${id}`);
        assert.ok(at.ui <= mi, `${m.id}: ${ref.lessonId} is from this unit or an earlier one`);
        const item = core.stepItem(at.lesson, ref);
        assert.ok(item, `${m.id}: ${key} is a practice item (${[...core.STEP_KINDS].join(', ')})`);
      }
    });
  });

  test(`${id}: mission texts follow the writing rules`, async () => {
    const data = (await import(`../content/missions/${id}.js`)).default;
    for (const m of data.missions) {
      assert.ok(m.title.length > 0 && m.title.length <= 40, `${m.id}: title of 40 characters or fewer`);
      assert.match(m.from, /^[A-Z][a-z]+, [A-Za-z][A-Za-z -]+$/, `${m.id}: from is "Name, role"`);
      assert.ok(words(m.brief) >= 40 && words(m.brief) <= 90, `${m.id}: brief of 40 to 90 words (${words(m.brief)})`);
      assert.ok(words(m.debrief) >= 30 && words(m.debrief) <= 60, `${m.id}: debrief of 30 to 60 words (${words(m.debrief)})`);
      for (const [k, v] of Object.entries({ title: m.title, from: m.from, brief: m.brief, debrief: m.debrief })) {
        assert.doesNotMatch(v, /[—–]/, `${m.id} ${k}: no em or en dashes`);
        assert.doesNotMatch(v, CONTRACTION, `${m.id} ${k}: no contractions`);
        assert.doesNotMatch(v, /[‘’“”]|<|https?:/, `${m.id} ${k}: straight quotes, no HTML or links`);
      }
    }
  });
}

test('mission ids are unique across the courses', async () => {
  const all = [];
  for (const id of CAREER) all.push(...(await import(`../content/missions/${id}.js`)).default.missions.map((m) => m.id));
  assert.equal(new Set(all).size, all.length);
});

const DAY = 86400000;
function learner(courseId = 'dataeng') {
  const s = newState({ id: 'p1', name: 'Mia', color: 'sky', code: 'L-ABCDEF', createdAt: Date.now() });
  s.course = courseId;
  s.onboarded = true;
  return s;
}
function finishUnit(state, unit) {
  for (const l of unit.lessons) state.lessons[l.id] = { done: Date.now() - DAY, runs: 1 };
}

test('unlock rule: a mission opens when its unit is done, and waits while one of its lessons is locked', async () => {
  const course = catalog.getCourse('dataeng');
  const list = await core.loadMissions('dataeng');
  const m1 = core.missionForUnit(list, 'de-u1');
  const s = learner();
  assert.equal(core.missionState(s, course, m1).status, 'later', 'unit not started');
  const u1 = course.units[0];
  for (const l of u1.lessons.slice(0, -1)) s.lessons[l.id] = { done: Date.now(), runs: 1 };
  assert.equal(core.missionState(s, course, m1).status, 'later', 'one lesson left');
  finishUnit(s, u1);
  assert.equal(core.missionState(s, course, m1).status, 'ready');
  assert.equal(core.missionState(s, course, core.missionForUnit(list, 'de-u2')).status, 'later', 'the next unit is not done');
  const locked = m1.steps[1].lessonId;
  const st = core.missionState(s, course, m1, { lockedFor: (_, l) => (l.id === locked ? 'memory' : null) });
  assert.deepEqual([st.status, st.reason], ['wait', 'memory'], 'a memory check due on a lesson it uses');
  assert.equal(core.missionState(s, course, m1, { lockedFor: (_, l) => (l.id === 'de-csv-not-used' ? 'memory' : null) }).status, 'ready');
  // A missing course or unit never throws.
  assert.equal(core.missionState(s, null, m1).status, 'later');
  assert.equal(core.missionState(s, course, { ...m1, unitId: 'nope' }).status, 'later');
});

test('a mission drill: the brief first, then its items; items reserved for a test are left out', async () => {
  const course = catalog.getCourse('security');
  const list = await core.loadMissions('security');
  const m = list[0];
  const entries = core.missionEntries(course, m);
  assert.equal(entries[0].teach.title, `Message from ${m.from}`);
  assert.ok(entries[0].teach.text.includes(m.brief));
  assert.equal(entries.length, m.steps.length + 1);
  for (const e of entries.slice(1)) assert.ok(e.item && core.STEP_KINDS.has(e.item.kind) && e.lessonId);
  const lesson = course.byId['sec-cia'];
  const withPool = { ...m, steps: [{ lessonId: 'sec-cia', step: 8 }, { lessonId: 'sec-cia', pool: 0 }] };
  const firstPool = lesson.pool[0];
  const kept = core.missionEntries(course, withPool, { reserved: () => [firstPool.id] });
  assert.ok(!kept.some((e) => e.item && e.item.id === firstPool.id), 'reserved pool item left out');
  assert.deepEqual(core.missionEntries(course, { ...m, steps: [{ lessonId: 'nope', step: 0 }] }), [], 'no items, no mission');
});

test('the record: saved once per session, keeps the best result, works on an old state without fx', () => {
  const s = learner();
  delete s.fx;
  const m = { id: 'de-m1' };
  const a = core.recordMission(s, m, { id: 's1', results: [{ firstTry: true }, { firstTry: false }, { firstTry: true }] }, 1000);
  assert.deepEqual([a.first, a.fresh, a.record.best, a.record.of, a.record.times], [true, true, 2, 3, 1]);
  assert.equal(core.recordMission(s, m, { id: 's1', results: [] }, 2000).fresh, false, 'same session again');
  const b = core.recordMission(s, m, { id: 's2', results: [{ firstTry: false }, { firstTry: false }, { firstTry: true }] }, 3000);
  assert.deepEqual([b.first, b.record.best, b.record.last, b.record.times, b.record.at, b.record.first], [false, 2, 1, 2, 3000, 1000]);
  assert.equal(core.missionRecord(s, 'de-m1').best, 2);
  assert.equal(core.missionRecord(learner(), 'de-m1'), null);
});

test('cards: the unit card and side list in normal learning, nothing at all in a study', async () => {
  const course = catalog.getCourse('dataeng');
  await core.loadMissions('dataeng');
  const s = learner();
  finishUnit(s, course.units[0]);
  store.state = s;
  const ctx = { state: s, course, unit: course.units[0], index: 0 };
  const cards = collect('unitExtras', ctx);
  const card = cards.find((el) => el.classList.contains('mission-card'));
  assert.ok(card, 'the unit card');
  assert.match(card.textContent, /Mission from Priya: Your first week on the data team/);
  const btn = card.querySelector('button');
  assert.equal(btn.getAttribute('type'), 'button');
  assert.equal(btn.textContent, 'Start');
  assert.ok(!collect('unitExtras', { ...ctx, unit: course.units[1], index: 1 }).some((el) => el.classList.contains('mission-card')), 'no card under an unfinished unit');
  const side = collect('sideCards', { state: s, course }).find((el) => el.classList.contains('mission-side'));
  assert.ok(side, 'the side list');
  assert.equal(side.querySelectorAll('.mission-row').length, 8);
  assert.equal(side.querySelectorAll('button.mission-row-btn').length, 1, 'only the finished unit can be started');
  // A course without missions shows nothing.
  const py = catalog.getCourse('python');
  assert.ok(!collect('unitExtras', { state: s, course: py, unit: py.units[0], index: 0 }).some((el) => el.classList.contains('mission-card')));

  // In a study: no hooks, no cards, no summary.
  const st = learner();
  finishUnit(st, course.units[0]);
  st.study = { id: 'S1' };
  store.state = st;
  assert.deepEqual(collect('unitExtras', { ...ctx, state: st }), []);
  assert.deepEqual(collect('sideCards', { state: st, course }), []);
  const summary = registry.drillSummary[core.DRILL_KIND];
  assert.equal(typeof summary, 'function');
  assert.equal(summary({ session: { id: 'x', results: [], drill: { kind: 'mission', meta: { missionId: 'de-m1', courseId: 'dataeng' } } }, state: st }), null);
  assert.equal(core.missionRecord(st, 'de-m1'), null, 'nothing saved in a study');
});

test('the summary shows the debrief and saves the result once', async () => {
  const course = catalog.getCourse('gamedev');
  const list = await core.loadMissions('gamedev');
  const s = learner('gamedev');
  store.state = s;
  const session = { id: 'sx', results: [{ firstTry: true }, { firstTry: true }, { firstTry: false }, { firstTry: true }], drill: { kind: 'mission', title: 'Mission', meta: { missionId: list[0].id, courseId: course.id } } };
  const el = registry.drillSummary.mission({ session, state: s });
  assert.match(el.textContent, /Mission complete/);
  assert.ok(el.textContent.includes(list[0].debrief.slice(0, 40)));
  assert.match(el.textContent, /3 of 4/);
  registry.drillSummary.mission({ session, state: s });
  assert.equal(core.missionRecord(s, list[0].id).times, 1, 'drawn twice, saved once');
});
