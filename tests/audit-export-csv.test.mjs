import test from 'node:test';
import assert from 'node:assert/strict';
import { toCsv } from '../js/export.js';

test('research CSV: text that starts like a formula is neutralised, numbers are not', () => {
  const rows = [{ a: '=1+1', b: '+SUM(A1)', c: '@x', d: '-cmd', e: -5, f: '-5', g: '-0.5', h: 'plain', i: null, j: 'a,b' }];
  const [, line] = toCsv(rows, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']).split('\r\n');
  assert.equal(line, "'=1+1,'+SUM(A1),'@x,'-cmd,-5,-5,-0.5,plain,,\"a,b\"");
});
