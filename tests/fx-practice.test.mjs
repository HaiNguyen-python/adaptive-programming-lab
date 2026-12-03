// Practice hub (js/features/practice-*.js): variants of lesson items are checked by really running them (Node for
// JavaScript, CPython through tools/pyrun.py for Python, Node's SQLite for SQL), look-alike lessons are paired and
// mixed, the bug collection keeps and dedupes the learner's own code, and the practice level moves sensibly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync, readFileSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runJs } from '../tools/jsrun.mjs';
import { runSql } from '../tools/sqlrun.mjs';
import { DB_SQL } from '../content/sql/db.js';
import { COURSES } from '../content/index.js';
import { normalizeCourse, fillCode } from '../js/engine/content.js';
import { normOut, gradeMcq } from '../js/engine/grade.js';
import {
  scanLiterals, planChanges, applyChanges, predictVariant, fillVariant, goodOutput, seeded, chipCombos, mentions,
} from '../js/features/practice-variants.js';
import {
  practiceData, peekPractice, saveBug, markBugFixed, openBugs, bugEntries, codeFromAnswer, itemIn, MAX_BUGS, BUG_PROMPT,
  updateRating, ratingOf, levelOf, itemDifficulty, expected, pickNear, recordItemStat, START_RATING,
} from '../js/features/practice-data.js';
import { pickConfusable, mixEntries, ideaItem } from '../js/features/practice-mix.js';
import { gymCandidates, gymEntries } from '../js/features/practice-gym.js';
import PAIRS from '../js/features/practice-pairs.js';

const jsRunner = async (lang, code) => { const r = runJs(code); return { out: r.out, err: r.err }; };

const loaded = new Map();
async function course(id) {
  if (!loaded.has(id)) {
    const meta = COURSES.find((m) => m.id === id);
    loaded.set(id, normalizeCourse(meta, (await meta.load()).default));
  }
  return loaded.get(id);
}

// ---------------------------------------------------------------- finding and changing literals

test('literals: comments, f-strings, template literals and calculations are left alone', () => {
  const py = scanLiterals('# 5 apples\nx = 5\nname = "Zara"\nprint(f"{x} {name}")\nprint(x % 3, x * 4)', 'python');
  assert.deepEqual(py.filter((l) => !l.fixed).map((l) => l.text), ['5', '"Zara"']);
  assert.ok(py.some((l) => l.text === '3' && l.fixed), 'x % 3 keeps its 3');
  assert.ok(py.some((l) => l.text === '4' && l.fixed), 'x * 4 keeps its 4');
  assert.ok(py.some((l) => l.text.startsWith('f"') && l.fixed), 'f-strings are not changed');
  const js = scanLiterals('// 9 lives\nconst lives = 9;\nconsole.log(`${lives} left`);\nconsole.log("Fast");', 'javascript');
  assert.deepEqual(js.filter((l) => !l.fixed).map((l) => l.text), ['9']);
  assert.ok(js.find((l) => l.text === '"Fast"').fixed, 'a printed message keeps its words');
  const keys = scanLiterals('pet = {"name": "Rex", "age": 4}\nprint(pet["age"])', 'python');
  assert.ok(keys.filter((l) => /"(name|age)"/.test(l.text)).every((l) => l.fixed), 'dictionary keys stay');
});

test('changes keep types, order and every copy of a value the same', () => {
  const code = 'small = 4\nbig = 12\nprice = 2.5\nnums = [4, 12, 30]\nprint(small < big, price, nums)';
  for (let s = 1; s <= 40; s++) {
    const plan = planChanges(code, 'python', seeded(s));
    const out = applyChanges(code, plan);
    const vals = (name) => out.match(new RegExp(`${name} = ([0-9.]+)`))[1];
    const a = Number(vals('small'));
    const b = Number(vals('big'));
    assert.ok(Number.isInteger(a) && Number.isInteger(b), 'whole numbers stay whole');
    assert.ok(a < b, 'order is kept');
    assert.match(vals('price'), /^\d+\.\d$/, 'a decimal keeps one decimal place');
    const list = out.match(/nums = \[(.*)\]/)[1].split(', ').map(Number);
    assert.equal(list[0], a, 'every 4 becomes the same number');
    assert.equal(list[1], b, 'every 12 becomes the same number');
    assert.ok(list[2] > b && list[2] <= 99, 'values stay small and in order');
  }
});

