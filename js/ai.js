/**
 * Nova's in-lesson AI help (Claude), written on the HaiEduTech server (Edge Function "codelab-ai"), with the same
 * Anthropic account as the rest of haiedutech.com. No API key is ever in the browser. On for signed-in learners;
 * a learner can switch it off in Settings. In a research study only when the study link turned it on.
 *
 * The help policy (js/engine/help-policy.js) still decides WHICH kind of help is given; the AI only writes
 * the content for the chosen kind, so the randomised design of the research is unchanged. The prompts live on the
 * server; this file sends only the task, the learner's attempt and similar data (never the answer key). Every
 * response is checked here before it is shown:
 *   - it must not contain the answer to the learner's task (leak guard; on a leak the written help is used),
 *   - an AI worked example is run in the real language runtime and its real output is shown; if the code
 *     does not run, the written worked example is used instead.
 * Whatever goes wrong (signed out, offline, daily limit, refusal, timeout), the learner gets the written help.
 */
import { RESEARCH_DB } from './config.js';
import { fillCode } from './engine/content.js';
import { normOut } from './engine/grade.js';
import { account, accessToken } from './account.js';

// Before December 2026 a teacher could paste their own Claude API key here. It is not used any more: remove it.
try { localStorage.removeItem('hcl.ai.key'); } catch { /* storage blocked */ }

// ---------------------------------------------------------------- availability

/** Is AI help in use for this learner right now? Needs a signed-in account. In a study only when the study link turned it on. */
export function aiActive(state) {
  if (!state || !account()) return false;
  if (state.study) return !!state.study.ai;
  return !(state.settings.ai && state.settings.ai.off);
}
/** The model is chosen by the server; kept so callers need no change. */
export const aiModel = () => null;

// ---------------------------------------------------------------- server

const TIMEOUT = 60000;
let transport = null;
/** For tests: replace the server call with a fake ({ task, ...payload }) => { data, model, usage }. */
export function setTransport(fn) { transport = fn; }

const fail = (message, code) => Object.assign(new Error(message), { code });

/** One request to the codelab-ai function. Returns { data, model, usage } or throws (code = the server's error code). */
async function ask(task, payload = {}) {
  if (transport) return transport({ task, ...payload });
  const tk = await accessToken();
  if (!tk) throw fail('Sign in to get AI help.', 'signin');
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), TIMEOUT);
  let res;
  try {
    res = await fetch(`${RESEARCH_DB.url}/functions/v1/codelab-ai`, {
      method: 'POST', signal: ac.signal,
      headers: { Authorization: `Bearer ${tk}`, apikey: RESEARCH_DB.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ task, ...payload }),
    });
  } catch {
    throw fail('Could not reach the server.', 'network');
  } finally { clearTimeout(timer); }
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j || j.data === undefined) throw fail(AI_ERRORS[j && j.error] || 'The AI help is not available just now.', (j && j.error) || String(res.status));
  return { data: j.data, model: j.model || 'claude', usage: j.usage || {} };
}

const AI_ERRORS = {
  signin: 'Sign in again to get AI help.',
  limit: 'You have used all AI help for today. The written help still works.',
  busy: 'The AI help is very busy today. The written help still works.',
  not_configured: 'The AI help is not available right now.',
  refusal: 'The model declined this request.',
  max_tokens: 'The answer was cut off.',
  format: 'The answer was not in the expected format.',
};

// ---------------------------------------------------------------- prompts

const LANG_NAME = { python: 'Python', javascript: 'JavaScript', typescript: 'TypeScript', react: 'React (JavaScript)', sql: 'SQL (SQLite)', web: 'HTML and CSS', java: 'Java', c: 'C', csharp: 'C#', swift: 'Swift', go: 'Go', rust: 'Rust', kotlin: 'Kotlin', shell: 'the Linux command line (bash)' };

