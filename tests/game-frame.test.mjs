// The game frame (js/ui/gamebar.js) and the planet level map on Learn (js/ui/learn.js), outside a study.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync, readFileSync } from 'node:fs';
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
const { places, gameBar, gameDock, placesSheet } = await import('../js/ui/gamebar.js');
const { learnPage, lessonSheet } = await import('../js/ui/learn.js');
await catalog.loadAll();

function learner() {
  const s = newState({ id: 'g1', name: 'Mia', color: 'sky', code: 'L-GGGGGG', createdAt: Date.now() });
  s.onboarded = true;
  s.course = 'python';
  s.tour = 1;
  store.state = s;
  return s;
}

test('every place in the menu has a picture that exists and stays small', () => {
  const s = learner();
  const list = places(s);
  assert.ok(list.length >= 12);
  assert.equal(new Set(list.map((p) => p.id)).size, list.length, 'no place twice');
  const names = new Set(list.map((p) => p.icon));
  // The pictures used by the top bar and the dock as well.
  for (const n of ['coin', 'flame', 'brain', 'signpost', 'planet', 'rocket', 'target', 'laptop']) names.add(n);
  for (const n of names) {
    const f = new URL(`../assets/img/ui/${n}.webp`, import.meta.url);
    assert.ok(existsSync(f), `${n}.webp exists`);
    assert.ok(statSync(f).size < 20000, `${n}.webp is small`);
  }
});

test('the top bar has the way back, the title plate, Memory with its count and the menu', () => {
  const s = learner();
  const course = catalog.getCourse('python');
  const bar = gameBar({ state: s, id: 'learn', due: 3, course });
  assert.equal(bar.querySelector('.gb-back').getAttribute('href'), '#/universe');
  assert.equal(bar.querySelector('.gb-plate b').textContent, course.title);
  assert.match(bar.querySelector('.gb-plate small').textContent, /Planet/);
  assert.equal(bar.querySelector('.gb-memory .gb-badge').textContent, '3');
  assert.match(bar.querySelector('.gb-memory').getAttribute('aria-label'), /3 checks ready/);
  const other = gameBar({ state: s, id: 'review', due: 0, course: null });
  assert.equal(other.querySelector('.gb-plate b').textContent, 'Memory');
  assert.equal(other.querySelector('.gb-badge'), null, 'no badge when nothing is due');
});

test('the dock marks the current place and the menu lists every place as a link', () => {
  const s = learner();
  const dock = gameDock({ state: s, id: 'code', due: 0 });
  assert.equal(dock.querySelector('[aria-current="page"]').getAttribute('href'), '#/code');
  const sheet = placesSheet(s, 'me');
  const links = [...document.querySelectorAll('a.gb-place')];
  assert.equal(links.length, places(s).length);
  assert.ok(links.every((a) => /^#\/[a-z-]+$/.test(a.getAttribute('href'))));
  assert.equal(document.querySelector('.gb-place[aria-current="page"]').getAttribute('href'), '#/me');
  sheet.close();
});

test('Learn is a level map: one stop per lesson, the next one marked, locked stops after it, and stops open the lesson', () => {
  const s = learner();
  const py = catalog.getCourse('python');
  s.lessons[py.lessons[0].id] = { done: Date.now() - 86400000 };
  s.lessons[py.lessons[1].id] = { done: Date.now() - 86400000 };
  const root = document.createElement('div');
  document.body.append(root);
  learnPage(root);
  const stops = [...root.querySelectorAll('.rm-stop')];
  assert.equal(stops.length, py.lessons.length);
  assert.equal(root.querySelectorAll('.rm-sign').length, py.units.length, 'a signpost for every unit');
  assert.ok(stops[0].classList.contains('rm-stop--done') && stops[1].classList.contains('rm-stop--done'));
  assert.ok(stops[2].classList.contains('is-here') && stops[2].classList.contains('rm-stop--open'));
  assert.ok(stops[3].classList.contains('rm-stop--locked'));
  assert.equal(stops[0].querySelector('.rm-road'), null, 'no road before the first stop');
  assert.ok(stops[1].querySelector('.rm-road'), 'a road between stops');
  // Every stop sits on the map (0-100 % across), and the numbers count up along the road.
  stops.forEach((el, i) => {
    const x = parseFloat(el.style.getPropertyValue('--x'));
    assert.ok(x >= 15 && x <= 85, `stop ${i} at ${x}%`);
    assert.equal(el.querySelector('.rm-num').textContent, String(i + 1));
  });
  stops[2].querySelector('.rm-btn').click();
  const sheet = document.querySelector('.sheet');
  assert.ok(sheet, 'the lesson sheet opens');
  assert.ok(sheet.querySelector('.sheet-art'), 'with the planet beside the title');
  assert.equal(sheet.querySelector('h2').textContent, py.lessons[2].title);
  sheet.querySelector('.icon-btn').click();
  root.remove();
});

test('in a study the lesson sheet and Learn stay plain', () => {
  const s = learner();
  s.study = { id: 'S', pid: 'P' };
  const py = catalog.getCourse('python');
  lessonSheet(py, py.lessons[0]);
  const sheet = document.querySelector('.sheet');
  assert.equal(sheet.querySelector('.sheet-art'), null);
  sheet.querySelector('.icon-btn').click();
  const root = document.createElement('div');
  learnPage(root);
  assert.equal(root.querySelector('.rm'), null);
  assert.ok(root.querySelector('.map'));
});

test('the game stylesheet is loaded after the Universe one and only animates transforms and opacity', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.indexOf('css/game.css') > html.indexOf('css/fx-universe.css'));
  const css = readFileSync(new URL('../css/game.css', import.meta.url), 'utf8');
  for (const [, body] of css.matchAll(/@keyframes [\w-]+ \{([^@]*?)\}\s*\n/g)) {
    for (const [, prop] of body.matchAll(/([a-z-]+)\s*:/g)) assert.ok(['transform', 'opacity'].includes(prop), `animates ${prop}`);
  }
  assert.match(css, /prefers-reduced-motion/);
});

