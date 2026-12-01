// The lesson player on a phone: the Back button asks before leaving, the on-screen keyboard never hides the Check button,
// and a failed code runner does not push the buttons off the screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function open() {
  store.state = newState({ id: 'p1', name: 'Mia', color: 'sky', code: 'L-ABCDEF', createdAt: Date.now() });
  store.state.course = 'python';
  const session = startLesson({ state: store.state, course, lesson, now: now() });
  return openPlayer({ session, course });
}

test('Back button asks before leaving a lesson, and leaving removes the extra history entry', async () => {
  const before = dom.window.history.length;
  const p = open();
  assert.equal(dom.window.history.length, before + 1, 'one entry was added for the player');
  dom.window.dispatchEvent(new dom.window.PopStateEvent('popstate'));
  await tick();
  assert.ok(document.querySelector('#layer .backdrop'), 'the leave question is shown');
  assert.match(document.querySelector('#layer').textContent, /Leave this session/);
  assert.ok(document.querySelector('.player'), 'the lesson is still there');
  [...document.querySelectorAll('#layer button')].find((b) => b.textContent === 'Leave').click();
  await tick();
  assert.ok(!document.querySelector('.player'), 'the player closed after Leave');
  p.close();
});

test('the on-screen keyboard shrinks the player to the visible part of the screen', () => {
  const vv = Object.assign(new dom.window.EventTarget(), { height: 844, offsetTop: 0 });
  dom.window.innerHeight = 844;
  dom.window.visualViewport = vv;
  const p = open();
  const root = document.querySelector('.player');
  vv.height = 450;
  vv.dispatchEvent(new dom.window.Event('resize'));
  assert.equal(root.style.height, '450px');
  assert.ok(root.classList.contains('kb-open'));
  vv.height = 844;
  vv.dispatchEvent(new dom.window.Event('resize'));
  assert.equal(root.style.height, '');
  assert.ok(!root.classList.contains('kb-open'));
  p.close();
  delete dom.window.visualViewport;
});

test('the player layout cannot be widened by its content, and the bar wraps on narrow screens', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.match(css, /\.player \{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(css, /\.stage \{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(css, /\.player-bar-in \{[^}]*flex-wrap: wrap/);
});
