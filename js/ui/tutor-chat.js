/**
 * Nova, the chatbot tutor: a chat window that opens from a button in the corner of every screen. It is not shown
 * during lessons, checks or tests (the in-lesson help there is the help the study controls), and it needs an
 * account, because it runs on the server function "tutor" (supabase/functions/tutor/index.ts).
 *
 * Each message sends the learner profile (js/tutor-profile.js) so replies adapt to the learner. Messages and replies
 * are logged as events (tutor_message, tutor_reply); in a study they reach the research database with the others.
 * The conversation is kept for this browser tab only.
 */
import { h, md } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { novaSvg } from '../lib/art.js';
import { RESEARCH_DB, PLANS } from '../config.js';
import { access, onAccessChange } from '../billing.js';
import { store } from '../store.js';
import { now, log } from '../app.js';
import * as catalog from '../catalog.js';
import { account, accessToken, onAccountChange } from '../account.js';
import { tutorProfile, screenContext } from '../tutor-profile.js';
import { signInSheet } from './account-ui.js';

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

function suggestions() {
  const sc = screenContext();
  if (sc.screen === 'playground' && sc.error) return ['What does this error mean?', 'Where should I look in my code?', 'Explain this idea another way'];
  if (sc.screen === 'playground') return ['Give me a small challenge to try here', 'How can I make my code clearer?'];
  return ['Explain my last lesson in another way', 'Give me a practice question', 'Which idea should I review?'];
}

/** Send the conversation and stream Nova's reply. onText(chunk) gets text as it arrives. */
async function ask(messages, onText) {
  const tk = await accessToken();
  if (!tk) { const e = new Error('signin'); e.code = 'signin'; throw e; }
  const res = await fetch(`${RESEARCH_DB.url}/functions/v1/codelab-tutor`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tk}`, apikey: RESEARCH_DB.key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, profile: tutorProfile(store.state, catalog, now()) }),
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
  const toggle = (v = !open) => {
    open = v;
    panel.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
    fab.classList.toggle('is-open', open);
    if (open) { render(); log('tutor_opened', { screen: screenContext().screen }); }
  };
  fab.addEventListener('click', () => toggle());
  document.addEventListener('keydown', (e) => { if (open && e.key === 'Escape' && !document.querySelector('.sheet')) { toggle(false); fab.focus(); } });
  onAccountChange(() => { if (open) render(); });
  onAccessChange(() => { if (open) render(); });

  function render() {
    if (!store.state || inStudy()) { toggle(false); return; }
    const color = store.state.profile.color;
    fab.innerHTML = novaSvg('happy', color, 'tutor-fab-mark');
    const head = h('header.tutor-head',
      h('span.tutor-mark', { html: novaSvg('happy', color) }),
      h('div.grow', h('b', 'Nova'), h('span', 'Your tutor: hints and questions, not answers')),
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
    const history = loadHistory();
    const list = h('div.tutor-list', { 'aria-live': 'polite' });
    const bubble = (m) => h(`div.tutor-msg.tutor-msg--${m.role}`, m.role === 'assistant' ? md(m.content) : h('p', m.content));
    if (!history.length) list.append(h('div.tutor-msg.tutor-msg--assistant', md(`Hi! I can help you understand ideas, read error messages and choose what to practise. I will not give you answers to your tasks, but I will help you get there yourself. What are you working on?`)));
    history.forEach((m) => list.append(bubble(m)));
    const input = h('textarea.tutor-input', { rows: '1', placeholder: 'Ask Nova…', 'aria-label': 'Your message', maxlength: '2000' });
    if (pending) { input.value = pending; pending = null; setTimeout(() => { input.focus(); input.style.height = `${Math.min(input.scrollHeight, 160)}px`; }, 60); }
    const sendBtn = h('button.btn.btn--primary.btn--sm.tutor-send', { type: 'button', 'aria-label': 'Send', html: iconSvg('right') });
    const chips = h('div.tutor-chips', suggestions().map((s) => h('button.tutor-chip', { type: 'button', onclick: () => { input.value = s; send(); } }, s)));
    const note = h('p.tutor-note');
    async function send() {
      const text = input.value.trim();
      if (!text || busy) return;
      busy = true;
      input.value = '';
      chips.remove();
      const msgs = [...loadHistory(), { role: 'user', content: text }];
      saveHistory(msgs);
      list.append(bubble({ role: 'user', content: text }));
      const out = h('div.tutor-msg.tutor-msg--assistant.is-typing', h('span.tutor-dots', h('i'), h('i'), h('i')));
      list.append(out);
      list.scrollTop = list.scrollHeight;
      // The reply is rewritten with every chunk: announce it once, when it is complete, not word by word.
      list.setAttribute('aria-busy', 'true');
      const t0 = Date.now();
      log('tutor_message', { screen: screenContext().screen, chars: text.length, text: text.slice(0, 1000) });
      let reply = '';
      try {
        const meta = await ask(msgs.slice(-MAX_TURNS), (chunk) => {
          reply += chunk;
          out.classList.remove('is-typing');
          out.replaceChildren(md(reply));
          list.scrollTop = list.scrollHeight;
        });
        if (!reply) reply = 'Sorry, I could not answer that one. Try asking in another way.';
        out.replaceChildren(md(reply));
        saveHistory([...msgs, { role: 'assistant', content: reply }]);
        log('tutor_reply', { chars: reply.length, ms: Date.now() - t0, model: meta.model, stop: meta.stop, text: reply.slice(0, 2000) });
        note.textContent = typeof meta.remaining === 'number' && meta.remaining <= 10 ? `${meta.remaining} messages left today.` : '';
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
    sendBtn.onclick = send;
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && !e.shiftKey) { e.preventDefault(); send(); } });
    input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = `${Math.min(120, input.scrollHeight)}px`; });
    panel.replaceChildren(...[head, list, history.length ? null : chips, h('div.tutor-compose', input, sendBtn), note].filter(Boolean));
    list.scrollTop = list.scrollHeight;
    setTimeout(() => input.focus(), 30);
  }
}
