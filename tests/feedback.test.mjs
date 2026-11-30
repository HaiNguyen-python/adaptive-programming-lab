// Specific feedback for common wrong "what does it print?" answers (js/ui/items.js predictWhy).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { predictWhy } = await import('../js/ui/items.js');

const item = { lang: 'python', code: ['print("Snow")', "print('Rain')"], answer: 'Snow\nRain' };

test('quotes around printed text are explained', () => {
  assert.match(predictWhy(item, '"Snow"\n\'Rain\''), /without the quotes/);
});

test('typing the code itself is explained', () => {
  assert.match(predictWhy({ lang: 'python', code: ['print("Hi")'], answer: 'Hi' }, 'print(Hi)'), /code itself/);
});

test('capitals and spacing', () => {
  assert.match(predictWhy(item, 'snow\nrain'), /capital letters/);
});

test('wrong number of lines', () => {
  assert.match(predictWhy(item, 'Snow'), /2 lines/);
});

test('right answers, unrelated answers and React get no extra message; SQL gets the quotes hint only', () => {
  assert.equal(predictWhy(item, 'Snow\nRain'), null);
  assert.equal(predictWhy(item, 'Hail\nSleet'), null);
  assert.match(predictWhy({ ...item, lang: 'sql' }, '"Snow"\n"Rain"'), /without the quotes/);
  assert.equal(predictWhy({ ...item, lang: 'sql' }, 'Snow'), null);
  assert.equal(predictWhy({ ...item, lang: 'react' }, '"Snow"\n"Rain"'), null);
});