test('mentions() finds whole values only', () => {
  assert.equal(mentions('There are 12 eggs', ['12']), true);
  assert.equal(mentions('There are 120 eggs', ['12']), false);
  assert.equal(mentions('Zara wins', ['Zara']), true);
  assert.equal(mentions('Zarathustra', ['Zara']), false);
});

test('goodOutput: new, short, same number of lines, nothing broken', () => {
  assert.equal(goodOutput('7', '5', 'python'), true);
  assert.equal(goodOutput('5', '5', 'python'), false, 'must differ');
  assert.equal(goodOutput('', '5', 'python'), false, 'must print something');
  assert.equal(goodOutput('1\n2', '5', 'python'), false, 'same number of lines');
  assert.equal(goodOutput('undefined', '5', 'javascript'), false, 'a lookup that missed');
  assert.equal(goodOutput('x'.repeat(90), '5', 'python'), false, 'short');
});

// ---------------------------------------------------------------- answers come from running the code

test('JavaScript predict variants: the answer is the real output of the changed code', async () => {
  const js = await course('javascript');
  const items = js.lessons.flatMap((l) => [...l.steps, ...l.pool]).filter((it) => it.kind === 'predict');
  let made = 0;
  for (const [i, it] of items.entries()) {
    const calls = [];
    const runner = async (lang, code) => { const r = await jsRunner(lang, code); calls.push({ code, out: r.out }); return r; };
    const v = await predictVariant(it, { runner, rng: seeded(i + 1) });
    if (!v || !v.item) continue;
    made++;
    const real = runJs(v.item.code);
    assert.equal(real.err, null, `${it.id}: the variant runs`);
    assert.equal(v.item.answer, normOut(real.out), `${it.id}: answer is the real output`);
    assert.ok(calls.some((c) => c.code === v.item.code && normOut(c.out) === v.item.answer), 'the answer came from a run');
    assert.notEqual(v.item.answer, normOut(it.answer), 'a new answer');
    assert.equal(v.item.answer.split('\n').length, normOut(it.answer).split('\n').length, 'same number of lines');
    assert.equal(v.item.mode, 'type');
    assert.equal(v.item.options, undefined, 'old wrong options are dropped');
    assert.notEqual(v.item.id, it.id);
    assert.equal(v.item.fx.base, it.id);
  }
  assert.ok(made > items.length / 4, `variants for a good share of items (${made} of ${items.length})`);
});

test('variants: a failing run or no runner never gives an answer', async () => {
  const item = { kind: 'predict', id: 't.p0', lang: 'javascript', code: 'const n = 5;\nconsole.log(n);', answer: '5', level: 1 };
  assert.equal(await predictVariant(item, { runner: async () => ({ out: '', err: 'TypeError' }), rng: seeded(3) }), null);
  assert.deepEqual(await predictVariant(item, { runner: async () => ({ unavailable: true }), rng: seeded(3) }), { unavailable: true });
  assert.equal(await predictVariant({ ...item, lang: 'java' }, { runner: jsRunner, rng: seeded(3) }), null, 'only runnable languages');
  const v = await predictVariant(item, { runner: jsRunner, rng: seeded(3) });
  assert.ok(v && v.item, 'a simple item gets a variant');
  assert.equal(v.item.answer, normOut(runJs(v.item.code).out));
});

function findPython() {
  for (const cmd of ['py', 'python3', 'python']) {
    const r = spawnSync(cmd, ['--version']);
    if (!r.error && r.status === 0) return cmd;
  }
  return null;
}

