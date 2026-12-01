// Milestones, outfits, Nova's drawing with outfits, and the celebration and wardrobe UI.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
dom.window.matchMedia = () => ({ matches: false });

const { store } = await import('../js/store.js');
const { newState, repairState } = await import('../js/engine/state.js');
const { snapshot, detectMilestones, markShown } = await import('../js/engine/milestones.js');
const { unlockedOutfits, equippedOutfit, OUTFITS } = await import('../js/engine/outfits.js');
const { novaSvg, NOVA_COLORS, logoSvg } = await import('../js/lib/art.js');
const { OUTFIT_IDS } = await import('../js/lib/nova-outfits.js');
const { celebrate } = await import('../js/ui/celebrate.js');
const { wardrobeCard } = await import('../js/ui/wardrobe.js');
const { setEffects } = await import('../js/lib/effects.js');
const { dayKey } = await import('../js/engine/mastery.js');
const { now } = await import('../js/app.js');

const DAY = 86400000;
const T = now();
const mk = () => newState({ id: 'p', name: 'Mia', color: 'sky', code: 'L-AAAAAA', createdAt: 1 });
const snap = (o = {}) => ({ level: 1, badges: [], streak: 0, courses: [], ...o });
const course = { id: 'py', title: 'Python', lessons: [{ id: 'a' }, { id: 'b' }], units: [{ id: 'u', lessons: [{ id: 'a' }, { id: 'b' }] }] };

test('milestones: each rule', () => {
  const s = mk();
  assert.deepEqual(detectMilestones(snap(), snap(), s), []);
  assert.deepEqual(detectMilestones(snap(), snap({ level: 3 }), s).map((m) => m.id), ['level:3']);
  assert.deepEqual(detectMilestones(snap({ streak: 2 }), snap({ streak: 3 }), s).map((m) => m.id), ['streak:3']);
  assert.deepEqual(detectMilestones(snap({ streak: 6 }), snap({ streak: 7 }), s).map((m) => m.id), ['streak:7']);
  assert.deepEqual(detectMilestones(snap({ streak: 13 }), snap({ streak: 14 }), s).map((m) => m.id), ['streak:14']);
  assert.deepEqual(detectMilestones(snap({ streak: 29 }), snap({ streak: 30 }), s).map((m) => m.id), ['streak:30']);
  assert.deepEqual(detectMilestones(snap({ streak: 4 }), snap({ streak: 5 }), s), []);
  const b = detectMilestones(snap(), snap({ badges: ['built-to-last'] }), s);
  assert.equal(b[0].kind, 'badge');
  assert.equal(b[0].icon, 'lantern');
  const c = detectMilestones(snap(), snap({ courses: ['py'] }), s, [course]);
  assert.equal(c[0].kind, 'course');
  assert.equal(c[0].title, 'Python');
});

test('milestones: a streak badge is covered by the streak moment, a trail-blazer badge by the course', () => {
  const s = mk();
  assert.deepEqual(detectMilestones(snap(), snap({ streak: 3, badges: ['streak-3'] }), s).map((x) => x.id), ['streak:3']);
  assert.deepEqual(detectMilestones(snap(), snap({ courses: ['py'], badges: ['trail-blazer'] }), s, [course]).map((x) => x.id), ['course:py']);
});

test('milestones: never twice, at most two, none in a study', () => {
  const s = mk();
  const after = snap({ level: 2, streak: 3, badges: ['first-spark', 'tinkerer'], courses: ['py'] });
  const first = detectMilestones(snap(), after, s, [course]);
  assert.equal(first.length, 2);
  assert.deepEqual(first.map((m) => m.kind), ['course', 'level']);
  markShown(s, first, T);
  const again = detectMilestones(snap(), after, s, [course]);
  assert.ok(!again.some((m) => first.some((f) => f.id === m.id)));
  assert.ok(again.length <= 2);
  markShown(s, again, T);
  const study = mk();
  study.study = { id: 'x' };
  assert.deepEqual(detectMilestones(snap(), after, study, [course]), []);
});

test('milestones: snapshot reads level, streak, badges and finished courses', () => {
  const s = mk();
  s.xp = 250;
  s.days[dayKey(T)] = 10; s.days[dayKey(T - DAY)] = 10;
  s.badges['first-spark'] = 1;
  s.lessons.a = { done: T };
  assert.deepEqual(snapshot(s, T, [course]), { level: 3, badges: ['first-spark'], streak: 2, courses: [] });
  s.lessons.b = { done: T };
  assert.deepEqual(snapshot(s, T, [course]).courses, ['py']);
});

