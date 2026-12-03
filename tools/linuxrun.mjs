#!/usr/bin/env node
/**
 * Runs the Linux course's commands on a real Linux (Ubuntu 24.04 in Docker, see tools/linux/Dockerfile), so that every
 * command and every line of output a learner sees is what a real terminal shows.
 *
 * Every run starts a fresh container: user `ada` (home /home/ada, member of the sudo group, sudo without a password),
 * host name `camp`, no network, a terminal 80 columns wide (so `ls` prints columns and quotes names with spaces as it
 * does on screen), standard input closed. All commands of one item run in ONE interactive bash, one after another, so
 * `cd` and variables carry over from one command to the next, exactly as in a terminal. Error messages therefore look
 * like a terminal's (`bash: cd: x: No such file or directory`).
 *
 * Items of the Linux course (`content/linux`, course language `shell`):
 *   teach, mcq, worked  `code` is a transcript: a line starting with "$ " is a command, the lines after it are what it
 *                       prints (output and errors together). Every command is run and the output compared.
 *                       `norun: true` marks display-only code without "$ " commands (for example a file's contents).
 *   predict             `code` is a transcript whose LAST command shows no output; `answer` is what that last command
 *                       prints. Wrong `options` must differ from the real output.
 *   fill                `code` lines are commands with ___ blanks. `output` is what the commands print together.
 *                       Every wrong combination of chips is run too: it must give a different result.
 *   order               `lines` are commands; `output` as for fill. Unless `strict: true`, every other order is run
 *                       and must give a different result (or be listed in `alt`).
 *   spot                `code` lines are commands, one of them wrong. `expect` is what the fixed version prints. The
 *                       buggy version must give a different result. `error: 'shell'` when a buggy command fails.
 *   Optional on any item: `setup: [commands]` run first and silently (they must succeed; the prompt must tell the
 *   learner what they set up). fill / order / spot may add `check: [commands]`: hidden commands run after the shown
 *   ones whose output counts as part of the result (to tell apart answers that print nothing, like mkdir).
 *   `allowFail: true` lets the right answer of a fill / order / spot contain a failing command (rare).
 * "The result" of commands = what they print (compared after normalising, see `norm`), the exit status of each command,
 * and the output of the `check` commands.
 *
 * Every answer a learner sees is also run with a second language setting (C.UTF-8 next to en_US.UTF-8): if the output
 * differs (for example the order of `sort` or `ls` for names with capitals or dots), the item is reported.
 *
 * CLI for authors (prints a real transcript to copy into a lesson):
 *   node tools/linuxrun.mjs "mkdir camp" "cd camp" "touch a.txt" "ls"
 *   node tools/linuxrun.mjs "printf 'a\nb\n' > list.txt" -- "sort -r list.txt"      (before -- : silent setup)
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fillCode, countBlanks } from '../js/engine/content.js';
import { gradeFill, gradeOrder, normOut } from '../js/engine/grade.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DOCKER_DIR = path.join(HERE, 'linux');
const CACHE_DIR = path.join(HERE, '.linux-cache');
const CACHE_VERSION = 6;
export const LOCALES = ['en_US.UTF-8', 'C.UTF-8'];
const M = '\x1e';

// ---------------------------------------------------------------- docker and the image

let dockerState = null;
/** { ok, why }: is Docker installed and running? */
export function linuxAvailable() {
  if (dockerState) return dockerState;
  const r = spawnSync('docker', ['info', '--format', '{{.ServerVersion}}'], { encoding: 'utf8', timeout: 30000, windowsHide: true });
  if (r.error) dockerState = { ok: false, why: 'Docker is not installed. The Linux course is checked on a real Linux in Docker: install Docker Desktop (or Docker Engine) and start it.' };
  else if (r.status !== 0) dockerState = { ok: false, why: 'Docker is installed but not running. Start Docker Desktop and run the check again.' };
  else dockerState = { ok: true };
  return dockerState;
}