test('Python predict variants are checked with real CPython (tools/pyrun.py)', async (t) => {
  const py = findPython();
  if (!py) { t.skip('no Python on this machine'); return; }
  const dir = mkdtempSync(path.join(os.tmpdir(), 'fxp-'));
  const pyRun = (code) => {
    writeFileSync(path.join(dir, 'j.json'), JSON.stringify([{ id: 0, code, trace: null, checks: [] }]));
    const r = spawnSync(py, ['-X', 'utf8', 'tools/pyrun.py', path.join(dir, 'j.json'), path.join(dir, 'r.json')], { timeout: 10000 });
    if (r.error || r.status !== 0) return { unavailable: true };
    const res = JSON.parse(readFileSync(path.join(dir, 'r.json'), 'utf8')).results[0];
    return { out: res.out, err: res.err };
  };
  const pyc = await course('python');
  const items = pyc.lessons.flatMap((l) => l.pool).filter((it) => it.kind === 'predict').filter((_, i) => i % 12 === 0).slice(0, 10);
  let made = 0;
  for (const [i, it] of items.entries()) {
    const v = await predictVariant(it, { runner: async (lang, code) => pyRun(code), rng: seeded(i + 7) });
    assert.ok(!v || !v.unavailable, 'Python runs');
    if (!v) continue;
    made++;
    const again = pyRun(v.item.code);
    assert.equal(again.err, null, `${it.id}: the changed code still runs`);
    assert.equal(v.item.answer, normOut(again.out), `${it.id}: answer is what CPython prints`);
    assert.notEqual(v.item.answer, normOut(it.answer));
  }
  assert.ok(made >= 2, `some Python variants (${made} of ${items.length})`);
});

test('SQL predict variants change numbers and use the real query result', async () => {
  const sql = await course('sql');
  const items = sql.lessons.flatMap((l) => [...l.steps, ...l.pool]).filter((it) => it.kind === 'predict').slice(0, 40);
  const runner = async (lang, code) => { const r = runSql(DB_SQL, code); return { out: r.out, err: r.err }; };
  let made = 0;
  for (const [i, it] of items.entries()) {
    const v = await predictVariant(it, { runner, rng: seeded(i + 11) });
    if (!v || !v.item) continue;
    made++;
    const real = runSql(DB_SQL, v.item.code);
    assert.equal(real.err, null);
    assert.equal(v.item.answer, normOut(real.out));
    assert.ok(!/'[^']*'/.test(v.item.code) || (v.item.code.match(/'[^']*'/g) || []).join() === (it.code.match(/'[^']*'/g) || []).join(), 'text in quotes is not changed');
  }
  assert.ok(made >= 1, `some SQL variants (${made} of ${items.length})`);
});

test('fill variants: the completed code runs, and no wrong choice of chips prints the same', async () => {
  const item = {
    kind: 'fill', id: 'f.s3', lang: 'javascript', prompt: 'Add up the points.',
    code: 'const points = [4, 7];\nlet total = 0;\nfor (const p of points) {\n  total ___ p;\n}\nconsole.log(___);',
    blanks: [['+='], ['total']], bank: ['+=', '=', 'total', 'p'], output: '11', explain: 'Each point is added.', level: 2,
  };
  assert.equal(chipCombos(item.bank, 2).length, 12);
  let made = 0;
  for (let s = 1; s <= 8; s++) {
    const v = await fillVariant(item, { runner: jsRunner, rng: seeded(s) });
    if (!v || !v.item) continue;
    made++;
    const good = runJs(fillCode(v.item.code, ['+=', 'total']));
    assert.equal(good.err, null);
    assert.equal(normOut(good.out), v.item.output);
    assert.notEqual(v.item.output, '11');
    for (const toks of chipCombos(item.bank, 2)) {
      if (toks[0] === '+=' && toks[1] === 'total') continue;
      const w = runJs(fillCode(v.item.code, toks));
      assert.ok(w.err || normOut(w.out) !== v.item.output, `wrong chips ${toks} must not print the answer`);
    }
    assert.equal((v.item.code.match(/___/g) || []).length, 2, 'the gaps stay');
  }
  assert.ok(made > 0);
});

// ---------------------------------------------------------------- unlimited practice

