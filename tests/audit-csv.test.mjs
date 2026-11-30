// Audit regression: a student's display name must not become a spreadsheet formula in the teacher's class CSV.
import test from 'node:test';
import assert from 'node:assert/strict';
import { classCsv } from '../js/class-stats.js';

test('class CSV neutralises formulas in student names', () => {
  const row = (name) => ({ member: { display_name: name, joined_at: null }, summary: null });
  const lines = classCsv([row('=HYPERLINK("http://evil","x")'), row('-2+3'), row('@SUM(1)'), row('Maya')]).split('\n');
  assert.ok(lines[1].startsWith(`"'=HYPERLINK(""http://evil"",""x"")",`), lines[1]);
  assert.ok(lines[2].startsWith("'-2+3,"), lines[2]);
  assert.ok(lines[3].startsWith("'@SUM(1),"), lines[3]);
  assert.ok(lines[4].startsWith('Maya,'));
});
