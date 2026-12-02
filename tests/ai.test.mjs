// Tests for Nova's in-lesson AI help in the app, with a fake server (no network). The server side is tests/ai-function.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSES } from '../content/index.js';
import u1 from '../content/python/u1-first-steps.js';
import { normalizeCourse } from '../js/engine/content.js';
import { setTransport, generateHelp, leaksAnswer, answerForms, taskContext, feedbackOnExplanation, playgroundHint, aiActive } from '../js/ai.js';
import { runJs } from '../tools/jsrun.mjs';

const course = normalizeCourse(COURSES.find((c) => c.id === 'python'), { units: [u1] });
const lesson = course.byId['py-numbers'];
const write = lesson.steps.find((s) => s.kind === 'write');
const fill = course.byId['py-print'].steps.find((s) => s.kind === 'fill');

/** A fake server: returns `payload` as the model's JSON answer (or fails with `error`) and records the requests. */
function fake(payload, { error = null } = {}) {
  const calls = [];
  setTransport(async (req) => {
    calls.push(req);
    if (error) throw Object.assign(new Error(error), { code: error });
    return { data: payload, model: "claude-sonnet-5-5", usage: { input_tokens: 10, output_tokens: 5 } };
  });
  return calls;
}

test('the answer key is never sent, and the leak guard knows every form of the answer', () => {
  const ctx = taskContext({ lesson, item: write, attempt: 'Their code:\nprint(price + tickets)', feedback: 'Wrong total' });
  assert.ok(!ctx.includes('price * tickets'), 'the solution is not in the prompt');
  assert.ok(ctx.includes('print(price + tickets)'), 'the learner attempt is in the prompt');
  assert.ok(answerForms(write).some((f) => f.includes('price * tickets')));
  assert.equal(leaksAnswer('Try `print(price * tickets)`', write), true);
  assert.equal(leaksAnswer('Try   PRINT( price*tickets )', write), true, 'spacing and case do not hide a leak');
  assert.equal(leaksAnswer('Which operator multiplies two numbers?', write), false);
  assert.equal(leaksAnswer('Use `print("Pizza time!")` here', fill), true, 'the filled-in line of a fill item counts as the answer');
});

test('hints: the chosen kind is written by the server; only task data is sent, never the answer key or a prompt', async () => {
  const calls = fake({ hint: "Which operator multiplies?", question: "In your words, what does * do here?" });
  const h = await generateHelp({ arm: "explain", lesson, item: write, attempt: "x" });
  assert.deepEqual([h.kind, h.hint, h.question], ["explain", "Which operator multiplies?", "In your words, what does * do here?"]);
  assert.equal(calls[0].task, "explain");
  assert.equal(calls[0].lang, "python");
  assert.equal(calls[0].previous, false);
  assert.ok(!JSON.stringify(calls[0]).includes("price * tickets"), "the solution is never sent");
  assert.ok(!("system" in calls[0]) && !("model" in calls[0]), "the prompt and the model are chosen by the server");
  await generateHelp({ arm: "hint", lesson, item: write, previous: ["Look at the operator."] });
  assert.equal(calls[1].task, "hint");
  assert.equal(calls[1].previous, true);
});

test('a hint that contains the answer is rejected (the app then shows the written hint)', async () => {
  fake({ hint: 'Just write print(price * tickets).' });
  await assert.rejects(generateHelp({ arm: 'hint', lesson, item: write }), (e) => e.code === 'leak');
});

test('server errors (refusal, limit, signed out, offline) fall back to written help', async () => {
  for (const code of ["refusal", "max_tokens", "limit", "signin", "network"]) {
    fake(null, { error: code });
    await assert.rejects(generateHelp({ arm: "hint", lesson, item: write }), (e) => e.code === code);
  }
  fake({});
  await assert.rejects(generateHelp({ arm: "hint", lesson, item: write }), (e) => e.code === "format", "an empty hint is not shown");
});

const workedJs = {
  title: 'Snack boxes', problem: 'Each box holds 5 snacks. Print the snacks in 3 boxes.',
  steps: [{ label: 'Name the values', text: 'Store both numbers.', code: 'const box = 5;' }, { label: 'Multiply', text: 'Use *.', code: '' }, { label: 'Show it', text: 'Print the result.', code: '' }],
  code: 'const box = 5;\nconst boxes = 3;\nconsole.log(box * boxes);',
};
const jsItem = { ...write, lang: 'javascript', solution: 'console.log(price * tickets);', starter: '' };
const runner = async (lang, code) => { const r = runJs(code); return { out: r.out, err: r.err ? { name: r.err, message: r.msg } : null }; };

test('an AI worked example is run, and the real output is shown', async () => {
  fake(workedJs);
  const w = await generateHelp({ arm: 'worked', lesson, item: jsItem, run: runner });
  assert.equal(w.worked.output, '15', 'the output comes from running the code, not from the model');
  assert.equal(w.worked.steps.length, 3);
  assert.equal(w.worked.steps[1].code, undefined, 'empty step code is dropped');
  fake({ ...workedJs, code: 'console.log(box * boxes);' });
  await assert.rejects(generateHelp({ arm: 'worked', lesson, item: jsItem, run: runner }), (e) => e.code === 'invalid_example');
  fake({ ...workedJs, code: 'const price = 1;\nconst tickets = 2;\nconsole.log(price * tickets);' });
  await assert.rejects(generateHelp({ arm: 'worked', lesson, item: jsItem, run: runner }), (e) => e.code === 'leak', 'an example that is the learner task itself is rejected');
});

test('feedback on explanations and playground hints', async () => {
  fake({ hint: 'Good: you saw that * multiplies. What does the + do instead?' });
  const fb = await feedbackOnExplanation({ lesson, item: write, hint: 'h', explanation: 'I need to multiply' });
  assert.match(fb.text, /multiplies/);
  fake({ hint: 'Look at line 2: is the name spelled the same as on line 1?' });
  const ph = await playgroundHint({ lang: 'python', code: 'x = 1\nprint(y)', error: 'NameError' });
  assert.match(ph.text, /line 2/);
});

test('AI help needs a signed-in account; a learner can switch it off; in a study only when the study link turns it on', () => {
  const mem = {};
  globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
  const state = { settings: { ai: {} }, study: null };
  assert.equal(aiActive(state), false, "signed out");
  mem["hcl.account"] = JSON.stringify({ access: "t", refresh: "r", expires: Date.now() + 3600000, email: "learner@example.com", userId: "u1" });
  assert.equal(aiActive(state), true, "on by default when signed in");
  assert.equal(aiActive({ settings: { ai: { off: true } }, study: null }), false, "switched off by the learner");
  assert.equal(aiActive({ settings: { ai: { enabled: false, model: "claude-opus-5-5" } }, study: null }), true, "old settings from the key era do not switch it off");
  assert.equal(aiActive({ ...state, study: { id: "S" } }), false, "a study without ai=1 never uses AI");
  assert.equal(aiActive({ settings: { ai: {} }, study: { id: "S", ai: true } }), true, "a study with ai=1 uses it");
  delete globalThis.localStorage;
});