test('gym: questions near the level, variants when the runner works, originals when it does not', async () => {
  const js = await course('javascript');
  const lesson = js.byId['js-numbers'];
  const state = { fx: {} };
  const reserved = new Set([lesson.pool[0].id, lesson.pool[1].id]);
  const cands = gymCandidates(lesson, reserved);
  assert.ok(cands.every((it) => !reserved.has(it.id)), 'unit-test items are never used');
  const a = await gymEntries(lesson, { state, n: 5, rng: seeded(5), runner: jsRunner, reserved });
  assert.equal(a.entries.length, 5);
  assert.ok(a.variants >= 1, 'some fresh versions');
  assert.ok(a.entries.every((e) => e.lessonId === lesson.id && Number.isFinite(e.item.fx.diff) && e.item.fx.base));
  assert.equal(new Set(a.entries.map((e) => e.item.fx.base)).size, 5, 'no item twice in a session');
  const b = await gymEntries(lesson, { state, n: 5, rng: seeded(5), runner: async () => ({ unavailable: true }), reserved });
  assert.equal(b.entries.length, 5);
  assert.equal(b.variants, 0);
  assert.ok(b.runnerDown);
  assert.ok(b.entries.every((e) => !e.item.fx.variant), 'without a runner, the verified items as they are');
});

test('rating: up after a right answer, down after a wrong one, bounded, settles', () => {
  const state = {};
  assert.equal(ratingOf(state, 'x'), START_RATING);
  const up = updateRating(state, 'x', 1000, true, 1);
  assert.ok(up > START_RATING);
  const down = updateRating(state, 'x', 1000, false, 2);
  assert.ok(down < up);
  for (let i = 0; i < 200; i++) updateRating(state, 'x', 2000, true, 3 + i);
  assert.ok(ratingOf(state, 'x') <= 1800, 'bounded');
  const s2 = {};
  const first = updateRating(s2, 'y', 1000, true, 1) - START_RATING;
  for (let i = 0; i < 10; i++) updateRating(s2, 'y', 1000, i % 2 === 0, 2 + i);
  const before = ratingOf(s2, 'y');
  const later = updateRating(s2, 'y', before, true, 99) - before;
  assert.ok(later < first, 'moves less once it has seen more answers');
  assert.ok(expected(1200, 1000) > 0.5 && expected(800, 1000) < 0.5);
  assert.deepEqual(levelOf(START_RATING).level, 4);
  assert.equal(levelOf(100).level, 1);
  assert.equal(levelOf(5000).level, 10);
});

test('difficulty: level, code length and the learner\'s own record', () => {
  const easy = { kind: 'mcq', level: 1, code: 'x = 1' };
  const hard = { kind: 'predict', mode: 'type', level: 3, code: 'a\nb\nc\nd\ne\nf' };
  assert.ok(itemDifficulty(hard) > itemDifficulty(easy));
  assert.ok(itemDifficulty(easy, { n: 10, ok: 0 }) > itemDifficulty(easy, { n: 10, ok: 10 }), 'often missed means harder for this learner');
  const state = {};
  recordItemStat(state, 'i1', true, 1);
  recordItemStat(state, 'i1', false, 2);
  assert.deepEqual({ n: state.fx.practice.items.i1.n, ok: state.fx.practice.items.i1.ok }, { n: 2, ok: 1 });
  const cands = [900, 1000, 1100, 1300].map((d, i) => ({ item: { id: `c${i}` }, diff: d }));
  const near = pickNear(cands, 1000, 1, () => 0);
  assert.equal(near[0].item.id, 'c0', 'aims a little below the rating (about two in three right)');
});

// ---------------------------------------------------------------- which idea fits?

function fakeCourse() {
  const pool = (id, n) => Array.from({ length: n }, (_, i) => ({ id: `${id}.p${i}`, kind: i % 2 ? 'mcq' : 'predict', lang: 'python', prompt: 'What does this code print?', code: `print(${i})`, answer: String(i), options: i % 2 ? [{ t: 'a', ok: true }, { t: 'b', why: 'no' }] : undefined }));
  const L = (id, unitId, concept, index) => ({ id, unitId, concept, index, title: id.toUpperCase(), pool: pool(id, 6), steps: [] });
  const lessons = [
    L('a1', 'u1', 'storing values', 0), L('a2', 'u1', 'doing math', 1), L('a3', 'u1', 'joining text', 2),
    L('b1', 'u2', 'choosing with if', 3), L('b2', 'u2', 'combining everything so far', 4),
    L('c1', 'u3', 'repeating with loops', 5), L('z1', 'u9', 'far away idea', 6),
  ];
  return { id: 'fake', units: ['u1', 'u2', 'u3', 'u9'].map((id) => ({ id, lessons: lessons.filter((l) => l.unitId === id) })), lessons };
}