/** What the learner is working on, as text for the model. The answer key is never sent. */
export function taskContext({ lesson, item, attempt, feedback, previous }) {
  const lines = [
    `Language: ${LANG_NAME[item.lang] || item.lang}`,
    `Lesson: ${lesson.title} (concept: ${lesson.concept})`,
    `Task type: ${item.kind}`,
    `Task: ${item.prompt || ''}`,
  ];
  if (item.kind === 'fill') lines.push(`Code with gaps (___):\n${item.code}`, `Pieces offered: ${item.bank.join(' | ')}`);
  else if (item.kind === 'order') lines.push(`Lines to put in order:\n${[...item.lines, ...(item.distractors || [])].join('\n')}`);
  else if (item.kind === 'write' && item.starter) lines.push(`Starter code:\n${item.starter}`);
  else if (item.code) lines.push(`Code:\n${item.code}`);
  if (attempt) lines.push(`The learner's latest attempt:\n${attempt}`);
  if (feedback) lines.push(`What went wrong: ${feedback}`);
  if (previous && previous.length) lines.push(`Help already given (do not repeat it, go one small step further):\n- ${previous.join('\n- ')}`);
  return lines.join('\n\n');
}

// ---------------------------------------------------------------- guards

const squash = (s) => String(s || '').replace(/\s+/g, '').toLowerCase();

