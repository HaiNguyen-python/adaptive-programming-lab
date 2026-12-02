// Two devices, one account: a device must never write older progress over what was learned on another device,
// and a device that was not used for a while must bring the newer progress from the cloud.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.document = { addEventListener() {}, documentElement: { dataset: {} } };
const calls = [];
// A fake codelab_progress row, with PostgREST's conditional update (PATCH ...&updated_at=eq.<time>).
let cloud = null;
let clock = Date.parse('2026-12-01T10:00:00.000Z');
const stamp = () => new Date((clock += 1000)).toISOString().replace('Z', '+00:00');
globalThis.fetch = async (url, init = {}) => {
  const method = init.method || 'GET';
  calls.push({ url: String(url), method });
  const json = (v, status = 200) => ({ ok: status < 400, status, json: async () => v });
  const u = new URL(String(url));
  if (u.pathname.endsWith('/rest/v1/codelab_progress')) {
    if (method === 'GET') return json(cloud ? [{ ...cloud }] : []);
    const body = JSON.parse(init.body);
    if (method === 'PATCH') {
      const want = (u.searchParams.get('updated_at') || '').replace(/^eq./, '');
      if (!cloud || Date.parse(cloud.updated_at) !== Date.parse(want)) return json([]);
    }
    cloud = { state: JSON.parse(JSON.stringify(body.state)), updated_at: stamp() };
    return json([{ updated_at: cloud.updated_at }], 201);
  }
  if (u.pathname.endsWith("/rest/v1/rpc/codelab_claim_legacy_progress")) {
    claims += 1;
    if (!legacy) return json("none");
    cloud = { state: legacy, updated_at: stamp() }; // the server put the old progress into the cloud copy
    legacy = null;
    return json("restored");
  }
  return json({});
};
let claims = 0;
let legacy = null;
const signIn = (userId) => mem.set('hcl.account', JSON.stringify({ access: 't', refresh: 'r', expires: Date.now() + 3600000, email: 'a@b.c', userId }));
signIn('u1');

const { store, initStore, createProfile } = await import('../js/store.js');
const account = await import('../js/account.js');
let adopted = 0;
account.onCloudProgress(() => { adopted += 1; });
const otherDeviceSaves = (xp) => { cloud = { state: { ...JSON.parse(JSON.stringify(cloud.state)), xp }, updated_at: stamp() }; };

test('a device with less progress never replaces the cloud copy: it takes the cloud progress instead', async () => {
  initStore();
  createProfile({ name: 'Old device' });
  store.state.xp = 20;
  cloud = { state: { ...JSON.parse(JSON.stringify(store.state)), xp: 900 }, updated_at: stamp() };
  assert.equal(await account.pushProgress(), 'cloud');
  assert.equal(cloud.state.xp, 900, 'the cloud copy is untouched');
  assert.equal(store.state.xp, 900, 'this device now has the cloud progress');
  assert.equal(store.state.profile.name, 'Old device');
  assert.ok(!calls.some((c) => c.method === 'POST' || c.method === 'PATCH'));
});

test('normal saving goes through, and is conditional on the copy this device last saw', async () => {
  store.state.xp = 950;
  assert.equal(await account.pushProgress(), 'saved');
  assert.equal(cloud.state.xp, 950);
  store.state.xp = 980;
  assert.equal(await account.pushProgress(), 'saved');
  assert.equal(cloud.state.xp, 980);
  assert.ok(calls.filter((c) => c.method === 'PATCH').every((c) => /updated_at=eq./.test(c.url)));
});

test('a tab left open on an old device does not overwrite what was learned on another device', async () => {
  // The phone learns more; the laptop (still open, still at 980) then saves after a small change.
  otherDeviceSaves(1500);
  store.state.settings.sound = !store.state.settings.sound;
  const before = adopted;
  assert.equal(await account.pushProgress(), 'cloud');
  assert.equal(cloud.state.xp, 1500, 'the phone progress is kept');
  assert.equal(store.state.xp, 1500, 'the laptop now has it too');
  assert.equal(adopted, before + 1, 'the app is told, so it can show the newer progress');
});

test('coming back to the app on a device that was not used: it brings the newer progress, without saving', async () => {
  assert.equal(await account.checkCloud(), 'same', 'nothing changed elsewhere');
  const writes = calls.filter((c) => c.method !== 'GET').length;
  otherDeviceSaves(2100);
  assert.equal(await account.checkCloud(), 'cloud');
  assert.equal(store.state.xp, 2100);
  assert.equal(calls.filter((c) => c.method !== 'GET').length, writes, 'no write was needed');
});

