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
import { RESEARCH_DB, APP, SIGN_IN_PROVIDERS } from './config.js';
import { store, saveNow, importProfile, refreshProfileEntry, createProfile } from './store.js';
import { repairState } from './engine/state.js';
import { onAppChange } from './app.js';
import { chooseProgress } from './progress-merge.js';

const SESSION_KEY = 'hcl.account';
const PUSH_DELAY = 6000;

const listeners = new Set();
export function onAccountChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function changed() { for (const fn of [...listeners]) { try { fn(); } catch { /* ignore */ } } }

function load() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; } }
function keep(s) {
  try { if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); } catch { /* blocked */ }
  setSignedInMarker(!!s);
}
const fromAuth = (j, old = {}) => ({
  access: j.access_token, refresh: j.refresh_token, expires: Date.now() + (j.expires_in || 3600) * 1000,
  email: (j.user && j.user.email) || old.email, userId: (j.user && j.user.id) || old.userId, lastPush: old.lastPush || 0,
});

/** The signed-in account ({ email, userId, lastPush }) or null. */
export function account() {
  const s = load();
  return s ? { email: s.email, userId: s.userId, lastPush: s.lastPush || 0 } : null;
}

async function auth(path, body, { method = 'POST', token = null } = {}) {
  let res;
  try {
    res = await fetch(`${RESEARCH_DB.url}/auth/v1/${path}`, {
      method, headers: { apikey: RESEARCH_DB.key, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body),
    });
  } catch {
    const err = new Error('Could not reach the server. Check your connection and try again.');
    err.network = true;
    throw err;
  }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = j.error_code || (typeof j.code === 'string' ? j.code : '') || '';
    const err = new Error(friendly(j.msg || j.error_description || j.message || `HTTP ${res.status}`, code, res.status));
    err.status = res.status;
    err.code = code;
    throw err;
  }
  return j;
}

/** Plain-language text for what Supabase Auth reports. Uses the error code when there is one, else the message. */
const BY_CODE = {
  invalid_credentials: 'The email or password is not right. If you made your account on haiedutech.com with Google, use "Continue with your HaiEduTech account" instead.',
  email_not_confirmed: 'Confirm your email first: open the email we sent and click the link.',
  user_already_exists: 'There is already an account with this email. Sign in instead.',
  email_exists: 'There is already an account with this email. Sign in instead.',
  over_email_send_rate_limit: 'We cannot send more emails right now. Wait a little and try again.',
  over_request_rate_limit: 'Too many tries just now. Wait a few minutes and try again.',
  over_sms_send_rate_limit: 'Too many tries just now. Wait a few minutes and try again.',
  email_address_invalid: 'This email address does not look right. Check it for typos.',
  email_address_not_authorized: 'We cannot send emails to this address right now. Try another address, or come back later.',
  weak_password: 'Choose a stronger password: at least 8 characters, and not a common one.',
  same_password: 'Choose a password that is different from your old one.',
  signup_disabled: 'New accounts are switched off right now. Please come back later.',
  validation_failed: 'Please check your email address and password.',
  captcha_failed: 'The security check did not pass. Try again.',
  session_not_found: 'Your sign-in ended. Sign in again.',
  refresh_token_not_found: 'Your sign-in ended. Sign in again.',
};

export function friendly(msg, code = '', status = 0) {
  if (code && BY_CODE[code]) return BY_CODE[code];
  if (/invalid login/i.test(msg)) return BY_CODE.invalid_credentials;
  if (/not confirmed/i.test(msg)) return BY_CODE.email_not_confirmed;
  if (/already (registered|exists)/i.test(msg)) return BY_CODE.user_already_exists;
  if (/rate limit/i.test(msg)) return /email/i.test(msg) ? BY_CODE.over_email_send_rate_limit : BY_CODE.over_request_rate_limit;
  if (/error sending .*email/i.test(msg)) return 'We could not send the email. Wait a few minutes and try again. If it keeps failing, tell your teacher or the person who runs this app.';
  if (/password/i.test(msg) && /characters|weak|short/i.test(msg)) return BY_CODE.weak_password;
  if (/email/i.test(msg) && /invalid/i.test(msg)) return BY_CODE.email_address_invalid;
  if (status >= 500) return 'Something went wrong on our side. Try again in a few minutes.';
  return msg;
}

