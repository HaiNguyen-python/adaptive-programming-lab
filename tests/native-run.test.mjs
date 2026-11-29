import test from 'node:test';
import assert from 'node:assert/strict';
import { javaSource, cSource } from '../tools/native-run.mjs';
import { highlight } from '../js/lib/highlight.js';

test('Java statements are wrapped in main; complete programs are kept', () => {
  const w = javaSource('System.out.println(1);');
  assert.match(w, /public class Main/);
  assert.match(w, /public static void main\(String\[\] args\)/);
  const full = 'public class Hi {\n  public static void main(String[] a) {}\n}';
  assert.equal(javaSource(full), full);
});

test('C statements are wrapped in main with the usual headers; complete programs are kept', () => {
  const w = cSource('printf("x");');
  assert.match(w, /#include <stdio.h>/);
  assert.match(w, /int main\(void\)/);
  const full = '#include <stdio.h>\nint main(void) { return 0; }';
  assert.equal(cSource(full), full);
});

test('Java and C are highlighted', () => {
  assert.match(highlight('int x = 5; // note', 'java'), /<span class="tk">int<\/span>/);
  assert.match(highlight('printf("%d", x);', 'c'), /<span class="ts">"%d"<\/span>/);
  assert.match(highlight('#include <stdio.h>', 'c'), /<span class="tk">#include &lt;stdio.h&gt;<\/span>/);
});