test('when this device has more learning than a changed cloud copy, its progress is kept', async () => {
  otherDeviceSaves(10);
  store.state.xp = 3000;
  assert.equal(await account.pushProgress(), 'saved');
  assert.equal(cloud.state.xp, 3000);
});

test('signing in on a new device brings the account progress', async () => {
  mem.delete('hcl.profiles');
  initStore();
  assert.equal(store.state, null, 'a new device has no learner');
  assert.equal(await account.reconcile(), 'cloud');
  assert.equal(store.state.xp, 3000);
  assert.equal(await account.pushProgress(), 'saved', 'and later saves from the new device go through');
});

test('a new, empty learner made after sign-in never wipes the cloud copy', async () => {
  mem.delete('hcl.profiles');
  initStore();
  const before = cloud.state.xp;
  assert.equal(await account.ensureLearner({ defaultCourse: 'python' }), true);
  assert.equal(cloud.state.xp, before, 'the cloud copy is untouched');
  assert.equal(store.state.xp, before, 'the cloud progress was brought here');
});

test('starting over on purpose may replace the cloud copy', async () => {
  store.state.xp = 0;
  store.state.lessons = {};
  store.state.concepts = {};
  account.allowCloudOverwrite();
  assert.equal(await account.pushProgress(), 'saved');
  assert.equal(cloud.state.xp, 0);
  otherDeviceSaves(0);
  assert.equal(await account.pushProgress(), 'cloud', 'only once: the next save is careful again');
});

test('a shared device: a second learner never takes or replaces the account progress', async () => {
  const { switchProfile } = await import('../js/store.js');
  store.state.xp = 700;
  assert.equal(await account.pushProgress(), 'saved');
  const linked = store.state.profile.id;
  createProfile({ name: 'Sibling' });
  store.state.xp = 40;
  const writes = calls.filter((c) => c.method !== 'GET').length;
  assert.equal(await account.pushProgress(), 'other');
  assert.equal(await account.checkCloud(), 'other');
  account.allowCloudOverwrite();
  assert.equal(await account.pushProgress(), 'other', 'starting over as the sibling does not clear the cloud copy');
  assert.equal(calls.filter((c) => c.method !== 'GET').length, writes, 'nothing was written');
  assert.equal(cloud.state.xp, 700);
  assert.equal(store.state.xp, 40, 'the sibling keeps their own progress');
  // Back to the linked learner: saving works again.
  switchProfile(linked);
  store.state.xp = 720;
  assert.equal(await account.pushProgress(), 'saved');
  assert.equal(cloud.state.xp, 720);
});

test('progress from before 1 December comes back: once per tab, then the device takes it like any newer progress', async () => {
  initStore();
  signIn("u-old");
  createProfile({ name: "Returning learner" });
  store.state.xp = 15;
  legacy = { ...JSON.parse(JSON.stringify(store.state)), xp: 1300 };
  const before = claims;
  assert.equal(await account.reconcile(), "cloud");
  assert.equal(store.state.xp, 1300, "the old progress is on the device");
  assert.equal(store.state.profile.name, "Returning learner");
  assert.equal(claims, before + 1);
  assert.equal(await account.checkCloud(), "same");
  assert.equal(claims, before + 1, "asked only once per tab");
  signIn("u1");
});

test('parallel calls with an expired token refresh it only once (the refresh token is single-use)', async () => {
  const { accessToken } = await import('../js/account.js');
  mem.set('hcl.account', JSON.stringify({ access: 'old', refresh: 'r1', expires: Date.now() - 1000, email: 'a@b.c', userId: 'u3' }));
  let refreshes = 0;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('grant_type=refresh_token')) {
      refreshes += 1;
      await new Promise((r) => setTimeout(r, 5));
      if (refreshes > 1) return { ok: false, status: 400, json: async () => ({ msg: 'Invalid Refresh Token: Already Used' }) };
      return { ok: true, status: 200, json: async () => ({ access_token: 'new', refresh_token: 'r2', expires_in: 3600, user: { id: 'u3', email: 'a@b.c' } }) };
    }
    return realFetch(url, init);
  };
  const [x, y] = await Promise.all([accessToken(), accessToken()]);
  globalThis.fetch = realFetch;
  assert.equal(refreshes, 1);
  assert.equal(x, 'new');
  assert.equal(y, 'new');
  assert.ok(mem.get('hcl.account'), 'still signed in');
});
