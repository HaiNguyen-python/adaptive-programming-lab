import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
if (!dom.window.matchMedia) dom.window.matchMedia = () => ({ matches: false, addEventListener() {} });

const { store } = await import('../js/store.js');
const catalog = await import('../js/catalog.js');
const { newState } = await import('../js/engine/state.js');
const { dayKey } = await import('../js/engine/mastery.js');
const { now } = await import('../js/app.js');
const { openWelcome } = await import('../js/ui/welcome.js');
const { learnPage } = await import('../js/ui/learn.js');
await catalog.loadAll();
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const click = (sel, txt) => {
  const b = [...document.querySelectorAll(sel)].find((x) => !txt || x.textContent.includes(txt));
  assert.ok(b, `${sel} ${txt || ''}`);
  b.click();
};
const next = () => click('.welcome-foot .btn:last-child');

test('goal step recommends one course with a reason and the first lesson, and lets the learner pick another', async () => {
  store.state = null;
  let done = null;
  openWelcome({ onDone: (r) => { done = r; } });
  next(); // hero to name
  next(); // name to goal question
  assert.match(document.querySelector('.welcome').textContent, /What would you like to do\?/);
  assert.equal(document.querySelectorAll('.aim-choices .choice').length, 7);
  assert.match(document.querySelector('.welcome-foot').textContent, /Skip for now/);
  click('.aim-choices .choice', 'Build software in a team');
  await tick(80);
  const t = document.querySelector('.welcome').textContent;
  assert.match(t, /Git/);
  assert.match(document.querySelector('.aim-order').textContent, /JavaScript, then Git, then TypeScript, then Software Engineering/);
  assert.match(t, /First lesson/);
  assert.ok(document.querySelector('.aim-why').textContent.length > 20);
  click('.aim-links .btn', 'different course');
  assert.ok(document.querySelectorAll('.welcome .choices .choice').length >= 15);
  click('.welcome .choice', 'Python');
  assert.match(document.querySelector('.aim-kicker').textContent, /Your choice/);
  next(); // accept: the course step is skipped
  assert.match(document.querySelector('.welcome').textContent, /How much do you want to learn each day/);
  next();
  next();
  assert.equal(store.state.goal, 'teamwork');
  assert.equal(store.state.course, 'python');
  assert.ok(done);
});

test('skipping the goal question keeps the course step and saves no goal', () => {
  store.state = null;
  openWelcome({ onDone: () => {} });
  next();
  next();
  next(); // Skip for now
  assert.match(document.querySelector('.welcome').textContent, /What do you want to learn first/);
  next();
  next();
  next();
  assert.equal(store.state.goal, null);
});

test('the Learn hero shows the lesson, two rings and one primary button', () => {
  const s = newState({ id: 'h1', name: 'Mia', color: 'sky', code: 'L-ZZZZZZ', createdAt: Date.now() });
  s.course = 'python';
  s.onboarded = true;
  s.tour = 1;
  const py = catalog.getCourse('python');
  s.lessons[py.lessons[0].id] = { done: now() - 86400000 };
  s.xp = 30;
  s.days[dayKey(now())] = 30;
  store.state = s;
  const root = document.createElement('div');
  document.body.append(root);
  learnPage(root);
  // Outside a study, Learn is the planet's level map: the next lesson sits on the quest board beside the road.
  const card = root.querySelector('section.qb-next');
  assert.ok(card);
  assert.equal(card.querySelector('.next-title').textContent, py.lessons[1].title);
  assert.equal(card.querySelectorAll('.pring').length, 2);
  assert.equal(card.querySelectorAll('.btn--primary').length, 1);
  assert.match(card.querySelector('.hero-greet').textContent, /Mia/);
  assert.match(card.textContent, /20 XP to go/);
  assert.equal(root.querySelectorAll('.rm-stop').length, py.lessons.length, 'one stop on the road for every lesson');
  assert.equal(root.querySelectorAll('.rm-stop--done').length, 1);
  assert.equal(root.querySelectorAll('.rm-stop.is-here').length, 1);
  assert.ok(root.querySelector('.share-btn'), 'streak share button');
  assert.ok(!/NaN|undefined/.test(root.innerHTML));
  // In a study the classic screen stays: the hero, the course map and no sharing.
  s.study = { id: 'S', pid: 'P' };
  const r2 = document.createElement('div');
  learnPage(r2);
  const hero = r2.querySelector('section.hero');
  assert.ok(hero);
  assert.equal(hero.querySelector('.next-title').textContent, py.lessons[1].title);
  assert.equal(hero.querySelectorAll('.pring').length, 2);
  assert.ok(r2.querySelector('.map'), 'course map stays');
  assert.equal(r2.querySelector('.rm'), null, 'no game map in studies');
  assert.equal(r2.querySelector('.share-btn'), null, 'no share in studies');
  root.remove();
});