let image = null;
/** Build the image the first time (needs the internet once). Returns { tag, id }. */
export function ensureImage() {
  if (image) return image;
  const dockerfile = readFileSync(path.join(DOCKER_DIR, 'Dockerfile'), 'utf8');
  const tag = `codelab-linux:${createHash('sha256').update(dockerfile).digest('hex').slice(0, 12)}`;
  let id = inspect(tag);
  if (!id) {
    process.stderr.write(`Building the Linux image ${tag} (first time only, needs the internet)...\n`);
    const b = spawnSync('docker', ['build', '-q', '-t', tag, DOCKER_DIR], { encoding: 'utf8', windowsHide: true, timeout: 900000 });
    if (b.status !== 0) throw new Error(`could not build the Linux image: ${(b.stderr || b.stdout || '').slice(-600)}`);
    id = inspect(tag);
  }
  image = { tag, id };
  return image;
}
function inspect(tag) {
  const r = spawnSync('docker', ['image', 'inspect', '-f', '{{.Id}}', tag], { encoding: 'utf8', windowsHide: true });
  return r.status === 0 ? r.stdout.trim() : null;
}

// ---------------------------------------------------------------- one run

/** The bash script for one job. Markers (ASCII record separator) split the output by command. */
export function buildScript({ setup = [], commands = [], check = [], locale = LOCALES[0] }) {
  // New files get their permissions from the umask, which differs between computers: 022 on macOS, WSL and servers
  // (-rw-r--r--), 002 on a normal Ubuntu desktop (-rw-rw-r--). The second run uses the other one, so output that
  // depends on it is reported, the same way as output that depends on the language settings.
  const umask = locale === LOCALES[0] ? '022' : '002';
  // The markers between commands are commands too, so they would reset $? to 0. __keep gives each command the exit
  // status of the command before it, the same as typing them one after another in a terminal.
  const L = ['exec </dev/null', 'cd ~ || exit 1', `umask ${umask}`, `M=$(printf '\\036')`, '__keep() { return "$1"; }', '__s=0'];
  if (setup.length) {
    L.push('exec 3>&1 4>&2', 'exec >/dev/null 2>&1');
    setup.forEach((c, i) => {
      L.push(c, `__r=$?; if [ $__r -ne 0 ]; then exec 1>&3 2>&4; printf '%sSETUP ${i}:%d%s\\n' "$M" $__r "$M"; exit 0; fi`);
    });
    L.push('exec 1>&3 2>&4 3>&- 4>&-');
  }
  const block = (tag, list) => list.forEach((c, i) => {
    L.push(`printf '%s${tag}S${i}%s\\n' "$M" "$M"; __keep "$__s"`, c, `__s=$?; printf '\\n%s${tag}E${i}:%d%s\\n' "$M" "$__s" "$M"`);
  });
  block('', commands);
  block('C', check);
  L.push(`printf '%sDONE%s\\n' "$M" "$M"`);
  return L.join('\n');
}

/** Split the raw output of a run into { setupFail, cmds: [{ out, code }], check: [...], finished }. */
export function parseRun(raw, job) {
  const text = String(raw).replace(/\r/g, '');
  const res = { setupFail: null, cmds: [], check: [], finished: text.includes(`${M}DONE${M}`) };
  const sf = text.match(new RegExp(`${M}SETUP (\\d+):(\\d+)${M}`));
  if (sf) { res.setupFail = { index: Number(sf[1]), code: Number(sf[2]), cmd: (job.setup || [])[Number(sf[1])] }; return res; }
  const grab = (tag, n) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const start = text.indexOf(`${M}${tag}S${i}${M}\n`);
      const endRe = new RegExp(`\\n${M}${tag}E${i}:(\\d+)${M}`);
      const endM = start >= 0 ? endRe.exec(text.slice(start)) : null;
      if (start < 0 || !endM) { out.push({ out: start >= 0 ? text.slice(start).split(`${M}`)[2] || '' : '', code: null }); continue; }
      const body = text.slice(start + `${M}${tag}S${i}${M}\n`.length, start + endM.index);
      out.push({ out: body, code: Number(endM[1]) });
    }
    return out;
  };
  res.cmds = grab('', (job.commands || []).length);
  res.check = grab('C', (job.check || []).length);
  return res;
}

