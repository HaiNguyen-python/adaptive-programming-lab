/**
 * Learner accounts (Supabase Auth, email and password) and a cloud copy of the learner's progress.
 *
 * Accounts are optional: the app works fully without one. With an account, the active learner's progress is
 * saved to the database table `progress`, which only that account can read or change, so the learner can
 * continue on another device. The chatbot tutor also needs an account (it runs on a server function).
 *
 * Never stored in the cloud copy: the Claude API key (kept in this browser only). The event log stays on the
 * device (study data travels separately, see js/sync.js).
 */
import { RESEARCH_DB, APP } from './config.js';
import { store, saveNow, importProfile, refreshProfileEntry } from './store.js';
import { repairState } from './engine/state.js';
import { onAppChange } from './app.js';
import { chooseProgress } from './progress-merge.js';

const SESSION_KEY = 'hcl.account';
const PUSH_DELAY = 6000;

const listeners = new Set();
export function onAccountChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function changed() { for (const fn of listeners) { try { fn(); } catch { /* ignore */ } } }

function load() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; } }
function keep(s) { try { if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); } catch { /* blocked */ } }
const fromAuth = (j, old = {}) => ({
  access: j.access_token, refresh: j.refresh_token, expires: Date.now() + (j.expires_in || 3600) * 1000,
  email: (j.user && j.user.email) || old.email, userId: (j.user && j.user.id) || old.userId, lastPush: old.lastPush || 0,
});

/** The signed-in account ({ email, userId, lastPush }) or null. */
export function account() {
  const s = load();
  return s ? { email: s.email, userId: s.userId, lastPush: s.lastPush || 0 } : null;
}

async function auth(path, body) {
  const res = await fetch(`${RESEARCH_DB.url}/auth/v1/${path}`, {
    method: 'POST', headers: { apikey: RESEARCH_DB.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(friendly(j.msg || j.error_description || j.message || `HTTP ${res.status}`));
    err.status = res.status;
    throw err;
  }
  return j;
}

function friendly(msg) {
  if (/invalid login/i.test(msg)) return 'The email or password is not right.';
  if (/not confirmed/i.test(msg)) return 'Confirm your email first: open the email we sent and click the link.';
  if (/already registered/i.test(msg)) return 'There is already an account with this email. Sign in instead.';
  if (/rate limit/i.test(msg)) return 'Too many tries just now. Wait a few minutes and try again.';
  if (/password/i.test(msg) && /characters|weak|short/i.test(msg)) return 'Choose a longer password (at least 8 characters).';
  return msg;
}

/** A fresh access token, refreshed when needed. Null when signed out. */
export async function accessToken() {
  let s = load();
  if (!s) return null;
  if (Date.now() > s.expires - 60000) {
    try {
      s = fromAuth(await auth('token?grant_type=refresh_token', { refresh_token: s.refresh }), s);
      keep(s);
    } catch (e) {
      if (e.status === 400 || e.status === 401) { keep(null); changed(); return null; }
      throw new Error('Could not reach the server. Check your connection.');
    }
  }
  return s.access;
}

export async function signUp(email, password) {
  const j = await auth(`signup?redirect_to=${encodeURIComponent(location.origin + location.pathname)}`, { email, password });
  if (!j.access_token) return { needsConfirm: true };
  keep(fromAuth(j));
  changed();
  return { needsConfirm: false };
}

export async function signIn(email, password) {
  keep(fromAuth(await auth('token?grant_type=password', { email, password })));
  changed();
}

export async function signOut() {
  const s = load();
  if (s) {
    try { await pushProgress(); } catch { /* keep the local copy anyway */ }
    try { await fetch(`${RESEARCH_DB.url}/auth/v1/logout`, { method: 'POST', headers: { apikey: RESEARCH_DB.key, Authorization: `Bearer ${s.access}` } }); } catch { /* offline */ }
  }
  keep(null);
  changed();
}

/** A database call as the signed-in learner. */
export async function api(path, { method = 'GET', body, headers = {}, keepalive = false } = {}) {
  const tk = await accessToken();
  if (!tk) throw new Error('Sign in first.');
  const res = await fetch(`${RESEARCH_DB.url}/rest/v1/${path}`, {
    method, keepalive,
    headers: { apikey: RESEARCH_DB.key, Authorization: `Bearer ${tk}`, 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error(j.message || `HTTP ${res.status}`);
  }
  return res.status === 204 ? null : res.json();
}

/** The cloud copy of this account's progress ({ state, updated_at }) or null. */
export async function pullProgress() {
  const s = load();
  if (!s) return null;
  const rows = await api(`progress?user_id=eq.${s.userId}&select=state,updated_at`);
  return rows && rows[0] ? rows[0] : null;
}

/** Save the active learner's progress to the cloud. */
export async function pushProgress({ keepalive = false } = {}) {
  const s = load();
  if (!s || !store.state) return;
  saveNow();
  const body = { user_id: s.userId, state: store.state, app_version: APP.version, updated_at: new Date().toISOString() };
  await api('progress?on_conflict=user_id', { method: 'POST', body, keepalive: keepalive && JSON.stringify(body).length < 60000, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
  keep({ ...load(), lastPush: Date.now() });
  changed();
}

/** Delete the cloud copy (the progress on this device stays). */
export async function deleteCloudCopy() {
  const s = load();
  if (!s) return;
  await api(`progress?user_id=eq.${s.userId}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  keep({ ...load(), lastPush: 0 });
  changed();
}

/**
 * Right after signing in: compare the cloud copy with this device and keep the one with more progress.
 * Returns 'cloud' (this device now has the cloud progress), 'local' (the cloud now has this device's), or 'new'.
 */
export async function reconcile() {
  const cloud = await pullProgress();
  if (!cloud || !cloud.state) { await pushProgress(); return 'new'; }
  if (!store.state) { importProfile(repairState(cloud.state)); return 'cloud'; }
  const pick = chooseProgress(store.state, cloud.state, Date.parse(cloud.updated_at) || 0);
  if (pick === 'cloud') {
    const next = repairState(cloud.state);
    next.profile = { ...next.profile, id: store.state.profile.id };
    store.state = next;
    refreshProfileEntry();
    return 'cloud';
  }
  await pushProgress();
  return 'local';
}

let started = false;
/** Keep the cloud copy up to date while signed in: a few seconds after changes, and when the tab is hidden. */
export function startCloudSync() {
  if (started) return;
  started = true;
  let t = null;
  onAppChange(() => {
    if (!load()) return;
    clearTimeout(t);
    t = setTimeout(() => { pushProgress().catch(() => {}); }, PUSH_DELAY);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && load()) pushProgress({ keepalive: true }).catch(() => {});
  });
}
