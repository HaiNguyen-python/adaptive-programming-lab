// The Linux command-line course: how it is registered in the app, and the checker that runs its commands on real
// Ubuntu (tools/linuxrun.mjs). The checker's own logic is tested without Docker; one test runs real Linux when
// Docker is available and is skipped otherwise.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { COURSES } from '../content/index.js';
import { PATHS } from '../js/paths.js';
import { highlight } from '../js/lib/highlight.js';
import {
  buildScript, parseRun, norm, parseTranscript, toCommands, combined, planItem, linuxAvailable, checkItems, LOCALES,
} from '../tools/linuxrun.mjs';

const RS = '\x1e';

test('the Linux course is registered with its own colour, logo and place on a learning path', async () => {
  const c = COURSES.find((x) => x.id === 'linux');
  assert.ok(c, 'linux course in the registry');
  assert.equal(c.lang, 'shell');
  assert.equal(c.accent, 'linux');
  assert.ok(existsSync(new URL('../assets/img/langs/linux.svg', import.meta.url)));
  const svg = readFileSync(new URL('../assets/img/langs/linux.svg', import.meta.url), 'utf8');
  assert.match(svg, /^<svg[\s\S]*<\/svg>\s*$/);
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.match(css, /--lang-linux:/);
  assert.ok(PATHS.some((p) => p.courses.includes('linux')), 'linux is on a path');
  const data = await c.load();
  const course = data.default || data;
  assert.ok(course.units.length >= 1);
  const ids = course.units.flatMap((u) => u.lessons.map((l) => l.id));
  assert.equal(new Set(ids).size, ids.length, 'lesson ids are unique');
  assert.ok(ids.every((id) => id.startsWith('linux-')), 'lesson ids start with linux-');
});

test('shell highlighting marks sudo, variables and redirection', () => {
  const html = highlight('sudo cat $HOME/notes.txt 2>&1 | grep -c todo > out.txt', 'shell');
  assert.match(html, /<span class="tk">sudo<\/span>/);
  assert.match(html, /\$HOME/);
  assert.match(html, /2&gt;&amp;1/);
});

test('buildScript marks each command, and parseRun reads the outputs and exit statuses back', () => {
  const job = { setup: ['mkdir box'], commands: ['echo hi', 'ls nope'], check: ['ls'] };
  const s = buildScript(job);
  assert.match(s, /^exec <\/dev\/null/);
  // The comparison run uses the other language and the other common umask.
  assert.match(s, /^umask 022$/m);
  assert.match(buildScript({ ...job, locale: LOCALES[1] }), /^umask 002$/m);
  assert.ok(s.includes('mkdir box'));
  assert.ok(s.indexOf('echo hi') < s.indexOf('ls nope'));
  const raw = `${RS}S0${RS}\nhi\n\n${RS}E0:0${RS}\n${RS}S1${RS}\nls: cannot access 'nope': No such file or directory\n\n${RS}E1:2${RS}\n`
    + `${RS}CS0${RS}\nbox\n\n${RS}CE0:0${RS}\n${RS}DONE${RS}\n`;
  const r = parseRun(raw, job);
  assert.equal(r.finished, true);
  assert.equal(r.setupFail, null);
  assert.deepEqual(r.cmds.map((c) => c.code), [0, 2]);
  assert.equal(norm(r.cmds[0].out), 'hi');
  assert.equal(norm(r.check[0].out), 'box');
  const failed = parseRun(`${RS}SETUP 0:1${RS}\n`, job);
  assert.deepEqual(failed.setupFail, { index: 0, code: 1, cmd: 'mkdir box' });
  assert.equal(parseRun(`${RS}S0${RS}\nhi`, job).finished, false);
});

test('norm removes what changes from run to run: line numbers, dates and process ids', () => {
  assert.equal(norm('bash: line 3: cd: x: No such file or directory\n'), 'bash: cd: x: No such file or directory');
  assert.equal(norm('-rw-r--r-- 1 ada ada 6 Dec  3 14:05 a.txt'), '-rw-r--r-- 1 ada ada 6 <date> a.txt');
  assert.equal(norm('[1] 4242'), '[1] <pid>');
  assert.equal(norm('\n\nx  \n'), 'x');
});

test('transcripts, command lists and combined output are read the same way as in the app', () => {
  assert.deepEqual(parseTranscript(['$ echo a', 'a', '$ pwd', '/home/ada']), [{ cmd: 'echo a', expect: ['a'] }, { cmd: 'pwd', expect: ['/home/ada'] }]);
  assert.deepEqual(toCommands(['$ mkdir x', '', 'cd x']), ['mkdir x', 'cd x']);
  assert.equal(combined([{ out: 'a\n' }, { out: '' }, { out: 'b\n' }]), 'a\nb');
});

