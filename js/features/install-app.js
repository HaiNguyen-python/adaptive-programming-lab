/**
 * "Get the app": Adaptive Programming Lab is a web app (PWA). Installed from the browser it opens full screen from the home
 * screen or desktop like any app, works offline for lessons already opened, and keeps the same progress.
 *  - Android and desktop Chrome / Edge: the browser's own install prompt (beforeinstallprompt).
 *  - iPhone / iPad (no install prompt in Safari): short steps for "Add to Home Screen".
 *  - Elsewhere: steps for the browser menu.
 * Shown as a Learn notice (after 2 finished lessons, until installed or dismissed), a tile in the Menu
 * and a row in Settings. Like every growth feature it is off in a study.
 */
import { h } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { openSheet, toast } from '../ui/common.js';
import { register } from './registry.js';

const DISMISS_KEY = 'hcl.installNudge';
let deferred = null;
const listeners = new Set();
const changed = () => [...listeners].forEach((f) => { try { f(); } catch { /* a listener must never break another */ } });

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; changed(); });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    try { localStorage.setItem('hcl.installed', '1'); } catch { /* storage may be off */ }
    changed();
  });
}

export function onInstallChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** True when the app runs from the home screen / as an installed app. */
export function isInstalled() {
  try {
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
    if (window.navigator.standalone === true) return true;
    return localStorage.getItem('hcl.installed') === '1';
  } catch { return false; }
}

/** 'ios' (iPhone, iPad), 'android' or 'desktop'. */
export function platform() {
  const ua = (navigator.userAgent || '');
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

/** Install now when the browser allows it, otherwise show the steps. Resolves to true when installed. */
export async function installApp() {
  if (deferred) {
    const ev = deferred;
    deferred = null;
    try {
      await ev.prompt();
      const choice = await ev.userChoice;
      changed();
      if (choice && choice.outcome === 'accepted') { toast('Adaptive Programming Lab is on your home screen.'); return true; }
      return false;
    } catch { /* fall back to the steps */ }
  }
  installSheet();
  return false;
}

const STEPS = {
  ios: ['Open coding.haiedutech.com in Safari.', 'Tap the Share button (the square with an arrow, at the bottom or top of the screen).', 'Choose "Add to Home Screen", then tap Add.'],
  android: ['Open coding.haiedutech.com in Chrome.', 'Tap the menu (three dots at the top right).', 'Choose "Install app" or "Add to Home screen".'],
  desktop: ['Open coding.haiedutech.com in Chrome or Edge.', 'Click the install icon at the right end of the address bar, or open the browser menu.', 'Choose "Install Adaptive Programming Lab".'],
};

export function installSheet() {
  const p = platform();
  return openSheet({
    title: 'Get the app',
    body: h('div.install-sheet',
      h('p', 'Install Adaptive Programming Lab on your phone, tablet or computer. It opens full screen like any app, works offline for the lessons you have opened, and keeps all your progress.'),
      h('ol.install-steps', STEPS[p].map((s) => h('li', s))),
      p === 'ios' ? h('p.muted', 'On iPhone and iPad this works in Safari. In other browsers, open the page in Safari first.') : null),
  });
}

/** A Learn notice: after 2 finished lessons, until the app is installed or the learner says "Not now". */
function nudge({ state }) {
  if (isInstalled()) return null;
  try { if (localStorage.getItem(DISMISS_KEY)) return null; } catch { return null; }
  const done = Object.values(state.lessons || {}).filter((l) => l && l.done).length;
  if (done < 2) return null;
  const row = h('div.notice.notice--install',
    h('span.notice-ic', { html: iconSvg('download') }),
    h('div.grow', h('h2.notice-title', 'Get the app'), h('p', 'Open your lessons from the home screen in one tap, full screen and offline.')),
    h('div.notice-actions',
      h('button.btn.btn--sm', { type: 'button', onclick: () => installApp() }, 'Install'),
      h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => { try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* ignore */ } row.remove(); } }, 'Not now')));
  return row;
}

register('notices', nudge);
