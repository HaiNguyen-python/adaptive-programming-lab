/**
 * Pro subscriptions (Stripe, with HaiEduTech's account) and what each learner may use.
 *
 * Access levels:
 *   'study' a participant in a research study: everything, never a price or a paywall (the study decides the help)
 *   'pro'   a Pro subscriber (or in the 7-day trial): every unit of every course, Nova the tutor
 *   'free'  everyone else: the first unit of every course, the playground, memory checks, progress
 *   'open'  Pro is switched off (PRO_ENABLED false): everything is open to everyone
 *
 * The subscription lives in the database table `codelab_subscriptions`, written only by the server function
 * codelab-billing from Stripe's own answers (after a checkout, and when the app asks it to sync). The app reads the
 * learner's own row and keeps a copy for offline use. The server also checks Pro before Nova answers, so the copy in
 * the browser is only for showing the right screens.
 */
import { RESEARCH_DB, STRIPE, PRO_ENABLED } from './config.js';
import { store } from './store.js';
import { account, accessToken, api, onAccountChange } from './account.js';
import { h } from './lib/dom.js';

const SUB_KEY = 'hcl.sub';
const SYNC_KEY = 'hcl.subSync';
const TEST_KEY = 'hcl.payTest';
// Stripe.js for the API version the server uses (the same release as haiedutech.com's @stripe/stripe-js).
const STRIPE_JS = 'https://js.stripe.com/dahlia/stripe.js';

/** The payment test mode: opened once with ?stripe=sandbox (kept for this tab only), Stripe's test cards work. */
export function testMode() {
  try {
    if (typeof location !== 'undefined' && /[?&]stripe=sandbox\b/.test(location.search)) sessionStorage.setItem(TEST_KEY, 'sandbox');
    return sessionStorage.getItem(TEST_KEY) === 'sandbox';
  } catch { return false; }
}
/** 'sandbox' in the test mode, otherwise the configured environment ('live'). */
export const payEnv = () => (testMode() ? 'sandbox' : STRIPE.env);
const LIVE = ['active', 'trialing', 'past_due'];
const listeners = new Set();
export function onAccessChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
// A copy: a listener may add a new listener (a page that draws itself again), which must not run in this same round.
function changed() { for (const fn of [...listeners]) { try { fn(); } catch { /* ignore */ } } }

function readCache() { try { return JSON.parse(localStorage.getItem(SUB_KEY) || 'null'); } catch { return null; } }
function writeCache(v) { try { if (v) localStorage.setItem(SUB_KEY, JSON.stringify(v)); else localStorage.removeItem(SUB_KEY); } catch { /* blocked */ } }

/** The cached subscription of the signed-in account, or null. */
export function subscription() {
  const a = account();
  const c = readCache();
  return a && c && c.userId === a.userId ? c : null;
}

/** True when a subscription row gives Pro right now (3 days of grace after a missed renewal, like the server). */
export function subIsLive(sub, now = Date.now()) {
  if (!sub || !LIVE.includes(sub.status)) return false;
  // A Stripe test-mode subscription (staff only) counts only inside the test mode, like on the server.
  if (sub.environment === 'sandbox' && !testMode()) return false;
  if (!sub.current_period_end) return true;
  return Date.parse(sub.current_period_end) > now - 3 * 86400000;
}

/** 'study' (participants get everything), 'pro', 'free', or 'open' (Pro is switched off: everything is open). */
export function access(state = store.state, proEnabled = PRO_ENABLED) {
  if (state && state.study) return 'study';
  if (!proEnabled && !testMode()) return 'open';
  return subIsLive(subscription()) ? 'pro' : 'free';
}
export const hasFullAccess = (state = store.state) => access(state) !== 'free';
export const billingReady = () => !!STRIPE.keys[payEnv()];

