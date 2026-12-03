/**
 * Nova, the chatbot tutor: a chat window that opens from a button in the corner of every screen. In lessons it is
 * shown on teach cards and practice exercises, where it only guides (no full answers; replies are checked for the
 * answer). It is not shown on checks or tests, which measure what the learner knows alone, nor anywhere in a study
 * (the study controls the help). It needs an account: it runs on the server function "tutor"
 * (supabase/functions/tutor/index.ts).
 *
 * Each message sends the learner profile (js/tutor-profile.js) so replies adapt to the learner. Messages and replies
 * are logged as events (tutor_message, tutor_reply); in a study they reach the research database with the others.
 * The conversation is kept for this browser tab only.
 *
 * Coaching: the learner picks how much help Nova gives (Hint, Steps, Full answer; state.settings.novaLevel). A "Show
 * answer" button asks for the full answer for ONE turn. The request carries `coaching: { level, notes }`.
 * Notebook: a reply may end with a note line (js/engine/nova-notes.js). It is hidden while streaming, checked, saved
 * only when the learner allows it (Settings > Nova), and shown as a small confirmation with Undo.
 * Bridge to practice: chips and a "Practise this idea" button open the app's own verified practice.
 */
import { h, md } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { novaSvg } from '../lib/art.js';
import { RESEARCH_DB, PLANS } from '../config.js';
import { access, onAccessChange } from '../billing.js';
import { store, save } from '../store.js';
import { now, log } from '../app.js';
import * as catalog from '../catalog.js';
import { account, accessToken, onAccountChange } from '../account.js';
import { tutorProfile, screenContext, lessonFocus } from '../tutor-profile.js';
import { computeInsights } from '../insights.js';
import { scrubNote, extractNote, addNote, notesOn, NOTE_LABELS } from '../engine/nova-notes.js';
import { NOVA_LEVELS } from '../engine/state.js';
import { signInSheet } from './account-ui.js';
import { leaksAnswer } from '../ai.js';
import { segmented, toast } from './common.js';

const HISTORY_KEY = 'hcl.tutor.chat';
const MAX_TURNS = 16;

function loadHistory() {
  try { const all = JSON.parse(sessionStorage.getItem(HISTORY_KEY) || '{}'); return (store.state && all[store.state.profile.id]) || []; } catch { return []; }
}
function saveHistory(list) {
  try {
    const all = JSON.parse(sessionStorage.getItem(HISTORY_KEY) || '{}');
    if (store.state) all[store.state.profile.id] = list.slice(-MAX_TURNS * 2);
    sessionStorage.setItem(HISTORY_KEY, JSON.stringify(all));
  } catch { /* storage blocked: the chat still works for now */ }
}

export const LEVELS = [
  { value: 'hint', label: 'Hint', about: 'One small hint. I will not write the finished code.' },
  { value: 'guided', label: 'Steps', about: 'A few small steps. I show the first one, you do the next.' },
  { value: 'full', label: 'Full answer', about: 'The whole answer, why it works, and a new task to try.' },
];
export const SHOW_ANSWER_TEXT = 'Please show me the full answer for this one.';

const levelOf = (state) => (NOVA_LEVELS.includes(state.settings && state.settings.novaLevel) ? state.settings.novaLevel : 'hint');

function insightsOf(state) {
  try { return computeInsights({ state, courses: catalog.courses(), now: now() }); } catch { return null; }
}

/** Chips adapt to where the learner is and to their memory: practice chips come from the app's own verified practice. */
// ---------------------------------------------------------------- Nova inside a lesson
//
// Outside a study, Nova's chat is also open in lessons, on teach cards and practice exercises, so a learner can ask
// when they are stuck. Never on solo checks, memory checks or tests (those measure what the learner knows alone),
// and never in a study (the study controls and logs all help). The lesson player says where the learner is.
// In a lesson Nova only guides: no "Full answer" level and no "Show answer"; it gets the task and the learner's
// current answer as context, and a reply that holds the answer is not shown (the same guard as AI help).
let lessonCtx;   // undefined: not in a lesson; null: in a lesson where Nova is hidden; else { kind, lessonId, ... }
let onLessonCtx = () => {};

/**
 * Called by the lesson player. ctx: undefined when the player closes, null on screens without Nova (checks,
 * tests, studies), or { kind: 'teach' | 'exercise', lessonId, lang, title, task, item?, attempt?(), feedback?(),
 * onAsk?() }.
 */
export function setNovaLesson(ctx) {
  lessonCtx = ctx;
  if (ctx === undefined) delete document.body.dataset.nova;
  else document.body.dataset.nova = ctx ? 'on' : 'off';
  onLessonCtx();
}
const inLesson = () => !!lessonCtx;