function dockerArgs(tag, locale, b64) {
  const env = locale === LOCALES[0] ? ['-e', `LANG=${locale}`] : ['-e', `LANG=${locale}`, '-e', `LC_ALL=${locale}`];
  return ['run', '-t', '--rm', '--network', 'none', '--hostname', 'camp', '--add-host', 'camp:127.0.1.1', '--memory', '256m', '--pids-limit', '200',
    '-e', 'COLUMNS=80', '-e', 'TERM=xterm', ...env, tag,
    'bash', '-c', 'exec bash --norc --noprofile -i -c "$(printf %s "$1" | base64 -d)" bash', 'x', b64];
}

function runOne(job, timeout = 30000) {
  const { tag } = ensureImage();
  const b64 = Buffer.from(buildScript(job)).toString('base64');
  return new Promise((resolve) => {
    let out = '';
    let done = false;
    const p = spawn('docker', dockerArgs(tag, job.locale || LOCALES[0], b64), { windowsHide: true });
    const finish = (extra) => { if (done) return; done = true; clearTimeout(timer); resolve({ raw: out, ...extra }); };
    const timer = setTimeout(() => { p.kill(); finish({ timedOut: true }); }, timeout);
    p.stdout.on('data', (d) => { out += d; if (out.length > 200000) { p.kill(); finish({ tooLong: true }); } });
    p.stderr.on('data', (d) => { out += d; });
    p.on('error', (e) => finish({ spawnError: e.message }));
    p.on('close', () => finish({}));
  });
}

const keyOf = (job) => createHash('sha256').update(JSON.stringify([CACHE_VERSION, ensureImage().id, job.locale || LOCALES[0], job.setup || [], job.commands || [], job.check || []])).digest('hex');
function cacheGet(key) { try { return JSON.parse(readFileSync(path.join(CACHE_DIR, `${key}.json`), 'utf8')); } catch { return null; } }
function cachePut(key, value) { try { mkdirSync(CACHE_DIR, { recursive: true }); writeFileSync(path.join(CACHE_DIR, `${key}.json`), JSON.stringify(value)); } catch { /* ignore */ } }

/**
 * Run many jobs ({ setup, commands, check, locale }) in parallel, each in a fresh container. Results are cached on
 * disk by image and job (tools/.linux-cache). Returns parsed results in the same order.
 */
export async function runJobs(jobs, { concurrency = Number(process.env.LINUX_JOBS) || Math.max(2, Math.min(10, os.cpus().length - 2)), onProgress } = {}) {
  ensureImage();
  const results = new Array(jobs.length);
  const byKey = new Map();
  jobs.forEach((j, i) => { const k = keyOf(j); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(i); });
  const todo = [];
  for (const [k, idx] of byKey) {
    const hit = cacheGet(k);
    if (hit) idx.forEach((i) => { results[i] = hit; });
    else todo.push([k, idx]);
  }
  let next = 0;
  let finished = 0;
  async function worker() {
    while (next < todo.length) {
      const [k, idx] = todo[next++];
      const job = jobs[idx[0]];
      const r = await runOne(job);
      const parsed = { ...parseRun(r.raw, job), timedOut: !!r.timedOut, tooLong: !!r.tooLong, spawnError: r.spawnError || null };
      if (!r.timedOut && !r.spawnError) cachePut(k, parsed);
      idx.forEach((i) => { results[i] = parsed; });
      finished++;
      if (onProgress) onProgress(finished, todo.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, todo.length) }, worker));
  return results;
}

// ---------------------------------------------------------------- comparing

/**
 * Normalise terminal output for comparison: line endings, trailing spaces, the line number bash adds to errors when
 * it is not typing in a terminal, the date and time in `ls -l`, process ids after `&`.
 */
export const norm = (s) => normOut(String(s ?? '')
  .replace(/\r/g, '')
  .replace(/^bash: line \d+: /gm, 'bash: ')
  .replace(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) [ 0-3]\d (?:[ 0-2]\d:\d\d| \d{4})(?= )/g, '<date>')
  .replace(/^\[(\d+)\] \d+$/gm, '[$1] <pid>'))
  .replace(/^\n+/, '');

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

