/**
 * "Welcome back": a short, friendly splash a returning learner sees once per visit before the main page. It greets
 * them by name, shows the logo, and gives one true reason to keep going (their streak, memory checks that are ready,
 * or a tip about how learning sticks). It closes by itself after a few seconds, or at once with a tap, Enter or Esc.
 * It never changes progress and logs nothing, so it has no effect on the learning data.
 */
import { h } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { novaSvg, svgEl } from '../lib/art.js';
import { APP } from '../config.js';
import { greetingWord, friendlyName, daysAway } from '../engine/hero.js';
import { streak } from '../engine/rewards.js';
import { reducedMotion, welcomeSky } from './welcome.js';

const SEEN_KEY = 'hcl.splashSeen';
export const SPLASH_MS = 3200;

/** Tips about how learning lasts: all of them follow the app's method (see the Help page). */
const TIPS = [
  'Trying before you ask for help is what makes new ideas stick.',
  'A little every day beats a lot once a week.',
  'Saying how sure you are, then checking, makes you a better judge of what you know.',
  'Coming back to an idea a day later helps it last.',
];

/** Has the splash been shown in this browser tab already? (once per visit) */
export function splashSeen() {
  try { return sessionStorage.getItem(SEEN_KEY) === '1'; } catch { return false; }
}
export function markSplashSeen() {
  try { sessionStorage.setItem(SEEN_KEY, '1'); } catch { /* private mode: show it again next time, that is fine */ }
}

/** The words of the splash, from the learner's state. Pure, so it can be tested. */
export function splashModel(state, now, due = 0) {
  const name = friendlyName(state.profile && state.profile.name);
  const away = daysAway(state, now);
  const word = greetingWord({ hour: new Date(now).getHours(), away, started: !!(state.xp || away !== null) });
  const st = streak(state, now);
  let line;
  if (due > 0) line = due === 1 ? 'One memory check is ready. It only takes a minute.' : `${due} memory checks are ready. They only take a few minutes.`;
  else if (st.count >= 2) line = `You have learned ${st.count} days in a row. Nice work!`;
  else line = TIPS[Math.floor(now / 86400000) % TIPS.length];
  return { title: name ? `${word}, ${name}!` : `${word}!`, line, streak: st.count, due };
}

/**
 * Show the splash over the page. `onClose` runs once when it closes.
 * Returns a function that closes it early (for example when the page changes).
 */
export function showSplash({ state, now, due = 0, onClose }) {
  markSplashSeen();
  const m = splashModel(state, now, due);
  const appEl = document.getElementById('app');
  const before = document.activeElement;
  let closed = false;
  let timer = null;
  const close = () => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    document.removeEventListener('keydown', onKey, true);
    if (appEl) appEl.inert = false;
    const done = () => { root.remove(); if (before && before.isConnected && before.focus) before.focus({ preventScroll: true }); if (onClose) onClose(); };
    if (reducedMotion()) done();
    else { root.classList.add('is-leaving'); setTimeout(done, 280); }
  };
  const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close(); } };
  const go = h('button.btn.btn--primary.btn--lg.splash-go', { type: 'button', onclick: (e) => { e.stopPropagation(); close(); } }, 'Keep learning');
  const d = (n) => ({ style: { '--d': n } });
  const chips = [];
  if (m.streak >= 1) chips.push(h('span.is-flame', { html: iconSvg('flame') }, `${m.streak} day${m.streak === 1 ? '' : 's'} in a row`));
  if (m.due > 0) chips.push(h('span.is-memory', { html: iconSvg('memory') }, `${m.due} to check`));
  const root = h('div.splash', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'splash-title', style: { '--splash-ms': `${SPLASH_MS}ms` }, onclick: close },
    welcomeSky(),
    h('div.splash-in', { onclick: (e) => e.stopPropagation() },
      h('div.splash-logo', d(0), h('img', { src: 'assets/img/haiedutech-logo.png', alt: '', width: 84, height: 84 })),
      h('p.splash-brand', d(1), APP.name),
      h('div.splash-nova', { ...d(2), 'aria-hidden': 'true' }, svgEl(novaSvg('cheer', (state.profile && state.profile.color) || 'ember'))),
      h('h1.splash-title', { ...d(3), id: 'splash-title' }, m.title),
      h('p.splash-line', d(4), m.line),
      chips.length ? h('div.splash-chips', d(5), chips) : null,
      h('div', d(6), go),
      h('div.splash-bar', { ...d(7), 'aria-hidden': 'true' }, h('i'))));
  document.body.append(root);
  if (appEl) appEl.inert = true;
  document.addEventListener('keydown', onKey, true);
  go.focus({ preventScroll: true });
  timer = setTimeout(close, SPLASH_MS + 300);
  return close;
}
