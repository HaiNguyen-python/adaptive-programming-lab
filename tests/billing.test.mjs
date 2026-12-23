// Pro access rules: which subscription states give Pro, and which lessons need it.
import test from 'node:test';
import assert from 'node:assert/strict';

// billing.js reads localStorage; give it a small in-memory one.
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.document = { addEventListener() {}, documentElement: { dataset: {} } };

const { subIsLive, access } = await import('../js/billing.js');
const { PLANS } = await import('../js/config.js');

const DAY = 86400000;
const now = Date.parse('2026-12-01T12:00:00Z');
const iso = (t) => new Date(t).toISOString();

test('subscription states that give Pro', () => {
  assert.equal(subIsLive(null, now), false);
  assert.equal(subIsLive({ status: 'none' }, now), false);
  assert.equal(subIsLive({ status: 'trialing', current_period_end: iso(now + 5 * DAY) }, now), true);
  assert.equal(subIsLive({ status: 'active', current_period_end: iso(now + 20 * DAY) }, now), true);
  // a failed renewal keeps Pro for 3 days while Paddle retries, like the server's has_pro()
  assert.equal(subIsLive({ status: 'past_due', current_period_end: iso(now - 2 * DAY) }, now), true);
  assert.equal(subIsLive({ status: 'past_due', current_period_end: iso(now - 4 * DAY) }, now), false);
  assert.equal(subIsLive({ status: 'canceled', current_period_end: iso(now + 10 * DAY) }, now), false);
  assert.equal(subIsLive({ status: 'paused', current_period_end: iso(now + 10 * DAY) }, now), false);
  // a Stripe test-mode subscription never gives Pro outside the payment test mode (the server agrees)
  assert.equal(subIsLive({ status: 'trialing', environment: 'sandbox', current_period_end: iso(now + 5 * DAY) }, now), false);
  assert.equal(subIsLive({ status: 'active', environment: 'live', current_period_end: iso(now + 5 * DAY) }, now), true);
  // cancelled at period end: the status stays active until then
  assert.equal(subIsLive({ status: 'active', cancel_at: iso(now + 3 * DAY), current_period_end: iso(now + 3 * DAY) }, now), true);
});

test('study participants always get everything; signed-out learners are free', () => {
  assert.equal(access({ study: { id: 'pilot' } }, true), 'study');
  assert.equal(access({ study: null }, true), 'free');
  // Pro switched off: everything is open (studies stay 'study').
  assert.equal(access({ study: null }, false), 'open');
  assert.equal(access({ study: { id: 'pilot' } }, false), 'study');
});

test('the prices shown match the plans the owner chose', () => {
  assert.equal(PLANS.half.price, '€19.99');
  assert.equal(PLANS.year.price, '€29.99');
  assert.equal(PLANS.trialDays, 7);
  assert.equal(PLANS.month, undefined, 'no monthly plan any more');
  // "about €3.33 / €2.50 a month" must stay true
  assert.match(PLANS.half.note, /3\.33/);
  assert.match(PLANS.year.note, /2\.50/);
  assert.ok(Math.abs(19.99 / 6 - 3.33) < 0.01 && Math.abs(29.99 / 12 - 2.5) < 0.01);
});

test('Stripe keys are publishable keys only, and the live key is used outside the test mode', async () => {
  const { STRIPE } = await import('../js/config.js');
  const { payEnv } = await import('../js/billing.js');
  assert.match(STRIPE.keys.live, /^pk_live_/);
  assert.match(STRIPE.keys.sandbox, /^pk_test_/);
  assert.equal(STRIPE.env, 'live');
  assert.equal(payEnv(), 'live');
  const src = (await import('node:fs')).readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
  assert.ok(!/sk_(live|test)_|rk_(live|test)_/.test(src), 'no secret Stripe key in the app');
});