/** Commands only (fill / order / spot): one per line, an optional "$ " prompt removed, empty lines dropped. */
export const toCommands = (lines) => [].concat(lines).flatMap((l) => String(l).split('\n')).map((l) => l.replace(/^\$ /, '')).filter((l) => l.trim());

/** What a list of command results printed together (empty outputs skipped). */
export const combined = (cmds) => cmds.map((c) => norm(c.out)).filter((s) => s !== '').join('\n');
const signature = (r) => JSON.stringify([combined(r.cmds), r.cmds.map((c) => c.code), combined(r.check), r.check.map((c) => c.code)]);
const short = (s) => JSON.stringify(s.length > 300 ? `${s.slice(0, 300)}...` : s);

/** Problems every run can have: setup failed, the shell stopped early, a timeout. */
function runProblems(r, label) {
  if (r.spawnError) return [`${label}: could not start Docker: ${r.spawnError}`];
  if (r.setupFail) return [`${label}: setup command ${r.setupFail.index + 1} failed (exit status ${r.setupFail.code}): ${r.setupFail.cmd}`];
  if (r.timedOut) return [`${label}: the commands did not finish within 30 seconds (does a command wait for input?)`];
  if (r.tooLong) return [`${label}: the commands printed far too much`];
  if (!r.finished) return [`${label}: the shell stopped before the last command (does a command run "exit"?)`];
  return [];
}

const LOCALE_MSG = 'the output depends on the settings of the computer: the language (it differs between en_US.UTF-8 and C.UTF-8) or the permissions new files get (umask 022 or 002). Use names that sort the same everywhere: all lowercase, no dots, dashes or spaces at the start. Before showing `ls -l` of a file the commands made, set its permissions with chmod (in setup or in the transcript).';

/**
 * Output that is true in the container but not on a learner's computer. Folders that come with the image (the home
 * folder itself, `/`, `/tmp`) show 1 link in `ls -l` on Docker's overlay file system; on a normal disk a folder always
 * has at least 2. Folders the commands create look normal.
 */
function containerArtefacts(r) {
  const p = [];
  for (const c of [...r.cmds, ...r.check]) {
    if (/^d[rwxsStT-]{9}\S* +1 /m.test(String(c.out).replace(/\r/g, ''))) {
      p.push({ level: 'error', msg: 'the output lists a folder with 1 link, which only happens in the checker\'s container (a real disk shows 2 or more). Do not show `ls -l` / `ls -la` of the home folder itself, `.` or `..` there, `/` or `/tmp`: use a folder the commands create.' });
      break;
    }
  }
  return p;
}

// ---------------------------------------------------------------- planning the checks of one item

/**
 * plan(item, kind) -> { jobs: [job], judge(results) -> [{ level, msg }] }
 * kind: 'teach' | 'mcq' | 'worked' | 'predict' | 'fill' | 'order' | 'spot'
 */
