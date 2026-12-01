#!/usr/bin/env node
/**
 * Runs Git command transcripts in a scratch repository, so the Git course can be checked against the real `git`.
 *
 * In lesson content a "shell item" is any step, pool item or worked example with `shell: true` (and `norun: true`).
 * A transcript is a list of lines: a line starting with "$ " is a command, every other line is the output that the
 * command is expected to print (standard output and standard error together), up to the next command.
 *
 *   teach / mcq  `code` is a transcript. Every command is run; the output must match what the card shows (hashes,
 *                the repository path and trailing spaces are ignored). Commands may fail on purpose.
 *   fill         `code` has ___ blanks; with the first chip of every blank the commands must all succeed.
 *   order        `lines` in the right order must all succeed. (`alt` orders are checked too.)
 *   spot         `code` with `fix` in place of line `bugLine` must all succeed; the buggy version must fail
 *                (a command exits non-zero) when the item sets `error: "git"`.
 *   worked       `code` is a transcript, checked like a teach card.
 *   `gitSetup: [commands]` runs first and is not shown to the learner (for example to create a bare "remote").
 *   `allowFail: true` lets commands of a fill / order / spot item exit non-zero.
 *
 * Every run uses a fresh temporary folder, a fixed author, no global or system Git settings, the branch name `main`,
 * no editor and no colours, so results do not depend on the machine.
 *
 * CLI (for authors): `node tools/gitrun.mjs "git init" "echo hi > a.txt" "git add a.txt" "git status -s"` prints a
 * transcript from the real Git. A lone `--` argument separates silent setup commands from the commands to show.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASH = [
  'C:/Program Files/Git/usr/bin/bash.exe', 'C:/Program Files/Git/bin/bash.exe', 'C:/Program Files (x86)/Git/bin/bash.exe',
  '/usr/bin/bash', '/bin/bash',
].find((p) => existsSync(p));

export const gitAvailable = () => {
  if (!BASH) return false;
  const r = spawnSync(BASH, ['-c', 'git --version'], { encoding: 'utf8' });
  return r.status === 0;
};

const NULL_FILE = process.platform === 'win32' ? 'NUL' : '/dev/null';
const BASE_ENV = {
  GIT_CONFIG_GLOBAL: NULL_FILE, GIT_CONFIG_SYSTEM: NULL_FILE, GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'Ada Camper', GIT_AUTHOR_EMAIL: 'ada@example.com', GIT_COMMITTER_NAME: 'Ada Camper', GIT_COMMITTER_EMAIL: 'ada@example.com',
  GIT_AUTHOR_DATE: '2026-01-01T09:00:00+0000', GIT_COMMITTER_DATE: '2026-01-01T09:00:00+0000',
  GIT_EDITOR: 'true', GIT_PAGER: 'cat', GIT_TERMINAL_PROMPT: '0', GIT_MERGE_AUTOEDIT: 'no', LC_ALL: 'C', LANG: 'C', NO_COLOR: '1',
  GIT_CONFIG_COUNT: '4',
  GIT_CONFIG_KEY_0: 'init.defaultBranch', GIT_CONFIG_VALUE_0: 'main',
  GIT_CONFIG_KEY_1: 'core.autocrlf', GIT_CONFIG_VALUE_1: 'false',
  GIT_CONFIG_KEY_2: 'color.ui', GIT_CONFIG_VALUE_2: 'never',
  GIT_CONFIG_KEY_3: 'commit.gpgsign', GIT_CONFIG_VALUE_3: 'false',
};

/** Normalise text for comparison: hashes, the repository path, trailing spaces and line endings do not matter. */
export const norm = (s) => String(s)
  .replace(/\r/g, '')
  .replace(/[ \t]+$/gm, '')
  .replace(/(Initialized empty Git repository in ).*/g, '$1<path>')
  .replace(/(Reinitialized existing Git repository in ).*/g, '$1<path>')
  .replace(/(Cloning into ')[^']*(')/g, "$1<dir>$2")
  .replace(/\b[0-9a-f]{7,40}\b/g, '<hash>')
  .trim();

/** Split transcript lines into [{ cmd, expect: [lines] }]. Lines before the first "$ " command are ignored. */
export function parseTranscript(lines) {
  const out = [];
  for (const raw of [].concat(lines)) {
    for (const line of String(raw).split('\n')) {
      if (line.startsWith('$ ')) out.push({ cmd: line.slice(2), expect: [] });
      else if (out.length) out[out.length - 1].expect.push(line);
    }
  }
  return out;
}

/** Commands only (for fill / order / spot items): strips an optional "$ " prompt from every line. */
export const toCommands = (lines) => [].concat(lines).flatMap((l) => String(l).split('\n')).map((l) => l.replace(/^\$ /, '')).filter((l) => l.trim());

/**
 * Run commands one after another in a fresh temporary folder.
 * setup: silent commands first. Returns [{ cmd, out, code }] for `commands` only.
 */
export function runCommands(commands, { setup = [] } = {}) {
  if (!BASH) throw new Error('bash was not found: install Git for Windows (it includes bash) or use Linux/macOS');
  const dir = mkdtempSync(path.join(os.tmpdir(), 'gitrun-'));
  const run = (cmd) => spawnSync(BASH, ['-c', `${cmd} 2>&1`], { cwd: dir, env: { ...process.env, ...BASE_ENV }, encoding: 'utf8', timeout: 20000 });
  try {
    for (const c of setup) { const r = run(c); if (r.status !== 0) throw new Error(`setup command failed: ${c}\n${(r.stdout || '') + (r.stderr || '')}`); }
    return commands.map((cmd) => { const r = run(cmd); return { cmd, out: (r.stdout || '') + (r.stderr || ''), code: r.status === null ? -1 : r.status }; });
  } finally {
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); } catch { /* files may be locked a moment */ }
  }
}