test('with two learners on the device, the avatar opens "Choose a player" and a tap switches learner', async () => {
  const { store } = await import('../js/store.js');
  const { avatarButton, playersSheet } = await import('../js/ui/gamebar.js');
  const s = learner();
  store.profiles = { active: 'g1', list: [{ id: 'g1', name: 'Mia', color: 'sky' }] };
  assert.equal(avatarButton(s, 'Lv 1').tagName, 'A', 'one learner: the avatar is the link to Me');
  store.profiles = { active: 'g1', list: [{ id: 'g1', name: 'Mia', color: 'sky' }, { id: 'g2', name: 'Leo', color: 'ember' }] };
  assert.equal(avatarButton(s, 'Lv 1').tagName, 'BUTTON');
  const sheet = playersSheet(s);
  const tiles = [...document.querySelectorAll('.gb-player')];
  assert.equal(tiles.length, 3, 'two learners and "Add a learner"');
  assert.equal(tiles[0].getAttribute('aria-pressed'), 'true');
  assert.match(tiles[2].textContent, /Add a learner/);
  sheet.close();
});

test('"Random" on the map opens a finished lesson to practise, or the next lesson when none is finished', () => {
  const s = learner();
  const py = catalog.getCourse('python');
  const root = document.createElement('div');
  document.body.append(root);
  learnPage(root);
  const btn = [...root.querySelectorAll('.rm-pill')].find((b) => /Random/.test(b.textContent));
  assert.ok(btn);
  btn.click();
  assert.equal(document.querySelector('.sheet h2').textContent, py.lessons[0].title, 'nothing finished: the next lesson');
  document.querySelector('.sheet .icon-btn').click();
  s.lessons[py.lessons[0].id] = { done: Date.now() - 864e5 };
  s.lessons[py.lessons[1].id] = { done: Date.now() - 864e5 };
  for (let i = 0; i < 5; i++) {
    btn.click();
    const t = document.querySelector('.sheet h2').textContent;
    assert.ok([py.lessons[0].title, py.lessons[1].title].includes(t), t);
    document.querySelector('.sheet .icon-btn').click();
  }
  root.remove();
});

test('a sheet closes when the learner moves to another page', async () => {
  const { openSheet } = await import('../js/ui/common.js');
  location.hash = '#/learn';
  openSheet({ title: 'Test sheet', body: 'x' });
  assert.ok(document.querySelector('.sheet'));
  location.hash = '#/universe';
  window.dispatchEvent(new window.Event('hashchange'));
  assert.equal(document.querySelector('.sheet'), null);
});

test('"Get the app": a Learn notice after 2 finished lessons, gone after "Not now"; a tile in the Menu', async () => {
  const { registry } = await import('../js/features/registry.js');
  await import('../js/features/install-app.js');
  const s = learner();
  const py = catalog.getCourse('python');
  const nudgeOf = () => registry.notices.map((f) => f({ state: s, course: py })).flat().find((n) => n && n.classList && n.classList.contains('notice--install'));
  localStorage.removeItem('hcl.installNudge');
  assert.equal(nudgeOf(), undefined, 'not before 2 lessons');
  s.lessons[py.lessons[0].id] = { done: Date.now() };
  s.lessons[py.lessons[1].id] = { done: Date.now() };
  const n = nudgeOf();
  assert.ok(n);
  [...n.querySelectorAll('button')].find((b) => /Not now/.test(b.textContent)).click();
  assert.equal(nudgeOf(), undefined, 'dismissed');
  const { placesSheet } = await import('../js/ui/gamebar.js');
  const sheet = placesSheet(s, 'learn');
  assert.ok([...document.querySelectorAll('.gb-place')].some((x) => /Get the app/.test(x.textContent)));
  sheet.close();
});
