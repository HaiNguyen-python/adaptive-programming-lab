// Sign-up, sign-in, email confirmation, password reset and password change, with a fake Supabase Auth.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'https://learn.example/app/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement', 'history']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;

// A fake Supabase: each test sets `reply(url, opts)`; every request is recorded in `calls`.
const calls = [];
let reply = () => ({ status: 200, body: {} });
globalThis.fetch = async (url, opts = {}) => {
  calls.push({ url: String(url), method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : null, headers: opts.headers || {} });
  const r = await reply(String(url), opts);
  if (r instanceof Error) throw r;
  return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => r.body };
};

const account = await import('../js/account.js');
const { signInSheet, newPasswordSheet } = await import('../js/ui/account-ui.js');
const { store } = await import('../js/store.js');
const { newState } = await import('../js/engine/state.js');

const SESSION = { access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user: { id: 'u1', email: 'mia@school.test' } };
const authErr = (status, error_code, msg) => ({ status, body: { code: status, error_code, msg } });
const reset = () => { calls.length = 0; localStorage.clear(); sessionStorage.clear(); document.getElementById('layer').replaceChildren(); reply = () => ({ status: 200, body: {} }); };
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const layer = () => document.getElementById('layer');
const type = (el, v) => { el.value = v; el.dispatchEvent(new dom.window.Event('input', { bubbles: true })); };
const submit = (root) => root.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
const buttonWith = (root, text) => [...root.querySelectorAll('button')].find((b) => b.textContent.includes(text));
const closeAll = () => { for (const b of layer().querySelectorAll('.icon-btn')) b.click(); layer().replaceChildren(); };

// ---------------------------------------------------------------- account.js

test('sign-up: a confirmation email is needed, the address exists already, or the learner is signed in at once', async () => {
  reset();
  reply = () => ({ status: 200, body: { id: 'x', email: 'a@b.test', identities: [{ id: 'i' }] } });
  assert.deepEqual(await account.signUp('a@b.test', 'longenough1'), { needsConfirm: true });
  assert.match(calls[0].url, /\/auth\/v1\/signup\?redirect_to=https%3A%2F%2Flearn\.example%2Fapp%2F$/, 'the email link comes back to the app');
  reply = () => ({ status: 200, body: { id: 'fake', email: 'a@b.test', identities: [] } });
  assert.deepEqual(await account.signUp('a@b.test', 'longenough1'), { exists: true }, 'an address that already has an account');
  reply = () => ({ status: 200, body: SESSION });
  assert.deepEqual(await account.signUp('mia@school.test', 'longenough1'), { needsConfirm: false });
  assert.equal(account.account().email, 'mia@school.test');
});

test('server errors become plain sentences, by code and by message', async () => {
  reset();
  const cases = [
    [authErr(400, 'invalid_credentials', 'Invalid login credentials'), /email or password is not right/],
    [authErr(400, 'email_not_confirmed', 'Email not confirmed'), /Confirm your email first/],
    [authErr(429, 'over_email_send_rate_limit', 'email rate limit exceeded'), /cannot send more emails/],
    [authErr(429, 'over_request_rate_limit', 'Request rate limit reached'), /Too many tries/],
    [authErr(422, 'weak_password', 'Password should be at least 6 characters'), /stronger password/],
    [authErr(400, 'email_address_invalid', 'Email address "x" is invalid'), /does not look right/],
    [authErr(400, 'email_address_not_authorized', 'Email address not authorized'), /cannot send emails to this address/],
    [authErr(422, 'signup_disabled', 'Signups not allowed'), /switched off/],
    [{ status: 500, body: { code: 500, error_code: 'unexpected_failure', msg: 'Error sending confirmation email' } }, /could not send the email/],
    [{ status: 502, body: {} }, /went wrong on our side/],
  ];
  for (const [r, want] of cases) {
    reply = () => r;
    await assert.rejects(account.signIn('a@b.test', 'pw'), (e) => want.test(e.message), `${JSON.stringify(r.body)}`);
  }
  reply = () => new TypeError('Failed to fetch');
  await assert.rejects(account.signIn('a@b.test', 'pw'), (e) => /Could not reach the server/.test(e.message) && e.network === true);
  reply = () => authErr(400, 'email_not_confirmed', 'Email not confirmed');
  await assert.rejects(account.signIn('a@b.test', 'pw'), (e) => e.code === 'email_not_confirmed' && e.status === 400);
});