/** A fresh access token, refreshed when needed. Null when signed out. */
let refreshing = null;
export async function accessToken() {
  let s = load();
  if (!s) return null;
  if (Date.now() > s.expires - 60000) {
    // One refresh at a time: the refresh token is single-use, so a second parallel call would be refused and sign the learner out.
    if (!refreshing) {
      const old = s;
      refreshing = (async () => {
        try {
          const next = fromAuth(await auth('token?grant_type=refresh_token', { refresh_token: old.refresh }), old);
          keep(next);
          return next;
        } catch (e) {
          if (e.status === 400 || e.status === 401) { keep(null); changed(); return null; }
          throw new Error('Could not reach the server. Check your connection.');
        } finally { refreshing = null; }
      })();
    }
    s = await refreshing;
    if (!s) return null;
  }
  return s.access;
}

const backUrl = () => encodeURIComponent(location.origin + location.pathname);

/**
 * Create an account. Returns { needsConfirm: true } (an email was sent), { exists: true } (this address already has an
 * account: Supabase answers with a user that has no identities and sends no email) or { needsConfirm: false } (signed in).
 */
export async function signUp(email, password) {
  const j = await auth(`signup?redirect_to=${backUrl()}`, { email, password });
  if (!j.access_token) {
    const identities = j.identities || (j.user && j.user.identities);
    if (Array.isArray(identities) && identities.length === 0) return { exists: true };
    return { needsConfirm: true };
  }
  keep(fromAuth(j));
  changed();
  return { needsConfirm: false };
}

/** Send the confirmation email again (for example when it did not arrive). */
export async function resendConfirmation(email) {
  await auth(`resend?redirect_to=${backUrl()}`, { type: 'signup', email });
}

/** Email a link to choose a new password. Always looks the same whether or not the address has an account. */
export async function requestPasswordReset(email) {
  await auth(`recover?redirect_to=${backUrl()}`, { email });
}

/** Choose a new password for the signed-in account (also used after the reset link). */
export async function updatePassword(password) {
  const tk = await accessToken();
  if (!tk) throw new Error('Your sign-in ended. Open the link in your email again, or sign in.');
  await auth('user', { password }, { method: 'PUT', token: tk });
}

export async function signIn(email, password) {
  keep(fromAuth(await auth('token?grant_type=password', { email, password })));
  changed();
}

// ---------------------------------------------------------------- sign in with Google, Facebook or Apple
//
// OAuth with PKCE: the browser goes to Supabase, then to the provider, and comes back to the app with `?code=...`
// in the address (not in the #hash, which the app uses for its screens). The code is then swapped for a session.
// Only providers switched on in the Supabase dashboard are offered (see docs/SETUP.md).

export const PROVIDERS = [
  { id: 'google', label: 'Continue with Google' },
  { id: 'apple', label: 'Continue with Apple' },
  { id: 'facebook', label: 'Continue with Facebook' },
];
const OAUTH_KEY = 'hcl.oauth';
let providerCache = null;

/** The sign-in providers switched on for this app, for example ['google', 'apple']. Empty when offline. */
export async function enabledProviders() {
  if (providerCache) return providerCache;
  try {
    const res = await fetch(`${RESEARCH_DB.url}/auth/v1/settings`, { headers: { apikey: RESEARCH_DB.key } });
    const j = await res.json();
    providerCache = PROVIDERS.map((p) => p.id).filter((id) => SIGN_IN_PROVIDERS.includes(id) && j && j.external && j.external[id]);
  } catch {
    return [];
  }
  return providerCache;
}

