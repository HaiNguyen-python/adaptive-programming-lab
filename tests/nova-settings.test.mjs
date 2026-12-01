// Settings > Nova: the notebook switch, the list of notes with Delete, Clear all, and the plain sentence on storage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
dom.window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true });
dom.window.matchMedia = dom.window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));

const { store } = await import('../js/store.js');
const { newState } = await import('../js/engine/state.js');
const { settingsPage } = await import('../js/ui/settings.js');

function render(state) {
  store.state = state;
  store.profiles = { active: state.profile.id, list: [state.profile] };
  const root = document.createElement('div');
  settingsPage(root);
  return [...root.querySelectorAll('.set-group')].find((g) => g.querySelector('h2').textContent === 'Nova, your tutor');
}
const learner = () => newState({ id: 'p1', name: 'Mia', color: 'sky', code: 'L-ABCDEF', createdAt: Date.now() });

test('settings: the Nova section explains what is stored and where, in plain words', () => {
  const g = render(learner());
  assert.ok(g, 'the section exists');
  const text = g.textContent;
  assert.match(text, /Let Nova remember my goals and preferences/);
  assert.match(text, /stored on this device, and in your saved progress if you have an account/);
  assert.match(text, /sent to the tutor with your messages/);
  assert.match(text, /Nothing yet/);
  assert.equal(/null|undefined/.test(text), false);
  assert.deepEqual([...g.querySelectorAll('.seg button')].map((b) => b.textContent), ['Hint', 'Steps', 'Full answer']);
  const sw = g.querySelector('input[role="switch"]');
  assert.equal(sw.checked, true, 'on by default');
});

test('settings: notes can be deleted one by one or all at once, and the switch turns remembering off', () => {
  const s = learner();
  s.nova.notes = [{ key: 'goal', value: 'build a game', t: 1 }, { key: 'pace', value: 'slowly', t: 2 }, { key: 'level', value: 'beginner', t: 3 }];
  const g = render(s);
  assert.equal(g.querySelectorAll('.nova-note').length, 3);
  assert.match(g.querySelector('.nova-note').textContent, /Goal\s*build a game/);
  const del = g.querySelector('.nova-note button');
  assert.match(del.getAttribute('aria-label'), /Delete the note Goal: build a game/);
  del.click();
  assert.deepEqual(s.nova.notes.map((n) => n.key), ['pace', 'level']);
  assert.equal(g.querySelectorAll('.nova-note').length, 2);
  const clear = [...g.querySelectorAll('button')].find((b) => b.textContent === 'Clear all');
  clear.click();
  assert.deepEqual(s.nova.notes, []);
  assert.match(g.textContent, /Nothing yet/);
  const sw = g.querySelector('input[role="switch"]');
  sw.checked = false;
  sw.dispatchEvent(new dom.window.Event('change'));
  assert.equal(s.settings.novaMemory, false);
  assert.match(g.textContent, /The notebook is empty/);
});

test('settings: the Nova section is not shown in a study', () => {
  const s = learner();
  s.study = { id: 'S1', pid: 'P1' };
  assert.equal(render(s), undefined);
});