/** Fetch the signed-in account's subscription from the database (the webhook keeps it up to date). */
export async function refreshSubscription() {
  const a = account();
  if (!a) { if (readCache()) { writeCache(null); changed(); } return null; }
  try {
    const rows = await api(`codelab_subscriptions?user_id=eq.${a.userId}&select=status,plan,environment,current_period_end,trial_end,cancel_at`);
    const row = rows && rows[0] ? { ...rows[0], userId: a.userId, fetchedAt: Date.now() } : { userId: a.userId, status: 'none', fetchedAt: Date.now() };
    const before = JSON.stringify(readCache());
    writeCache(row);
    if (before !== JSON.stringify(row)) changed();
    return row;
  } catch {
    return subscription(); // offline: keep the last known state
  }
}

let started = false;
/** Keep access up to date: on start, after signing in or out, and when the app comes back to the front. */
export function startBilling() {
  if (started) return;
  started = true;
  refreshSubscription().then(() => syncSoon()).catch(() => {});
  finishRedirect();
  onAccountChange(() => refreshSubscription());
  document.addEventListener('visibilitychange', () => {
    const c = readCache();
    if (document.visibilityState === 'visible' && account() && (!c || Date.now() - (c.fetchedAt || 0) > 10 * 60000)) refreshSubscription();
  });
}

// ---------------------------------------------------------------- server calls (codelab-billing)

