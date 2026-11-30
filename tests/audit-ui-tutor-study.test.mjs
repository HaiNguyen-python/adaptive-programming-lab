// The chat tutor must not be offered to learners who take part in a research study.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
const { store } = await import('../js/store.js');
const { mountTutor, syncTutor, askNova } = await import('../js/ui/tutor-chat.js');

test('the tutor button is hidden and the chat cannot be opened during a study', () => {
  store.state = { profile: { id: 'p1', color: 'sky' }, settings: {}, study: null, concepts: {} };
  mountTutor();
  const fab = document.querySelector('.tutor-fab');
  const panel = document.querySelector('.tutor-panel');
  assert.ok(fab && panel);
  syncTutor();
  assert.notEqual(fab.style.display, 'none', 'shown for a normal learner');
  store.state.study = { id: 'S1', pid: 'P1' };
  syncTutor();
  assert.equal(fab.style.display, 'none', 'hidden in a study');
  askNova('hello');
  assert.equal(panel.hidden, true, 'askNova does not open the chat in a study');
});
