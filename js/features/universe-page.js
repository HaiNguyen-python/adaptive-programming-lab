/**
 * The Universe page (#/universe): the courses as planets in a carousel. The chosen planet sits large in the middle,
 * its neighbours small and faded at the sides, like a star map in a game. Below it: the planet's name, the course,
 * progress, Nova's line about the planet and two buttons (land here, read the story). A strip of small planets at
 * the bottom jumps straight to any course.
 *
 * Light on the device: one SVG per planet, drawn once; moving between planets only changes CSS transforms and
 * opacity (compositor work, no layout). Motion stops with reduced motion or the app's own motion setting.
 */
import { h, plural } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { svgEl, nova } from '../lib/art.js';
import { planetOf, planetEl, shipSvg, UNIVERSE } from '../lib/planets.js';
import { store, save } from '../store.js';
import { emitChange, log } from '../app.js';
import * as catalog from '../catalog.js';
import { courseProgress } from '../engine/tutor.js';
import { openSheet } from '../ui/common.js';
import { courseIntro } from '../ui/learn.js';
import { loadStory } from './story.js';
import { LEVELS, levelsOf } from '../fields.js';

/** The course's first level on any field ladder (Beginner, Foundations or Professional), for the level tag. */
function levelLabel(id) {
  const lv = levelsOf(id)[0];
  const found = LEVELS.find((l) => l.id === lv);
  return found ? found.label : '';
}

/** The language logo on a round medallion, worn on the front of the planet. */
const emblem = (m, cls = 'u-emblem') => h(`span.${cls}`, { 'aria-hidden': 'true' }, h('span.glyph', { 'data-logo': m.id }, m.glyph));

/** How far a planet is from the chosen one, wrapping round the ring of planets (-n/2 .. n/2). */
function offset(i, at, n) {
  let d = i - at;
  if (d > n / 2) d -= n;
  if (d < -n / 2) d += n;
  return d;
}

/** Progress of a course, or null while its lessons are still loading. */
function progressOf(state, id) {
  const c = catalog.getCourse(id);
  return c ? courseProgress(state, c) : null;
}

/** visited: at least one lesson done; shining: every lesson done. */
function planetState(p) {
  if (!p) return 'new';
  if (p.total && p.done >= p.total) return 'shining';
  return p.done > 0 ? 'visited' : 'new';
}

function storySheet() {
  let sheet = null;
  sheet = openSheet({
    title: UNIVERSE.title,
    body: h('div.stack.u-story',
      h('div.u-story-art', nova('wow', store.state.profile && store.state.profile.color), svgEl(shipSvg('ship ship--sheet'))),
      h('p', UNIVERSE.premise),
      h('p.small.muted', 'Each planet is one course, with its own people and its own story. Every unit you finish is a chapter of that story.')),
    foot: [h('button.btn.btn--primary', { type: 'button', onclick: () => sheet.close() }, 'Let\'s fly')],
  });
}

