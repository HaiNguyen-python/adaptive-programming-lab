/**
 * The Universe page (#/universe), laid out like a game world map:
 *   - a full-screen night sky (the app's side menu is hidden on this page);
 *   - a top bar of picture buttons (Learn, Memory, Practice, Code, Quick fire | XP, Nova and the learner, streak |
 *     League, Interview, Portfolio, Me, Settings);
 *   - the courses as planets in a carousel: the chosen planet large in the middle, its neighbours small and faded,
 *     each with its name ribbon and level tag; big rounded arrows at the sides;
 *   - a bottom bar (all planets, check your level, mistake notebook, Nova, paths, Pro, story) and two corner cards
 *     (Nova's story, daily challenge).
 *
 * Light on the device: each planet picture is loaded once; moving between planets only changes CSS transforms and
 * opacity. The motion (a gentle float, twinkling stars) stops with reduced motion or the app's own motion setting.
 */
import { h, plural } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { svgEl, nova } from '../lib/art.js';
import { planetOf, planetEl, shipSvg, UNIVERSE } from '../lib/planets.js';
import { store, save } from '../store.js';
import { emitChange, log, now } from '../app.js';
import * as catalog from '../catalog.js';
import { courseProgress } from '../engine/tutor.js';
import { levelInfo, streak } from '../engine/rewards.js';
import { openSheet } from '../ui/common.js';
import { courseIntro, dueCount, launchDaily, launchNotebook, launchPlacement, notebookEntries, coursePicker } from '../ui/learn.js';
import { openQuickFire } from '../ui/quickfire.js';
import { access } from '../billing.js';
import { leagueAvailable } from '../leagues.js';
import { loadStory } from './story.js';
import { placesSheet, playersSheet } from '../ui/gamebar.js';
import { LEVELS, levelsOf } from '../fields.js';
import { openBriefing, stepsLeft } from '../ui/briefing.js';
import { homeworkBadge } from './homework.js';

/** A game icon from assets/img/ui (drawn for the app, background removed, 128 px WebP). */
const pic = (name) => h('img.u-pic', { src: `assets/img/ui/${name}.webp`, alt: '', width: 64, height: 64, decoding: 'async', draggable: 'false' });

/** The course's first level on any field ladder (Beginner, Foundations or Professional), for the level tag. */
function levelLabel(id) {
  const lv = levelsOf(id)[0];
  const found = LEVELS.find((l) => l.id === lv);
  return found ? found.label : '';
}

