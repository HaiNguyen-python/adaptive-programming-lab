// The animated welcome (first visit) and the "welcome back" splash (returning learners).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"><button id="focus-me">x</button></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement', 'KeyboardEvent']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
// Reduced motion on: the splash closes without waiting for its leaving animation.
dom.window.matchMedia = (q) => ({ matches: /reduce/.test(q), addEventListener() {} });

const { store } = await import('../js/store.js');
const { newState } = await import('../js/engine/state.js');
const { COURSES } = await import('../content/index.js');
const { openWelcome } = await import('../js/ui/welcome.js');
const { splashModel, showSplash, splashSeen, SPLASH_MS } = await import('../js/ui/splash.js');
const { normalizeStep } = await import('../js/engine/content.js');

const DAY = 86400000;
const learner = (name = 'Minh Anh') => newState({ id: 'p1', name, color: 'ember', code: 'L-TEST01', createdAt: Date.now() - 10 * DAY });

test('the welcome hero shows the logo, the course logos around Nova, the motto and the real course count', () => {
  store.state = null;
  openWelcome({ onDone() {} });
  const w = document.querySelector('.welcome');
  assert.ok(w.classList.contains('welcome--hero'));
  assert.ok(w.querySelector('.wl-brand img'), 'brand logo');
  assert.ok(w.querySelector('.wl-sky'), 'animated background');
  const sats = w.querySelectorAll('.wl-orbit .wl-sat');
  assert.ok(sats.length >= 10 && sats.length <= COURSES.length, `orbit has ${sats.length} course logos`);
  assert.match(w.textContent, /Learn to code\./);
  assert.match(w.textContent, /Make it stick\./);
  assert.match(w.textContent, new RegExp(`${COURSES.length} courses to explore`));
  assert.equal(w.querySelector('.wl-term').getAttribute('aria-hidden'), 'true', 'the typing line is hidden from screen readers');
  // Next step: the hero look and the typing stop, the background stays
  document.querySelector('.welcome-foot .btn:last-child').click();
  assert.ok(!w.classList.contains('welcome--hero'));
  assert.equal(w.querySelectorAll('.wl-sky').length, 1);
  assert.equal(w.querySelector('.wl-term'), null);
  w.remove();
});

test('splash words: name, then memory checks, then streak, then a tip', () => {
  const now = Date.now();
  const s = learner();
  const plain = splashModel(s, now, 0);
  assert.match(plain.title, /^(Good (morning|afternoon|evening)|Welcome back|Hi|Hello)[^!]*, Minh!$|Minh!$/);
  assert.ok(plain.line.length > 20);
  assert.match(splashModel(s, now, 1).line, /^One memory check is ready/);
  assert.match(splashModel(s, now, 4).line, /^4 memory checks are ready/);
  const noName = splashModel(learner(''), now, 0);
  assert.doesNotMatch(noName.title, /,\s*!/);
});

test('the splash shows once per visit, blocks the page while open, and closes with Escape', async () => {
  const s = learner();
  store.state = s;
  const before = JSON.stringify(s);
  const app = document.getElementById('app');
  document.getElementById('focus-me').focus();
  let closed = 0;
  assert.equal(splashSeen(), false);
  showSplash({ state: s, now: Date.now(), due: 2, onClose: () => { closed++; } });
  assert.equal(splashSeen(), true);
  const root = document.querySelector('.splash');
  assert.ok(root);
  assert.equal(root.getAttribute('role'), 'dialog');
  assert.ok(root.querySelector('img[src*="haiedutech-logo"]'));
  assert.match(root.textContent, /Minh/);
  assert.match(root.textContent, /2 to check/);
  assert.equal(app.inert, true);
  assert.equal(document.activeElement.textContent, 'Keep learning');
  document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(document.querySelector('.splash'), null);
  assert.equal(app.inert, false);
  assert.equal(closed, 1);
  assert.equal(document.activeElement.id, 'focus-me', 'focus goes back');
  assert.equal(JSON.stringify(s), before, 'the splash changes nothing in the learner state');
});

test('the splash closes by itself after a few seconds', async () => {
  sessionStorage.clear();
  let closed = 0;
  showSplash({ state: learner(), now: Date.now(), onClose: () => { closed++; } });
  assert.ok(document.querySelector('.splash'));
  await new Promise((r) => setTimeout(r, SPLASH_MS + 450));
  assert.equal(document.querySelector('.splash'), null);
  assert.equal(closed, 1);
});

test('predict options written as lists of lines are shown as lines, and shell items get their own question', () => {
  const lesson = { id: 'l1' };
  const s = normalizeStep({ kind: 'predict', code: '$ ls', answer: ['a', 'b'], options: [['b', 'a'], 'a b'] }, 's1', lesson, { lang: 'shell' }, false);
  assert.deepEqual(s.options, ['b\na', 'a b']);
  assert.equal(s.answer, 'a\nb');
  assert.equal(s.mode, 'choose');
  assert.equal(s.prompt, 'What does the last command print?');
  const py = normalizeStep({ kind: 'predict', code: 'print(1)', answer: '1' }, 's2', lesson, { lang: 'python' }, false);
  assert.equal(py.prompt, 'What does this code print?');
  assert.equal(py.mode, 'type');
});
