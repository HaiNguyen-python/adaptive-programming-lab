import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseProgress, progressScore } from '../js/progress-merge.js';

const st = (xp, lessons = 0, checks = 0, doneAt = 1) => ({
  xp,
  lessons: Object.fromEntries(Array.from({ length: lessons }, (_, i) => [`l${i}`, { done: doneAt }])),
  concepts: { a: { checks: Array.from({ length: checks }, () => ({ ok: true })) } },
});

test('the copy with more learning wins', () => {
  assert.equal(chooseProgress(st(10), st(200, 3)), 'cloud');
  assert.equal(chooseProgress(st(200, 3), st(10)), 'local');
  assert.ok(progressScore(st(0, 1)) > progressScore(st(0, 0, 5)), 'a finished lesson counts more than a few checks');
});

test('on a tie the newer copy wins', () => {
  assert.equal(chooseProgress(st(50, 1, 0, 1000), st(50, 1), 2000), 'cloud');
  assert.equal(chooseProgress(st(50, 1, 0, 3000), st(50, 1), 2000), 'local');
});

test('an empty device takes the cloud copy', () => {
  assert.equal(chooseProgress(st(0), st(30, 1), 5), 'cloud');
});
