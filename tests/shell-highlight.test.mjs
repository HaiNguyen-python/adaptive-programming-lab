import test from 'node:test';
import assert from 'node:assert/strict';
import { highlight } from '../js/lib/highlight.js';

const plain = (html) => html.replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');

test('shell: prompts, git commands, flags and strings are coloured, output lines stay plain', () => {
  const src = '$ git commit -m "First note"\n[main 1a2b3c4] First note\n 1 file changed';
  const html = highlight(src, 'shell');
  assert.equal(plain(html), src, 'the text is unchanged');
  assert.match(html, /<span class="tk">git<\/span>/);
  assert.match(html, /<span class="tf">commit<\/span>/);
  assert.match(html, /<span class="tn">-m<\/span>/);
  assert.match(html, /<span class="ts">"First note"<\/span>/);
  const outputLine = html.split('\n')[1];
  assert.ok(!/<span/.test(outputLine), 'output lines are not coloured');
});

test('shell: command-only code (fill, order, spot items) is coloured line by line', () => {
  const html = highlight('git switch -c feature\necho hi > a.txt', 'shell');
  assert.match(html, /<span class="tf">switch<\/span>/);
  assert.match(html, /<span class="tb">echo<\/span>/);
  assert.match(html, /<span class="to">&gt;<\/span>/);
});

test('shell: blanks survive, and special characters are escaped', () => {
  const html = highlight('git ___ -m "<b>&</b>"', 'shell');
  assert.ok(html.includes('___'));
  assert.ok(!html.includes('<b>'), 'angle brackets are escaped');
  assert.equal(plain(html), 'git ___ -m "<b>&</b>"');
});