const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Leave the app to sign in with a provider. The app comes back to the same screen afterwards. */
export async function signInWithProvider(provider) {
  if (!PROVIDERS.some((p) => p.id === provider)) throw new Error('Unknown sign-in provider.');
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  sessionStorage.setItem(OAUTH_KEY, JSON.stringify({ verifier, provider, search: location.search, hash: location.hash, t: Date.now() }));
  const back = location.origin + location.pathname;
  location.assign(`${RESEARCH_DB.url}/auth/v1/authorize?provider=${provider}&redirect_to=${encodeURIComponent(back)}&code_challenge=${challenge}&code_challenge_method=s256`);
}

/**
 * Call once at start-up, before anything reads the address. If the app is coming back from a provider, finish
 * signing in and restore the address the learner left from. Returns { provider } on success, { error } on failure,
 * or null when there was nothing to finish.
 */
export async function finishProviderSignIn() {
  // Back from haiedutech.com with a one-time sign-in code (see "sign in with the HaiEduTech account" below).
  const fromHub = await finishHaiEduTechSignIn();
  if (fromHub !== undefined) return fromHub;
  // Back from the email confirmation link: Supabase puts the session (or an error) in the #hash.
  const frag = location.hash.replace(/^#\/?/, '');
  if (/(^|&)(access_token|error_description)=/.test(frag)) {
    const p = new URLSearchParams(frag);
    history.replaceState(null, '', `${location.pathname}${location.search}#/learn`);
    const bad = p.get('error_description') || p.get('error');
    if (bad) return { error: /expired|invalid|not found/i.test(bad) ? 'This email link has expired or was already used. Sign in with your email and password.' : 'The email link did not work. Sign in with your email and password.' };
    try {
      const token = p.get('access_token');
      const res = await fetch(`${RESEARCH_DB.url}/auth/v1/user`, { headers: { apikey: RESEARCH_DB.key, Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error('user');
      const user = await res.json();
      keep(fromAuth({ access_token: token, refresh_token: p.get('refresh_token'), expires_in: Number(p.get('expires_in')) || 3600, user }));
      changed();
      // The password-reset email link: the learner is signed in and must now choose a new password.
      return { provider: 'email', recovery: p.get('type') === 'recovery' };
    } catch {
      return { error: 'The email link did not work. Sign in with your email and password.' };
    }
  }
  const q = new URLSearchParams(location.search);
  const code = q.get('code');
  const failed = q.get('error_description') || q.get('error');
  if (!code && !failed) return null;
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem(OAUTH_KEY) || 'null'); } catch { /* ignore */ }
  sessionStorage.removeItem(OAUTH_KEY);
  history.replaceState(null, '', location.pathname + ((saved && saved.search) || '') + ((saved && saved.hash) || location.hash));
  if (!saved) return null; // not our sign-in (for example an old bookmark)
  if (failed) return { error: /cancel|denied/i.test(failed) ? 'Sign-in was cancelled.' : 'Sign-in did not work. Try again, or use email and password.' };
  try {
    keep(fromAuth(await auth('token?grant_type=pkce', { auth_code: code, code_verifier: saved.verifier })));
    changed();
    return { provider: saved.provider };
  } catch (e) {
    return { error: e.message };
  }
}

// ---------------------------------------------------------------- sign in with the HaiEduTech account
//
// One account for haiedutech.com, its subdomains, coding.haiedutech.com and space.haiedutech.com. Every site keeps
// its own session, and haiedutech.com is the sign-in hub (any method works there, Google too):
//   1. This app goes to https://haiedutech.com/sso?return=<this page>&state=<random>.
//   2. The hub signs the learner in if needed, then comes back to <this page>#hai_sso=<one-time code>&hai_state=<random>.
//   3. This app checks the state it saved and swaps the code for its own session (POST /auth/v1/verify).
// A cookie on .haiedutech.com, "hai_signed_in=1" (no token in it), says someone is signed in on a HaiEduTech site.
// Only then does this app try step 1 silently (once per tab), so visitors who are not signed in never bounce.

const HUB_URL = 'https://haiedutech.com/sso';
const SSO_KEY = 'hcl.sso';
const SSO_TRIED_KEY = 'hcl.sso.tried';
const MARKER = 'hai_signed_in';
// Guarded: the marker is a convenience and must never break saving (tests and workers have no location/document).
const onHaiEduTech = () => typeof location !== 'undefined' && /(^|\.)haiedutech\.com$/i.test(location.hostname);

function setSignedInMarker(on) {
  if (!onHaiEduTech() || typeof document === 'undefined') return;
  try {
    document.cookie = `${MARKER}=${on ? '1' : ''}; Domain=.haiedutech.com; Path=/; Secure; SameSite=Lax; Max-Age=${on ? 60 * 60 * 24 * 400 : 0}`;
  } catch { /* cookies blocked */ }
}
const hasSignedInMarker = () => typeof document !== 'undefined' && document.cookie.split(';').some((c) => c.trim() === `${MARKER}=1`);

function goToHub(silent, provider = '') {
  const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  // The app's screen lives in the #hash, which the hub replaces with the code: remember it to come back to it.
  sessionStorage.setItem(SSO_KEY, JSON.stringify({ state, search: location.search, hash: location.hash, silent, t: Date.now() }));
  const q = new URLSearchParams({ return: location.origin + location.pathname, state });
  if (silent) q.set('silent', '1');
  // "Continue with Google": the hub starts Google sign-in straight away (Gmail or any Google account).
  if (provider === 'google') q.set('provider', 'google');
  location.assign(`${HUB_URL}?${q.toString()}`);
}

/** Leave the app to sign in with the HaiEduTech account (provider 'google': with Google). The app comes back to the same screen, signed in. */
export function signInWithHaiEduTech(provider = '') { goToHub(false, provider); }

/**
 * At start-up, when signed out here: if the learner is signed in on another HaiEduTech site, sign in here too
 * without asking (once per tab). Returns true when the page is leaving for the hub.
 */
export function trySilentHaiEduTechSignIn() {
  if (load() || !onHaiEduTech() || !hasSignedInMarker()) return false;
  try {
    if (sessionStorage.getItem(SSO_TRIED_KEY)) return false;
    sessionStorage.setItem(SSO_TRIED_KEY, '1');
  } catch { return false; }
  goToHub(true);
  return true;
}

/** Finish step 3. Returns undefined when the address has no hub answer, null when there is nothing to report. */
async function finishHaiEduTechSignIn() {
  const p = new URLSearchParams(location.hash.replace(/^#/, ''));
  const code = p.get('hai_sso');
  const failed = p.get('hai_sso_error');
  if (!code && !failed) return undefined;
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem(SSO_KEY) || 'null'); } catch { /* ignore */ }
  sessionStorage.removeItem(SSO_KEY);
  history.replaceState(null, '', location.pathname + ((saved && saved.search) || '') + ((saved && saved.hash) || ''));
  // Only a code this tab asked for (so nobody can sign a learner in to someone else's account with a link).
  if (!saved || p.get('hai_state') !== saved.state) return null;
  if (failed) {
    if (saved.silent) return null; // not signed in on haiedutech.com either: just carry on
    return { error: 'Signing in with your HaiEduTech account did not work. Try again, or use email and password.' };
  }
  try {
    keep(fromAuth(await auth('verify', { type: 'magiclink', token_hash: code })));
    changed();
    return { provider: 'haiedutech' };
  } catch {
    return { error: 'Signing in with your HaiEduTech account did not work. Try again, or use email and password.' };
  }
}

export async function signOut({ skipPush = false } = {}) {
  const s = load();
  if (s) {
    // After deleting the account there is nothing to save to.
    if (!skipPush) { try { await pushProgress(); } catch { /* keep the local copy anyway */ } }
    try { await fetch(`${RESEARCH_DB.url}/auth/v1/logout`, { method: 'POST', headers: { apikey: RESEARCH_DB.key, Authorization: `Bearer ${s.access}` } }); } catch { /* offline */ }
  }
  keep(null);
  clearBase();
  forceNext = false;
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

// ---------------------------------------------------------------- the cloud copy of the learner's progress
//
// One row per account in `codelab_progress`. Every device remembers which cloud copy its progress is based on (that
// copy's `updated_at`, the "base"). A save only goes through while the cloud copy is still that base (a conditional
// update), so a device that was left open, or not used for a while, can never write its older progress over what was
// learned on another device. When the cloud copy changed elsewhere, the copy with more learning is kept (see
// progress-merge.js): usually this device takes the newer cloud progress.

const BASE_KEY = 'hcl.cloudBase';
function readBase() { try { return JSON.parse(localStorage.getItem(BASE_KEY) || 'null'); } catch { return null; } }
function setBase(at) {
  if (!store.state) return;
  const s = load();
  try { localStorage.setItem(BASE_KEY, JSON.stringify({ userId: s && s.userId, profileId: store.state.profile.id, at })); } catch { /* storage blocked: the next save compares with the cloud again */ }
}
function clearBase() { try { localStorage.removeItem(BASE_KEY); } catch { /* blocked */ } }
/** The cloud copy this device's active learner is based on, or null (never synced here, or another account or learner). */
function baseAt(s) {
  const b = readBase();
  return b && s && store.state && b.userId === s.userId && b.profileId === store.state.profile.id ? b.at : null;
}
/**
 * On a shared device (for example siblings), the account syncs with one learner only: the one it last synced with
 * here. While another learner on this device is active, nothing is saved or brought, so neither learner's progress
 * replaces the other's.
 */
function otherLearnerActive(s) {
  const b = readBase();
  return !!(b && s && store.state && b.userId === s.userId && b.profileId !== store.state.profile.id
    && store.profiles.list.some((x) => x.id === b.profileId));
}

/** The cloud copy of this account's progress ({ state, updated_at }) or null. */
export async function pullProgress() {
  const s = load();
  if (!s) return null;
  const rows = await api(`codelab_progress?user_id=eq.${s.userId}&select=state,updated_at`);
  return rows && rows[0] ? rows[0] : null;
}

/**
 * Write the active learner's progress to the cloud. With `ifAt`, only when the cloud copy is still the one saved at
 * that time; returns false when it was changed in the meantime (nothing is written then).
 */
async function writeCloud(s, { keepalive = false, ifAt = null } = {}) {
  saveNow();
  const fields = { state: store.state, app_version: APP.version, updated_at: new Date().toISOString() };
  const ka = (body) => keepalive && JSON.stringify(body).length < 60000;
  let rows;
  if (ifAt) {
    rows = await api(`codelab_progress?user_id=eq.${s.userId}&updated_at=eq.${encodeURIComponent(ifAt)}&select=updated_at`,
      { method: 'PATCH', body: fields, keepalive: ka(fields), headers: { Prefer: 'return=representation' } });
    if (!Array.isArray(rows) || !rows.length) return false;
  } else {
    const body = { user_id: s.userId, ...fields };
    rows = await api('codelab_progress?on_conflict=user_id&select=updated_at',
      { method: 'POST', body, keepalive: ka(body), headers: { Prefer: 'resolution=merge-duplicates,return=representation' } });
  }
  setBase((Array.isArray(rows) && rows[0] && rows[0].updated_at) || fields.updated_at);
  keep({ ...load(), lastPush: Date.now() });
  changed();
  return true;
}

const cloudListeners = new Set();
/** Runs when this device took newer progress from the cloud (learned on another device) while the app was open. */
export function onCloudProgress(fn) { cloudListeners.add(fn); return () => cloudListeners.delete(fn); }

/**
 * A study participant's progress never travels with an account, in either direction: taking a cloud copy would end
 * the study (its condition and locked settings), and saving it would put study progress into a personal account.
 * Study data reaches the researcher separately (js/sync.js). A cloud copy made by a study is never taken either.
 */
const inStudy = (st) => !!(st && st.study);

/** Replace the active learner's progress with the cloud copy (the learner on this device keeps its id). */
function adoptCloud(cloud, { notify = true } = {}) {
  const next = repairState(cloud.state);
  next.profile = { ...next.profile, id: store.state.profile.id };
  next.onboarded = true;
  store.state = next;
  refreshProfileEntry();
  setBase(cloud.updated_at);
  if (notify) for (const fn of cloudListeners) { try { fn(); } catch { /* ignore */ } }
}

// One cloud operation at a time, so two saves never race each other.
let chain = Promise.resolve();
function serial(fn) {
  const run = chain.then(fn, fn);
  chain = run.catch(() => {});
  return run;
}

let forceNext = false;

/**
 * The cloud copy changed since this device last synced (or this device never synced): keep the copy with more
 * learning. Returns 'cloud' (this device took the cloud progress), 'saved' or 'new' (the cloud now has this
 * device's), or 'busy' (another save got in first; the next save looks again).
 */
async function settle(s, { keepalive = false } = {}) {
  const cloud = await pullProgress();
  if (!cloud || !cloud.state) { await writeCloud(s, { keepalive }); return 'new'; }
  if (!inStudy(cloud.state) && chooseProgress(store.state, cloud.state, Date.parse(cloud.updated_at) || 0) === 'cloud') { adoptCloud(cloud); return 'cloud'; }
  return (await writeCloud(s, { keepalive, ifAt: cloud.updated_at })) ? 'saved' : 'busy';
}

/**
 * Save the active learner's progress to the cloud, safely: never over newer progress from another device (that
 * progress is brought here instead). Returns 'saved', 'new', 'cloud' (took the cloud progress), 'busy', 'other'
 * (another learner on this device is the one linked to the account) or 'none'.
 */
export function pushProgress({ keepalive = false } = {}) {
  return serial(async () => {
    const s = load();
    if (!s || !store.state) return 'none';
    if (inStudy(store.state)) { forceNext = false; return 'study'; }
    if (otherLearnerActive(s)) { forceNext = false; return 'other'; }
    if (forceNext) {
      await writeCloud(s, { keepalive });
      forceNext = false;
      return 'saved';
    }
    const at = baseAt(s);
    if (at && await writeCloud(s, { keepalive, ifAt: at })) return 'saved';
    return settle(s, { keepalive });
  });
}

/**
 * Progress saved before 1 December 2026 lives under the old accounts. Once per tab and account, ask the server to put
 * it into this account's cloud copy (only for a confirmed email that matches, and only when it has more learning;
 * see codelab_claim_legacy_progress). The normal comparison right after this then brings it to the device.
 */
let legacyFor = null;
async function claimLegacy(s) {
  if (legacyFor === s.userId) return;
  legacyFor = s.userId;
  try { await api('rpc/codelab_claim_legacy_progress', { method: 'POST', body: {} }); } catch { /* not available: nothing to bring */ }
}

/**
 * Look for newer progress from another device (at start-up and when the learner comes back to the tab). Writes
 * nothing when the cloud copy is unchanged. Returns 'cloud' when this device took the cloud progress, else 'same',
 * 'saved', 'new', 'busy', 'other' or 'none'.
 */
export function checkCloud() {
  return serial(async () => {
    const s = load();
    if (!s || !store.state || forceNext) return 'none';
    if (inStudy(store.state)) return 'study';
    if (otherLearnerActive(s)) return 'other';
    await claimLegacy(s);
    const at = baseAt(s);
    if (at) {
      const rows = await api(`codelab_progress?user_id=eq.${s.userId}&select=updated_at`);
      const now = rows && rows[0] ? rows[0].updated_at : null;
      if (now && Date.parse(now) === Date.parse(at)) return 'same';
    }
    return settle(s);
  });
}

/** Delete the cloud copy (the progress on this device stays). */
export async function deleteCloudCopy() {
  const s = load();
  if (!s) return;
  await api(`codelab_progress?user_id=eq.${s.userId}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  clearBase();
  keep({ ...load(), lastPush: 0 });
  changed();
}

/**
 * Right after signing in: compare the cloud copy with this device and keep the one with more progress.
 * Returns 'cloud' (this device now has the cloud progress), 'local' (the cloud now has this device's), or 'new'.
 */
export function reconcile() {
  return serial(async () => {
    const s = load();
    if (!s) return 'new';
    if (inStudy(store.state)) return 'study';
    await claimLegacy(s);
    const cloud = await pullProgress();
    if (!cloud || !cloud.state) { if (store.state) await writeCloud(s); return 'new'; }
    if (!store.state) {
      if (inStudy(cloud.state)) return 'new';
      importProfile(repairState(cloud.state)); setBase(cloud.updated_at); return 'cloud';
    }
    if (!inStudy(cloud.state) && chooseProgress(store.state, cloud.state, Date.parse(cloud.updated_at) || 0) === 'cloud') { adoptCloud(cloud, { notify: false }); return 'cloud'; }
    if (await writeCloud(s, { ifAt: cloud.updated_at })) return 'local';
    return (await settle(s)) === 'cloud' ? 'cloud' : 'local';
  });
}

/**
 * After signing in (and reconcile): when this device still has no learner, because the account has no progress
 * saved yet, make one from the account so the learner goes straight to the main page instead of back to the welcome
 * screen. The name comes from the HaiEduTech profile (else the email before the @); everything else is the default
 * and can be changed in Settings. Returns true when a learner was made.
 */
export async function ensureLearner({ defaultCourse = null } = {}) {
  const s = load();
  if (!s || (store.state && store.state.onboarded)) return false;
  if (!store.state) {
    let name = '';
    try {
      const rows = await api(`profiles?id=eq.${encodeURIComponent(s.userId)}&select=full_name`);
      name = ((rows && rows[0] && rows[0].full_name) || '').trim();
    } catch { /* no profile name: use the email below */ }
    if (!name) name = (s.email || '').split('@')[0];
    createProfile({ name: name.slice(0, 24), color: 'ember' });
  }
  if (!store.state.course && defaultCourse) store.state.course = defaultCourse;
  store.state.onboarded = true;
  saveNow();
  // A safe save: if the account does have progress in the cloud (sign-in could not fetch it just now), that progress
  // is brought here instead of being replaced by this new, empty learner.
  try { await pushProgress(); } catch { /* saved on the device; the cloud copy follows on the next save */ }
  return true;
}

/** The learner chose to start over on purpose: the next save replaces the (larger) cloud copy. */
export function allowCloudOverwrite() {
  if (load()) forceNext = true;
}

let started = false;
/**
 * Keep the cloud copy up to date while signed in: a few seconds after changes, and right away when the tab is hidden.
 * When the learner comes back to the tab, look for progress made on another device in the meantime.
 */
export function startCloudSync() {
  if (started) return;
  started = true;
  let t = null;
  let dirty = false; // changed since the last successful save
  const save = (opts) => {
    clearTimeout(t);
    t = null;
    dirty = false;
    // Not saved (offline, or another device saved first): try again with the next change or when the tab is hidden.
    pushProgress(opts).then((r) => { if (r === 'busy') dirty = true; }, () => { dirty = true; });
  };
  onAppChange(() => {
    if (!load()) return;
    dirty = true;
    clearTimeout(t);
    t = setTimeout(() => save(), PUSH_DELAY);
  });
  document.addEventListener('visibilitychange', () => {
    if (!load()) return;
    // Hidden: save now what changed (the tab may be closing). An unchanged tab saves nothing, so it never makes
    // the other devices think there is newer progress.
    if (document.visibilityState === 'hidden') { if (dirty) save({ keepalive: true }); } else {
      checkCloud().catch(() => {});
    }
  });
}
