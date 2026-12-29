/**
 * The game frame used outside a study (no side menu, like a game world map):
 *   - gameBar(): the top bar of every page except the Universe: a Back button to the Universe, the page's title on a
 *     plate, and the learner's XP, streak, Memory (with the number of checks ready) and a Menu button.
 *   - gameDock(): on phones, a bar of picture buttons at the bottom (Universe, Learn, Memory, Practice, Code, Menu).
 *   - placesSheet(): every place in the app as picture tiles (the Menu).
 * In a study the classic side menu stays (js/main.js), so a study's screens do not change.
 */
import { h } from '../lib/dom.js';
import { nova } from '../lib/art.js';
import { planetOf } from '../lib/planets.js';
import { levelInfo, streak } from '../engine/rewards.js';
import { now } from '../app.js';
import { access } from '../billing.js';
import { leagueAvailable } from '../leagues.js';
import { openSheet } from './common.js';
import { isInstalled, installApp } from '../features/install-app.js';
import { store, switchProfile } from '../store.js';
import { emitChange } from '../app.js';

/** A picture from assets/img/ui (128 px WebP sticker icons). */
export const pic = (name, cls = 'gb-pic') => h(`img.${cls}`, { src: `assets/img/ui/${name}.webp`, alt: '', width: 48, height: 48, decoding: 'async', draggable: 'false' });

/** Every place, in menu order. `when` hides a place that is not available to this learner. */
export function places(state) {
  const free = access(state) === 'free';
  return [
    { id: 'universe', label: 'Universe', icon: 'planet', sub: 'All planets' },
    { id: 'learn', label: 'Learn', icon: 'rocket', sub: 'Your course map' },
    { id: 'review', label: 'Memory', icon: 'brain', sub: 'Checks from memory' },
    { id: 'practice', label: 'Practice', icon: 'target', sub: 'Practice gym' },
    { id: 'code', label: 'Code', icon: 'laptop', sub: 'Playground' },
    { id: 'league', label: 'League', icon: 'trophy', sub: 'Weekly league', when: () => leagueAvailable(state) },
    { id: 'interview', label: 'Interview', icon: 'medal', sub: 'Practice with Nova' },
    { id: 'portfolio', label: 'Portfolio', icon: 'chest', sub: 'Your projects' },
    { id: 'memory-map', label: 'Memory map', icon: 'map', sub: 'What you keep' },
    { id: 'sheet', label: 'Cheat sheet', icon: 'notebook', sub: 'Course notes' },
    { id: 'class', label: 'Classroom', icon: 'school', sub: 'Teachers and classes' },
    { id: 'me', label: 'Me', icon: 'flag', sub: 'Your progress' },
    { id: 'settings', label: 'Settings', icon: 'gear', sub: 'Sound, look, account' },
    free ? { id: 'pro', label: 'Try Pro', icon: 'crown', sub: 'Every unit and Nova' } : null,
    { id: 'help', label: 'Help', icon: 'toolbox', sub: 'Questions and the tour' },
  ].filter((p) => p && (!p.when || p.when()));
}

/** The title on the plate for a route ("learn" shows the course and its planet). */
function titleOf(id, course) {
  if (id === 'learn' && course) return { title: course.title, sub: `Planet ${planetOf(course.id).name}` };
  const extra = {
    method: 'How Nova teaches', researcher: 'Research', selftest: 'Self-test', terms: 'Terms', privacy: 'Privacy',
    contact: 'Contact', verify: 'Certificate', project: 'Project',
  };
  const p = places({}).find((x) => x.id === id);
  return { title: (p && p.label) || extra[id] || 'Coding Universe', sub: p ? p.sub : '', icon: p ? p.icon : '' };
}

/** All places as picture tiles. */
export function placesSheet(state, current) {
  let sheet = null;
  const grid = h('nav.gb-places', { 'aria-label': 'All places' }, places(state).map((p) => h(`a.gb-place${p.id === current ? '.is-on' : ''}`, {
    href: `#/${p.id}`, 'aria-current': p.id === current ? 'page' : null, onclick: () => sheet && sheet.close(),
  }, pic(p.icon, 'gb-place-pic'), h('b', p.label), h('small', p.sub))),
  // Not a page: installs the web app (or shows how to).
  isInstalled() ? null : h('button.gb-place', { type: 'button', onclick: () => { sheet && sheet.close(); installApp(); } },
    pic('rocket', 'gb-place-pic'), h('b', 'Get the app'), h('small', 'Home screen, offline')));
  sheet = openSheet({ title: 'Where to?', wide: true, body: grid });
  return sheet;
}