test('resend, password reset and password change use the right endpoints', async () => {
  reset();
  await account.resendConfirmation('a@b.test');
  assert.match(calls[0].url, /\/auth\/v1\/resend\?redirect_to=/);
  assert.deepEqual(calls[0].body, { type: 'signup', email: 'a@b.test' });
  await account.requestPasswordReset('a@b.test');
  assert.match(calls[1].url, /\/auth\/v1\/recover\?redirect_to=/);
  assert.deepEqual(calls[1].body, { email: 'a@b.test' });
  await assert.rejects(account.updatePassword('newpassword1'), /sign-in ended/, 'needs a signed-in account');
  reply = () => ({ status: 200, body: SESSION });
  await account.signIn('mia@school.test', 'pw');
  calls.length = 0;
  reply = () => ({ status: 200, body: {} });
  await account.updatePassword('newpassword1');
  assert.equal(calls[0].method, 'PUT');
  assert.match(calls[0].url, /\/auth\/v1\/user$/);
  assert.equal(calls[0].headers.Authorization, 'Bearer tok');
  assert.deepEqual(calls[0].body, { password: 'newpassword1' });
  reply = () => authErr(422, 'same_password', 'New password should be different');
  await assert.rejects(account.updatePassword('newpassword1'), /different from your old one/);
});

