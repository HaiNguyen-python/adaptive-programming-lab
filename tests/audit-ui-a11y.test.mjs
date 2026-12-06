// Audit fixes: keyboard focus in build items, screen reader names, output limits, certificate page, tutor in studies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.location = dom.window.location;
globalThis.Node = dom.window.Node;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.sessionStorage = dom.window.sessionStorage;
globalThis.localStorage = dom.window.localStorage;
const { itemView, traceView } = await import('../js/ui/items.js');
const { clampOutput } = await import('../js/run/runners.js');

const rng = () => 0.3;
const mount = (el) => { document.body.append(el); return el; };

test('order item: keyboard focus stays on the control after moving, placing and removing a line', () => {
  const item = { kind: 'order', lang: 'python', prompt: 'x', lines: ['a = 1', 'b = 2', 'c = 3'], distractors: [] };
  const view = itemView(item, { rng, onChange() {} });
  mount(view.el);
  const tray = () => [...view.el.querySelectorAll('.order-tray button.pline')];
  // place all three lines from the tray with the keyboard
  for (let i = 0; i < 3; i++) {
    const first = tray()[0];
    first.focus();
    first.click();
    if (i < 2) assert.ok(view.el.contains(document.activeElement) && document.activeElement.matches('.order-tray button'), `focus stays in the tray after placing line ${i + 1}`);
  }
  const rows = () => [...view.el.querySelectorAll('.order-target .pline')];
  assert.equal(rows().length, 3);
  // move line 2 down: focus follows the line to its new place
  rows()[1].querySelectorAll('.move')[1].focus();
  rows()[1].querySelectorAll('.move')[1].click();
  assert.ok(rows()[2].contains(document.activeElement), 'focus follows the moved line');
  assert.match(document.activeElement.getAttribute('aria-label'), /Move line 3 down/);
  // take a line out: focus goes to the tray, not to the page
  rows()[0].querySelectorAll('.move')[2].focus();
  rows()[0].querySelectorAll('.move')[2].click();
  assert.ok(document.activeElement.matches('.order-tray button'), 'focus lands in the tray after taking a line out');
});

test('fill item: choosing a piece with the keyboard moves focus to the next free piece', () => {
  const item = { kind: 'fill', lang: 'python', prompt: 'x', code: 'x = ___\ny = ___', blanks: [['1'], ['2']], bank: ['1', '2', '3'] };
  const view = itemView(item, { rng, onChange() {} });
  mount(view.el);
  const chips = [...view.el.querySelectorAll('.chip')];
  chips[0].focus();
  chips[0].click();
  assert.notEqual(document.activeElement, document.body);
  assert.ok(document.activeElement.classList.contains('chip') && !document.activeElement.disabled);
});

test('spot item: every line button is named with its code', () => {
  const item = { kind: 'spot', lang: 'python', prompt: 'x', code: 'x = 1\nprint(y)', bugLine: 2, fix: 'print(x)' };
  const view = itemView(item, { rng, onChange() {} });
  const names = [...view.el.querySelectorAll('.spot-line')].map((b) => b.getAttribute('aria-label'));
  assert.deepEqual(names, ['Line 1: x = 1', 'Line 2: print(y)']);
});

test('trace item: the code is readable by screen readers (not role=img)', () => {
  const v = traceView({ lang: 'python', code: 'x = 1', watch: ['x'], steps: [{ line: 1, vars: {}, out: '' }, { line: 0, vars: { x: '1' }, out: '' }] });
  assert.notEqual(v.el.querySelector('.trace-code').getAttribute('role'), 'img');
});

test('a program that prints a huge amount has its output cut', () => {
  const big = clampOutput({ out: 'x'.repeat(5e6), err: null, results: [] });
  assert.ok(big.out.length < 101000);
  assert.match(big.out, /output was cut/);
  const small = clampOutput({ out: 'hello\n', err: null, results: [] });
  assert.equal(small.out, 'hello\n');
});

test('certificate page: the home link is a real link, not literal markdown', async () => {
  globalThis.fetch = async () => ({ ok: true, json: async () => [{ name: 'Ada <b>x</b>', course: 'Python foundations', lessons: 40, issued: 'not a date' }] });
  dom.window.location.hash = '#/verify/ABC123';
  const { verifyPage } = await import('../js/ui/certificate.js');
  const root = document.createElement('main');
  await verifyPage(root);
  assert.ok(root.querySelector('a[href="./"]'), 'link exists');
  assert.ok(!/\]\(\.\/\)/.test(root.textContent), 'no raw markdown');
  assert.ok(!/Invalid Date/.test(root.textContent));
  assert.equal(root.querySelector('.hcert-name').textContent, 'Ada <b>x</b>');
  assert.equal(root.querySelector('.hcert-name b'), null, 'the name is text, never markup');
});