/** The levels a learner may pick here: no full answer inside a lesson. */
export function levelsHere(inLessonNow) { return inLessonNow ? LEVELS.filter((l) => l.value !== 'full') : LEVELS; }
/** The level used for a message: a "full" setting becomes "guided" inside a lesson. */
export function levelHere(level, inLessonNow) { return inLessonNow && level === 'full' ? 'guided' : level; }

/** What the tutor is told about the lesson screen (sent as the profile's screen; cut to size on the server). */
export function lessonScreen(ctx) {
  if (!ctx) return null;
  const attempt = ctx.attempt ? String(ctx.attempt() || '') : '';
  const feedback = ctx.feedback ? String(ctx.feedback() || '') : '';
  const code = [`Lesson: ${ctx.title || ''}`, ctx.task ? `${ctx.kind === 'teach' ? 'Card' : 'Exercise'}: ${ctx.task}` : '', attempt ? `The learner's answer so far:\n${attempt}` : '']
    .filter(Boolean).join('\n\n');
  return { screen: ctx.kind === 'teach' ? 'lesson' : 'exercise', lang: ctx.lang || '', code, error: feedback, output: '' };
}

export function suggestions(state) {
  if (lessonCtx && lessonCtx.kind === 'exercise') return [{ label: 'What is this task asking me to do?' }, { label: 'Explain the idea another way' }, { label: 'Where should I look in my answer?' }];
  if (lessonCtx) return [{ label: 'Explain this another way' }, { label: 'Show me another small example' }];
  const sc = screenContext();
  if (sc.screen === 'playground' && sc.error) return [{ label: 'What does this error mean?' }, { label: 'Where should I look in my code?' }, { label: 'Explain this idea another way' }];
  if (sc.screen === 'playground') return [{ label: 'Give me a small challenge to try here' }, { label: 'How can I make my code clearer?' }];
  const ins = state ? insightsOf(state) : null;
  const chips = [];
  if (ins && ins.learned) chips.push({ label: 'Quiz me on what I may forget', kind: 'quiz' });
  chips.push({ label: 'What should I do today?', kind: 'plan' }, { label: 'Explain my last lesson another way' }, { label: 'Give me a practice question' });
  return chips;
}

/** True when a reply ends by handing the learner a question or a task (so a practice shortcut makes sense). */
export function endsWithTask(text) {
  const last = String(text || '').trim().split(/\n+/).filter(Boolean).pop() || '';
  return /\?[\s*_)\x60]*$/.test(last) || /\b(try|your turn|write|predict|change|run)\b/i.test(last);
}

/** The lesson the learner has in view (the one whose sheet they opened), if it can be practised, else null. */
function practiceLesson(state) {
  const id = lessonFocus();
  if (!id || state.study) return null;
  const lesson = catalog.findLesson(id);
  const done = state.lessons && state.lessons[id] && state.lessons[id].done;
  return lesson && done && lesson.pool && lesson.pool.length ? lesson : null;
}

/** Send the conversation and stream Nova's reply. onText(chunk) gets text as it arrives. */
function withLessonScreen(profile) {
  const screen = lessonScreen(lessonCtx);
  return screen ? { ...profile, screen } : profile;
}

// ---------------------------------------------------------------- Teach Nova (learning by teaching)
//
// Outside a study, from a finished lesson (js/features/teach-nova.js): the learner explains the lesson's idea and Nova
// plays a curious beginner who asks one short question at a time, then gives a short summary of what the explanation
// covered and what was missing (at the latest after TEACH_MAX_TURNS learner turns, or when the learner ends it).
// The request carries `mode: 'teach'` and `teach: { task, title, concept, goals, lang, finish }`; the server has a
// separate prompt for it (supabase/functions/tutor/index.ts). An older server ignores the mode: its done event then
// has no `mode`, the reply is not shown and the learner is told that Teach Nova needs the newest server. The profile's
// screen also describes the teaching (teachScreen), so even an old server's reply would be about the lesson.
// Interview practice (js/features/interview.js) uses the same mode with task 'code' for one feedback reply.
export const TEACH_MAX_TURNS = 5;
const TEACH_OLD_KEY = 'hcl.tutor.teachOld';
const TEACH_FINISH_TEXT = 'That is all I wanted to teach. What did you learn from me?';

/** The `teach` field of a request: only these fields, cut to the sizes the server accepts. */
export function teachPayload(t, { finish = false } = {}) {
  const cut = (v, n) => String(v || '').slice(0, n);
  const out = { task: t.task === 'code' ? 'code' : 'lesson', title: cut(t.title, 80), concept: cut(t.concept, 200), goals: (t.goals || []).slice(0, 5).map((g) => cut(g, 160)), lang: cut(t.lang, 30), finish: !!finish };
  if (out.task === 'code') { out.code = cut(t.code, 1500); out.reference = cut(t.reference, 600); }
  return out;
}

