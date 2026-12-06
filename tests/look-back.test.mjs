// Looking back in a lesson: the learner can re-read the steps already passed, read-only, and come back to the step
// they were on exactly as they left it. Not offered in a study or on a "one try, no help" check.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement', 'history']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
dom.window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true });
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};
dom.window.matchMedia = dom.window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));

const { store } = await import('../js/store.js');
const catalog = await import('../js/catalog.js');
const { newState } = await import('../js/engine/state.js');
const { now } = await import('../js/app.js');
const { startLesson } = await import('../js/engine/tutor.js');
const { openPlayer } = await import('../js/ui/player.js');

await catalog.loadAll();
const course = catalog.courses().find((c) => c.id === 'python');
const lesson = course.lessons[0];

function open({ study = null } = {}) {
  store.state = newState({ id: 'p1', name: 'Mia', color: 'sky', code: 'L-ABCDEF', createdAt: Date.now() });
  store.state.course = 'python';
  if (study) store.state.study = study;
  const session = startLesson({ state: store.state, course, lesson, now: now() });
  return { session, player: openPlayer({ session, course }) };
}
const backBtn = () => document.querySelector('.player-back');
const mainBtn = () => document.querySelector('.player-bar .btn--lg');
const buttonNamed = (name) => [...document.querySelectorAll('.player-bar button')].find((b) => b.textContent === name);

test('no look-back on the first step; after Continue the first step can be read again and the learner comes back', () => {
  const { session, player } = open();
  assert.ok(backBtn().hidden, 'nothing to look back at yet');
  const firstTitle = lesson.steps[0].title;
  assert.match(document.querySelector('.player-stage').textContent, new RegExp(firstTitle));
  mainBtn().click(); // Continue past the teach card
  assert.equal(session.pos, 1);
  assert.ok(!backBtn().hidden, 'the look-back button shows once a step was passed');
  const onScreen = document.querySelector('.player-stage').firstElementChild;

  backBtn().click();
  const stage = document.querySelector('.player-stage');
  assert.match(stage.textContent, /Looking back/);
  assert.match(stage.textContent, new RegExp(firstTitle));
  assert.match(stage.textContent, /Earlier step 1 of 1/);
  assert.ok(backBtn().hidden, 'the button hides while looking back');
  assert.ok(buttonNamed('Earlier').disabled && buttonNamed('Later').disabled);

  buttonNamed('Back to my step').click();
  assert.equal(document.querySelector('.player-stage').firstElementChild, onScreen, 'the same step is back, not a new copy');
  assert.equal(session.pos, 1, 'looking back does not move the session');
  assert.ok(!backBtn().hidden);
  player.close();
});

test('a finished exercise is shown with its answer, and Earlier/Later move between steps', async () => {
  const { session, player } = open();
  mainBtn().click(); // teach card
  const item = session.queue[session.pos].item;
  assert.equal(item.kind, 'predict');
  const opt = [...document.querySelectorAll('.opts .opt')].find((b) => b.querySelector('.opt-text').textContent.trim() === String(item.answer).trim());
  if (opt) opt.click();
  else {
    const ta = document.querySelector('.player-stage textarea');
    ta.value = item.answer;
    ta.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  }
  mainBtn().click(); // Check
  await new Promise((r) => setTimeout(r, 30));
  const results = session.results.length;
  assert.equal(results, 1);
  mainBtn().click(); // Continue
  assert.equal(session.pos, 2);

  backBtn().click();
  let text = document.querySelector('.player-stage').textContent;
  assert.match(text, /Earlier step 2 of 2/);
  assert.match(text, /The answer/);
  assert.ok(buttonNamed('Later').disabled);
  buttonNamed('Earlier').click();
  text = document.querySelector('.player-stage').textContent;
  assert.match(text, /Earlier step 1 of 2/);
  assert.match(text, new RegExp(lesson.steps[0].title));
  buttonNamed('Later').click();
  assert.match(document.querySelector('.player-stage').textContent, /Earlier step 2 of 2/);
  buttonNamed('Back to my step').click();
  assert.equal(session.results.length, results, 'looking back records nothing');
  assert.equal(session.pos, 2);
  player.close();
});

test('not offered in a study', () => {
  const { player } = open({ study: { id: 'demo', pid: 'P1' } });
  mainBtn().click();
  assert.ok(backBtn().hidden);
  player.close();
});
