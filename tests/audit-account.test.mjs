// Audit regression: an old device that is still signed in must not overwrite a cloud copy with more progress.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.document = { addEventListener() {}, documentElement: { dataset: {} } };
const calls = [];
let cloud = null;
globalThis.fetch = async (url, init = {}) => {
  calls.push({ url: String(url), method: init.method || 'GET' });
  const json = (v, status = 200) => ({ ok: status < 400, status, json: async () => v });
  if (String(url).includes('/rest/v1/codelab_progress')) {
    if ((init.method || 'GET') === 'GET') return json(cloud ? [cloud] : []);
    cloud = { state: JSON.parse(init.body).state, updated_at: new Date().toISOString() };
    return { ok: true, status: 204, json: async () => null };
  }
  return json({});
};
mem.set('hcl.account', JSON.stringify({ access: 't', refresh: 'r', expires: Date.now() + 3600000, email: 'a@b.c', userId: 'u1' }));

const { store, initStore, createProfile } = await import('../js/store.js');
const { pushProgressSafely, cloudAhead } = await import('../js/account.js');

test('automatic saving never replaces a cloud copy that has more progress', async () => {
  initStore();
  createProfile({ name: 'Old device' });
  store.state.xp = 20;
  cloud = { state: { xp: 900, lessons: {}, concepts: {} }, updated_at: new Date().toISOString() };
  assert.equal(await pushProgressSafely(), false);
  assert.equal(cloud.state.xp, 900, 'the cloud copy is untouched');
  assert.equal(cloudAhead(), true);
  assert.ok(!calls.some((c) => c.method === 'POST'));
});

test('automatic saving works when this device is ahead', async () => {
  store.state.xp = 1200;
  assert.equal(await pushProgressSafely(), true);
  assert.equal(cloud.state.xp, 1200);
  assert.equal(cloudAhead(), false);
});

test('starting over on purpose may replace the cloud copy', async () => {
  const { allowCloudOverwrite } = await import('../js/account.js');
  const { signOut } = await import('../js/account.js');
  store.state.xp = 0;
  cloud = { state: { xp: 900, lessons: {}, concepts: {} }, updated_at: new Date().toISOString() };
  // a new session on this device: the check runs again and blocks
  mem.set('hcl.account', JSON.stringify({ access: 't', refresh: 'r', expires: Date.now() + 3600000, email: 'a@b.c', userId: 'u2' }));
  assert.equal(await pushProgressSafely(), false);
  allowCloudOverwrite();
  assert.equal(await pushProgressSafely(), true);
  assert.equal(cloud.state.xp, 0);
  void signOut;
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