// A fake run result, the way parseRun returns it.
const ran = (outs, codes = outs.map(() => 0)) => ({ setupFail: null, finished: true, cmds: outs.map((o, i) => ({ out: o, code: codes[i] })), check: [] });

test('a transcript passes only when every shown output is what Linux printed, in both languages', () => {
  const plan = planItem({ code: ['$ echo hello', 'hello'] }, 'teach');
  assert.equal(plan.jobs.length, LOCALES.length);
  assert.deepEqual(plan.jobs[0].commands, ['echo hello']);
  assert.deepEqual(plan.judge([ran(['hello\n']), ran(['hello\n'])]), []);
  assert.match(plan.judge([ran(['bye\n']), ran(['bye\n'])])[0].msg, /differs from real Linux/);
  assert.match(plan.judge([ran(['hello\n']), ran(['HELLO\n'])])[0].msg, /settings of the computer/);
  assert.match(planItem({ code: 'just text' }, 'teach').judge([])[0].msg, /norun/);
  assert.match(planItem({ code: '$ ls', norun: true }, 'teach').judge([])[0].msg, /remove norun/);
});

test('a predict item: the answer must be the real output and no wrong option may equal it', () => {
  const item = { code: ['$ mkdir a b', '$ ls'], answer: 'a\nb', options: ['a b', 'b\na'] };
  const plan = planItem(item, 'predict');
  assert.deepEqual(plan.judge([ran(['', 'a\nb\n']), ran(['', 'a\nb\n'])]), []);
  assert.match(plan.judge([ran(['', 'b\na\n']), ran(['', 'b\na\n'])]).map((p) => p.msg).join('\n'), /answer differs[\s\S]*really prints/);
  const shown = planItem({ code: ['$ echo x', 'x'], answer: 'x' }, 'predict').judge([ran(['x\n']), ran(['x\n'])]);
  assert.match(shown[0].msg, /must not show its output/);
  const spaces = planItem({ code: ['$ wc -l f'], answer: '  2 f' }, 'predict').judge([ran(['  2 f\n']), ran(['  2 f\n'])]);
  assert.ok(spaces.some((p) => /several spaces/.test(p.msg)));
});

test('a folder listed with 1 link (a container artefact) is reported', () => {
  const plan = planItem({ code: ['$ ls -ld .', 'drwxr-x--- 1 ada ada 4096 Dec  3 14:05 .'] }, 'teach');
  const r = ran(['drwxr-x--- 1 ada ada 4096 Dec  3 14:05 .\n']);
  assert.ok(plan.judge([r, r]).some((p) => /1 link/.test(p.msg)));
});

test('real Linux: commands run as ada in /home/ada, sudo works, and wrong output is caught', { skip: !linuxAvailable() && 'Docker is not available' }, async () => {
  const entries = [
    { label: 'good', kind: 'teach', item: { code: ['$ whoami', 'ada', '$ pwd', '/home/ada', '$ sudo whoami', 'root'] } },
    // The checker's hidden markers between commands must not reset $? (a terminal keeps it from the command before).
    { label: 'status', kind: 'teach', item: { code: ['$ false', '$ echo $?', '1', '$ true', '$ echo $?', '0'] } },
    { label: 'bad', kind: 'teach', item: { code: ['$ echo two', 'three'] } },
  ];
  const { problems } = await checkItems(entries);
  const errors = problems.filter((p) => p.level === 'error');
  assert.equal(errors.length, 1, JSON.stringify(problems, null, 1));
  assert.match(JSON.stringify(errors[0]), /echo two[\s\S]*three[\s\S]*two/);
  // New files' permissions differ between computers (umask): showing them without chmod is reported.
  const perm = await checkItems([{ label: 'umask', kind: 'teach', item: { code: ['$ touch f', '$ ls -l f', '-rw-r--r-- 1 ada ada 0 Dec  3 10:07 f'] } }]);
  assert.ok(perm.problems.some((p) => /umask/.test(JSON.stringify(p))), JSON.stringify(perm.problems));
  const fixed = await checkItems([{ label: 'chmod', kind: 'teach', item: { code: ['$ touch f', '$ chmod 644 f', '$ ls -l f', '-rw-r--r-- 1 ada ada 0 Dec  3 10:07 f'] } }]);
  assert.deepEqual(fixed.problems.filter((p) => p.level === 'error'), []);
});
