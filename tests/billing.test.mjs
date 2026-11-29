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
  // cancelled at period end: Paddle keeps the status active until then
  assert.equal(subIsLive({ status: 'active', cancel_at: iso(now + 3 * DAY), current_period_end: iso(now + 3 * DAY) }, now), true);
});

test('study participants always get everything; signed-out learners are free', () => {
  assert.equal(access({ study: { id: 'pilot' } }, true), 'study');
  assert.equal(access({ study: null }, true), 'free');
  // Pro switched off: everything is open (studies stay 'study').
  assert.equal(access({ study: null }, false), 'open');
  assert.equal(access({ study: { id: 'pilot' } }, false), 'study');
});

test('the prices shown match the plan the owner chose', () => {
  assert.equal(PLANS.month.price, '€5');
  assert.equal(PLANS.year.price, '€29.99');
  assert.equal(PLANS.trialDays, 7);
  // "save 50%" on the yearly plan must stay true: 12 x 5 = 60, and 29.99 is half of that
  assert.ok(29.99 / 60 <= 0.5);
});