test('state: new fields are defaulted and repaired', () => {
  const s = mk();
  assert.deepEqual(s.milestones, {});
  assert.equal(s.outfit, null);
  const old = repairState({ ...mk(), milestones: undefined, outfit: 5 });
  assert.deepEqual(old.milestones, {});
  assert.equal(old.outfit, null);
});

test('outfits: unlock rules', () => {
  const s = mk();
  assert.deepEqual(unlockedOutfits(s, T, [course]), []);
  s.days[dayKey(T)] = 1; s.days[dayKey(T - DAY)] = 1; s.days[dayKey(T - 2 * DAY)] = 1;
  assert.ok(unlockedOutfits(s, T).includes('scarf'));
  s.xp = 60 * 16; // level 5
  assert.ok(unlockedOutfits(s, T).includes('cap'));
  s.concepts.a = { best: 3, checks: Array.from({ length: 10 }, () => ({ ok: true, t: 1 })) };
  const u = unlockedOutfits(s, T);
  assert.ok(u.includes('headphones') && u.includes('glasses') && !u.includes('lantern'));
  for (let i = 0; i < 7; i++) s.concepts[`k${i}`] = { best: 3 };
  assert.ok(unlockedOutfits(s, T).includes('lantern'));
  s.lessons.a = { done: T }; s.lessons.b = { done: T };
  const done = unlockedOutfits(s, T, [course]);
  assert.ok(done.includes('crown') && done.includes('camp-hat'));
  s.badges['streak-7'] = 1;
  assert.ok(unlockedOutfits(s, T).includes('star-badge'));
  s.daily.total = 1;
  assert.equal(unlockedOutfits(s, T, [course]).length, OUTFITS.length);
});

test('outfits: never lost when a streak breaks; equipped only if unlocked and never in a study', () => {
  const s = mk();
  s.badges['streak-3'] = 1;
  assert.ok(unlockedOutfits(s, T).includes('scarf'), 'no current streak, still unlocked');
  s.outfit = 'scarf';
  assert.equal(equippedOutfit(s, T), 'scarf');
  s.outfit = 'crown';
  assert.equal(equippedOutfit(s, T), null);
  s.outfit = 'scarf'; s.study = { id: 'x' };
  assert.equal(equippedOutfit(s, T), null);
});