test('coming back from an email link: confirmation, reset link and expired link', async () => {
  reset();
  reply = () => ({ status: 200, body: { id: 'u1', email: 'mia@school.test' } });
  history.replaceState(null, '', '/app/#access_token=tok&refresh_token=ref&expires_in=3600&type=signup');
  assert.deepEqual(await account.finishProviderSignIn(), { provider: 'email', recovery: false });
  assert.equal(account.account().email, 'mia@school.test');
  assert.equal(location.hash, '#/learn', 'the tokens are removed from the address');
  history.replaceState(null, '', '/app/#access_token=tok2&refresh_token=ref2&expires_in=3600&type=recovery');
  assert.deepEqual(await account.finishProviderSignIn(), { provider: 'email', recovery: true });
  history.replaceState(null, '', '/app/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
  const bad = await account.finishProviderSignIn();
  assert.match(bad.error, /expired or was already used/);
  history.replaceState(null, '', '/app/');
});

// ---------------------------------------------------------------- the sign-in sheet

test('create account: the "check your email" screen has tips, a resend button with a wait, and a way back', async () => {
  reset();
  const sheet = signInSheet({ mode: 'up' });
  const root = sheet.el;
  type(root.querySelector('input[type=email]'), 'mia@school.test');
  type(root.querySelector('input[name=password]'), 'longenough1');
  reply = () => ({ status: 200, body: { id: 'x', email: 'mia@school.test', identities: [{ id: 'i' }] } });
  submit(root);
  await tick();
  assert.match(root.querySelector('.sheet-head h2').textContent, /Check your email/);
  assert.match(root.textContent, /mia@school\.test/);
  assert.match(root.textContent, /spam/);
  assert.ok(!/null|undefined|NaN/.test(root.textContent), 'no stray null or undefined text on the screen');
  const resend = buttonWith(root, 'Send again in');
  assert.ok(resend && resend.disabled, 'resend waits so the email limit is not hit');
  buttonWith(root, 'Use a different email').click();
  assert.match(root.querySelector('.sheet-head h2').textContent, /Create your account/);
  assert.equal(root.querySelector('input[type=email]').value, 'mia@school.test', 'the address is kept');
  closeAll();
});

test('create account: an address that already has an account is sent to sign in, not left waiting for an email', async () => {
  reset();
  const sheet = signInSheet({ mode: 'up' });
  const root = sheet.el;
  type(root.querySelector('input[type=email]'), 'mia@school.test');
  type(root.querySelector('input[name=password]'), 'longenough1');
  reply = () => ({ status: 200, body: { id: 'fake', email: 'mia@school.test', identities: [] } });
  submit(root);
  await tick();
  assert.match(root.querySelector('.sheet-head h2').textContent, /^Sign in$/);
  assert.match(root.textContent, /already an account with this email/);
  assert.match(root.textContent, /Forgot password/);
  closeAll();
});

test('sign-up checks: bad email and short password are explained before anything is sent', async () => {
  reset();
  const root = signInSheet({ mode: 'up' }).el;
  type(root.querySelector('input[type=email]'), 'nope');
  submit(root);
  assert.match(root.textContent, /valid email address/);
  type(root.querySelector('input[type=email]'), 'mia@school.test');
  type(root.querySelector('input[name=password]'), 'short');
  submit(root);
  assert.match(root.textContent, /at least 8 characters/);
  assert.equal(calls.length, 0);
  assert.ok(root.querySelector('[role=alert]'), 'errors are announced');
  closeAll();
});

test('sign in: wrong password is explained; unconfirmed email goes to the resend screen; success closes the sheet', async () => {
  reset();
  let sheet = signInSheet({ mode: 'in' });
  let root = sheet.el;
  type(root.querySelector('input[type=email]'), 'mia@school.test');
  type(root.querySelector('input[name=password]'), 'wrongpass1');
  reply = () => authErr(400, 'invalid_credentials', 'Invalid login credentials');
  submit(root);
  await tick();
  assert.match(root.textContent, /email or password is not right/);
  assert.ok(!buttonWith(root, 'Please wait'), 'the button is usable again');
  reply = () => authErr(400, 'email_not_confirmed', 'Email not confirmed');
  submit(root);
  await tick();
  assert.match(root.querySelector('.sheet-head h2').textContent, /Check your email/);
  assert.match(root.textContent, /not confirmed yet/);
  assert.ok(!/null|undefined|NaN/.test(root.textContent));
  closeAll();

  // Success, and the cloud save fails afterwards: the learner is still signed in and told so.
  store.state = newState({ id: 'p1', name: 'Mia', color: 'sky', code: 'L-ABCDEF', createdAt: Date.now() });
  sheet = signInSheet({ mode: 'in' });
  root = sheet.el;
  type(root.querySelector('input[type=email]'), 'mia@school.test');
  type(root.querySelector('input[name=password]'), 'rightpass1');
  reply = (url) => (/token\?grant_type=password/.test(url) ? { status: 200, body: SESSION } : { status: 500, body: { message: 'database down' } });
  submit(root);
  await tick(50);
  assert.equal(account.account().email, 'mia@school.test', 'signed in');
  assert.equal(layer().querySelector('.sheet'), null, 'the sheet closed even though syncing failed');
  assert.match(layer().textContent + document.body.textContent, /could not be synced/);
  closeAll();
});

test('forgot password: asks for the email, sends the reset request and says what to expect', async () => {
  reset();
  const sheet = signInSheet({ mode: 'in' });
  const root = sheet.el;
  buttonWith(root, 'Forgot password?').click();
  assert.match(root.querySelector('.sheet-head h2').textContent, /Reset your password/);
  assert.equal(root.querySelector('input[name=password]'), null, 'no password field while resetting');
  type(root.querySelector('input[type=email]'), 'mia@school.test');
  submit(root);
  await tick();
  assert.match(calls.at(-1).url, /\/auth\/v1\/recover/);
  assert.match(root.textContent, /If there is an account for mia@school\.test/);
  buttonWith(root, 'Back to sign in').click();
  assert.match(root.querySelector('.sheet-head h2').textContent, /^Sign in$/);
  closeAll();
});

test('the Show / Hide button reveals the password and says so to screen readers', () => {
  reset();
  const root = signInSheet({ mode: 'in' }).el;
  const input = root.querySelector('input[name=password]');
  const toggle = root.querySelector('.pw-toggle');
  assert.equal(input.type, 'password');
  toggle.click();
  assert.equal(input.type, 'text');
  assert.equal(toggle.getAttribute('aria-pressed'), 'true');
  assert.match(toggle.getAttribute('aria-label'), /Hide/);
  toggle.click();
  assert.equal(input.type, 'password');
  closeAll();
});

test('the form is a real form: Enter submits, double submits send one request, fields have autocomplete hints', async () => {
  reset();
  const root = signInSheet({ mode: 'in' }).el;
  assert.ok(root.querySelector('form'));
  assert.equal(root.querySelector('input[type=email]').autocomplete, 'email');
  assert.equal(root.querySelector('input[name=password]').autocomplete, 'current-password');
  type(root.querySelector('input[type=email]'), 'mia@school.test');
  type(root.querySelector('input[name=password]'), 'rightpass1');
  reply = async () => { await tick(30); return { status: 200, body: SESSION }; };
  store.state = newState({ id: 'p1', name: 'Mia', color: 'sky', code: 'L-ABCDEF', createdAt: Date.now() });
  submit(root); submit(root); submit(root);
  await tick(120);
  assert.equal(calls.filter((c) => /grant_type=password/.test(c.url)).length, 1);
  closeAll();
  buttonWith(signInSheet({ mode: 'up' }).el, 'Create an account');
  closeAll();
  assert.equal(signInSheet({ mode: 'up' }).el.querySelector('input[name=password]').autocomplete, 'new-password');
  closeAll();
});

// ---------------------------------------------------------------- choose a new password

test('new password sheet: checks length and match, saves, and reports a rejected password', async () => {
  reset();
  reply = () => ({ status: 200, body: SESSION });
  await account.signIn('mia@school.test', 'pw');
  calls.length = 0;
  const sheet = newPasswordSheet({ recovery: true });
  const root = sheet.el;
  assert.match(root.querySelector('.sheet-head h2').textContent, /Choose a new password/);
  const [a, b] = root.querySelectorAll('input[type=password]');
  type(a.value === undefined ? a : a, 'short'); type(b, 'short');
  submit(root);
  assert.match(root.textContent, /at least 8 characters/);
  type(a, 'longenough1'); type(b, 'different1');
  submit(root);
  assert.match(root.textContent, /not the same/);
  type(b, 'longenough1');
  reply = () => authErr(422, 'weak_password', 'weak');
  submit(root);
  await tick();
  assert.match(root.textContent, /stronger password/);
  reply = () => ({ status: 200, body: {} });
  submit(root);
  await tick();
  assert.equal(layer().querySelector('.sheet'), null, 'closes after saving');
  assert.equal(calls.filter((c) => c.method === 'PUT').length, 2);
  closeAll();
});
