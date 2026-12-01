// "Studying now": the first name a learner shows must follow the same rule as haiedutech.com.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://coding.haiedutech.com/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement', 'history']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}

const { displayFirstName } = await import('../js/presence.js');

test('shows the given name of Vietnamese full names and the first word of others', () => {
  assert.equal(displayFirstName('Nguyễn Văn Minh'), 'Minh');
  assert.equal(displayFirstName('Trần Thị Lan Anh'), 'Anh');
  assert.equal(displayFirstName('Anna Smith'), 'Anna');
  assert.equal(displayFirstName('ben'), 'Ben');
});

test('shows nothing for empty or unusable names, and never more than a short first name', () => {
  assert.equal(displayFirstName(''), '');
  assert.equal(displayFirstName(null), '');
  assert.equal(displayFirstName('12345 @@'), '');
  assert.equal(displayFirstName('Minh <script>'), 'Minh');
  assert.ok(displayFirstName('Bartholomew-Alexander Smith').length <= 14);
});