export function universePage(root) {
  const state = store.state;
  const metas = catalog.courseMetas();
  const n = metas.length;
  let at = Math.max(0, metas.findIndex((m) => m.id === state.course));

  const reduce = document.documentElement.dataset.motion === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // One button per planet, drawn once. Only their position (a CSS variable) changes.
  const planets = metas.map((m, i) => {
    const btn = h('button.u-planet', {
      type: 'button',
      'data-accent': m.accent,
      'aria-label': `${planetOf(m.id).name}: ${m.title}`,
      onclick: () => { if (i === at) land(); else go(i); },
    });
    btn.append(h('span.u-orbit', { 'aria-hidden': 'true' }), planetEl(m.id, { size: 380, eager: Math.abs(offset(i, at, n)) <= 2, label: `${planetOf(m.id).name}, the ${m.title} planet` }), emblem(m));
    return btn;
  });
  const track = h('div.u-track', planets);
  const ship = h('div.u-ship', { 'aria-hidden': 'true' }, svgEl(shipSvg('ship')));

  const nameEl = h('h2.u-name');
  const courseEl = h('p.u-course');
  const levelEl = h('span.u-level');
  const barFill = h('i');
  const progEl = h('div.u-prog', h('span.u-bar', { 'aria-hidden': 'true' }, barFill), h('span.u-prog-text'));
  const sayEl = h('p.u-say');
  const landBtn = h('button.btn.btn--primary.btn--lg.u-land', { type: 'button', onclick: () => land() });
  const storyBtn = h('button.btn.btn--ghost.u-read', { type: 'button', html: iconSvg('book') }, 'Read the story');
  const info = h('section.u-info', { 'aria-live': 'polite' },
    h('div.u-ribbon', nameEl, courseEl, levelEl),
    progEl,
    h('div.u-nova', h('span.u-nova-face', { 'aria-hidden': 'true' }, nova('happy', state.profile && state.profile.color)), sayEl),
    h('div.u-actions', landBtn, storyBtn));

  const dots = metas.map((m, i) => {
    const b = h('button.u-dot', { type: 'button', 'aria-label': `${planetOf(m.id).name}: ${m.title}`, title: `${planetOf(m.id).name} · ${m.title}`, onclick: () => go(i) });
    b.append(planetEl(m.id, { size: 48, label: '' }), emblem(m, 'u-dot-logo'));
    return b;
  });
  const strip = h('nav.u-strip', { 'aria-label': 'All planets' }, dots);

  const countEl = h('p.u-count');

  const prev = h('button.u-arrow.u-arrow--prev', { type: 'button', 'aria-label': 'Previous planet', html: iconSvg('left'), onclick: () => go(at - 1) });
  const next = h('button.u-arrow.u-arrow--next', { type: 'button', 'aria-label': 'Next planet', html: iconSvg('right'), onclick: () => go(at + 1) });
  // Decoration around the chosen planet: a dotted orbit ring, twinkling sparkles and a burst of light on arrival.
  const fx = h('div.u-fx', { 'aria-hidden': 'true' },
    h('i.u-ring'), h('i.u-burst'),
    Array.from({ length: 12 }, (_, k) => h('i.u-spark', { style: { '--a': `${k * 30 + (k % 3) * 9}deg`, '--r': `${44 + (k % 4) * 5}%`, '--t': `${(k * 0.37) % 2.4}s`, '--z': String(0.6 + (k % 3) * 0.3) } })));
  const stage = h('div.u-stage', { role: 'region', 'aria-roledescription': 'carousel', 'aria-label': 'Planets of the Coding Universe' }, fx, prev, track, ship, next);

  const page = h('div.page.page--wide.universe',
    h('div.u-sky', { 'aria-hidden': 'true' }, h('i.u-nebula'), h('i.u-stars.u-stars--far'), h('i.u-stars'), h('i.u-warp'),
      h('i.u-shoot'), h('i.u-shoot.u-shoot--2'), h('i.u-shoot.u-shoot--3')),
    h('header.u-head',
      h('div', h('p.u-kicker', 'Nova\'s voyage'), h('h1', 'The Coding Universe'), countEl),
      h('button.btn.btn--ghost.btn--sm.u-story-btn', { type: 'button', onclick: storySheet, html: iconSvg('book') }, 'The story')),
    stage, info, strip);

  function paint() {
    const meta = metas[at];
    const planet = planetOf(meta.id);
    const p = progressOf(state, meta.id);
    const kind = planetState(p);
    planets.forEach((el, i) => {
      const d = offset(i, at, n);
      el.style.setProperty('--d', String(d));
      el.dataset.near = String(Math.min(3, Math.abs(d)));
      el.tabIndex = d === 0 ? 0 : -1;
      el.setAttribute('aria-current', d === 0 ? 'true' : 'false');
      el.dataset.state = planetState(progressOf(state, metas[i].id));
    });
    dots.forEach((el, i) => { el.classList.toggle('is-on', i === at); el.dataset.state = planetState(progressOf(state, metas[i].id)); });
    page.dataset.accent = meta.accent;
    nameEl.textContent = planet.name;
    courseEl.textContent = meta.title;
    const lvl = levelLabel(meta.id);
    levelEl.textContent = lvl;
    levelEl.hidden = !lvl;
    sayEl.textContent = kind === 'shining'
      ? `${planet.name} is shining again, thanks to you. Fly back any time to keep your ideas fresh.`
      : kind === 'visited' ? `Welcome back to ${planet.name}! ${planet.arrive}` : `Next stop: ${planet.name}. ${planet.arrive || meta.tagline}`;
    if (p) {
      barFill.style.width = `${Math.round((p.total ? p.done / p.total : 0) * 100)}%`;
      progEl.lastChild.textContent = p.done ? `${p.done} of ${plural(p.total, 'lesson')} done` : `${plural(p.total, 'lesson')} waiting`;
    } else {
      barFill.style.width = '0%';
      progEl.lastChild.textContent = 'Loading lessons…';
    }
    landBtn.textContent = meta.id === state.course ? `Continue on ${planet.name}` : kind === 'new' ? `Land on ${planet.name}` : `Fly back to ${planet.name}`;
    landBtn.disabled = !catalog.getCourse(meta.id);
    storyBtn.onclick = () => openStory(meta.id);
    const all = metas.map((m) => planetState(progressOf(state, m.id)));
    const visited = all.filter((k) => k !== 'new').length;
    const shining = all.filter((k) => k === 'shining').length;
    countEl.textContent = `${visited} of ${plural(n, 'planet')} visited${shining ? `, ${shining} shining` : ''}`;
  }

  // Keep the chosen planet's mini button in view, scrolling only the strip (never the page).
  function centerDot() {
    requestAnimationFrame(() => {
      const d = dots[at];
      if (!d || !strip.isConnected) return;
      const left = d.offsetLeft - (strip.clientWidth - d.offsetWidth) / 2;
      strip.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
    });
  }

  function go(i) {
    at = ((i % n) + n) % n;
    paint();
    centerDot();
    if (!reduce) {
      ship.classList.remove('is-flying'); void ship.offsetWidth; ship.classList.add('is-flying');
      // The new planet pops in with a burst of light.
      const el = planets[at];
      el.classList.remove('is-arriving'); fx.classList.remove('is-burst'); void el.offsetWidth;
      el.classList.add('is-arriving'); fx.classList.add('is-burst');
    }
  }

  function land() {
    const meta = metas[at];
    const course = catalog.getCourse(meta.id);
    if (!course) return;
    const p = courseProgress(state, course);
    const first = p.done === 0 && !(state.placement && state.placement[course.id]);
    state.course = course.id;
    save();
    log('fx_universe_land', { course: course.id });
    const go = () => {
      location.hash = '#/learn';
      emitChange();
      if (first) setTimeout(() => courseIntro(course), 300);
    };
    // A short jump to warp speed before landing (skipped when motion is off).
    if (reduce) { go(); return; }
    page.classList.add('is-warping');
    landBtn.disabled = true;
    setTimeout(go, 650);
  }

  function openStory(id) {
    const course = catalog.getCourse(id);
    if (!course) return;
    loadStory(id).then((story) => {
      if (!story) { storySheet(); return; }
      import('./story-sheet.js').then((m) => m.openPremise({ story, course })).catch((e) => console.error(e));
    });
  }

  // Keyboard: left and right arrows move between planets while this page is open.
  const onKey = (e) => {
    if (!page.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (document.querySelector('.sheet')) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1); }
  };
  document.addEventListener('keydown', onKey);

  // Depth: the star layers and the chosen planet follow the mouse a little (one style update per frame at most).
  if (!reduce && window.matchMedia('(pointer: fine)').matches) {
    let raf = 0;
    let px = 0;
    let py = 0;
    page.addEventListener('pointermove', (e) => {
      const r = page.getBoundingClientRect();
      px = ((e.clientX - r.left) / r.width) * 2 - 1;
      py = ((e.clientY - r.top) / r.height) * 2 - 1;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        page.style.setProperty('--px', px.toFixed(3));
        page.style.setProperty('--py', py.toFixed(3));
      });
    });
    page.addEventListener('pointerleave', () => { page.style.setProperty('--px', '0'); page.style.setProperty('--py', '0'); });
  }

  // Swipe on touch screens.
  let x0 = null;
  stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  stage.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 50) go(at + (dx < 0 ? 1 : -1));
  });

  // Courses load in the background; refresh progress when they arrive.
  const off = catalog.onCatalogChange(() => { if (page.isConnected) paint(); else off(); });

  paint();
  root.append(page);
  centerDot();
}
