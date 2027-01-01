/** App start-up, navigation and the frame around every screen. */
import { initStore, store, save as saveState } from './store.js';
import { updateFreezes } from './engine/rewards.js';
import { loadCatalog, onCatalogChange, courseMetas } from './catalog.js';
import { applyLook, onAppChange, log, emitChange, now } from './app.js';
import { setEffects } from './lib/effects.js';
import { h, md } from './lib/dom.js';
import { iconSvg } from './lib/icons.js';
import { APP } from './config.js';
import { learnPage, dueCount, launchPlacement, courseIntro, currentCourse } from './ui/learn.js';
import { reviewPage } from './ui/review.js';
import { labPage } from './ui/lab.js';
import { mePage } from './ui/me.js';
import { settingsPage } from './ui/settings.js';
import { openWelcome } from './ui/welcome.js';
import { showSplash, splashSeen, markSplashSeen } from './ui/splash.js';
import { openBriefing } from './ui/briefing.js';
import { shouldBrief } from './engine/briefing.js';
import { readStudyParams, setPendingStudy } from './study.js';
import { startSync } from './sync.js';
import { startCloudSync, finishProviderSignIn, reconcile, ensureLearner, trySilentHaiEduTechSignIn, account, checkCloud, onCloudProgress } from './account.js';
import { newPasswordSheet } from './ui/account-ui.js';
import { startStudyingNow } from './presence.js';
import { mountStudyingNow } from './ui/studying-now.js';
import { setScreenContext } from './tutor-profile.js';
import { mountTutor, syncTutor } from './ui/tutor-chat.js';
import { startBilling, access, onAccessChange } from './billing.js';
import { proPage } from './ui/pro.js';
import { confirmSheet, openSheet, toast } from './ui/common.js';
import { syncLeague, leagueAvailable } from './leagues.js';
import { registry, featuresOn } from './features/registry.js';
import { gameBar, gameDock } from './ui/gamebar.js';
import './features/index.js';

const ROUTES = [
  { id: 'learn', label: 'Learn', icon: 'trail', page: learnPage },
  { id: 'review', label: 'Memory', icon: 'memory', page: reviewPage },
  { id: 'code', label: 'Code', icon: 'code', page: labPage },
  { id: 'league', label: 'League', icon: 'trophy', page: (el) => import('./ui/league.js').then((m) => m.leaguePage(el)).catch((e) => { console.error(e); if (el.isConnected) pageFailed(el); }), when: leagueAvailable },
  { id: 'me', label: 'Me', icon: 'user', page: mePage },
  { id: 'settings', label: 'Settings', icon: 'settings', page: settingsPage },
];

/** The main navigation in order: the core routes, with feature entries (outside studies) after Memory. */
function railRoutes(state) {
  const core = ROUTES.filter((r) => !r.when || r.when(state));
  const extra = featuresOn(state) ? registry.nav.filter((r) => registry.pages[r.id]) : [];
  const at = core.findIndex((r) => r.id === 'review') + 1;
  return [...core.slice(0, at), ...extra, ...core.slice(at)];
}

const app = document.getElementById('app');
let mainEl = null;
let shown = null;
let welcomeOpen = false;