/** The top bar: Back to the Universe, the title plate, and the learner's numbers. */
export function gameBar({ state, id, due, course }) {
  const t = titleOf(id, course);
  const st = streak(state, now());
  const lv = levelInfo(state.xp || 0);
  const chip = (icon, label, value, dim = false) => h(`span.gb-chip${dim ? '.is-dim' : ''}`, { title: label }, pic(icon), h('b', value), h('span.sr', ` ${label}`));
  return h('header.gb', { 'aria-label': 'Top bar' },
    h('a.gb-back', { href: '#/universe', 'aria-label': 'Back to the Universe' },
      h('span.gb-back-arrow', { 'aria-hidden': 'true' }, '\u2190'), h('span.gb-back-text', 'Universe')),
    h('div.gb-plate', { 'aria-hidden': 'true' }, t.icon ? pic(t.icon, 'gb-plate-pic') : null, h('b', t.title), t.sub ? h('small', t.sub) : null),
    h('div.gb-right',
      chip('coin', 'XP', String(state.xp || 0)),
      chip('flame', st.doneToday ? 'day streak' : 'day streak. Learn today to keep it', String(st.count), !st.doneToday),
      h(`a.gb-link.gb-memory${id === 'review' ? '.is-on' : ''}`, { href: '#/review', 'aria-label': due ? `Memory, ${due} checks ready` : 'Memory' }, pic('brain'), due ? h('span.gb-badge', String(due)) : null),
      avatarButton(state, `Lv ${lv.level}`),
      h('button.gb-menu', { type: 'button', 'aria-label': 'Menu: all places', onclick: () => placesSheet(state, id) }, pic('signpost'), h('span.gb-menu-text', 'Menu'))));
}

/** The picture-button bar at the bottom on phones. */
export function gameDock({ state, id, due }) {
  const item = (to, icon, label, badge) => h(`a.gb-dock-btn${to === id ? '.is-on' : ''}`, { href: `#/${to}`, 'aria-current': to === id ? 'page' : null, 'aria-label': badge ? `${label}, ${badge} ready` : label },
    h('span.gb-dock-ic', pic(icon), badge ? h('span.gb-badge', String(badge)) : null), h('span', label));
  return h('nav.gb-dock', { 'aria-label': 'Main' },
    item('universe', 'planet', 'Universe'),
    item('learn', 'rocket', 'Learn'),
    item('review', 'brain', 'Memory', due || null),
    item('practice', 'target', 'Practice'),
    item('code', 'laptop', 'Code'),
    h('button.gb-dock-btn', { type: 'button', 'aria-label': 'Menu: all places', onclick: () => placesSheet(state, id) }, h('span.gb-dock-ic', pic('signpost')), h('span', 'Menu')));
}

/** The learner's avatar: opens "Choose a player" when several learners share this device, otherwise the Me page. */
export function avatarButton(state, lvText, cls = 'gb-link.gb-avatar') {
  const inner = [h('span.gb-avatar-ring', nova('happy', state.profile && state.profile.color)), h('span.gb-lv', lvText)];
  if ((store.profiles.list || []).length > 1) {
    return h(`button.${cls}`, { type: 'button', 'aria-label': `${(state.profile && state.profile.name) || 'You'}: choose a player`, onclick: () => playersSheet(state) }, inner);
  }
  return h(`a.${cls}`, { href: '#/me', 'aria-label': `Me: ${lvText}` }, inner);
}

/** "Choose a player": every learner on this device as a round avatar; one tap switches. */
export function playersSheet(state) {
  let sheet = null;
  const list = store.profiles.list || [];
  const tile = (p) => {
    const on = state.profile && p.id === state.profile.id;
    return h(`button.gb-player${on ? '.is-on' : ''}`, { type: 'button', 'aria-pressed': String(on), onclick: () => {
      sheet.close();
      if (on) { location.hash = '#/me'; return; }
      switchProfile(p.id);
      location.hash = '#/universe';
      emitChange();
    } }, h('span.gb-player-ring', nova('happy', p.color)), h('b', p.name || 'Learner'), h('small', on ? 'Playing now' : 'Switch'));
  };
  sheet = openSheet({
    title: 'Choose a player',
    wide: true,
    body: h('div.gb-players', list.map(tile),
      h('a.gb-player.gb-player--add', { href: '#/settings', onclick: () => sheet.close() }, h('span.gb-player-ring', '+'), h('b', 'Add a learner'), h('small', 'In Settings'))),
  });
  return sheet;
}