/** What an old server (without teach mode) is told through the profile's screen, so its reply fits the situation. */
export function teachScreen(t) {
  const goals = (t.goals || []).length ? `\nLesson goals: ${(t.goals || []).join('; ')}` : '';
  const what = t.task === 'code'
    ? `Interview practice: the learner explains this code. Give specific feedback on their explanation without explaining it yourself.\n${t.code || ''}`
    : `Teach Nova: the learner is the teacher and explains the lesson "${t.title}" (${t.concept || ''}). Act as a curious beginner: ask one short question about a gap, never explain it yourself.${goals}`;
  return { screen: 'teach', lang: t.lang || '', code: what.slice(0, 1500), error: '', output: '' };
}

/** The whole request body: the normal chat fields plus the mode. Notes are off in teach mode (the server writes none). */
export function teachRequest(messages, profile, t, { finish = false } = {}) {
  return { messages, profile: { ...profile, screen: teachScreen(t) }, coaching: { level: 'hint', notes: false }, mode: 'teach', teach: teachPayload(t, { finish }) };
}

/** Nova's summary ends with a marker line. Returns the text without it and whether it was there. */
export function splitSummary(text) {
  const raw = String(text || '');
  const summary = /<<\s*summary\s*>>/i.test(raw);
  return { text: raw.replace(/<<\s*summary\s*>>/gi, '').replace(/<<[^>]*$/, '').trim(), summary };
}

/** Nova's first line in a teaching session (shown on the device; it is not a request). */
export function teachOpening(t) {
  const idea = t.concept ? `**${t.concept}**` : `the idea of **${t.title}**`;
  return `Hi! Today **you are the teacher**, and I am your student. I have never learned about ${idea}. Can you explain it to me in your own words? Start wherever you like.`;
}

const teachOld = () => { try { return sessionStorage.getItem(TEACH_OLD_KEY) === '1'; } catch { return false; } };
const markTeachOld = () => { try { sessionStorage.setItem(TEACH_OLD_KEY, '1'); } catch { /* blocked storage */ } };
/** True when this tab already learned that the server does not know the teach mode. */
export const teachNeedsNewServer = () => teachOld();

/** Whether Nova can be used now: 'ok', 'signin' (no account), 'pro' (free account while Pro is on sale) or 'study'. */
export function novaStatus(state = store.state) {
  if (!state || state.study) return 'study';
  if (!account()) return 'signin';
  if (access() === 'free') return 'pro';
  return 'ok';
}

function requestBody(messages, { level = 'hint', teach = null, finish = false } = {}) {
  const profile = tutorProfile(store.state, catalog, now());
  if (teach) return teachRequest(messages, profile, teach, { finish });
  // The profile holds the notebook notes only when the learner allows it (notesForTutor); `coaching.notes` tells the server whether Nova may add a note.
  return { messages, profile: withLessonScreen(profile), coaching: { level, notes: notesOn(store.state) } };
}

/**
 * One teach-mode reply without the chat panel (interview practice feedback). Throws an error with a code from
 * ERRORS, or 'old_server' when the server does not know the teach mode. Logged as tutor_message and tutor_reply with
 * mode 'teach'.
 */
export async function askTeachOnce(t, text, where = {}) {
  if (teachOld()) { const e = new Error('old_server'); e.code = 'old_server'; throw e; }
  const msgs = [{ role: 'user', content: String(text || '').slice(0, 2000) }];
  const t0 = Date.now();
  log('tutor_message', { screen: 'teach', mode: 'teach', task: t.task, ...where, chars: msgs[0].content.length, text: msgs[0].content.slice(0, 1000), level: 'hint' });
  let raw = '';
  try {
    const meta = await ask(msgs, (chunk) => { raw += chunk; }, { teach: t });
    if (meta.mode !== 'teach') { markTeachOld(); const e = new Error('old_server'); e.code = 'old_server'; throw e; }
    const reply = splitSummary(raw).text || 'Sorry, I could not answer that one. Please try again.';
    log('tutor_reply', { chars: reply.length, ms: Date.now() - t0, model: meta.model, stop: meta.stop, text: reply.slice(0, 2000), mode: 'teach', stage: meta.stage });
    return reply;
  } catch (e) {
    log('tutor_error', { code: e.code || 'network', mode: 'teach' });
    throw e;
  }
}

/** The learner-facing text for an error from the tutor. */
export function novaErrorText(e) {
  return (ERRORS[e && e.code] || (() => 'Nova could not answer just now. Check your connection and try again.'))(e || {});
}

/**
 * Start a teaching session about a finished lesson. Returns false when the chat is not mounted or not usable here.
 * Callers check novaStatus() first and explain why when it is not 'ok'.
 */
