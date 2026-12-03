// Interview practice page (#/interview, #/interview/<lessonId>). Lazy-loaded by js/features/interview.js.
// Calm by design: the timer is optional and only shows the time; when it runs out nothing stops, and no score is
// compared with anyone. Logged: fx_interview_opened, fx_interview_started, fx_interview_finished, fx_interview_feedback.
import { h, md, plural, formatDate } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { codeBlock, switchEl } from '../ui/common.js';
import { store, save } from '../store.js';
import { now, log } from '../app.js';
import * as catalog from '../catalog.js';
import {
  INTERVIEW_SECONDS, MAX_TEXT, interviewLessons, snippetsOf, pickSnippet, buildRubric, scoreOf, interviewData,
  readInterview, recordSession, clock,
} from './nova-interview-core.js';

const POINTS = 3;

export async function interviewPage(el) {
  const state = store.state;
  el.replaceChildren(h('div.page.stack-l', h('h1', 'Interview practice'), h('p.muted', 'Loading…')));
  // Courses load in the background; this page needs the ones with finished lessons.
  await catalog.loadAll();
  if (!el.isConnected) return;
  const want = decodeURIComponent((location.hash.split('/')[2] || '').trim());
  log('fx_interview_opened', { lessonId: want || undefined });
  let timer = null;
  const stopTimer = () => { if (timer) { clearInterval(timer); timer = null; } };

  const lessons = () => interviewLessons(state, catalog);
  const lessonById = (id) => lessons().find((x) => x.lesson.id === id) || null;

  function frame(...kids) {
    stopTimer();
    el.replaceChildren(h('div.page.stack-l.fx-interview', ...kids));
    const head = el.querySelector('h1, h2');
    if (head) { head.setAttribute('tabindex', '-1'); head.focus({ preventScroll: false }); }
  }

  // ---------------------------------------------------------------- choose
  function choose() {
    const list = lessons();
    const data = readInterview(state);
    const intro = md('Explain a short piece of code in your own words: **what it does**, **why it works**, and **one edge case**. Many technical interviews ask for this. Then check your explanation with three points.', 'muted');
    const timerRow = h('label.row.fx-interview-switch', switchEl(data.timer, (v) => { interviewData(state).timer = v; save(); }, 'Show a 2-minute timer'), h('span', 'Show a 2-minute timer'));
    if (!list.length) {
      frame(h('h1', 'Interview practice'), intro,
        h('div.card.stack', md('Finish a lesson in a programming course first. Its code examples then appear here for you to explain.'),
          h('a.btn.btn--primary', { href: '#/learn' }, 'Go to your lessons')));
      return;
    }
    const pick = h('select.input.fx-interview-select', { id: 'fx-interview-lesson' },
      h('option', { value: '' }, 'Any finished lesson'),
      ...groupByCourse(list).map(([course, items]) => h('optgroup', { label: course.title },
        items.map(({ lesson }) => h('option', { value: lesson.id }, `${lesson.title} (${plural(snippetsOf(lesson).length, 'piece')})`)))));
    pick.value = lessonById(want) ? want : '';
    const start = () => {
      const chosen = pick.value ? lessons().filter((x) => x.lesson.id === pick.value) : lessons();
      const p = pickSnippet(chosen, readInterview(state).sessions);
      if (p) answer(p);
    };
    frame(h('h1', 'Interview practice'), intro,
      h('div.card.stack',
        h('label.small', { for: 'fx-interview-lesson' }, h('b', 'Code from')),
        pick,
        timerRow,
        h('div.row', h('button.btn.btn--primary', { type: 'button', onclick: start }, 'Start'))),
      historyCard());
  }

  // ---------------------------------------------------------------- explain
  function answer({ snippet, lesson, course }) {
    const timed = readInterview(state).timer;
    const t0 = Date.now();
    let overTime = false;
    log('fx_interview_started', { lessonId: lesson.id, itemId: snippet.id, course: course.id, timed });
    const input = h('textarea.input.fx-interview-input', { id: 'fx-interview-text', rows: '7', maxlength: String(MAX_TEXT), placeholder: 'This code …' });
    const count = h('span.small.muted', `0 of ${MAX_TEXT} characters`);
    const done = h('button.btn.btn--primary', { type: 'button', disabled: true, onclick: () => check({ snippet, lesson, course, text: input.value.trim(), ms: Date.now() - t0, timed, overTime }) }, 'Check my explanation');
    input.addEventListener('input', () => { count.textContent = `${input.value.length} of ${MAX_TEXT} characters`; done.disabled = !input.value.trim(); });
    const said = h('p.sr', { role: 'status', 'aria-live': 'polite' });
    let clockEl = null;
    if (timed) {
      const time = h('b.fx-interview-time', { role: 'timer', 'aria-label': 'Time left' }, clock(INTERVIEW_SECONDS));
      const bar = h('i', { style: { width: '100%' } });
      const off = h('button.btn.btn--quiet.btn--sm', { type: 'button', onclick: () => { stopTimer(); clockEl.replaceChildren(h('span.small.muted', 'Timer off. Take the time you need.')); } }, 'Turn off the timer');
      clockEl = h('div.fx-interview-clock', h('span.fx-interview-clock-icon', { html: iconSvg('clock'), 'aria-hidden': 'true' }), time, h('span.fx-interview-bar', { 'aria-hidden': 'true' }, bar), off);
      timer = setInterval(() => {
        if (!el.isConnected) { stopTimer(); return; }
        const left = INTERVIEW_SECONDS - (Date.now() - t0) / 1000;
        time.textContent = clock(left);
        bar.style.width = `${Math.max(0, (left / INTERVIEW_SECONDS) * 100)}%`;
        if (left <= 0) {
          stopTimer();
          overTime = true;
          time.textContent = '0:00';
          clockEl.classList.add('is-up');
          said.textContent = 'The two minutes are over. Finish your thought, then check your explanation.';
          clockEl.append(h('span.small.muted', 'Two minutes are over. Finish your thought when you are ready.'));
        }
      }, 1000);
    }
    frame(
      h('div.row', h('h2.h3.grow', 'Explain this code'), h('span.tag', `${course.title}: ${lesson.title}`)),
      clockEl,
      codeBlock(snippet.code, snippet.lang || course.lang),
      h('div.card.stack.fx-interview-ask',
        h('label', { for: 'fx-interview-text' }, h('b', 'Your explanation')),
        h('ol.small.muted.fx-interview-steps', h('li', 'What does it do?'), h('li', 'Why does it work? Which idea makes it work?'), h('li', 'One edge case: when could it behave differently?')),
        input, count),
      said,
      h('div.row', done, h('button.btn.btn--ghost', { type: 'button', onclick: () => { log('fx_interview_skipped', { lessonId: lesson.id, itemId: snippet.id }); choose(); } }, 'Choose another piece')));
    setTimeout(() => input.focus(), 30);
  }

  // ---------------------------------------------------------------- self-check
  function check({ snippet, lesson, course, text, ms, timed, overTime }) {
    const rubric = buildRubric(snippet, lesson);
    const checks = [false, false, false];
    const scoreEl = h('p.small.muted', { 'aria-live': 'polite' }, `You checked 0 of ${POINTS} points.`);
    const points = rubric.map((r, i) => {
      const btn = h('button.btn.btn--ghost.btn--sm.fx-interview-point', { type: 'button', 'aria-pressed': 'false', onclick: () => {
        checks[i] = !checks[i];
        btn.setAttribute('aria-pressed', String(checks[i]));
        btn.classList.toggle('is-on', checks[i]);
        btn.replaceChildren(h('span', { html: iconSvg(checks[i] ? 'check' : 'plus'), 'aria-hidden': 'true' }), checks[i] ? 'I covered this' : 'Mark as covered');
        scoreEl.textContent = `You checked ${scoreOf(checks)} of ${POINTS} points.`;
      } }, h('span', { html: iconSvg('plus'), 'aria-hidden': 'true' }), 'Mark as covered');
      return h('div.card.stack.fx-interview-rubric',
        h('div.row', h('b.grow', `${i + 1}. ${r.label}`), btn),
        h('p.small', r.ask),
        h('div.fx-interview-look', h('span.small.muted', 'Look for'), md(r.look, 'small')));
    });
    const finish = () => {
      const entry = recordSession(state, { t: now(), lessonId: lesson.id, itemId: snippet.id, course: course.id, ms, timed, overTime, checks, text });
      save();
      log('fx_interview_finished', { lessonId: lesson.id, itemId: snippet.id, course: course.id, score: entry.score, ms: entry.ms, timed, overTime: entry.overTime, chars: text.length, text: text.slice(0, 1000) });
      after({ snippet, lesson, course, text, entry });
    };
    frame(
      h('div.row', h('h2.h3.grow', 'Check your explanation'), h('span.tag', `${course.title}: ${lesson.title}`)),
      md('Read each point and compare it with what you wrote. Be honest with yourself: this is practice, and nobody else sees it.', 'small.muted'),
      h('div.fx-interview-pair',
        codeBlock(snippet.code, snippet.lang || course.lang),
        h('div.card.stack.fx-interview-mine', h('span.small.muted', 'You wrote'), h('p.fx-interview-text', text))),
      ...points,
      scoreEl,
      h('div.row', h('button.btn.btn--primary', { type: 'button', onclick: finish }, 'Save and finish')));
  }

  // ---------------------------------------------------------------- after: Nova's feedback (optional) and next steps
  function after({ snippet, lesson, course, text, entry }) {
    const novaBox = h('div.stack');
    frame(
      h('h2.h3', 'Well done for practising'),
      md(`You gave yourself **${entry.score} of ${POINTS}** points${entry.timed ? `, in ${clock(entry.ms / 1000)} minutes` : ''}. Explaining code out loud or in writing gets easier every time you do it.`),
      novaBox,
      h('div.row',
        h('button.btn.btn--primary', { type: 'button', onclick: () => choose() }, 'Explain another piece'),
        h('a.btn.btn--ghost', { href: '#/learn' }, 'Back to learning')),
      historyCard());
    novaFeedback(novaBox, { snippet, lesson, course, text, entry });
  }

  async function novaFeedback(box, { snippet, lesson, course, text, entry }) {
    let chat;
    try { chat = await import('../ui/tutor-chat.js'); } catch { return; }
    if (!box.isConnected) return;
    const status = chat.novaStatus();
    if (status === 'study') return;
    if (status !== 'ok' || chat.teachNeedsNewServer()) {
      const why = status === 'signin' ? 'Nova can give you feedback on your explanation when you sign in.'
        : status === 'pro' ? 'With Pro, Nova can give you feedback on your explanation.'
          : 'Feedback from Nova on explanations needs the newest version of Nova, which is not switched on yet.';
      box.replaceChildren(h('p.small.muted', why));
      return;
    }
    const out = h('div.card.stack.fx-interview-nova', { 'aria-live': 'polite' });
    const askBtn = h('button.btn.btn--ghost', { type: 'button', onclick: async () => {
      askBtn.disabled = true;
      out.replaceChildren(h('span.tutor-dots', h('i'), h('i'), h('i')), h('span.sr', 'Nova is reading your explanation'));
      box.append(out);
      log('fx_interview_feedback', { lessonId: lesson.id, itemId: snippet.id });
      const teach = { task: 'code', title: lesson.title, concept: lesson.concept || '', goals: lesson.goals || [], lang: snippet.lang || course.lang, code: snippet.code, reference: snippet.explain };
      try {
        const reply = await chat.askTeachOnce(teach, text || '(The learner wrote nothing.)', { lessonId: lesson.id, itemId: snippet.id, screen: 'interview' });
        entry.feedback = true;
        save();
        out.replaceChildren(h('div.row', h('span.fx-interview-mark', { html: iconSvg('spark'), 'aria-hidden': 'true' }), h('b', 'Nova\'s feedback')), md(reply));
      } catch (e) {
        out.replaceChildren(h('p', chat.novaErrorText(e)));
        askBtn.disabled = e && e.code === 'old_server';
        if (!askBtn.disabled) askBtn.textContent = 'Try again';
      }
    } }, 'Ask Nova for feedback');
    box.replaceChildren(md('Nova can read your explanation and tell you what was clear and what to think about. Nova will not explain the code for you.', 'small.muted'), h('div.row', askBtn));
  }

  // ---------------------------------------------------------------- history
  function historyCard() {
    const { sessions } = readInterview(state);
    if (!sessions.length) return null;
    const rows = sessions.slice(-8).reverse().map((s) => {
      const lesson = catalog.findLesson(s.lessonId);
      return h('li.fx-interview-past',
        h('span.grow', h('b', lesson ? lesson.title : 'A lesson'), h('span.small.muted', ` ${formatDate(s.t)}`)),
        h('span.small', `${s.score} of ${POINTS}`), s.feedback ? h('span.tag', 'Nova') : null);
    });
    return h('div.card.stack',
      h('h2.h3', 'Your sessions'),
      h('p.small.muted', `${plural(sessions.length, 'session')} so far. Only you see these.`),
      h('ul.fx-interview-history', rows));
  }

  // From a lesson's button the lesson is chosen already; the learner still starts (and the timer) when ready.
  choose();
}

function groupByCourse(list) {
  const map = new Map();
  for (const x of list) {
    if (!map.has(x.course.id)) map.set(x.course.id, [x.course, []]);
    map.get(x.course.id)[1].push(x);
  }
  return [...map.values()];
}