/** The answer to an item in forms that must not appear in AI help. */
export function answerForms(item) {
  const forms = [];
  if (item.kind === 'write' && item.solution) {
    for (const line of String(item.solution).split('\n')) if (squash(line).length >= 10 && !(item.starter || '').includes(line.trim())) forms.push(line);
  }
  if (item.kind === 'fill') {
    const filled = fillCode(item.code, item.blanks.map((b) => b[0])).split('\n');
    const original = item.code.split('\n');
    filled.forEach((l, i) => { if (l !== original[i] && squash(l).length >= 6) forms.push(l); });
  }
  if (item.kind === 'order') forms.push(item.lines.join('\n'));
  if (item.kind === 'spot' && item.fix) forms.push(item.fix);
  if (item.kind === 'predict' && item.answer && squash(item.answer).length >= 4) forms.push(item.answer);
  return forms.filter((f) => squash(f).length >= 4);
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Smaller pieces of the answer that AI help must not name either (stricter than answerForms, which the content
 * checker also uses): each fill-in value that the task does not already show, all but one line of an order task in
 * order, and shorter lines of a written solution.
 */
function answerPieces(item) {
  const pieces = { tokens: [], squashed: [] };
  if (item.kind === 'fill') {
    const visible = `${item.code}\n${item.prompt || ''}`;
    for (const accepted of item.blanks) {
      for (const v of [].concat(accepted)) {
        const val = String(v).trim();
        if (!val) continue;
        const wordy = /^[a-z]+$/.test(val);
        // A plain lowercase word that the task itself shows (or a very short one) is too common to block.
        if (wordy && (val.length < 3 || new RegExp(`\\b${escapeRe(val)}\\b`).test(visible))) continue;
        pieces.tokens.push(val);
      }
    }
  }
  if (item.kind === 'order' && item.lines.length >= 3) {
    pieces.squashed.push(item.lines.slice(0, -1).join('\n'), item.lines.slice(1).join('\n'));
  }
  if (item.kind === 'write' && item.solution) {
    for (const line of String(item.solution).split('\n')) {
      const n = squash(line).length;
      if (n >= 6 && n < 10 && !(item.starter || '').includes(line.trim())) pieces.squashed.push(line);
    }
  }
  return pieces;
}

/** True when the text contains the task's answer. */
export function leaksAnswer(text, item) {
  const t = squash(text);
  if (answerForms(item).some((f) => t.includes(squash(f)))) return true;
  const pieces = answerPieces(item);
  if (pieces.squashed.some((f) => squash(f).length >= 4 && t.includes(squash(f)))) return true;
  const raw = String(text || '');
  return pieces.tokens.some((v) => new RegExp(`(^|[^A-Za-z0-9_])${escapeRe(v)}($|[^A-Za-z0-9_])`).test(raw));
}

// ---------------------------------------------------------------- the three kinds of help

/**
 * Generate the content for one kind of help. `run` executes code in the learner's runtimes (js/run/runners.js),
 * so the worked example's output is the real one.
 * Returns { kind, hint?, question?, worked?, model, usage, ms } or throws (the caller then uses written help).
 */
export async function generateHelp({ arm, lesson, item, attempt, feedback, previous, run, seed }) {
  const t0 = Date.now();
  const context = taskContext({ lesson, item, attempt, feedback, previous });
  if (arm === 'worked') {
    const r = await ask('worked', { context, lang: item.lang, seed: seed || 0 });
    const w = r.data || {};
    if (!Array.isArray(w.steps) || w.steps.length < 2 || w.steps.length > 7 || !w.code) throw fail('The example was incomplete.', 'format');
    const all = [w.problem, w.code, ...w.steps.flatMap((s) => [s.text, s.code])].join('\n');
    if (leaksAnswer(all, item)) throw fail('The example contained the answer.', 'leak');
    const worked = { title: `Worked example: ${w.title}`, problem: w.problem, steps: w.steps.map((s) => ({ label: s.label, text: s.text, code: s.code || undefined })), code: w.code };
    if (item.lang !== 'web' && run) {
      const res = await run(item.lang, w.code);
      if (!res || res.err || res.unavailable) throw fail('The example code did not run.', 'invalid_example');
      if (item.lang === 'sql') {
        if (!res.result) throw fail('The example query returned no rows.', 'invalid_example');
        worked.result = { columns: res.result.columns, rows: res.result.cells.slice(0, 8) };
      } else worked.output = normOut(res.out);
    }
    return { kind: 'worked', worked, model: r.model, usage: r.usage, ms: Date.now() - t0 };
  }
  const explain = arm === 'explain';
  const r = await ask(explain ? 'explain' : 'hint', { context, lang: item.lang, previous: !!(previous && previous.length) });
  const d = r.data || {};
  if (typeof d.hint !== 'string' || !d.hint.trim()) throw fail('The hint was empty.', 'format');
  if (leaksAnswer(`${d.hint} ${d.question || ''}`, item)) throw fail('The hint contained the answer.', 'leak');
  return { kind: arm, hint: d.hint, question: explain ? d.question || null : null, model: r.model, usage: r.usage, ms: Date.now() - t0 };
}

/** Short feedback on a learner's own explanation of a hint (self-explanation), without the answer. */
export async function feedbackOnExplanation({ lesson, item, hint, explanation }) {
  const r = await ask('feedback', { context: taskContext({ lesson, item }), lang: item.lang, hint, explanation });
  const text = r.data && r.data.hint;
  if (typeof text !== 'string' || !text.trim()) throw fail('The feedback was empty.', 'format');
  if (leaksAnswer(text, item)) throw fail('The feedback contained the answer.', 'leak');
  return { text, model: r.model, usage: r.usage };
}

/** A Socratic hint about the learner's own code in the Playground (no corrected code). */
export async function playgroundHint({ lang, code, output, error }) {
  const r = await ask('playground', { lang, code, output: output || '', error: error || '' });
  const text = r.data && r.data.hint;
  if (typeof text !== 'string' || !text.trim()) throw fail('The hint was empty.', 'format');
  return { text, model: r.model, usage: r.usage };
}

/** A tiny request to check that the AI help works for this account. */
export async function testConnection() {
  const r = await ask('test');
  return r.data && r.data.hint;
}

// ---------------------------------------------------------------- learning coach

/**
 * A short personal note from the learning coach. It is written from aggregate numbers only (see coachFacts in
 * js/insights.js): no name, no code, no answers. The note is advice, never a score, and the learner can ignore it.
 */
export async function coachNote({ facts }) {
  const r = await ask('coach', { facts });
  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 600);
  const summary = clean(r.data && r.data.summary);
  const tryNext = clean(r.data && r.data.tryNext);
  if (!summary) throw fail('The coach note was empty.', 'format');
  return { summary, tryNext, model: r.model, usage: r.usage };
}
