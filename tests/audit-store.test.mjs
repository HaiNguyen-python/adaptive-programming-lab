// Audit regressions: local storage that fills up must not make the app read back an OLDER copy of the progress.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
let full = false;
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { if (full) throw new Error('QuotaExceededError'); mem.set(k, String(v)); },
  removeItem: (k) => mem.delete(k),
};
const { store, initStore, createProfile, switchProfile, saveNow } = await import('../js/store.js');

test('a save that fails because storage is full is not hidden by the older saved copy', () => {
  initStore();
  const a = createProfile({ name: 'A' });
  a.xp = 10;
  saveNow();
  full = true; // quota reached
  a.xp = 500;
  saveNow(); // cannot be written; kept in memory
  const b = createProfile({ name: 'B' }); // saves A again, then switches
  full = false;
  assert.ok(b);
  assert.equal(switchProfile(a.profile.id), true);
  assert.equal(store.state.xp, 500, 'switching back must show the newest progress, not the older stored copy');
});