function routeId() {
  const id = location.hash.replace(/^#\/?/, '').split('/')[0];
  if (EXTRA_PAGES.includes(id)) return id;
  if (registry.pages[id] && (featuresOn(store.state) || registry.openPages.has(id))) return id;
  if (ROUTES.some((r) => r.id === id)) return id;
  // Outside a study the app opens on the Coding Universe, the game world map; in a study, on Learn.
  return gameOn(store.state) && registry.pages.universe ? 'universe' : 'learn';
}

/** The game frame (no side menu): outside a study only, so a study's screens stay as they are. */
const gameOn = (state) => featuresOn(state);

/** Pages outside the main navigation. Legal pages and help can be read before signing up (no app frame then). */
const EXTRA_PAGES = ['selftest', 'researcher', 'method', 'pro', 'terms', 'privacy', 'contact', 'withdraw', 'help', 'sheet', 'class', 'verify'];
const OPEN_PAGES = ['terms', 'privacy', 'contact', 'withdraw', 'help', 'verify'];

/** A page that could not be loaded (offline before it was cached): say so and offer a way out, never a blank screen. */
function pageFailed(el) {
  el.replaceChildren(h('div.page.stack-l', h('h1', 'This page could not be loaded'),
    h('p.muted', 'Check your internet connection and try again.'),
    h('div.row', h('button.btn.btn--primary', { type: 'button', onclick: () => render() }, 'Try again'),
      h('a.btn.btn--ghost', { href: '#/learn' }, 'Back to learning'))));
}

function extraPage(id, el) {
  const load = (p) => p.catch((e) => { console.error(e); if (el.isConnected) pageFailed(el); });
  if (registry.pages[id]) { load(Promise.resolve().then(() => registry.pages[id](el))); return; }
  if (id === 'selftest') load(import('./ui/selftest.js').then((m) => m.selftestPage(el)));
  else if (id === 'researcher') load(import('./ui/researcher.js').then((m) => m.researcherPage(el)));
  else if (id === 'method') load(import('./ui/method.js').then((m) => m.methodPage(el)));
  else if (id === 'pro') { if (access(store.state) === 'open') { location.replace('#/learn'); return; } proPage(el); }
  else if (id === 'help') load(import('./ui/help.js').then((m) => m.helpPage(el)));
  else if (id === 'sheet') load(import('./ui/sheet.js').then((m) => m.sheetPage(el)));
  else if (id === 'class') load(import('./ui/classroom.js').then((m) => m.classPage(el)));
  else if (id === 'verify') load(import('./ui/certificate.js').then((m) => m.verifyPage(el)));
  else load(import('./ui/legal.js').then((m) => m.legalPage(el, id)));
}

function render() {
  const state = store.state;
  applyLook();
  setEffects({ sound: state ? state.settings.sound : true, motion: state ? !state.settings.reduceMotion : true });
  document.title = `${APP.name}: learn to code and make it stick`;

  if ((!state || !state.onboarded) && (OPEN_PAGES.includes(routeId()) || registry.openPages.has(routeId()))) {
    // Terms, privacy, contact and help: readable before an account or a learner exists.
    delete document.documentElement.dataset.game;
    app.className = 'standalone';
    mainEl = h('main.main.main--standalone', { id: 'main' });
    app.replaceChildren(mainEl);
    shown = null;
    extraPage(routeId(), mainEl);
    return;
  }
  if (!state || !state.onboarded) {
    delete document.documentElement.dataset.game;
    app.className = '';
    app.replaceChildren();
    mainEl = null;
    shown = null;
    if (!welcomeOpen) {
      welcomeOpen = true;
      openWelcome({
        onDone: async ({ placement }) => {
          welcomeOpen = false;
          await loadCatalog([store.state && store.state.course]);
          if (location.hash !== '#/learn') history.replaceState(null, '', '#/learn');
          render();
          const course = currentCourse();
          if (course && placement) launchPlacement(course);
        },
      });
    }
    return;
  }

  // Streak freezes: earned for every week in a row, used up automatically for a missed day.
  const fz = updateFreezes(state, now());
  if (fz.used || fz.earned) {
    saveState();
    setTimeout(() => toast(fz.used ? `A streak freeze kept your streak alive (${fz.used === 1 ? 'one day' : `${fz.used} days`} missed).` : 'A full week in a row! You earned a streak freeze.', 'flame'), 600);
  }

  const id = routeId();
  const scroll = id === shown && mainEl ? mainEl.scrollTop : 0;
  shown = id;
  const due = dueCount();
  mainEl = h('main.main', { id: 'main' });
  if (gameOn(state)) {
    // Like a game world map: every place is reached from the Universe, a top bar (Back, title, numbers, Menu) and,
    // on phones, a dock of picture buttons at the bottom. The Universe page draws its own top bar.
    document.documentElement.dataset.game = 'on';
    app.className = `shell shell--game${id === 'universe' ? ' shell--full' : ''}`;
    const bar = id === 'universe' ? null : gameBar({ state, id, due, course: id === 'learn' ? currentCourse() : null });
    app.replaceChildren(...[bar, mainEl, gameDock({ state, id, due })].filter(Boolean));
  } else {
    delete document.documentElement.dataset.game;
    const rail = h('nav.rail', { 'aria-label': 'Main' },
      h('a.brand', { href: '#/learn', 'aria-label': `${APP.name} home` },
        h('img', { src: 'assets/img/haiedutech-logo.png', alt: '', width: 38, height: 38 }), h('b', APP.short, h('span', APP.rest))),
      // Feature nav entries (Practice) sit right after Memory: both are about keeping ideas. On a phone the Settings tab
      // is hidden (css/app.css) so the tab bar keeps room; Me has a Settings button there instead.
      railRoutes(state).map((r) => h(`a.rail-link${r.id === id ? '.is-on' : ''}`, { href: `#/${r.id}`, 'aria-current': r.id === id ? 'page' : null, html: iconSvg(r.icon) },
        h('span', r.label),
        r.id === 'review' && due ? h('span.dot', { 'aria-label': `${due} memory checks ready` }, String(due)) : null)),
      access(state) === 'free' ? h(`a.rail-pro${id === 'pro' ? '.is-on' : ''}`, { href: '#/pro' }, h('span.pro-badge', 'PRO'), h('span', 'Try Pro free')) : null,
      h(`a.rail-link.rail-link--small${id === 'help' ? '.is-on' : ''}`, { href: '#/help', html: iconSvg('info') }, h('span', 'Help')),
      h('div.rail-foot', `${APP.name} ${APP.version}`));
    app.className = 'shell';
    app.replaceChildren(rail, mainEl);
  }
  setScreenContext({ screen: id });
  syncTutor();
  if (EXTRA_PAGES.includes(id) || registry.pages[id]) extraPage(id, mainEl);
  else ROUTES.find((r) => r.id === id).page(mainEl);
  mainEl.scrollTop = scroll;
  if (gameOn(state)) hidePlateTwin(mainEl);
  // Weekly league: send this week's XP in the background (at most once a minute; only when joined).
  syncLeague(state, now()).catch(() => {});
}

/**
 * In the game frame the page's name is already on the top bar's plate. A page heading that only repeats it is kept
 * for screen readers but hidden on screen (pages that load later are checked again shortly after).
 */
function hidePlateTwin(el) {
  const plate = document.querySelector('.gb-plate b');
  if (!plate) return;
  const same = (t) => t.replace(/\s+/g, ' ').trim().toLowerCase();
  const check = () => {
    if (!el.isConnected) return;
    const first = el.querySelector('.page h1');
    if (first && same(first.textContent) === same(plate.textContent)) first.classList.add('is-plate');
  };
  check();
  setTimeout(check, 300);
  setTimeout(check, 1200);
}

async function boot() {
  // Coming back from Google, Apple or Facebook: finish signing in first (it restores the address).
  const providerSignIn = await finishProviderSignIn();
  // Signed in on another HaiEduTech site but not here: sign in here too through haiedutech.com (once per tab).
  if (!providerSignIn && trySilentHaiEduTechSignIn()) return;
  initStore();
  // Just signed in (HaiEduTech account, Google, an email link): before the first screen, bring back the account's
  // progress, or make a learner from the account when it has none yet, so the learner lands on the main page
  // instead of on the welcome screen.
  let signInResult = null;
  let signInError = null;
  if (providerSignIn && !providerSignIn.error) {
    try {
      signInResult = await reconcile();
      const first = courseMetas()[0];
      if (await ensureLearner({ defaultCourse: first ? first.id : null })) signInResult = 'made';
    } catch (e) { signInError = e; }
  } else if (account()) {
    // Already signed in on this device: bring the progress made on another device since this one was last used
    // (or the account's progress, when this device has no learner). Never wait long: offline, the app starts as it is.
    const first = courseMetas()[0];
    const bring = store.state ? checkCloud() : reconcile().then(() => ensureLearner({ defaultCourse: first ? first.id : null }));
    await Promise.race([bring.catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
  }
  // A study link only enrols someone who has not started yet.
  const study = readStudyParams(location.search);
  let lateStudy = null;
  if (study && !(store.state && store.state.onboarded)) setPendingStudy(study);
  else if (study) {
    history.replaceState(null, '', location.pathname + location.hash);
    // Someone who already uses the app opened a study link: offer to join as a new learner (never silently).
    const st = store.state.study;
    if (!(st && st.id === study.id && st.pid === study.pid)) lateStudy = study;
  }
  applyLook();
  // The current course first, so the app shows quickly; the others load in the background.
  await loadCatalog(store.state && store.state.onboarded ? [store.state.course] : ['python']);
  onCatalogChange(() => render());
  window.addEventListener('hashchange', render);
  // Another tab of the app saved progress for this learner: two tabs would overwrite each other's data.
  let warned = false;
  window.addEventListener('storage', (e) => {
    if (warned || !store.state || e.key !== `hcl.state.${store.state.profile.id}`) return;
    warned = true;
    openSheet({
      title: 'Open in another tab',
      body: md('This app is also open in another tab or window, and your progress was saved there. Use one tab at a time so nothing gets overwritten. Reload this tab to continue with the latest progress.'),
      dismissable: false,
      foot: [h('button.btn.btn--primary', { type: 'button', onclick: () => location.reload() }, 'Reload this tab')],
    });
  });
  onAppChange(render);
  // Progress made on another device arrived while this page was open (it is already saved here): show it.
  onCloudProgress(() => {
    openSheet({
      title: 'Progress from your other device',
      body: md('You learned more on another device, so that progress is now on this one too. Reload to continue from there.'),
      dismissable: false,
      foot: [h('button.btn.btn--primary', { type: 'button', onclick: () => location.reload() }, 'Continue')],
    });
  });
  startSync();
  startCloudSync();
  // "Studying now": who else is learning on HaiEduTech right now (signed-in learners only).
  startStudyingNow();
  mountStudyingNow();
  startBilling();
  onAccessChange(() => render());
  mountTutor();
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => applyLook());
  render();
  // A returning learner gets a short "welcome back" before the main page: once per visit, only on the Learn page, and
  // never on top of a sign-in result or a study invitation. It logs nothing and changes no progress.
  if (store.state && store.state.onboarded && !providerSignIn && !lateStudy && ['learn', 'universe'].includes(routeId()) && !splashSeen()) {
    // Outside a study a learner who has learned before gets the briefing (last time, today's plan) instead.
    if (shouldBrief(store.state, now())) {
      markSplashSeen();
      openBriefing({ auto: true });
    } else if (store.state.study || !(store.state.brief && store.state.brief.t)) showSplash({ state: store.state, now: now(), due: dueCount() });
  }
  if (providerSignIn && providerSignIn.error) toast(providerSignIn.error, 'x');
  else if (providerSignIn) {
    if (signInError) toast(signInError.message, 'x');
    else {
      log('account_signed_in', { result: signInResult, provider: providerSignIn.provider });
      emitChange();
      toast(signInResult === 'cloud' ? 'Signed in. Your saved progress is back.'
        : signInResult === 'made' ? 'Signed in. Welcome! Your progress is saved to your account.'
          : 'Signed in. Your progress is saved in the cloud.', 'check');
    }
    // The link in a password-reset email signs the learner in; now they choose the new password.
    if (providerSignIn.recovery) newPasswordSheet({ recovery: true });
    // Back to where the learner was when they chose to sign in (for example the Pro page).
    try {
      const back = sessionStorage.getItem('hcl.afterSignIn');
      sessionStorage.removeItem('hcl.afterSignIn');
      if (back && back !== location.hash) location.hash = back;
    } catch { /* ignore */ }
  }
  if (lateStudy) {
    const join = await confirmSheet({
      title: 'A study link',
      text: `This link is for the research study **${lateStudy.id}**. You already use the app on this device as **${store.state.profile.name}**. To take part, join as a new learner: your current progress stays as it is, and you can switch between learners in Settings.`,
      yes: 'Join as a new learner',
      no: 'Not now',
    });
    if (join) {
      setPendingStudy(lateStudy);
      openWelcome({ onDone: () => { location.hash = '#/learn'; render(); }, onCancel: () => setPendingStudy(null) });
    }
  }
}

// Offline support: only where service workers are allowed (https or localhost).
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

boot().catch((err) => {
  console.error(err);
  app.className = 'boot';
  app.replaceChildren(h('p.boot-text', `${APP.name} could not start. Reload the page to try again.`));
});
