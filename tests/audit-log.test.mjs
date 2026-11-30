// Audit regression: an event whose write fails must be kept once, not twice (error and abort both fire).
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
// A database whose writes always fail the way a full disk does: the request errors, then the transaction aborts.
globalThis.indexedDB = {
  open() {
    const req = { result: null };
    req.result = {
      createObjectStore: () => ({ createIndex() {} }),
      transaction() {
        const tx = { objectStore: () => ({ add() { queueMicrotask(() => { tx.onerror && tx.onerror(); tx.onabort && tx.onabort(); }); } }) };
        return tx;
      },
    };
    queueMicrotask(() => { req.onupgradeneeded && req.onupgradeneeded(); req.onsuccess && req.onsuccess(); });
    return req;
  },
};
const { logEvent, readEvents } = await import('../js/log.js');

test('a failed event write is kept exactly once', async () => {
  logEvent('p1', 'item_result', { x: 1 });
  await new Promise((r) => setTimeout(r, 20));
  const saved = JSON.parse(mem.get('hcl.events.pending') || '[]');
  assert.equal(saved.length, 1);
});

test('restoring many events whose write fails resolves and keeps them once', async () => {
  const { addEvents } = await import('../js/log.js');
  mem.delete('hcl.events.pending');
  await addEvents('p2', [{ t: 1, type: 'a' }, { t: 2, type: 'b' }]);
  const saved = JSON.parse(mem.get('hcl.events.pending') || '[]').filter((r) => r.p === 'p2');
  assert.equal(saved.length, 2);
});