export function startTeachNova(lesson, course) {
  if (!teachStarter || !lesson) return false;
  return teachStarter({ task: 'lesson', lessonId: lesson.id, courseId: course ? course.id : lesson.courseId, title: lesson.title, concept: lesson.concept || '', goals: lesson.goals || [], lang: (course && course.lang) || lesson.lang || '' });
}
let teachStarter = null;

async function ask(messages, onText, opts = {}) {
  const tk = await accessToken();
  if (!tk) { const e = new Error('signin'); e.code = 'signin'; throw e; }
  const res = await fetch(`${RESEARCH_DB.url}/functions/v1/codelab-tutor`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tk}`, apikey: RESEARCH_DB.key, 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody(messages, opts)),
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    const e = new Error(j.error || `HTTP ${res.status}`);
    e.code = j.error || String(res.status);
    e.limit = j.limit;
    throw e;
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let meta = {};
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const line = buf.slice(0, i).replace(/^data:\s?/, '');
      buf = buf.slice(i + 2);
      if (!line) continue;
      let ev;
      try { ev = JSON.parse(line); } catch { continue; }
      if (ev.t) onText(ev.t);
      if (ev.done) meta = ev;
      if (ev.error) { const e = new Error(ev.message || ev.error); e.code = ev.error; throw e; }
    }
  }
  return meta;
}

const ERRORS = {
  limit: (e) => `You have used all ${e.limit || ''} messages for today. Nova is back tomorrow. Until then, try the Playground or a memory check.`,
  not_configured: () => 'The tutor is not available right now. Please try again later.',
  signin: () => 'Sign in again to keep chatting.',
  pro: () => 'Nova is part of Pro. Open the Pro page to start a free trial.',
  busy: () => 'Nova has helped many learners today and has reached its limit for the day. Try again tomorrow. Until then, try the Playground or a memory check.',
  too_large: () => 'This conversation or message is too long. Start a new chat or write a shorter message.',
  origin: () => 'Nova cannot be used from this address.',
  access: () => 'Nova could not check your access just now. Please try again in a moment.',
  usage: () => 'Nova could not check your daily messages just now. Please try again in a moment.',
  model: () => 'Nova could not answer just now. Please try again.',
  teach: () => 'Nova could not start this teaching session. Please try again later.',
  old_server: () => 'Teaching Nova needs the newest version of Nova, which is not switched on yet. The normal chat with Nova still works.',
};

let opener = null;
let pending = null;
/**
 * Open Nova with a question already typed in (the learner can edit it before sending). Used after a lesson and in
 * the playground. Free learners see the Pro screen instead; the chat is never offered during study sessions.
 */
export function askNova(text) { if (opener) opener(text); }

/**
 * The chat is not part of a research study: the study controls which help a learner gets, and the chat would send
 * the learner's messages and progress to a language model. Called after every screen change (js/main.js).
 */
let syncFab = () => {};
export const syncTutor = () => syncFab();

export function mountTutor() {
  if (document.querySelector('.tutor-fab')) return;
  const fab = h('button.tutor-fab', { type: 'button', 'aria-label': 'Ask Nova, your tutor', 'aria-expanded': 'false', html: novaSvg('happy', 'ember', 'tutor-fab-mark') });
  const panel = h('section.tutor-panel', { role: 'dialog', 'aria-label': 'Nova, your tutor', hidden: true });
  document.body.append(fab, panel);
  let open = false;
  let busy = false;
  let teach = null;   // the teaching session (Teach Nova), kept until the learner ends it
  const inStudy = () => !!(store.state && store.state.study);
  opener = (text) => { if (inStudy()) return; pending = text; toggle(true); };
  teachStarter = (t) => {
    if (inStudy() || busy) return false;
    teach = { ...t, log: [], turns: 0, summary: false, stopped: false };
    log('fx_teach_started', { lessonId: t.lessonId, course: t.courseId });
    if (open) render(); else toggle(true);
    return true;
  };
  syncFab = () => {
    fab.style.display = inStudy() ? 'none' : '';
    if (inStudy() && open) toggle(false);
  };
  // In a lesson: close on a screen without Nova (a check or a test), and show the new task's context when it moves on.
  onLessonCtx = () => {
    if (!open) return;
    if (lessonCtx === null || inStudy()) toggle(false);
    else render();
  };
  const toggle = (v = !open) => {
    open = v;
    panel.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
    fab.classList.toggle('is-open', open);
    if (open) {
      render();
      log('tutor_opened', lessonCtx
        ? { screen: lessonCtx.kind === 'teach' ? 'lesson' : 'exercise', lessonId: lessonCtx.lessonId, itemId: lessonCtx.item ? lessonCtx.item.id : undefined }
        : teach ? { screen: 'teach', mode: 'teach', lessonId: teach.lessonId }
          : { screen: screenContext().screen });
    }
  };
  fab.addEventListener('click', () => toggle());
  document.addEventListener('keydown', (e) => { if (open && e.key === 'Escape' && !document.querySelector('.sheet')) { toggle(false); fab.focus(); } });
  onAccountChange(() => { if (open) render(); });
  onAccessChange(() => { if (open) render(); });

  function render() {
    if (!store.state || inStudy() || lessonCtx === null) { toggle(false); return; }
    const state = store.state;
    const color = state.profile.color;
    fab.innerHTML = novaSvg('happy', color, 'tutor-fab-mark');
    const head = h('header.tutor-head',
      h('span.tutor-mark', { html: novaSvg('happy', color) }),
      h('div.grow', h('b', 'Nova'), h('span', 'Your tutor: you do the thinking')),
      h('button.icon-btn', { type: 'button', 'aria-label': 'Close the tutor', onclick: () => toggle(false), html: iconSvg('x') }));
    if (!account()) {
      panel.replaceChildren(head, h('div.tutor-empty',
        md('Chat with Nova about anything you are learning: an idea you did not get, an error message, or what to practise next.'),
        md('The tutor needs a free account, so your progress can guide it.', 'small.muted'),
        h('button.btn.btn--primary', { type: 'button', onclick: () => signInSheet({ mode: 'up' }) }, 'Create an account'),
        h('button.btn.btn--ghost', { type: 'button', onclick: () => signInSheet({ mode: 'in' }) }, 'Sign in')));
      return;
    }
    if (access() === 'free') {
      panel.replaceChildren(head, h('div.tutor-empty',
        md('**Nova is part of Pro.** Ask about an idea you did not get, an error message, or what to practise next. Nova gives hints and questions, so you still do the thinking.'),
        md(`Try Pro free for ${PLANS.trialDays} days.`, 'small.muted'),
        h('a.btn.btn--primary', { href: '#/pro', onclick: () => toggle(false) }, 'See Pro')));
      return;
    }
    // A teaching session has its own screen (inside a lesson the normal lesson chat is shown, and the session waits).
    if (teach && !inLesson()) { renderTeach(); return; }

    // ---- how much help Nova gives
    // In a lesson there is no "Full answer": a learner who chose it gets "Steps" here, and the setting stays.
    const lvl = () => levelHere(levelOf(state), inLesson());
    const about = h('p.tutor-level-about', { id: 'tutor-level-about', 'aria-live': 'polite' });
    const paintAbout = () => {
      const base = LEVELS.find((l) => l.value === lvl()).about;
      about.textContent = inLesson() ? `${base} In a lesson Nova helps you think it through, without the answer.` : base;
    };
    paintAbout();
    const levelBar = h('div.tutor-level',
      h('span.tutor-level-label', { id: 'tutor-level-label' }, 'Help level'),
      segmented(levelsHere(inLesson()).map(({ value, label }) => ({ value, label })), lvl(), (v) => {
        state.settings.novaLevel = v;
        save();
        paintAbout();
        refreshActions();
        log('setting', { name: 'novaLevel', value: v });
      }, 'Help level'),
      about);

    const history = loadHistory();
    const list = h('div.tutor-list', { 'aria-live': 'polite' });
    const bubble = (m) => h(`div.tutor-msg.tutor-msg--${m.role}`, m.role === 'assistant' ? md(m.content) : h('p', m.content));
    if (!history.length) list.append(h('div.tutor-msg.tutor-msg--assistant', md(inLesson()
      ? 'Hi! Stuck on something in this lesson? Ask me about the idea or the task. I will help you think it through, so the answer is still yours.'
      : 'Hi! I can help you understand ideas, read error messages and choose what to practise. I will help you think it through, and you can ask for the full answer any time. What are you working on?')));
    history.forEach((m) => list.append(bubble(m)));
    const input = h('textarea.tutor-input', { rows: '1', placeholder: 'Ask Nova…', 'aria-label': 'Your message', maxlength: '2000' });
    if (pending) { input.value = pending; pending = null; setTimeout(() => { input.focus(); input.style.height = `${Math.min(input.scrollHeight, 160)}px`; }, 60); }
    const sendBtn = h('button.btn.btn--primary.btn--sm.tutor-send', { type: 'button', 'aria-label': 'Send', html: iconSvg('right') });
    const note = h('p.tutor-note');

    // ---- the row under the newest Nova reply: Show answer, Practise this idea, and the notebook confirmation
    let lastReply = history.length && history[history.length - 1].role === 'assistant' ? history[history.length - 1].content : '';
    let actions = null;
    const clearActions = () => { if (actions) { actions.remove(); actions = null; } };
    function refreshActions(noted = null) {
      const keep = noted || (actions && actions.querySelector('.tutor-noted') ? actions.querySelector('.tutor-noted') : null);
      clearActions();
      if (!lastReply || busy) return;
      const row = h('div.tutor-actions');
      if (levelOf(state) !== 'full' && !inLesson()) {
        row.append(h('button.btn.btn--ghost.btn--sm.tutor-show', { type: 'button', onclick: () => send(SHOW_ANSWER_TEXT, { level: 'full' }) }, 'Show answer'));
      }
      const lesson = endsWithTask(lastReply) && !inLesson() ? practiceLesson(state) : null;
      if (lesson) {
        row.append(h('button.btn.btn--ghost.btn--sm.tutor-practise', { type: 'button', 'aria-label': `Practise this idea: ${lesson.title}`, onclick: () => practiseLesson(lesson) }, 'Practise this idea'));
      }
      if (keep) row.append(keep);
      if (!row.childNodes.length) return;
      actions = row;
      list.append(row);
      list.scrollTop = list.scrollHeight;
    }

    // ---- the notebook confirmation (calm, with Undo)
    function notedEl(saved, before) {
      const el = h('div.tutor-noted', { role: 'status' },
        h('span', `Nova noted: ${NOTE_LABELS[saved.key]}: ${saved.value}`));
      const undo = h('button.btn.btn--quiet.btn--sm', { type: 'button', 'aria-label': `Undo: remove the note ${NOTE_LABELS[saved.key]}`, onclick: () => {
        state.nova.notes = before;
        save();
        log('nova_note', { action: 'undo' });
        el.replaceChildren(h('span', 'Note removed.'));
        setTimeout(() => { el.remove(); if (actions && !actions.childNodes.length) clearActions(); }, 1800);
      } }, 'Undo');
      el.append(undo);
      return el;
    }

    // ---- the app's own verified practice (never AI-written quiz cards)
    async function practiseLesson(lesson) {
      const { lessonPracticeSession } = await import('./learn.js');
      const { openPlayer } = await import('./player.js');
      const course = catalog.courses().find((c) => c.id === lesson.courseId) || null;
      const session = lessonPracticeSession(course, lesson);
      if (!session) { toast('Practice for this idea opens after its memory check.', 'info'); return; }
      log('nova_practice', { from: 'shortcut' });
      toggle(false);
      save();
      openPlayer({ session, course });
    }
    async function quizMe() {
      const { runCoachAction, currentInsights } = await import('./coach-ui.js');
      const ins = currentInsights();
      log('nova_practice', { from: 'chip', fading: ins.atRisk.length });
      toggle(false);
      await runCoachAction(ins.atRisk.length ? 'rescue' : 'practice', ins);
    }
    async function showPlan() {
      const { todayItems } = await import('./learn.js');
      const items = todayItems();
      chips.remove();
      list.append(bubble({ role: 'user', content: 'What should I do today?' }));
      const body = items.length
        ? [h('p', 'Here is a plan for today:'), h('ol.tutor-plan', items.slice(0, 3).map((it) => h('li', h('button.tutor-plan-item', { type: 'button', onclick: () => { toggle(false); it.go(); } }, h('b', it.title), h('small', it.sub)))))]
        : [h('p', 'You are all caught up for today. Try a practice question, or play with code in the Playground.')];
      list.append(h('div.tutor-msg.tutor-msg--assistant', body));
      list.scrollTop = list.scrollHeight;
    }

    const chips = h('div.tutor-chips', suggestions(state).map((s) => h('button.tutor-chip', { type: 'button', onclick: () => {
      if (s.kind === 'quiz') { quizMe(); return; }
      if (s.kind === 'plan') { showPlan(); return; }
      input.value = s.label;
      send();
    } }, s.label)));

    async function send(override, opts = {}) {
      const text = (typeof override === 'string' ? override : input.value).trim();
      if (!text || busy) return;
      busy = true;
      const here = lessonCtx || null;   // the lesson screen this message is about (fixed for this turn)
      // "Show answer" asks for the full answer for this turn only; never inside a lesson.
      const level = levelHere(opts.level || levelOf(state), !!here);
      if (here && here.onAsk) here.onAsk();
      if (typeof override !== 'string') input.value = '';
      chips.remove();
      clearActions();
      lastReply = '';
      const msgs = [...loadHistory(), { role: 'user', content: text }];
      saveHistory(msgs);
      list.append(bubble({ role: 'user', content: text }));
      const out = h('div.tutor-msg.tutor-msg--assistant.is-typing', h('span.tutor-dots', h('i'), h('i'), h('i')));
      list.append(out);
      list.scrollTop = list.scrollHeight;
      // The reply is rewritten with every chunk: announce it once, when it is complete, not word by word.
      list.setAttribute('aria-busy', 'true');
      const t0 = Date.now();
      const where = here
        ? { screen: here.kind === 'teach' ? 'lesson' : 'exercise', lessonId: here.lessonId, itemId: here.item ? here.item.id : undefined }
        : { screen: screenContext().screen };
      log('tutor_message', { ...where, chars: text.length, text: text.slice(0, 1000), level });
      // On an exercise the reply is checked for the answer before anything is shown, so it is not streamed.
      const guarded = !!(here && here.item);
      let raw = '';
      try {
        const meta = await ask(msgs.slice(-MAX_TURNS), (chunk) => {
          raw += chunk;
          if (guarded) return;
          // The notebook line is never shown, not even for a moment: scrubNote holds back anything that could start it.
          const visible = scrubNote(raw);
          if (!visible) return;
          out.classList.remove('is-typing');
          out.replaceChildren(md(visible));
          list.scrollTop = list.scrollHeight;
        }, { level });
        const { text: shown, note: found } = extractNote(raw);
        let reply = shown;
        if (!reply) reply = 'Sorry, I could not answer that one. Try asking in another way.';
        if (guarded && leaksAnswer(reply, here.item)) {
          log('tutor_leak', { ...where, chars: reply.length, text: reply.slice(0, 2000) });
          reply = 'That reply gave away too much of the answer, so I will not show it. Ask me about the idea, or where to look in your answer, and I will help you get there yourself.';
        }
        out.classList.remove('is-typing');
        out.replaceChildren(md(reply));
        saveHistory([...msgs, { role: 'assistant', content: reply }]);
        log('tutor_reply', { chars: reply.length, ms: Date.now() - t0, model: meta.model, stop: meta.stop, text: reply.slice(0, 2000) });
        note.textContent = typeof meta.remaining === 'number' && meta.remaining <= 10 ? `${meta.remaining} messages left today.` : '';
        busy = false;
        lastReply = reply;
        let noted = null;
        if (found && notesOn(state)) {
          const before = structuredClone((state.nova && state.nova.notes) || []);
          const saved = addNote(state, found, now());
          if (saved) { save(); log('nova_note', { action: 'saved', key: saved.key }); noted = notedEl(saved, before); }
        }
        refreshActions(noted);
      } catch (e) {
        out.classList.remove('is-typing');
        const msg = (ERRORS[e.code] || (() => 'Nova could not answer just now. Check your connection and try again.'))(e);
        out.replaceChildren(h('p', msg));
        out.classList.add('is-error');
        log('tutor_error', { code: e.code || 'network' });
        saveHistory(msgs.slice(0, -1));
      } finally {
        list.removeAttribute('aria-busy');
        busy = false;
        input.focus();
      }
    }
    sendBtn.onclick = () => send();
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && !e.shiftKey) { e.preventDefault(); send(); } });
    input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = `${Math.min(120, input.scrollHeight)}px`; });
    panel.replaceChildren(...[head, levelBar, list, history.length ? null : chips, h('div.tutor-compose', input, sendBtn), note].filter(Boolean));
    refreshActions();
    list.scrollTop = list.scrollHeight;
    setTimeout(() => input.focus(), 30);
  }

  // ---------------------------------------------------------------- Teach Nova: the learner is the teacher
  function renderTeach() {
    const s = teach;
    const color = store.state.profile.color;
    const done = s.summary || s.stopped;
    const endLabel = done || !s.turns ? 'Back to chat' : 'Finish teaching';
    const endBtn = h('button.btn.btn--ghost.btn--sm.teach-end', { type: 'button', disabled: busy || null, onclick: () => endTeach() }, endLabel);
    const head = h('header.tutor-head.teach-head',
      h('span.tutor-mark', { html: novaSvg('happy', color) }),
      h('div.grow', h('b', 'You are the teacher'), h('span', `Teach Nova: ${s.title}`)),
      endBtn,
      h('button.icon-btn', { type: 'button', 'aria-label': 'Close the tutor', onclick: () => toggle(false), html: iconSvg('x') }));
    const intro = h('p.teach-intro', s.summary
      ? 'Thank you for teaching Nova. Read what your explanation covered, then teach it again or go back to the chat.'
      : s.stopped ? 'Teaching Nova is not available right now.'
      : `Explain the idea in your own words. Nova asks short questions, then says what your explanation covered. Your turns: ${s.turns} of up to ${TEACH_MAX_TURNS}.`);
    const list = h('div.tutor-list', { 'aria-live': 'polite' });
    const bubble = (m) => h(`div.tutor-msg.tutor-msg--${m.role}${m.summary ? '.teach-summary' : ''}${m.error ? '.is-error' : ''}`, m.role === 'assistant' ? md(m.content) : h('p', m.content));
    list.append(bubble({ role: 'assistant', content: teachOpening(s) }));
    s.log.forEach((m) => list.append(bubble(m)));
    let foot;
    if (done) {
      foot = h('div.teach-done',
        s.summary ? h('button.btn.btn--primary.btn--sm', { type: 'button', onclick: () => {
          log('fx_teach_ended', { lessonId: s.lessonId, turns: s.turns, summary: true });
          teach = null;
          teachStarter(s);
        } }, 'Teach it again') : null,
        h(`button.btn.btn--sm${s.summary ? '.btn--ghost' : '.btn--primary'}`, { type: 'button', onclick: () => endTeach() }, 'Back to chat'));
    } else {
      const input = h('textarea.tutor-input', { rows: '2', placeholder: 'Explain it to Nova…', 'aria-label': 'Your explanation', maxlength: '2000' });
      const sendBtn = h('button.btn.btn--primary.btn--sm.tutor-send', { type: 'button', 'aria-label': 'Send', html: iconSvg('right') });
      sendBtn.onclick = () => { const v = input.value.trim(); if (v) sendTeach(v); };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && !e.shiftKey) { e.preventDefault(); sendBtn.click(); } });
      input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = `${Math.min(140, input.scrollHeight)}px`; });
      foot = h('div.tutor-compose', input, sendBtn);
      setTimeout(() => input.focus(), 30);
    }
    if (busy) list.append(h('div.tutor-msg.tutor-msg--assistant.is-typing', h('span.tutor-dots', h('i'), h('i'), h('i'))));
    panel.replaceChildren(head, intro, list, foot);
    if (busy) list.setAttribute('aria-busy', 'true');
    list.scrollTop = list.scrollHeight;
  }

  /** "Finish teaching" asks Nova for the summary; "Back to chat" leaves the session. */
  function endTeach() {
    const s = teach;
    if (!s || busy) return;
    if (!s.summary && !s.stopped && s.turns) { sendTeach(TEACH_FINISH_TEXT, { finish: true }); return; }
    log('fx_teach_ended', { lessonId: s.lessonId, turns: s.turns, summary: s.summary });
    teach = null;
    render();
  }

  async function sendTeach(text, { finish = false } = {}) {
    const s = teach;
    if (!s || busy || s.summary || s.stopped) return;
    if (teachOld()) { s.stopped = true; s.log.push({ role: 'assistant', content: ERRORS.old_server(), error: true }); render(); return; }
    busy = true;
    s.log.push({ role: 'user', content: text });
    s.turns += 1;
    const ending = finish || s.turns >= TEACH_MAX_TURNS;
    render();
    const msgs = s.log.filter((m) => !m.error).map(({ role, content }) => ({ role, content })).slice(-MAX_TURNS);
    const t0 = Date.now();
    const where = { screen: 'teach', mode: 'teach', lessonId: s.lessonId };
    log('tutor_message', { ...where, chars: text.length, text: text.slice(0, 1000), level: 'hint', turn: s.turns, finish: ending || undefined });
    let raw = '';
    try {
      // Not streamed: an old server's reply must not be shown, and the summary marker must never flash.
      const meta = await ask(msgs, (chunk) => { raw += chunk; }, { teach: s, finish: ending });
      if (teach !== s) return;   // the learner left the session meanwhile
      if (meta.mode !== 'teach') {
        markTeachOld();
        s.log.pop();
        s.turns -= 1;
        s.stopped = true;
        s.log.push({ role: 'assistant', content: ERRORS.old_server(), error: true });
        log('fx_teach_unavailable', { reason: 'old_server', lessonId: s.lessonId });
        return;
      }
      const { text: shown, summary } = splitSummary(raw);
      const reply = shown || 'Sorry, I could not answer that one. Try explaining it in another way.';
      const isSummary = summary || meta.stage === 'summary';
      s.log.push({ role: 'assistant', content: reply, summary: isSummary || undefined });
      log('tutor_reply', { chars: reply.length, ms: Date.now() - t0, model: meta.model, stop: meta.stop, text: reply.slice(0, 2000), mode: 'teach', stage: meta.stage });
      if (isSummary) { s.summary = true; log('fx_teach_summary', { lessonId: s.lessonId, turns: s.turns, by: finish ? 'learner' : 'nova' }); }
    } catch (e) {
      if (teach !== s) return;
      s.log.pop();
      s.turns -= 1;
      s.log.push({ role: 'assistant', content: novaErrorText(e), error: true });
      log('tutor_error', { code: e.code || 'network', mode: 'teach' });
    } finally {
      busy = false;
      if (open) render();
    }
  }
}
