#!/usr/bin/env node
/**
 * Project verifier (docs/PROJECTS_BRIEF.md). For every content/projects/<courseId>.js it checks the format and the
 * text rules, then runs every step's reference program with the same runners the content verifier uses (CPython
 * through tools/pyrun.py, Node through tools/jsrun.mjs, the TypeScript compiler and React through tools/tsrun.mjs,
 * SQLite through tools/sqlrun.mjs) and grades it with the app's own grader (js/features/projects-core.js, which wraps
 * gradeWriteRun from js/engine/grade.js):
 *   - the reference of a step passes its own checks,
 *   - the reference of the step before (or the project starter) FAILS them, so every step asks for something new.
 *
 *   node tools/verify-projects.mjs                  every project
 *   node tools/verify-projects.mjs --course python  one project
 *   node tools/verify-projects.mjs --strict         warnings fail the run too
 *
 * Guided projects (`guided: true`, courses without a runner in the browser: docs/PROJECTS_BRIEF.md, "Guided
 * projects") are checked differently: every step's `program` must compile and run without an error on the real
 * compiler (tools/native-run.mjs), on real Linux in Docker (tools/linuxrun.mjs) or with the real git
 * (tools/gitrun.mjs), and every item of a step is checked exactly as tools/verify-content.mjs checks that item kind in
 * a lesson of the course (its item checks are imported from there).
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { COURSES } from '../content/index.js';
import { PROJECTS } from '../content/projects/index.js';
import { normalizeCourse, fillCode } from '../js/engine/content.js';
import { sameResult, sourceProblems, normOut } from '../js/engine/grade.js';
import { normalizeProject, previousReference, gradeStep, newLines, BROWSER_COURSES, RUN_LANGS, GUIDED_COURSES } from '../js/features/projects-core.js';
import { answerForms } from '../js/ai.js';
import { runJs } from './jsrun.mjs';
import { runTs, runReact } from './tsrun.mjs';
import { runSql } from './sqlrun.mjs';
import { runNativeBatch, NATIVE_LANGS } from './native-run.mjs';
import { checkItems as checkLinuxItems, linuxAvailable, runJobs as runLinuxJobs, toCommands as linuxCommands, combined as linuxCombined, norm as linuxNorm } from './linuxrun.mjs';
import { checkShellItem, gitAvailable, runCommands as runGitCommands, toCommands as gitCommands, norm as gitNorm } from './gitrun.mjs';
import { verifyItem, problems as itemProblems, jobs as itemJobs, LANG_NAME } from './verify-content.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : null; };
const ONLY = opt('course');
const STRICT = argv.includes('--strict');

const problems = [];
const webNotRun = []; // web steps: rules and selector checks are verified here, the page itself only in a browser
const error = (where, msg) => problems.push({ level: 'error', where, msg });
const warn = (where, msg) => problems.push({ level: 'warn', where, msg });

// ---------------------------------------------------------------- text rules (as in tools/verify-content.mjs)

const LIMITS = { projectTitle: 40, premise: 240, title: 52, goal: 120, prompt: 700, hint: 230, msg: 160 };
const CURLY = /[‘’“”]/;
const CONTRACTION = /\b(\w+n't|it's|that's|there's|what's|let's|here's|he's|she's|who's|\w+'re|\w+'ve|\w+'ll|I'm|I'd|you'd|we'd|they'd)\b/i;

function checkText(where, name, value, max, required = true) {
  if (value === undefined || value === null || value === '') { if (required) error(where, `missing "${name}"`); return; }
  if (typeof value !== 'string') { error(where, `"${name}" must be a string`); return; }
  if (value.length > max) warn(where, `"${name}" is ${value.length} characters (limit ${max})`);
  if ((value.match(/`/g) || []).length % 2) error(where, `"${name}" has an unmatched backtick`);
  const prose = value.split('`').filter((part, i) => i % 2 === 0).join(' ');
  if ((prose.match(/\*\*/g) || []).length % 2) error(where, `"${name}" has an unmatched **`);
  value.split('`').forEach((part, i) => { if (i % 2 && CURLY.test(part)) error(where, `"${name}" has curly quotes inside inline code`); });
  if (/—/.test(value)) warn(where, `"${name}" contains an em dash; use a comma, colon or full stop`);
  if (/\s{2,}$|^\s/.test(value)) warn(where, `"${name}" starts or ends with spaces`);
  const m = prose.match(CONTRACTION);
  if (m) warn(where, `"${name}" uses the contraction "${m[0]}"; write it out in full`);
}

