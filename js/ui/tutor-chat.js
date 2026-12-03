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

async function ask(messages, onText, { level = 'hint' } = {}) {
  const tk = await accessToken();
  if (!tk) { const e = new Error('signin'); e.code = 'signin'; throw e; }
  const res = await fetch(`${RESEARCH_DB.url}/functions/v1/codelab-tutor`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tk}`, apikey: RESEARCH_DB.key, 'Content-Type': 'application/json' },
    // The profile holds the notebook notes only when the learner allows it (notesForTutor); `coaching.notes` tells the server whether Nova may add a note.
    body: JSON.stringify({ messages, profile: withLessonScreen(tutorProfile(store.state, catalog, now())), coaching: { level, notes: notesOn(store.state) } }),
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
  const inStudy = () => !!(store.state && store.state.study);
  opener = (text) => { if (inStudy()) return; pending = text; toggle(true); };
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
}