test('pair picking: known look-alike pairs first, then the same or a neighbouring unit', () => {
  const c = fakeCourse();
  const all = () => true;
  assert.equal(pickConfusable(c, (l) => l.id === 'a1', seeded(1)), null, 'needs two finished ideas');
  const known = pickConfusable(c, all, () => 0.9, { pairs: { fake: [['a1', 'c1']] } });
  assert.deepEqual(known.map((l) => l.id), ['a1', 'c1']);
  for (let s = 1; s < 30; s++) {
    const g = pickConfusable(c, all, seeded(s), { pairs: {} });
    assert.ok(g.length >= 2 && g.length <= 3);
    const units = g.map((l) => Number(l.unitId.slice(1)));
    assert.ok(Math.max(...units) - Math.min(...units) <= 1 || g.length === 3, 'close together');
    assert.ok(!g.some((l) => l.id === 'b2'), 'lessons that combine many ideas are not used');
    assert.ok(!g.some((l) => l.id === 'z1'), 'far-away units are not paired');
  }
  // Only lessons the learner may practise now.
  const g2 = pickConfusable(c, (l) => ['b1', 'c1'].includes(l.id), seeded(2), { pairs: {} });
  assert.deepEqual(g2.map((l) => l.id), ['b1', 'c1']);
});

test('pair data: every listed lesson id exists in its course', async () => {
  for (const [id, pairs] of Object.entries(PAIRS)) {
    const c = await course(id);
    for (const [a, b] of pairs) {
      assert.ok(c.byId[a], `${id}: ${a} exists`);
      assert.ok(c.byId[b], `${id}: ${b} exists`);
      assert.notEqual(c.byId[a].concept, c.byId[b].concept);
    }
  }
});

test('mixed drill: an idea question before each question, lessons alternate, mcq in the content format', () => {
  const c = fakeCourse();
  const group = [c.lessons[0], c.lessons[1]];
  const reserved = new Set(['a1.p0', 'a2.p0']);
  const entries = mixEntries(group, { rng: seeded(4), reserved, questions: 5 });
  assert.equal(entries.length, 10);
  for (let i = 0; i < entries.length; i += 2) {
    const idea = entries[i].item;
    const q = entries[i + 1].item;
    assert.equal(idea.kind, 'mcq');
    assert.equal(idea.fx.base, q.id);
    assert.equal(entries[i].lessonId, entries[i + 1].lessonId);
    assert.ok(!reserved.has(q.id), 'unit-test items are never used');
    assert.equal(idea.options.filter((o) => o.ok).length, 1, 'exactly one right option');
    assert.ok(idea.options.filter((o) => !o.ok).every((o) => o.why && !o.why.includes(c.lessons.find((l) => l.id === entries[i].lessonId).concept)), 'every wrong option has a why that does not name the answer');
    assert.ok(idea.explain && idea.prompt.length <= 300);
    const right = idea.options.findIndex((o) => o.ok);
    assert.equal(gradeMcq(idea, right), true, 'the normal grader accepts it');
    if (i >= 2) assert.notEqual(entries[i].lessonId, entries[i - 2].lessonId, 'the same idea never twice in a row');
  }
  const noCode = ideaItem({ id: 'q', kind: 'mcq', prompt: 'Which word starts a loop?', lang: 'python' }, group[0], group);
  assert.match(noCode.prompt, /Which word starts a loop/);
});

// ---------------------------------------------------------------- bug collection