test('novaSvg: unchanged without an outfit, well formed with every outfit, mood and colour', () => {
  const moods = ['happy', 'cheer', 'proud', 'think', 'oops', 'wow', 'wink', 'sleep'];
  const all = [];
  for (const color of [...Object.keys(NOVA_COLORS), 'nope']) {
    for (const mood of moods) {
      const plain = novaSvg(mood, color);
      assert.ok(plain.includes('aria-label="Nova"'));
      assert.ok(plain.includes('viewBox="0 0 120 120"') && plain.startsWith('<svg class="nova"'));
      for (const id of [null, ...OUTFIT_IDS]) {
        const svg = novaSvg(mood, color, 'nova', id);
        assert.ok(!/NaN|undefined|null/.test(svg), `${mood} ${color} ${id}`);
        assert.ok(!/<script|href=|url\((?!#)/.test(svg), 'no scripts or outside references');
        const doc = new dom.window.DOMParser().parseFromString(svg, 'image/svg+xml');
        assert.equal(doc.querySelector('parsererror'), null, `${mood} ${id} parses`);
        const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
        assert.equal(new Set(ids).size, ids.length);
        all.push(...ids);
        if (id) assert.ok(svg.includes(`data-outfit="${id}"`));
        else assert.equal(svg.includes('nova-outfit'), false);
      }
    }
  }
  assert.equal(new Set(all).size, all.length, 'ids are unique across every drawing on a page');
  assert.equal(novaSvg().includes('class="nova"'), true, 'old call shapes still work');
  assert.equal(novaSvg('happy', 'sky', 'nova-mini').startsWith('<svg class="nova-mini"'), true);
  assert.equal(novaSvg('happy', 'sky', 'nova', 'not-an-outfit').includes('nova-outfit'), false);
});

test('novaSvg: every mood and every colour looks different, and the colour keys are kept', () => {
  assert.deepEqual(Object.keys(NOVA_COLORS), ['ember', 'flame', 'aurora', 'sky', 'lingon']);
  const strip = (svg) => svg.replace(/ id="[^"]*"|url\(#[^)]*\)/g, '');
  const moods = ['happy', 'cheer', 'proud', 'think', 'oops', 'wow', 'wink', 'sleep'];
  assert.equal(new Set(moods.map((m) => strip(novaSvg(m, 'ember')))).size, moods.length);
  const colors = Object.keys(NOVA_COLORS);
  assert.equal(new Set(colors.map((c) => strip(novaSvg('happy', c)))).size, colors.length);
  for (const c of Object.values(NOVA_COLORS)) assert.ok(c.name && /^#[0-9a-f]{6}$/i.test(c.edge) && c.hi && c.mid && c.ray);
  assert.equal(strip(novaSvg('nonsense', 'ember')), strip(novaSvg('happy', 'ember')), 'an unknown mood draws the happy face');
});

test('logoSvg: a standalone mark with its own unique id', () => {
  const a = logoSvg();
  const b = logoSvg();
  assert.ok(a.startsWith('<svg viewBox="0 0 48 48"') && !/NaN|undefined/.test(a));
  assert.equal(new dom.window.DOMParser().parseFromString(a, 'image/svg+xml').querySelector('parsererror'), null);
  assert.notEqual(a.match(/ id="([^"]+)"/)[1], b.match(/ id="([^"]+)"/)[1]);
});

test('celebrate overlay: one tap, labelled, skippable, still under reduced motion', () => {
  store.state = mk();
  setEffects({ sound: false, motion: true });
  let closed = 0;
  const c = celebrate([{ id: 'level:2', kind: 'level', level: 2 }, { id: 'b', kind: 'badge', name: 'Tinkerer', how: 'Run code.', icon: 'wrench' }], { outfits: ['crown'], onClose: () => closed++ });
  const el = document.querySelector('.celebrate');
  assert.ok(el && el.getAttribute('role') === 'dialog');
  assert.ok(el.querySelector('.cel-title').textContent.includes('level 2'));
  assert.ok(el.querySelector('.cel-second').textContent.includes('Tinkerer'));
  assert.match(el.querySelector('.cel-outfit').textContent, /Little crown/);
  assert.equal(document.activeElement.textContent, 'Continue');
  assert.ok(!el.classList.contains('is-still'));
  el.querySelector('button').click();
  assert.equal(document.querySelector('.celebrate'), null);
  assert.equal(closed, 1);
  c.close();
  assert.equal(closed, 1, 'closing twice does nothing');
  setEffects({ sound: false, motion: false });
  celebrate([{ id: 's', kind: 'streak', days: 7 }]);
  assert.ok(document.querySelector('.celebrate').classList.contains('is-still'));
  document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(document.querySelector('.celebrate'), null);
  assert.equal(celebrate([]).el, null);
  setEffects({ sound: false, motion: true });
});

test('wardrobe card: locked items say how to unlock, choosing equips, not shown in a study', () => {
  const s = mk();
  s.badges['streak-3'] = 1;
  store.state = s;
  let changed = null;
  const card = wardrobeCard((id) => { changed = id; });
  document.body.append(card);
  assert.equal(card.querySelectorAll('.ward-item').length, OUTFITS.length + 1);
  const crown = card.querySelector('[data-outfit="crown"]');
  assert.equal(crown.getAttribute('aria-disabled'), 'true');
  assert.match(crown.getAttribute('aria-label'), /locked.*unlock/i);
  crown.click();
  assert.equal(s.outfit, null);
  card.querySelector('[data-outfit="scarf"]').click();
  assert.equal(s.outfit, 'scarf');
  assert.equal(changed, 'scarf');
  assert.equal(card.querySelector('button[data-outfit="scarf"]').getAttribute('aria-pressed'), 'true', 'redrawn');
  assert.ok(card.querySelector('.ward-preview svg').outerHTML.includes('data-outfit="scarf"'));
  card.querySelector('[data-outfit="none"]').click();
  assert.equal(s.outfit, null);
  s.study = { id: 'x' };
  assert.equal(wardrobeCard(), null);
});
