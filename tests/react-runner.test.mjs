import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Without crossorigin, an error thrown from inside the CDN-hosted React files reaches window.onerror as the
// anonymous "Script error." (found by running the React course in headless Chrome), so learners lost the real
// TypeError / ReferenceError name and message.
test('React CDN scripts are loaded with crossorigin so render errors keep their name and message', () => {
  const src = readFileSync(new URL('../js/run/runners.js', import.meta.url), 'utf8');
  const tags = src.match(/<script src="\$\{REACT_BASE\}[^>]*>/g) || [];
  assert.equal(tags.length, 2);
  for (const t of tags) assert.match(t, /crossorigin="anonymous"/);
});
