/**
 * Pro subscriptions (Paddle) and what each learner may use.
 *
 * Access levels:
 *   'study' a participant in a research study: everything, never a price or a paywall (the study decides the help)
 *   'pro'   a Pro subscriber (or in the 7-day trial): every unit of every course, Nova the tutor
 *   'free'  everyone else: the first unit of every course, the playground, memory checks, progress
 *
 * The subscription itself lives in the database table `subscriptions`, written only by the paddle-webhook server
 * function. The app reads the learner's own row and keeps a copy for offline use. The server also checks Pro
 * before Nova answers, so the copy in the browser is only for showing the right screens.
 */
import { RESEARCH_DB, PADDLE, PRO_ENABLED } from './config.js';
import { store } from './store.js';
import { account, accessToken, api, onAccountChange } from './account.js';

const SUB_KEY = 'hcl.sub';
const PADDLE_JS = 'https://cdn.paddle.com/paddle/v2/paddle.js';
const LIVE = ['active', 'trialing', 'past_due'];
const listeners = new Set();
export function onAccessChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function changed() { for (const fn of listeners) { try { fn(); } catch { /* ignore */ } } }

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
  if (!sub.current_period_end) return true;
  return Date.parse(sub.current_period_end) > now - 3 * 86400000;
}

/** 'study' (participants get everything), 'pro', 'free', or 'open' (Pro is switched off: everything is open). */
export function access(state = store.state, proEnabled = PRO_ENABLED) {
  if (state && state.study) return 'study';
  if (!proEnabled) return 'open';
  return subIsLive(subscription()) ? 'pro' : 'free';
}
export const hasFullAccess = (state = store.state) => access(state) !== 'free';
export const billingReady = () => !!(PADDLE.clientToken && PADDLE.prices.month && PADDLE.prices.year);

/** Fetch the signed-in account's subscription from the database (the webhook keeps it up to date). */
export async function refreshSubscription() {
  const a = account();
  if (!a) { if (readCache()) { writeCache(null); changed(); } return null; }
  try {
    const rows = await api(`codelab_subscriptions?user_id=eq.${a.userId}&select=status,plan,current_period_end,trial_end,cancel_at`);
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
  refreshSubscription();
  onAccountChange(() => refreshSubscription());
  document.addEventListener('visibilitychange', () => {
    const c = readCache();
    if (document.visibilityState === 'visible' && account() && (!c || Date.now() - (c.fetchedAt || 0) > 10 * 60000)) refreshSubscription();
  });
}

// ---------------------------------------------------------------- checkout (Paddle.js)

let paddleLoading = null;
function loadPaddle(onEvent) {
  if (window.Paddle && window.Paddle.Initialized) return Promise.resolve(window.Paddle);
  if (!paddleLoading) {
    paddleLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = PADDLE_JS;
      s.onload = () => {
        try {
          if (PADDLE.env === 'sandbox') window.Paddle.Environment.set('sandbox');
          window.Paddle.Initialize({ token: PADDLE.clientToken, eventCallback: (e) => onEvent && onEvent(e) });
          resolve(window.Paddle);
        } catch (e) { reject(e); }
      };
      s.onerror = () => { paddleLoading = null; reject(new Error('The payment page could not load. Check your connection and try again.')); };
      document.head.append(s);
    });
  }
  return paddleLoading;
}

let checkoutHandler = null;
/**
 * Open Paddle's checkout for 'month' or 'year'. The learner must be signed in: the account id travels with the
 * purchase (custom data) so the webhook knows whose subscription it is. `onDone` runs once Pro is confirmed.
 */
export async function openCheckout(plan, { onDone, onStatus } = {}) {
  const a = account();
  if (!a) throw new Error('Sign in first.');
  if (!billingReady()) throw new Error('Subscriptions open soon.');
  checkoutHandler = async (e) => {
    if (!e || e.name !== 'checkout.completed') return;
    if (onStatus) onStatus('Payment received. Unlocking Pro…');
    // The webhook usually arrives within seconds; check a few times.
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, i < 3 ? 1500 : 3000));
      const s = await refreshSubscription();
      if (subIsLive(s)) { if (onDone) onDone(s); return; }
    }
    if (onStatus) onStatus('Your payment went through. Pro appears here within a few minutes; reload the app if it does not.');
  };
  const P = await loadPaddle((e) => checkoutHandler && checkoutHandler(e));
  P.Checkout.open({
    items: [{ priceId: PADDLE.prices[plan], quantity: 1 }],
    customer: a.email ? { email: a.email } : undefined,
    customData: { user_id: a.userId },
    settings: { displayMode: 'overlay', theme: document.documentElement.dataset.theme === 'day' ? 'light' : 'dark', locale: 'en', allowLogout: false },
  });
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
    const msg = { no_subscription: 'There is no subscription on this account.', not_configured: 'Subscriptions are not switched on yet.', cancel_failed: 'The subscription could not be cancelled just now, so the account was not deleted. Try again in a minute.', signin: 'Sign in again first.' }[j.error];
    throw new Error(msg || 'Something went wrong. Try again in a minute.');
  }
  return j;
}

/** Paddle's page to change the card, see invoices, switch plan or cancel. Opens in a new tab. */
export async function openPortal() {
  const { url } = await accountCall('portal');
  window.open(url, '_blank', 'noopener');
}

/** Delete the coding data on the server: cancels a running subscription at once, then removes everything this app
 * stores (the HaiEduTech account itself is shared and stays). */
export async function deleteAccountOnServer() {
  await accountCall('delete');
  writeCache(null);
  changed();
}