const MAX_PROGRAM_LINES = 240;
function checkCode(where, name, code) {
  if (typeof code !== 'string') { error(where, `"${name}" must be a string or an array of lines`); return false; }
  const lines = code.split('\n');
  if (lines.length > MAX_PROGRAM_LINES) warn(where, `"${name}" has ${lines.length} lines (keep a project to ${MAX_PROGRAM_LINES} or fewer)`);
  lines.forEach((l, i) => {
    if (l.length > 64) error(where, `"${name}" line ${i + 1} is ${l.length} characters wide (max 64)`);
    else if (l.length > 56) warn(where, `"${name}" line ${i + 1} is ${l.length} characters wide (aim for 56 or fewer)`);
    if (/\t/.test(l)) error(where, `"${name}" line ${i + 1} contains a tab; indent with spaces`);
    if (/\s+$/.test(l)) warn(where, `"${name}" line ${i + 1} has trailing spaces`);
  });
  if (CURLY.test(code)) error(where, `"${name}" contains curly quotes`);
  if (/Math\.random\s*\(/.test(code)) error(where, `"${name}" uses Math.random(); projects must be deterministic`);
  if (/\binput\s*\(/.test(code) && /^\s*(\w+\s*=\s*)?input\(/m.test(code)) error(where, `"${name}" uses input(); projects run without typing`);
  return true;
}

const squash = (s) => String(s).replace(/\s+/g, '').toLowerCase();

// ---------------------------------------------------------------- run jobs

const jobs = [];
const exec = (lang, code, opts, cb) => jobs.push({ lang, code, opts: opts || {}, cb });

let pythonVersion = '';
function runPythonBatch(list) {
  if (!list.length) return [];
  const dir = mkdtempSync(path.join(os.tmpdir(), 'lab-projects-'));
  const jobsFile = path.join(dir, 'jobs.json');
  const resFile = path.join(dir, 'results.json');
  writeFileSync(jobsFile, JSON.stringify(list.map((j, i) => ({ id: i, code: j.code, trace: null, checks: j.opts.checks || [] }))));
  let done = null;
  for (const cmd of ['py', 'python3', 'python']) {
    const r = spawnSync(cmd, ['-X', 'utf8', path.join(ROOT, 'tools', 'pyrun.py'), jobsFile, resFile], { encoding: 'utf8' });
    done = r;
    if (!r.error && r.status === 0) break;
  }
  if (!done || done.error || done.status !== 0) {
    console.error('Could not run Python for verification:', (done && (done.error ? done.error.message : done.stderr)) || 'unknown error');
    process.exit(2);
  }
  const data = JSON.parse(readFileSync(resFile, 'utf8'));
  rmSync(dir, { recursive: true, force: true });
  pythonVersion = data.python;
  return data.results;
}

/** The runners report errors as { err: 'TypeName', msg }; the grader expects the browser's { err: { name, message } }. */
const asRun = (r) => ({ ...r, err: r.err ? { name: r.err, message: r.msg, text: `${r.err}: ${r.msg}` } : null });

// ---------------------------------------------------------------- checks

async function loadCourse(meta) {
  const dir = path.join(ROOT, 'content', meta.id);
  const indexSrc = readFileSync(path.join(dir, 'index.js'), 'utf8');
  const files = [...indexSrc.matchAll(/import\s+u\d+\s+from\s+["']\.\/([^"']+)["']/g)].map((m) => m[1]);
  const raw = { units: [] };
  for (const file of files) raw.units.push((await import(pathToFileURL(path.join(dir, file)).href)).default);
  if (meta.lang === 'sql') raw.db = (await import(pathToFileURL(path.join(dir, 'db.js')).href)).DB_SQL;
  return normalizeCourse(meta, raw);
}

function checkRules(where, step, lang) {
  for (const rule of [...(step.mustUse || []), ...(step.mustNotUse || [])]) {
    if (!rule || !rule.re || !rule.msg) { error(where, 'mustUse / mustNotUse entries need "re" and "msg"'); continue; }
    try { new RegExp(rule.re, rule.flags || ''); } catch (e) { error(where, `bad regular expression ${rule.re}: ${e.message}`); }
    checkText(where, 'rule msg', rule.msg, LIMITS.msg);
  }
  for (const rule of step.shows || []) {
    if (typeof rule === 'string') { if (!rule.trim()) error(where, '"shows" has an empty line'); continue; }
    if (!rule || !rule.re || !rule.msg) { error(where, '"shows" entries are a line of text or { re, msg }'); continue; }
    try { new RegExp(rule.re, rule.flags || 'm'); } catch (e) { error(where, `bad regular expression ${rule.re}: ${e.message}`); }
    checkText(where, 'shows msg', rule.msg, LIMITS.msg);
  }
  // Web steps use selector checks ({ sel, msg, count?, attr?, style? }, as in CONTENT_GUIDE section 7), not calls.
  if (lang === 'web') { (step.checks || []).forEach((c, i) => { if (!c || typeof c.sel !== 'string' || !c.msg) error(where, `check ${i + 1} of a web step needs "sel" and "msg"`); }); return; }
  (step.checks || []).forEach((c, i) => { if (!c || typeof c.call !== 'string' || typeof c.equals !== 'string') error(where, `check ${i + 1} needs "call" and "equals" (both strings)`); });
}

/** New lines of a step's reference (not in the previous reference); a hint must not hold them. */
function hintsHideAnswer(where, step, prev) {
  const before = new Set(prev.split('\n').map(squash));
  const fresh = step.reference.split('\n').map(squash).filter((l) => l.length >= 10 && !before.has(l));
  (step.hints || []).forEach((h, k) => {
    const s = squash(h);
    const hit = fresh.find((l) => s.includes(l));
    if (hit) error(where, `hint ${k + 1} holds a line of the reference solution (${JSON.stringify(hit.slice(0, 50))})`);
  });
}

function verifyStep(course, project, step, where) {
  checkText(where, 'title', step.title, LIMITS.title);
  checkText(where, 'goal', step.goal, LIMITS.goal);
  checkText(where, 'prompt', step.prompt, LIMITS.prompt);
  if (!Array.isArray(step.hints) || step.hints.length !== 2) error(where, 'a step needs exactly 2 hints (general, then more specific)');
  (step.hints || []).forEach((h, i) => checkText(where, `hint ${i + 1}`, h, LIMITS.hint));
  if (!checkCode(where, 'reference', step.reference)) return;
  if (!step.reference.trim()) { error(where, '"reference" is empty'); return; }
  checkRules(where, step, course.lang);
  const prev = previousReference(project, step.index);
  hintsHideAnswer(where, step, prev);
  try {
    const own = sourceProblems(step, step.reference);
    if (own.length) error(where, `the reference breaks its own mustUse / mustNotUse rules: ${own.join(' | ')}`);
  } catch { /* bad pattern already reported */ }
  // "Builds on the previous step": most lines of the previous reference should still be there.
  if (step.index > 0) {
    const now = new Set(step.reference.split('\n').map(squash).filter(Boolean));
    const old = prev.split('\n').map(squash).filter((l) => l.length > 3);
    const kept = old.filter((l) => now.has(l)).length;
    if (old.length && kept / old.length < 0.4) warn(where, `the reference keeps only ${kept} of ${old.length} lines of the previous step; a step should build on the program the learner already has`);
  }
  const lang = course.lang;
  if (lang === 'web') { webNotRun.push(where); return; }
  if (lang === 'sql') {
    let want = null;
    exec('sql', step.reference, { seed: course.db, verify: step.verify }, (r) => {
      if (r.err) { error(where, `reference fails: ${r.msg}`); return; }
      if (!r.result || !r.result.values.length) warn(where, 'reference returns no rows');
      want = r.result;
    });
    exec('sql', prev.trim() ? prev : 'SELECT 1 WHERE 0;', { seed: course.db, verify: step.verify }, (r) => {
      if (!r.err && want && sameResult(r.result, want, !!step.ordered)) error(where, 'the previous step\'s reference already gives this step\'s result');
    });
    return;
  }
  if (!RUN_LANGS.includes(lang)) { error(where, `projects cannot run ${lang} in the browser`); return; }
  if (step.expectOutput === undefined && !(step.checks || []).length && !(step.shows || []).length) {
    error(where, 'a step needs "shows", "checks" and/or "expectOutput" (behaviour to check)');
    return;
  }
  const calls = (step.checks || []).map((c) => c.call);
  const opts = { checks: calls, actions: step.actions, show: step.show };
  exec(lang, step.reference, opts, (r) => {
    for (const m of r.mismatches || []) error(where, `console.log output would differ from Node. App: ${JSON.stringify(m.mine)}  Node: ${JSON.stringify(m.node)}`);
    const g = gradeStep(step, step.reference, asRun(r), lang, project);
    if (!g.passed) error(where, `the reference does not pass its own checks: ${JSON.stringify(g.failures)}${r.err ? ` (${r.err}: ${r.msg})` : ''}`);
  });
  exec(lang, prev, { ...opts, wrong: true }, (r) => {
    const g = gradeStep(step, prev, asRun(r), lang, project);
    if (g.passed) error(where, `the ${step.index ? 'previous step\'s reference' : 'project starter'} already passes this step, so the step asks for nothing new`);
  });
}

// ---------------------------------------------------------------- guided steps (courses without a browser runner)

const GUIDED_LIMITS = { prompt: 400, minItems: 2, maxItems: 4 };
const GUIDED_KINDS = ['fill', 'predict', 'spot', 'order', 'mcq'];
const linuxPrograms = []; // { where, commands, output }
const linuxEntries = [];  // { item, kind, where } for tools/linuxrun.mjs checkItems
const gitPrograms = [];   // { where, commands }
const gitItems = [];      // { where, item }

/** Text of an item that the learner reads (for the contraction check, which the lesson checker does not make). */
function itemTexts(it) {
  const out = [['prompt', it.prompt], ['explain', it.explain], ...(it.hints || []).map((x, i) => [`hint ${i + 1}`, x])];
  for (const [i, o] of (it.options || []).entries()) {
    if (o && typeof o === 'object') { if (!it.mono) out.push([`option ${i + 1}`, o.t]); out.push([`option ${i + 1} why`, o.why]); }
  }
  return out.filter(([, v]) => typeof v === 'string');
}

/** Names (identifiers of 3 or more characters) in some code. */
const namesIn = (text) => new Set(String(text).match(/[A-Za-z_][A-Za-z0-9_]{2,}/g) || []);
const itemText = (it) => [it.code, it.prompt, ...(it.lines || []), ...(it.distractors || []), it.fix, ...(it.options || []).map((o) => (o && typeof o === 'object' ? o.t : o))].filter(Boolean).join('\n');

function verifyGuidedStep(course, project, step, where) {
  checkText(where, 'title', step.title, LIMITS.title);
  checkText(where, 'goal', step.goal, LIMITS.goal);
  checkText(where, 'prompt', step.prompt, GUIDED_LIMITS.prompt);
  for (const k of ['shows', 'checks', 'expectOutput', 'mustUse', 'mustNotUse']) {
    if (step[k] !== undefined) error(where, `"${k}" is for steps the learner writes; a guided step has "program" and "items"`);
  }
  if (step.hints !== undefined) error(where, 'a guided step has no step hints: give its fill and order items their own two hints');
  if (step.program === undefined || !String(step.program).trim()) { error(where, 'a guided step needs "program": the whole program after this step, as an array of lines'); return; }
  if (!checkCode(where, 'program', step.program)) return;
  const lang = course.lang;
  const prev = previousReference(project, step.index);
  const fresh = newLines(prev, step.program);
  if (!fresh.length) error(where, 'the program has no new line compared with the step before; a step adds something');
  if (step.index > 0) {
    const now = new Set(step.program.split('\n').map(squash).filter(Boolean));
    const old = prev.split('\n').map(squash).filter((l) => l.length > 3);
    const kept = old.filter((l) => now.has(l)).length;
    if (old.length && kept / old.length < 0.4) warn(where, `the program keeps only ${kept} of ${old.length} lines of the previous step; a step should build on the program the learner already has`);
  }

  // The program itself runs.
  const output = step.output === undefined ? undefined : (Array.isArray(step.output) ? step.output.join('\n') : String(step.output));
  if (NATIVE_LANGS.includes(lang)) {
    if (output === undefined) error(where, `a guided ${course.id} step needs "output": what the program prints (copy it from the error message below once it runs)`);
    exec(lang, step.program, { where }, (r) => {
      if (r.err) { error(where, `the program ${r.err === 'CompileError' ? 'does not compile' : 'stops with an error'}: ${r.err}${r.msg ? `: ${r.msg}` : ''}`); return; }
      if (output !== undefined && normOut(r.out) !== normOut(output)) error(where, `"output" differs from the real run\n      stated: ${JSON.stringify(normOut(output))}\n      actual: ${JSON.stringify(normOut(r.out))}`);
    });
  } else if (course.id === 'linux') {
    if (output === undefined) error(where, 'a guided linux step needs "output": what the commands print together');
    linuxPrograms.push({ where, commands: linuxCommands(step.program), output });
  } else if (course.id === 'git') {
    if (output !== undefined) error(where, 'a guided git step has no "output" (git prints hashes and dates); the program is checked by running it');
    gitPrograms.push({ where, commands: gitCommands(step.program) });
  } else error(where, `guided projects cannot check ${course.id} yet`);

  // The items: 2 to 4 normal items about the new code, checked like lesson items of the course.
  const items = step.items || [];
  if (items.length < GUIDED_LIMITS.minItems || items.length > GUIDED_LIMITS.maxItems) error(where, `a guided step needs ${GUIDED_LIMITS.minItems} to ${GUIDED_LIMITS.maxItems} items (has ${items.length})`);
  if (items.filter((it) => it.kind === 'mcq').length > 1) error(where, 'a guided step has at most one mcq item');
  const freshText = fresh.map((i) => step.program.split('\n')[i]).join('\n');
  const before = namesIn(prev);
  const newNames = [...namesIn(freshText)].filter((n) => !before.has(n));
  const programLines = new Set(step.program.split('\n').map(squash).filter((l) => l.length >= 6));
  let about = false;
  items.forEach((it, k) => {
    const w = `${where} item ${k + 1} (${it.kind})`;
    if (!GUIDED_KINDS.includes(it.kind)) { error(w, `items of a guided step are ${GUIDED_KINDS.join(', ')} (this is ${it.kind})`); return; }
    verifyItem(course, it, w, false);
    for (const [name, value] of itemTexts(it)) {
      const m = value.split('`').filter((part, i) => i % 2 === 0).join(' ').match(CONTRACTION);
      if (m) warn(w, `"${name}" uses the contraction "${m[0]}"; write it out in full`);
    }
    // Hints never give the answer (the same guard as for lesson hints in tools/verify-content.mjs).
    if (it.kind !== 'mcq') {
      const forms = answerForms(it);
      (it.hints || []).forEach((h, i) => {
        const hits = forms.filter((f) => squash(h).includes(squash(f)));
        if (forms.length && hits.length === forms.length) error(w, `hint ${i + 1} holds the answer`);
      });
    }
    // The program is on the screen next to the items: an answer that is a copy of it teaches nothing.
    if (it.kind === 'fill' && Array.isArray(it.blanks) && it.blanks.length) {
      const filled = fillCode(it.code, it.blanks.map((b) => b[0])).split('\n');
      const withBlank = String(it.code).split('\n').map((l, i) => (l.includes('___') ? squash(filled[i]) : null)).filter(Boolean);
      if (withBlank.length && withBlank.every((l) => programLines.has(l))) warn(w, 'every completed line is a line of the program shown above, so the answer can be copied. Change a value or a name in the item');
    }
    if (it.kind === 'order' && (it.lines || []).length && it.lines.every((l) => programLines.has(squash(l)))) warn(w, 'every line is a line of the program shown above, so the order can be copied. Change a value or a name in the item');
    const mine = namesIn(itemText(it));
    if (!newNames.length || newNames.some((n) => mine.has(n))) about = true;
    if (course.id === 'linux') linuxEntries.push({ item: it, kind: it.kind, where: w });
    if (course.id === 'git' && it.shell) {
      if (!it.norun) error(w, 'shell items must set "norun: true" (the app cannot run Git)');
      gitItems.push({ where: w, item: it });
    }
  });
  if (items.length && !about) warn(where, `no item uses a name that this step adds to the program (${newNames.slice(0, 6).join(', ')}); items should be about the new code`);
}

function verifyProject(file, raw, course) {
  const where = `projects/${file}`;
  if (!raw || typeof raw !== 'object') { error(where, 'the file needs a default export (the project object)'); return; }
  if (raw.course !== course.id) error(where, `"course" is ${JSON.stringify(raw.course)}; the file name says ${course.id}`);
  if (raw.guided) {
    if (!GUIDED_COURSES[course.id]) error(where, `${course.id} runs in the browser: write a normal project (no "guided")`);
    else if (GUIDED_COURSES[course.id] !== course.lang) error(where, `GUIDED_COURSES in js/features/projects-core.js says ${GUIDED_COURSES[course.id]} for ${course.id}, but the course language is ${course.lang}`);
  } else if (GUIDED_COURSES[course.id]) error(where, `${course.id} has no runner in the browser: its project must be guided (guided: true)`);
  else if (!BROWSER_COURSES.includes(course.id)) error(where, `${course.id} has no browser runtime, so it gets no project`);
  checkText(where, 'title', raw.title, LIMITS.projectTitle);
  checkText(where, 'premise', raw.premise, LIMITS.premise);
  if (raw.starter !== undefined && typeof raw.starter !== 'string' && !Array.isArray(raw.starter)) error(where, '"starter" must be a string or an array of lines');
  if (!Array.isArray(raw.steps) || !raw.steps.length) { error(where, 'project needs "steps"'); return; }
  const project = normalizeProject(raw);
  if (project.starter) checkCode(where, 'starter', project.starter);
  if (project.guided) raw.steps.forEach((s, i) => { if (s && s.reference !== undefined) error(`${where} ${s.id || `step ${i + 1}`}`, 'a guided step has "program", not "reference"'); });
  const unitIds = course.units.map((u) => u.id);
  const seen = new Set();
  let lastUnit = -1;
  for (const step of project.steps) {
    const w = `${where} ${step.id || `step ${step.index + 1}`}`;
    if (!/^[a-z]+(-[a-z0-9]+)+$/.test(step.id || '')) error(w, 'step id must look like "py-p1"');
    if (seen.has(step.id)) error(w, 'step id is used twice');
    seen.add(step.id);
    const ui = unitIds.indexOf(step.unitId);
    if (ui < 0) error(w, `unitId ${JSON.stringify(step.unitId)} is not a unit of ${course.id}`);
    else if (ui <= lastUnit) error(w, 'steps must follow the order of the units, one step per unit');
    lastUnit = Math.max(lastUnit, ui);
    if (project.guided) verifyGuidedStep(course, project, step, w);
    else verifyStep(course, project, step, w);
  }
  const missing = unitIds.filter((id) => !project.steps.some((s) => s.unitId === id));
  if (missing.length) warn(where, `no step for ${missing.join(', ')} (one step per unit)`);
  return project;
}

// ---------------------------------------------------------------- main

const files = readdirSync(path.join(ROOT, 'content', 'projects')).filter((f) => f.endsWith('.js') && f !== 'index.js').sort();
const stats = [];
for (const file of files) {
  const id = file.replace(/\.js$/, '');
  if (ONLY && id !== ONLY) continue;
  if (!PROJECTS[id]) error(`projects/${file}`, 'not listed in content/projects/index.js');
  const meta = COURSES.find((c) => c.id === id);
  if (!meta) { error(`projects/${file}`, `no course with the id ${id}`); continue; }
  let raw;
  let course;
  try { raw = (await import(pathToFileURL(path.join(ROOT, 'content', 'projects', file)).href)).default; } catch (e) { error(`projects/${file}`, `could not load: ${e.message}`); continue; }
  try { course = await loadCourse(meta); } catch (e) { error(`projects/${file}`, `could not load the course: ${e.message}`); continue; }
  const p = verifyProject(file, raw, course);
  if (p) stats.push({ id, steps: p.steps.length, lines: p.steps.length ? p.steps[p.steps.length - 1].reference.split('\n').length : 0 });
}
for (const id of Object.keys(PROJECTS)) if (!files.includes(`${id}.js`)) error('projects/index.js', `lists ${id}, but content/projects/${id}.js does not exist`);

// Item checks of guided steps (tools/verify-content.mjs) queue their runs in its own list; run them here too.
for (const j of itemJobs) jobs.push({ ...j, opts: { ...(j.opts || {}), seed: j.seed }, item: true });
const pyJobs = jobs.filter((j) => j.lang === 'python');
const pyResults = runPythonBatch(pyJobs);
pyJobs.forEach((j, i) => { j.result = pyResults[i]; });
for (const j of jobs) {
  if (j.lang === 'javascript') j.result = runJs(j.code, { checks: j.opts.checks || [] });
  else if (j.lang === 'typescript') j.result = runTs(j.code, { checks: j.opts.checks || [] });
  else if (j.lang === 'react') j.result = await runReact(j.code, { actions: j.opts.actions || [], show: j.opts.show || null });
  else if (j.lang === 'sql') j.result = runSql(j.opts.seed || '', j.code, { verify: j.opts.verify });
}
// Native languages: the real compilers (tools/native-run.mjs, cached). A missing compiler is an error that names the
// tool, never a silent skip.
const nativeJobs = jobs.filter((j) => NATIVE_LANGS.includes(j.lang));
const missingTool = new Set();
if (nativeJobs.length) {
  await runNativeBatch(nativeJobs);
  for (const j of nativeJobs) {
    if (j.result && j.result.err === 'ToolMissing') {
      if (!missingTool.has(j.lang)) error('setup', `the ${LANG_NAME[j.lang] || j.lang} compiler is not installed, so the ${j.lang} project cannot be checked: ${j.result.msg}`);
      missingTool.add(j.lang);
      continue;
    }
    if (j.result && j.result.warning && !j.opts.wrong) warn(j.opts.where || `${j.lang} snippet "${j.code.split('\n')[0].slice(0, 60)}"`, `${LANG_NAME[j.lang]} compiler warning: ${j.result.warning}`);
  }
}
for (const j of jobs) if (!(j.result && j.result.err === 'ToolMissing')) j.cb(j.result);

// Linux: real Ubuntu in Docker. Programs must run every command without an error and print "output".
let linuxRuns = 0;
if (linuxPrograms.length || linuxEntries.length) {
  const av = linuxAvailable();
  if (!av.ok) error('setup', `the linux project cannot be checked: ${av.why}`);
  else {
    const progResults = await runLinuxJobs(linuxPrograms.map((p) => ({ commands: p.commands })));
    linuxPrograms.forEach((p, i) => {
      const r = progResults[i];
      linuxRuns++;
      if (r.spawnError || r.timedOut || !r.finished) { error(p.where, `the program did not finish on Linux${r.spawnError ? ` (${r.spawnError})` : r.timedOut ? ' (timed out)' : ''}`); return; }
      r.cmds.forEach((c, k) => { if (c.code !== 0) error(p.where, `program command ${k + 1} fails (exit status ${c.code}): ${p.commands[k]}`); });
      if (p.output !== undefined && linuxNorm(p.output) !== linuxCombined(r.cmds)) error(p.where, `"output" differs from real Linux\n      stated: ${JSON.stringify(linuxNorm(p.output))}\n      real:   ${JSON.stringify(linuxCombined(r.cmds))}`);
    });
    const res = await checkLinuxItems(linuxEntries);
    linuxRuns += res.runs;
    for (const p of res.problems) (p.level === 'error' ? error : warn)(p.where, p.msg);
  }
}

// Git: the real git in a fresh folder. Programs must run every command without an error.
let gitRuns = 0;
if (gitPrograms.length || gitItems.length) {
  if (!gitAvailable()) error('setup', 'the git project cannot be checked: git or bash is not installed (install Git for Windows, which includes bash)');
  else {
    for (const p of gitPrograms) {
      gitRuns++;
      try {
        runGitCommands(p.commands).forEach((r, k) => { if (r.code !== 0) error(p.where, `program command ${k + 1} fails: ${r.cmd} -> ${gitNorm(r.out).slice(0, 160)}`); });
      } catch (e) { error(p.where, e.message); }
    }
    for (const { where, item } of gitItems) { gitRuns++; for (const msg of checkShellItem(item)) error(where, msg); }
  }
}

for (const p of itemProblems) problems.push(p);

const errors = problems.filter((p) => p.level === 'error');
const warnings = problems.filter((p) => p.level === 'warn');
console.log('Adaptive Programming Lab project check');
for (const s of stats) console.log(`  ${s.id.padEnd(11)} ${String(s.steps).padStart(2)} steps, final program ${s.lines} lines`);
const extraRuns = [nativeJobs.length ? `real compilers (${[...new Set(nativeJobs.map((j) => LANG_NAME[j.lang]))].join(', ')}): ${nativeJobs.length} runs` : '', linuxRuns ? `real Linux: ${linuxRuns} runs` : '', gitRuns ? `real git: ${gitRuns} checks` : ''].filter(Boolean);
console.log(`  ${jobs.length} code runs${pythonVersion ? ` (Python ${pythonVersion}, Node ${process.versions.node})` : ` (Node ${process.versions.node})`}${extraRuns.length ? `, ${extraRuns.join(', ')}` : ''}`);
if (webNotRun.length) console.log(`  note: ${webNotRun.length} web step(s) were checked for format only; run them in the app or headless Chrome`);
for (const p of problems) console.log(`\n${p.level === 'error' ? 'ERROR' : 'warn '}  ${p.where}\n      ${p.msg}`);
console.log(`\n${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(errors.length || (STRICT && warnings.length) ? 1 : 0);