/** The language logo on a round medallion, worn at the lower right of the planet. */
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

  // Full screen: the side menu is hidden while this page is shown (the next render sets the class back).
  const shell = document.getElementById('app');
  if (shell) shell.classList.add('shell--full');

  // ---------------------------------------------------------------- top bar
  const hudBtn = ({ icon, label, href, onclick, badge }) => {
    const inner = [h('span.u-hud-ic', pic(icon), badge ? h('span.u-badge', String(badge)) : null), h('span.u-hud-label', label)];
    return href
      ? h('a.u-hud-btn', { href, 'aria-label': badge ? `${label}, ${badge} ready` : label }, inner)
      : h('button.u-hud-btn', { type: 'button', onclick, 'aria-label': badge ? `${label}, ${badge} ready` : label }, inner);
  };
  const due = dueCount();
  const currentCourse = () => catalog.getCourse(metas[at].id) || catalog.getCourse(state.course);
  const left = h('div.u-hud-group',
    state.study ? null : hudBtn({ icon: 'calendar', label: 'Today', onclick: () => openBriefing({ onClose: () => { if (page.isConnected) emitChange(); } }), badge: stepsLeft(state) || null }),
    hudBtn({ icon: 'rocket', label: 'Learn', href: '#/learn' }),
    hudBtn({ icon: 'brain', label: 'Memory', href: '#/review', badge: due || null }),
    hudBtn({ icon: 'target', label: 'Practice', href: '#/practice' }),
    hudBtn({ icon: 'laptop', label: 'Code', href: '#/code' }),
    hudBtn({ icon: 'bolt', label: 'Quick fire', onclick: () => { const c = currentCourse(); if (c) openQuickFire(c); } }));
  const right = h('div.u-hud-group',
    leagueAvailable(state) ? hudBtn({ icon: 'trophy', label: 'League', href: '#/league' }) : null,
    homeworkBadge(state) ? hudBtn({ icon: 'school', label: 'Homework', href: '#/class', badge: homeworkBadge(state) }) : null,
    hudBtn({ icon: 'medal', label: 'Interview', href: '#/interview' }),
    hudBtn({ icon: 'chest', label: 'Portfolio', href: '#/portfolio' }),
    hudBtn({ icon: 'flag', label: 'Me', href: '#/me' }),
    hudBtn({ icon: 'gear', label: 'Settings', href: '#/settings' }),
    hudBtn({ icon: 'signpost', label: 'More', onclick: () => placesSheet(state, 'universe') }));
  const st = streak(state, now());
  const lv = levelInfo(state.xp || 0);
  const countEl = h('span.u-me-count');
  const me = h('div.u-me',
    h('div.u-stat', pic('coin'), h('span', h('small', 'XP'), h('b', String(state.xp || 0)))),
    (store.profiles.list || []).length > 1
      ? h('button.u-avatar', { type: 'button', 'aria-label': 'Choose a player', onclick: () => playersSheet(state) },
        h('span.u-avatar-ring', nova('happy', state.profile && state.profile.color)),
        h('span.u-avatar-lv', `Lv ${lv.level}`))
      : h('a.u-avatar', { href: '#/me', 'aria-label': 'Your profile' },
        h('span.u-avatar-ring', nova('happy', state.profile && state.profile.color)),
        h('span.u-avatar-lv', `Lv ${lv.level}`)),
    h('div.u-stat.u-stat--streak', pic('flame'), h('span', h('small', 'Streak'), h('b', `${st.count} ${st.count === 1 ? 'day' : 'days'}`))),
    h('div.u-me-name', h('b', (state.profile && state.profile.name) || 'Explorer'), countEl));
  const hud = h('header.u-hud', left, me, right);

  // ---------------------------------------------------------------- planets
  const ribbons = [];
  const planets = metas.map((m, i) => {
    const planet = planetOf(m.id);
    const lvl = levelLabel(m.id);
    const ribbon = h('span.u-rib', h('b', planet.name), h('small', m.title));
    ribbons.push(ribbon);
    const btn = h('button.u-planet', {
      type: 'button',
      'data-accent': m.accent,
      'aria-label': `${planet.name}: ${m.title}${lvl ? `, ${lvl}` : ''}`,
      onclick: () => { if (i === at) land(); else go(i); },
    },
    h('span.u-orbit', { 'aria-hidden': 'true' }),
    planetEl(m.id, { size: 420, eager: true, defer: Math.abs(offset(i, at, n)) > 2, label: `${planet.name}, the ${m.title} planet` }),
    emblem(m),
    h('span.u-tag', { 'aria-hidden': 'true' }, ribbon, lvl ? h('span.u-lv', lvl) : null));
    return btn;
  });
  const track = h('div.u-track', planets);
  const ship = h('div.u-ship', { 'aria-hidden': 'true' }, svgEl(shipSvg('ship')));
  const fx = h('div.u-fx', { 'aria-hidden': 'true' },
    h('i.u-burst'),
    Array.from({ length: 10 }, (_, k) => h('i.u-spark', { style: { '--a': `${k * 36 + (k % 3) * 9}deg`, '--r': `${46 + (k % 4) * 4}%`, '--t': `${(k * 0.41) % 2.4}s`, '--z': String(0.6 + (k % 3) * 0.3) } })));
  const prev = h('button.u-arrow.u-arrow--prev', { type: 'button', 'aria-label': 'Previous planet', onclick: () => go(at - 1) }, h('span', { html: iconSvg('left') }));
  const next = h('button.u-arrow.u-arrow--next', { type: 'button', 'aria-label': 'Next planet', onclick: () => go(at + 1) }, h('span', { html: iconSvg('right') }));
  const stage = h('div.u-stage', { role: 'region', 'aria-roledescription': 'carousel', 'aria-label': 'Planets of the Coding Universe' }, fx, track, ship, prev, next);

  // Under the chosen planet: progress and the main button.
  const barFill = h('i');
  const progText = h('span.u-prog-text');
  const landBtn = h('button.u-land', { type: 'button', onclick: () => land() });
  const cta = h('div.u-cta', { 'aria-live': 'polite' }, h('div.u-prog', h('span.u-bar', { 'aria-hidden': 'true' }, barFill), progText), landBtn);

  // ---------------------------------------------------------------- corner cards and bottom bar
  const sayEl = h('p.u-card-say');
  const storyCard = h('button.u-card.u-card--story', { type: 'button', onclick: () => openStory(metas[at].id) },
    h('span.u-card-art', pic('storybook'), h('span.u-card-nova', nova('happy', state.profile && state.profile.color))),
    h('span.u-card-title', 'Nova\'s story'), sayEl);
  const dailyCard = h('button.u-card.u-card--daily', { type: 'button', onclick: () => { const c = currentCourse(); if (c) launchDaily(c); } },
    h('span.u-card-art', pic('calendar'), pic('gift')),
    h('span.u-card-title', 'Daily challenge'), h('p.u-card-say', 'One question from your lessons, new every day.'));

  const barBtn = ({ icon, label, onclick, href, cls = '' }) => (href
    ? h(`a.u-bar-btn${cls}`, { href }, pic(icon), h('span', label))
    : h(`button.u-bar-btn${cls}`, { type: 'button', onclick }, pic(icon), h('span', label)));
  const nb = notebookEntries(state).length;
  const bar = h('nav.u-barnav', { 'aria-label': 'More' },
    state.study ? null : barBtn({ icon: 'calendar', label: 'Today', cls: '.u-bar-today', onclick: () => openBriefing({ onClose: () => { if (page.isConnected) emitChange(); } }) }),
    barBtn({ icon: 'planet', label: 'All planets', onclick: () => pickerSheet() }),
    barBtn({ icon: 'magnifier', label: 'Check your level', onclick: () => { const c = currentCourse(); if (c) launchPlacement(c); } }),
    barBtn({ icon: 'notebook', label: nb ? `Notebook (${nb})` : 'Notebook', onclick: () => launchNotebook() }),
    h('button.u-bar-nova', { type: 'button', 'aria-label': 'The story of the Coding Universe', onclick: storySheet }, pic('robot'), h('span', 'NOVA')),
    barBtn({ icon: 'signpost', label: 'Learning paths', onclick: () => coursePicker() }),
    access(state) === 'free' ? barBtn({ icon: 'crown', label: 'Try Pro', href: '#/pro' }) : barBtn({ icon: 'toolbox', label: 'Help', href: '#/help' }),
    barBtn({ icon: 'storybook', label: 'The story', onclick: storySheet }));

  const page = h('div.page.universe.universe--game',
    h('div.u-sky', { 'aria-hidden': 'true' }, h('i.u-nebula'), h('i.u-stars.u-stars--far'), h('i.u-stars'), h('i.u-warp'),
      h('i.u-shoot'), h('i.u-shoot.u-shoot--2')),
    h('h1.sr', 'The Coding Universe'),
    hud, stage, cta, storyCard, dailyCard, bar);

  // ---------------------------------------------------------------- all planets (picker)
  function pickerSheet() {
    let sheet = null;
    const grid = h('div.u-pick', metas.map((m, i) => {
      const p = progressOf(state, m.id);
      return h(`button.u-pick-item${i === at ? '.is-on' : ''}`, { type: 'button', 'data-accent': m.accent, onclick: () => { sheet.close(); go(i); } },
        planetEl(m.id, { size: 64, label: '' }),
        h('b', planetOf(m.id).name), h('small', m.title),
        p ? h('span.u-pick-prog', `${p.done}/${p.total}`) : null);
    }));
    sheet = openSheet({ title: 'All planets', wide: true, body: grid });
  }

  // ---------------------------------------------------------------- state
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
      // Load a planet's picture only when it comes close to the middle (the far ones are hidden anyway).
      if (Math.abs(d) <= 2) { const img = el.querySelector('img[data-src]'); if (img) { img.src = img.dataset.src; delete img.dataset.src; } }
    });
    page.dataset.accent = meta.accent;
    sayEl.textContent = kind === 'shining'
      ? `${planet.name} is shining again, thanks to you.`
      : kind === 'visited' ? `Welcome back to ${planet.name}! ${planet.arrive}` : `Next stop: ${planet.name}. ${planet.arrive || meta.tagline}`;
    if (p) {
      barFill.style.width = `${Math.round((p.total ? p.done / p.total : 0) * 100)}%`;
      progText.textContent = p.done ? `${p.done}/${p.total} lessons` : `${p.total} lessons`;
    } else {
      barFill.style.width = '0%';
      progText.textContent = 'Loading…';
    }
    landBtn.textContent = meta.id === state.course ? 'Continue' : kind === 'new' ? 'Land here' : 'Fly back';
    landBtn.disabled = !catalog.getCourse(meta.id);
    const all = metas.map((m) => planetState(progressOf(state, m.id)));
    const visited = all.filter((k) => k !== 'new').length;
    countEl.textContent = `${visited}/${n} planets`;
  }

  function go(i) {
    at = ((i % n) + n) % n;
    paint();
    if (!reduce) {
      ship.classList.remove('is-flying'); void ship.offsetWidth; ship.classList.add('is-flying');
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
    const leave = () => {
      location.hash = '#/learn';
      emitChange();
      if (first) setTimeout(() => courseIntro(course), 300);
    };
    // A short jump to warp speed before landing (skipped when motion is off).
    if (reduce) { leave(); return; }
    page.classList.add('is-warping');
    landBtn.disabled = true;
    setTimeout(leave, 650);
  }

  function openStory(id) {
    const course = catalog.getCourse(id);
    if (!course) return;
    loadStory(id).then((story) => {
      if (!story) { storySheet(); return; }
      import('./story-sheet.js').then((m) => m.openPremise({ story, course })).catch((e) => console.error(e));
    });
  }

  // Keyboard: left and right arrows move between planets, Enter lands, while this page is open.
  const onKey = (e) => {
    if (!page.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (document.querySelector('.sheet')) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1); }
  };
  document.addEventListener('keydown', onKey);

  // Depth: the star layers drift a little with the mouse (one style update per frame at most).
  if (!reduce && window.matchMedia('(pointer: fine)').matches) {
    let raf = 0;
    let px = 0;
    let py = 0;
    page.addEventListener('pointermove', (e) => {
      px = (e.clientX / window.innerWidth) * 2 - 1;
      py = (e.clientY / window.innerHeight) * 2 - 1;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        page.style.setProperty('--px', px.toFixed(3));
        page.style.setProperty('--py', py.toFixed(3));
      });
    });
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
}