async function billingCall(body) {
  const tk = await accessToken();
  if (!tk) throw new Error('Sign in first.');
  let res;
  try {
    res = await fetch(`${RESEARCH_DB.url}/functions/v1/codelab-billing`, {
      method: 'POST',
      headers: { apikey: RESEARCH_DB.key, Authorization: `Bearer ${tk}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, environment: payEnv() }),
    });
  } catch { throw new Error('No connection. Check your internet and try again.'); }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = {
      signin: 'Sign in again first.',
      already_subscribed: 'You already have Pro on this account.',
      no_subscription: 'There is no subscription on this account.',
      price_mismatch: 'The prices are being updated. Try again in a few minutes.',
      portal: 'The billing page could not open just now. Try again in a minute.',
      environment: 'This subscription belongs to the other payment mode (test or real).',
      test_only_staff: 'The payment test mode is for HaiEduTech staff only.',
    }[j.error];
    throw new Error(msg || 'Something went wrong with the payment service. Try again in a minute.');
  }
  return j;
}

/** Keep the copy of a subscription that the server just wrote. */
function keep(sub) {
  const a = account();
  if (!a) return null;
  const row = sub ? { ...sub, userId: a.userId, fetchedAt: Date.now() } : { userId: a.userId, status: 'none', fetchedAt: Date.now() };
  const before = JSON.stringify(readCache());
  writeCache(row);
  if (before !== JSON.stringify(row)) changed();
  return row;
}

/**
 * Ask the server to read the subscription from Stripe again (renewals, cancellations, card problems), at most every
 * 6 hours, and right away once a paid period or a trial has ended.
 */
async function syncSoon(force = false) {
  const c = subscription();
  if (!account() || !c || c.status === 'none') return;
  let last = 0;
  try { last = Number(localStorage.getItem(SYNC_KEY)) || 0; } catch { /* ignore */ }
  const ended = (c.current_period_end && Date.parse(c.current_period_end) < Date.now()) || (c.trial_end && Date.parse(c.trial_end) < Date.now() && c.status === 'trialing');
  if (!force && !ended && Date.now() - last < 6 * 3600000) return;
  try { localStorage.setItem(SYNC_KEY, String(Date.now())); } catch { /* ignore */ }
  try { const j = await billingCall({ action: 'sync' }); if (j.subscription !== undefined) keep(j.subscription); } catch { /* offline or not set up: keep the copy */ }
}

/** Confirm a finished checkout with the server; returns the saved subscription, or null while it is still pending. */
async function confirm(sessionId) {
  for (let i = 0; i < 6; i++) {
    const j = await billingCall({ action: 'confirm', sessionId });
    if (j.subscription) return keep(j.subscription);
    await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
  }
  return null;
}

/** Back from a payment method that had to leave the page (a bank's own page): finish the purchase here. */
function finishRedirect() {
  let id = null;
  try { id = new URLSearchParams(location.search).get('checkout'); } catch { return; }
  if (!id || !/^cs_[A-Za-z0-9_]+$/.test(id)) return;
  history.replaceState(null, '', location.pathname + location.search.replace(/[?&]checkout=[^&]*/, '').replace(/^&/, '?') + location.hash);
  const go = () => confirm(id).then((s) => { if (s && pendingDone) pendingDone(s); }).catch(() => {});
  if (account()) go(); else { const off = onAccountChange(() => { off(); go(); }); }
}
let pendingDone = null;

// ---------------------------------------------------------------- checkout (Stripe's embedded checkout)

let stripeLoading = null;
function loadStripe() {
  if (window.Stripe) return Promise.resolve(window.Stripe(STRIPE.keys[payEnv()]));
  if (!stripeLoading) {
    stripeLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = STRIPE_JS;
      s.onload = () => { try { resolve(window.Stripe(STRIPE.keys[payEnv()])); } catch (e) { reject(e); } };
      s.onerror = () => { stripeLoading = null; reject(new Error('The payment form could not load. Check your connection and try again.')); };
      document.head.append(s);
    });
  }
  return stripeLoading;
}

/**
 * Show Stripe's checkout for 'half' (6 months) or 'year' inside `host` (an element in the app). The learner must be
 * signed in: the server ties the purchase to the account in the sign-in token. `onDone` runs once Pro is confirmed.
 * Returns a function that removes the checkout again.
 */
export async function openCheckout(plan, { host, onDone, onStatus } = {}) {
  if (!account()) throw new Error('Sign in first.');
  if (!billingReady()) throw new Error('Subscriptions open soon.');
  pendingDone = onDone || null;
  const stripe = await loadStripe();
  let sessionId = null;
  const checkout = await stripe.createEmbeddedCheckoutPage({
    fetchClientSecret: async () => {
      const { clientSecret } = await billingCall({ action: 'checkout', plan });
      sessionId = String(clientSecret).split('_secret_')[0];
      return clientSecret;
    },
    onComplete: async () => {
      if (onStatus) onStatus('Payment received. Unlocking Pro…');
      try {
        const s = await confirm(sessionId);
        if (s && onDone) onDone(s);
        else if (onStatus) onStatus('Your payment went through. Pro appears within a few minutes; reload the app if it does not.');
      } catch (e) { if (onStatus) onStatus(e.message); }
    },
  });
  const box = h('div.stripe-checkout');
  host.append(box);
  checkout.mount(box);
  return () => { try { checkout.destroy(); } catch { /* already gone */ } box.remove(); };
}

/** Stripe's page to change the card or see invoices. Opens in a new tab. */
export async function openPortal() {
  const { url } = await billingCall({ action: 'portal' });
  window.open(url, '_blank', 'noopener');
}

/** Stop the subscription at the end of the paid period (or undo that). Pro stays until then. */
export async function setCancelled(cancel) {
  const j = await billingCall({ action: cancel ? 'cancel' : 'resume' });
  return keep(j.subscription);
}

async function accountCall(action) {
  const tk = await accessToken();
  if (!tk) throw new Error('Sign in first.');
  const res = await fetch(`${RESEARCH_DB.url}/functions/v1/codelab-account`, {
    method: 'POST',
    headers: { apikey: RESEARCH_DB.key, Authorization: `Bearer ${tk}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = { not_configured: 'This is not switched on yet.', cancel_failed: 'The subscription could not be cancelled just now, so the account was not deleted. Try again in a minute.', signin: 'Sign in again first.' }[j.error];
    throw new Error(msg || 'Something went wrong. Try again in a minute.');
  }
  return j;
}

/** Delete the coding data on the server: cancels a running subscription at once, then removes everything this app
 * stores (the HaiEduTech account itself is shared and stays). */
export async function deleteAccountOnServer() {
  await accountCall('delete');
  writeCache(null);
  changed();
}