const fillBlanks = (code, chips) => {
  let i = 0;
  return [].concat(code).join('\n').replace(/___/g, () => chips[i++] ?? '');
};

/**
 * Check one shell item against the real Git. Returns a list of problem messages (empty when it is right).
 */
export function checkShellItem(s) {
  const problems = [];
  const setup = s.gitSetup || [];
  try {
    if (s.kind === 'fill') {
      const cmds = toCommands(fillBlanks(s.code, (s.blanks || []).map((b) => (Array.isArray(b) ? b[0] : b))));
      const res = runCommands(cmds, { setup });
      if (!s.allowFail) for (const r of res) if (r.code !== 0) problems.push(`filled command fails: ${r.cmd} -> ${norm(r.out).slice(0, 160)}`);
    } else if (s.kind === 'order') {
      const lines = toCommands(s.lines);
      const orders = [lines, ...(s.alt || []).map((a) => a.map((i) => s.lines[i])).map(toCommands)];
      for (const o of orders) {
        const res = runCommands(o, { setup });
        if (!s.allowFail) for (const r of res) if (r.code !== 0) problems.push(`ordered command fails: ${r.cmd} -> ${norm(r.out).slice(0, 160)}`);
      }
    } else if (s.kind === 'spot') {
      const lines = toCommands(s.code);
      const fixed = lines.map((l, i) => (i === s.bugLine - 1 ? s.fix.replace(/^\$ /, '') : l));
      const good = runCommands(fixed, { setup });
      if (!s.allowFail) for (const r of good) if (r.code !== 0) problems.push(`fixed command fails: ${r.cmd} -> ${norm(r.out).slice(0, 160)}`);
      if (s.error === 'git') {
        const bad = runCommands(lines, { setup });
        if (!bad.some((r) => r.code !== 0)) problems.push('the buggy version runs without any error, but the item says error: "git"');
      }
    } else if (s.code !== undefined) {
      // teach, mcq and worked: a transcript with expected output.
      const steps = parseTranscript(s.code);
      if (!steps.length) return ['a shell item needs commands that start with "$ "'];
      const res = runCommands(steps.map((t) => t.cmd), { setup });
      steps.forEach((t, i) => {
        const want = norm(t.expect.join('\n'));
        const got = norm(res[i].out);
        if (want !== got) problems.push(`output of "${t.cmd}" differs.\n      shown: ${JSON.stringify(want)}\n      real:  ${JSON.stringify(got)}`);
      });
    }
  } catch (e) {
    problems.push(e.message);
  }
  return problems;
}

// ---------------------------------------------------------------- command line

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  if (!args.length) { console.error('usage: node tools/gitrun.mjs [setup commands --] "command" "command" ...'); process.exit(1); }
  const cut = args.indexOf('--');
  const setup = cut >= 0 ? args.slice(0, cut) : [];
  const shown = cut >= 0 ? args.slice(cut + 1) : args;
  const res = runCommands(shown, { setup });
  for (const r of res) { console.log(`$ ${r.cmd}`); const o = r.out.replace(/\r/g, '').replace(/\s+$/, ''); if (o) console.log(o); if (r.code) console.log(`(exit code ${r.code})`); }
}
void writeFileSync;