export function planItem(raw, kind) {
  // Lesson files may give code and outputs as arrays of lines; the app joins them (js/engine/content.js), so do the same.
  const lines = (v) => (Array.isArray(v) ? v.join('\n') : v);
  const item = { ...raw };
  for (const k of ['code', 'output', 'answer', 'expect', 'fix']) if (k in item) item[k] = lines(item[k]);
  if (Array.isArray(item.options)) item.options = item.options.map((o) => (typeof o === 'string' || Array.isArray(o) ? lines(o) : o));
  const setup = [].concat(item.setup || []);
  const check = [].concat(item.check || []);
  const E = (msg) => ({ level: 'error', msg });
  const W = (msg) => ({ level: 'warn', msg });
  const pre = [];
  if (item.gitSetup || item.shell) pre.push(E('the Linux course does not use "shell" or "gitSetup" (every item is a Linux item; hidden commands go in "setup")'));
  if (check.length && !['fill', 'order', 'spot'].includes(kind)) pre.push(E('"check" is only for fill, order and spot items'));
  const both = (commands, extra = {}) => LOCALES.map((locale) => ({ setup, commands, check, locale, ...extra }));
  const none = (problems) => ({ jobs: [], judge: () => problems });

  if (kind === 'teach' || kind === 'mcq' || kind === 'worked') {
    if (item.code === undefined) return none(pre);
    const steps = parseTranscript(item.code);
    if (!steps.length) return none(item.norun ? pre : [...pre, E('code has no "$ " command. Show a transcript, or add norun: true for display-only text such as the contents of a file')]);
    if (item.norun) return none([...pre, E('a transcript with "$ " commands is always checked: remove norun')]);
    const cmds = steps.map((s) => s.cmd);
    return {
      jobs: both(cmds),
      judge: ([a, b]) => {
        const p = [...pre, ...runProblems(a, 'transcript').map(E)];
        if (p.length) return p;
        steps.forEach((s, i) => {
          const want = norm(s.expect.join('\n'));
          const got = norm(a.cmds[i].out);
          if (want !== got) p.push(E(`output of "${s.cmd}" differs from real Linux.\n      shown: ${short(want)}\n      real:  ${short(got)}`));
        });
        if (!runProblems(b, '').length && a.cmds.some((c, i) => norm(c.out) !== norm(b.cmds[i].out))) p.push(E(`transcript: ${LOCALE_MSG}`));
        p.push(...containerArtefacts(a));
        return p;
      },
    };
  }

  if (kind === 'predict') {
    const steps = parseTranscript(item.code);
    if (!steps.length) return none([...pre, E('predict code needs "$ " commands')]);
    const last = steps[steps.length - 1];
    if (last.expect.some((l) => l.trim())) pre.push(E('the last command of a predict item must not show its output (that is the answer)'));
    if (!item.options && /(^ |\S {2,}\S)/m.test(String(item.answer))) pre.push(E('a typed answer must not need several spaces in a row or a space at the start (they are hard to see and type). Give "options", or use a command whose output has single spaces'));
    return {
      jobs: both(steps.map((s) => s.cmd)),
      judge: ([a, b]) => {
        const p = [...pre, ...runProblems(a, 'predict').map(E)];
        if (p.length) return p;
        steps.slice(0, -1).forEach((s, i) => {
          const want = norm(s.expect.join('\n'));
          const got = norm(a.cmds[i].out);
          if (want !== got) p.push(E(`output of "${s.cmd}" differs from real Linux.\n      shown: ${short(want)}\n      real:  ${short(got)}`));
        });
        const real = norm(a.cmds[a.cmds.length - 1].out);
        if (real === '') p.push(E(`the last command "${last.cmd}" prints nothing, so there is nothing to predict`));
        if (norm(item.answer) !== real) p.push(E(`answer differs from real Linux.\n      answer: ${short(norm(item.answer))}\n      real:   ${short(real)}`));
        for (const o of item.options || []) if (norm(o) === real) p.push(E(`the wrong option ${short(norm(o))} is what Linux really prints`));
        if (!runProblems(b, '').length && a.cmds.some((c, i) => norm(c.out) !== norm(b.cmds[i].out))) p.push(E(`predict: ${LOCALE_MSG}`));
        p.push(...containerArtefacts(a));
        return p;
      },
    };
  }

  const resultProblems = (r, label, expected, allowFail) => {
    const p = runProblems(r, label);
    if (p.length) return p.map(E);
    const out = [];
    if (!allowFail) r.cmds.forEach((c, i) => { if (c.code !== 0) out.push(E(`${label}: command ${i + 1} fails (exit status ${c.code}): ${short(norm(c.out))}`)); });
    if (expected !== undefined && norm(expected) !== combined(r.cmds)) out.push(E(`${label}: output differs from real Linux.\n      stated: ${short(norm(expected))}\n      real:   ${short(combined(r.cmds))}`));
    return out;
  };

  if (kind === 'fill') {
    const n = countBlanks(item.code);
    if (!n || !Array.isArray(item.blanks) || item.blanks.length !== n) return none(pre);
    if (item.output === undefined) pre.push(E('fill needs "output": what the completed commands print together ("" if nothing, then add "check")'));
    const primary = item.blanks.map((b) => [].concat(b)[0]);
    const cmdsFor = (toks) => toCommands(fillCode(item.code, toks));
    const jobs = both(cmdsFor(primary));
    const alts = [];
    item.blanks.forEach((acc, i) => [].concat(acc).slice(1).forEach((alt) => { const t = [...primary]; t[i] = alt; alts.push(t); }));
    alts.forEach((t) => jobs.push({ setup, commands: cmdsFor(t), check, locale: LOCALES[0] }));
    const wrong = [];
    const bank = item.bank || [];
    for (const combo of permutations(bank.length, n, 400)) {
      const toks = combo.map((i) => bank[i]);
      if (gradeFill(item, toks).correct) continue;
      const key = JSON.stringify(toks);
      if (wrong.some((w) => w.key === key)) continue;
      wrong.push({ key, toks });
      jobs.push({ setup, commands: cmdsFor(toks), check, locale: LOCALES[0] });
    }
    return {
      jobs,
      judge: (res) => {
        const [a, b] = res;
        const p = [...pre, ...resultProblems(a, 'filled commands', item.output, item.allowFail)];
        if (p.some((x) => x.level === 'error')) return p;
        if (!runProblems(b, '').length && signature(a) !== signature(b)) p.push(E(`fill: ${LOCALE_MSG}`));
        const sig = signature(a);
        alts.forEach((t, i) => { if (signature(res[2 + i]) !== sig) p.push(E(`the accepted chips ${JSON.stringify(t)} give a different result: ${short(combined(res[2 + i].cmds))}`)); });
        wrong.forEach((w, i) => {
          const r = res[2 + alts.length + i];
          if (!runProblems(r, '').length && signature(r) === sig) p.push(E(`ambiguous: the chips ${w.key} give exactly the same result. Change a distractor, accept it in "blanks", or add a "check" that tells them apart.`));
        });
        return p;
      },
    };
  }

  if (kind === 'order') {
    const lines = item.lines || [];
    if (item.output === undefined) pre.push(E('order needs "output": what the commands print together ("" if nothing, then add "check")'));
    if (!item.strict && lines.length > 6) pre.push(E('an order item with 7 lines must be strict: true'));
    const cmds = (order) => toCommands(order);
    const jobs = both(cmds(lines));
    const alts = (item.alt || []).map((a) => a.map((i) => lines[i]));
    alts.forEach((o) => jobs.push({ setup, commands: cmds(o), check, locale: LOCALES[0] }));
    const others = [];
    if (!item.strict && lines.length <= 6) {
      for (const perm of permutations(lines.length, lines.length, 720)) {
        const attempt = perm.map((i) => lines[i]);
        if (gradeOrder(item, attempt).correct) continue;
        others.push(perm);
        jobs.push({ setup, commands: cmds(attempt), check, locale: LOCALES[0] });
      }
    }
    return {
      jobs,
      judge: (res) => {
        const [a, b] = res;
        const p = [...pre, ...resultProblems(a, 'ordered commands', item.output, item.allowFail)];
        if (p.some((x) => x.level === 'error')) return p;
        if (!runProblems(b, '').length && signature(a) !== signature(b)) p.push(E(`order: ${LOCALE_MSG}`));
        const sig = signature(a);
        alts.forEach((o, i) => p.push(...resultProblems(res[2 + i], `alt order ${JSON.stringify(item.alt[i])}`, item.output, item.allowFail)));
        alts.forEach((o, i) => { if (!runProblems(res[2 + i], '').length && signature(res[2 + i]) !== sig) p.push(E(`alt order ${JSON.stringify(item.alt[i])} gives a different result`)); });
        others.forEach((perm, i) => {
          const r = res[2 + alts.length + i];
          if (!runProblems(r, '').length && signature(r) === sig) p.push(E(`ambiguous: the order ${JSON.stringify(perm)} gives exactly the same result. Add it to "alt", set strict: true if that order would teach the wrong habit, or change the lines.`));
        });
        return p;
      },
    };
  }

  if (kind === 'spot') {
    const lines = toCommands(item.code);
    if (lines.length !== String(item.code).split('\n').length) pre.push(E('spot code must not have empty lines'));
    if (!(item.bugLine >= 1 && item.bugLine <= lines.length) || typeof item.fix !== 'string') return none(pre);
    if (item.expect === undefined) pre.push(E('spot needs "expect": what the fixed commands print together ("" if nothing, then add "check")'));
    if (item.error !== undefined && item.error !== 'shell') pre.push(E('in the Linux course "error" can only be "shell" (a buggy command fails)'));
    const fixed = lines.map((l, i) => (i === item.bugLine - 1 ? item.fix.replace(/^\$ /, '') : l));
    return {
      jobs: [...both(fixed), { setup, commands: lines, check, locale: LOCALES[0] }],
      judge: ([a, b, bug]) => {
        const p = [...pre, ...resultProblems(a, 'fixed commands', item.expect, item.allowFail)];
        if (p.some((x) => x.level === 'error')) return p;
        if (!runProblems(b, '').length && signature(a) !== signature(b)) p.push(E(`spot: ${LOCALE_MSG}`));
        const bp = runProblems(bug, 'buggy commands');
        if (bp.length) return [...p, ...bp.map(E)];
        if (signature(bug) === signature(a)) p.push(E('the buggy version gives exactly the same result as the fixed one'));
        const fails = bug.cmds.some((c) => c.code !== 0);
        if (item.error === 'shell' && !fails) p.push(E('the item says error: "shell" but no buggy command fails'));
        if (!item.error && fails) p.push(W('a buggy command fails (non-zero exit status): add error: "shell" so the item says so'));
        return p;
      },
    };
  }
  return none(pre);
}

