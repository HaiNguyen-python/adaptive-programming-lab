// The class goal on the class page (js/ui/classroom.js): the teacher sets a goal, members see it under their class.
// No network: fetch is faked by URL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement', 'navigator', 'CSS']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
if (!dom.window.matchMedia) dom.window.matchMedia = () => ({ matches: false, addEventListener() {} });

const { store } = await import('../js/store.js');
const { newState } = await import('../js/engine/state.js');
const { classPage } = await import('../js/ui/classroom.js');
const { backend } = await import('../js/features/class-goals-core.js');

const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 3000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error('timeout'); await tick(10); } };
localStorage.setItem('hcl.account', JSON.stringify({ access: 't', refresh: 'r', expires: Date.now() + 3600000, email: 't@e.st', userId: 'teacher' }));

let goal = null;
let missing = false;
let joined = [];
const sent = [];
globalThis.fetch = async (url, opts = {}) => {
  const u = decodeURIComponent(String(url));
  const body = opts.body ? JSON.parse(opts.body) : null;
  sent.push([u, body]);
  const reply = (j, status = 200) => ({ ok: status < 400, status, json: async () => j });
  if (missing && /rpc\/codelab_(set_class_goal|class_goal_)/.test(u)) return reply({ code: 'PGRST202', message: 'Could not find the function in the schema cache' }, 404);
  if (u.includes('codelab_classes?teacher_id')) return reply([{ id: 'k1', name: '7B', code: 'ABC234', created_at: '2026-11-01' }]);
  if (u.includes('codelab_class_members?user_id')) return reply(joined);
  if (u.includes('codelab_class_members?class_id')) return reply([{ user_id: 's1', display_name: 'Mia', joined_at: '2026-11-02' }, { user_id: 's2', display_name: 'Leo', joined_at: '2026-11-02' }]);
  if (u.includes('codelab_progress?user_id')) return reply([]);
  if (u.endsWith('rpc/codelab_class_goal_status')) return reply(goal ? [{ metric: goal.metric, target: goal.target, total: 7, helpers: 1, members: 2 }] : []);
  if (u.endsWith('rpc/codelab_set_class_goal')) { goal = body.p_metric ? { metric: body.p_metric, target: body.p_target } : null; return reply(null, 204); }
  if (u.endsWith('rpc/codelab_class_goal_sync')) return reply([{ class_id: 'k9', class_name: 'Coding club', metric: 'lessons', target: 30, total: 12, helpers: 4, members: 9, mine: 2 }]);
  return reply([]);
};

function learner(study = null) {
  const s = newState({ id: 'p1', name: 'Tia', color: 'sky', code: 'L-TTTTTT', createdAt: 0 });
  s.onboarded = true;
  if (study) s.study = study;
  store.state = s;
  return s;
}
const root = document.getElementById('app');
const openClass = async () => {
  await classPage(root);
  root.querySelector('.class-card').click();
  await until(() => root.querySelector('.class-table') || root.textContent.includes('No students yet'));
};

test('teacher sets a weekly goal and then sees the shared progress, with no ranking', async () => {
  learner();
  await openClass();
  await until(() => root.querySelector('.fx-class-form'));
  const card = root.querySelector('.fx-class-card');
  assert.match(card.textContent, /Class goal this week/);
  assert.match(card.textContent, /A suggestion for 2 students: about 10 memory checks each, 20 together/);
  [...card.querySelectorAll('.seg button')].find((b) => b.textContent === 'Lessons').click();
  assert.equal(card.querySelector('input.fx-class-target').value, '6', 'the suggestion follows the kind of goal');
  card.querySelector('input.fx-class-target').value = '30';
  [...card.querySelectorAll('button')].find((b) => b.textContent === 'Set goal').click();
  await until(() => root.querySelector('.fx-class-card [role="progressbar"]'));
  assert.deepEqual(sent.find(([u]) => u.endsWith('rpc/codelab_set_class_goal'))[1], { p_class: 'k1', p_metric: 'lessons', p_target: 30 });
  const t = root.querySelector('.fx-class-card').textContent;
  assert.match(t, /Our class finishes 30 lessons this week/);
  assert.match(t, /7 of 30 so far this week/);
  assert.match(t, /1 of 2 students helped this week/);
  assert.doesNotMatch(t, /Mia|Leo/, 'no student is named in the goal');
});

test('without the backend the teacher sees one quiet line and the rest of the class page works', async () => {
  learner();
  missing = true;
  backend.missing = false;
  await openClass();
  await until(() => /not switched on/.test(root.querySelector('.fx-class-card').textContent));
  assert.ok(root.querySelector('.class-table'), 'the student table is still there');
  missing = false;
  backend.missing = false;
});

test('in a study the class page shows no goal at all', async () => {
  learner({ id: 'S1', pid: 'P1' });
  joined = [{ class_id: 'k9', display_name: 'Tia', joined_at: '2026-11-02', classes: { name: 'Coding club', teacher_id: 'x' } }];
  const before = sent.length;
  await openClass();
  await tick(60);
  assert.equal(root.querySelector('.fx-class-card'), null);
  assert.ok(!sent.slice(before).some(([u]) => /class_goal|set_class_goal/.test(u)), 'no goal calls in a study');
  await classPage(root);
  await tick(60);
  assert.equal(root.querySelector('.fx-class-slot:not([hidden])'), null);
});

test('a member sees the goal of their class under it, with their own part', async () => {
  learner();
  joined = [{ class_id: 'k9', display_name: 'Tia', joined_at: '2026-11-02', classes: { name: 'Coding club', teacher_id: 'x' } }];
  await classPage(root);
  await until(() => root.querySelector('.fx-class-slot:not([hidden])'));
  const slot = root.querySelector('.fx-class-slot');
  assert.match(slot.textContent, /Our class finishes 30 lessons this week/);
  assert.match(slot.textContent, /You added 2/);
  assert.match(slot.textContent, /4 people have helped so far/);
});