test('bug collection: keeps the learner\'s code, dedupes, caps at 60, fixed ones go first', () => {
  const state = {};
  assert.equal(codeFromAnswer('Their code:\nprint(x)'), 'print(x)');
  assert.equal(codeFromAnswer('Their filled-in code:\nx = 1'), 'x = 1');
  assert.equal(saveBug(state, { itemId: 'i', lessonId: 'l', kind: 'mcq', code: 'x' }, 1), null, 'only write and fill');
  assert.equal(saveBug(state, { itemId: 'i', lessonId: 'l', kind: 'write', code: 'start\n', starter: 'start' }, 1), null, 'untouched starter is not a bug');
  const a = saveBug(state, { itemId: 'i1', lessonId: 'l1', kind: 'write', code: 'print(x)\n' }, 1);
  const b = saveBug(state, { itemId: 'i1', lessonId: 'l1', kind: 'write', code: 'print(x)   \n\n' }, 2);
  assert.equal(a, b, 'the same code for the same task is kept once');
  assert.equal(peekPractice(state).bugs.length, 1);
  assert.equal(b.n, 2);
  saveBug(state, { itemId: 'i1', lessonId: 'l1', kind: 'write', code: 'print(y)' }, 3);
  assert.equal(peekPractice(state).bugs.length, 2, 'different code is a different bug');
  assert.ok(markBugFixed(state, a.id, 4));
  assert.equal(markBugFixed(state, a.id, 5), false, 'fixed once');
  for (let i = 0; i < 70; i++) saveBug(state, { itemId: `k${i}`, lessonId: 'l2', kind: 'fill', code: `x = ${i}` }, 10 + i);
  const bugs = peekPractice(state).bugs;
  assert.equal(bugs.length, MAX_BUGS);
  assert.ok(!bugs.some((x) => x.id === a.id), 'the fixed bug was dropped first');
  assert.ok(bugs.some((x) => x.code === 'x = 69'), 'the newest are kept');
  assert.equal(saveBug(state, { itemId: 'big', lessonId: 'l', kind: 'write', code: 'x'.repeat(3000) }, 1), null, 'very long code is not kept');
});

test('bug hunt: the old code is the starter of the same task; fill bugs show the code first', () => {
  const state = {};
  const write = { id: 'l1.s5', kind: 'write', lang: 'python', prompt: 'Print the total.', starter: 'a = 2\n', solution: 'a = 2\nprint(a)', expectOutput: '2', hints: ['h1', 'h2'] };
  const fill = { id: 'l1.s3', kind: 'fill', lang: 'python', prompt: 'Fill in.', code: 'x = ___', blanks: [['1']], bank: ['1', '2'] };
  const lesson = { id: 'l1', steps: [write, fill], pool: [] };
  saveBug(state, { itemId: write.id, lessonId: 'l1', kind: 'write', code: 'a = 2\nprint(b)' }, 1);
  saveBug(state, { itemId: fill.id, lessonId: 'l1', kind: 'fill', code: 'x = 2' }, 2);
  saveBug(state, { itemId: 'gone.s1', lessonId: 'gone', kind: 'write', code: 'oops' }, 3);
  const list = openBugs(state, (lid, iid) => itemIn(lid === 'l1' ? lesson : null, iid));
  assert.equal(list.length, 2, 'bugs whose task no longer exists are skipped');
  assert.equal(openBugs(state, (lid, iid) => itemIn(lesson, iid), () => false).length, 0, 'locked lessons wait');
  const entries = bugEntries(list);
  const w = entries.find((e) => e.item && e.item.kind === 'write').item;
  assert.equal(w.starter, 'a = 2\nprint(b)');
  assert.ok(w.prompt.startsWith(BUG_PROMPT));
  assert.equal(w.solution, write.solution, 'same checks');
  assert.equal(w.expectOutput, '2');
  assert.deepEqual(w.hints, []);
  const teach = entries.find((e) => e.teach);
  assert.equal(teach.teach.code, 'x = 2');
  assert.ok(entries.indexOf(teach) < entries.findIndex((e) => e.item && e.item.kind === 'fill'), 'the old code comes first');
});

test('practice data: old saved states without fx work, and the data is created only when needed', () => {
  const state = { lessons: {} };
  assert.deepEqual(peekPractice(state).bugs, []);
  assert.equal(state.fx, undefined, 'reading does not change the state');
  const p = practiceData({ fx: { practice: { bugs: 'broken', ratings: null } } });
  assert.deepEqual(p.bugs, []);
  assert.deepEqual(p.ratings, {});
});