function permutations(n, k, limit) {
  const out = [];
  const used = new Array(n).fill(false);
  const cur = [];
  (function rec() {
    if (out.length >= limit) return;
    if (cur.length === k) { out.push([...cur]); return; }
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      used[i] = true; cur.push(i); rec(); cur.pop(); used[i] = false;
    }
  })();
  return out;
}

/**
 * Check many items at once. entries: [{ item, kind, where }]. Returns [{ where, level, msg }].
 */
export async function checkItems(entries, opts = {}) {
  const plans = entries.map((e) => ({ ...e, plan: planItem(e.item, e.kind) }));
  const all = plans.flatMap((p) => p.plan.jobs);
  const results = all.length ? await runJobs(all, opts) : [];
  const problems = [];
  let at = 0;
  for (const p of plans) {
    const mine = results.slice(at, at + p.plan.jobs.length);
    at += p.plan.jobs.length;
    for (const x of p.plan.judge(mine)) problems.push({ where: p.where, ...x });
  }
  return { problems, runs: all.length };
}

// ---------------------------------------------------------------- command line

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  if (!args.length) { console.error('usage: node tools/linuxrun.mjs [setup commands --] "command" "command" ...'); process.exit(1); }
  const av = linuxAvailable();
  if (!av.ok) { console.error(av.why); process.exit(2); }
  const cut = args.indexOf('--');
  const setup = cut >= 0 ? args.slice(0, cut) : [];
  const commands = cut >= 0 ? args.slice(cut + 1) : args;
  const [a, b] = await runJobs(LOCALES.map((locale) => ({ setup, commands, locale })));
  const bad = runProblems(a, 'run');
  if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
  a.cmds.forEach((r, i) => {
    console.log(`$ ${commands[i]}`);
    const o = String(r.out).replace(/\r/g, '').replace(/\s+$/, '');
    if (o) console.log(o);
    if (r.code) console.log(`(exit status ${r.code})`);
  });
  if (!runProblems(b, '').length && a.cmds.some((c, i) => norm(c.out) !== norm(b.cmds[i].out))) console.log(`\nWARNING: ${LOCALE_MSG}`);
  if (existsSync(CACHE_DIR)) { /* results are cached in tools/.linux-cache */ }
}
