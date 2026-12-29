/**
 * The start-of-session briefing: a full-screen page a returning learner meets before anything else. It shows what they
 * did last time, a ready plan for today that fits the time they have, and a few true words to start on. The plan stays
 * available all day (Today on the Universe page) and ticks itself off. Never in a study (the short splash stays there).
 */
import { h } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { nova } from '../lib/art.js';
import { planetEl, planetOf } from '../lib/planets.js';
import { store, save } from '../store.js';
import { now, log } from '../app.js';
import * as catalog from '../catalog.js';
import { nextLesson } from '../engine/tutor.js';
import { greetingWord, friendlyName, daysAway } from '../engine/hero.js';
import { dailyPick, dailyDoneToday, dailyTriedToday } from '../engine/habits.js';
import { dayKey } from '../engine/mastery.js';
import { lastSession, planFor, planMinutes, stepDone, cheer, todaySoFar, agoText, joinNames, MINUTES } from '../engine/briefing.js';
import { dueText, homeworkStatus } from '../engine/homework-core.js';
import { cachedHomework, loadHomework, openHomework } from '../homework.js';
import { currentCourse, dueCount, launchDaily, launchLesson, launchNotebook, launchReview, lessonPracticeSession, lockedLessonIds, notebookEntries } from './learn.js';
import { openPlayer } from './player.js';
import { needsPro } from './pro.js';
import { reducedMotion, welcomeSky } from './welcome.js';
import { account } from '../account.js';

const titleOf = (id) => { const l = catalog.findLesson(id); return l ? l.title : 'A lesson'; };
let open = null;

/** A lesson the learner can open in another course (one they have started first), when this course has none for them. */
function elsewhere(state, course) {
  const free = catalog.courses().filter((c) => c !== course).map((c) => ({ c, l: nextLesson(state, c) })).filter((x) => x.l && !needsPro(x.c, x.l, state));
  const started = free.find((x) => x.c.lessons.some((l) => state.lessons[l.id] && state.lessons[l.id].done));
  return (started || free[0] || { l: null }).l;
}

/** What today's plan can be made of, from the state right now. */
function sources(state) {
  const course = currentCourse();
  const next = course ? nextLesson(state, course) : null;
  const homework = openHomework(state, now()).flatMap((hw) => homeworkStatus(hw, state, now()).items.filter((it) => !it.done)
    .map((item) => ({ hw, item, lesson: catalog.findLesson(item.l) }))).filter((x) => x.lesson)
    .sort((a, b) => (Date.parse(a.hw.due_at || '') || Infinity) - (Date.parse(b.hw.due_at || '') || Infinity)).slice(0, 4);
  // Ideas to use again: what went wrong last time, then what was learned last (never one that is waiting for its memory check).
  const last = lastSession(state, now());
  const locked = new Set(lockedLessonIds(state));
  const practice = [...new Set([...(last ? last.shaky : []), ...(last ? last.lessons.slice().reverse() : [])])]
    .filter((id) => catalog.findLesson(id) && state.lessons[id] && state.lessons[id].done && !locked.has(id)).slice(0, 2);
  return {
    practice, course, due: dueCount(), homework, next: next && !needsPro(course, next, state) ? next : elsewhere(state, course),
    mistakes: notebookEntries(state).length,
    daily: !!course && !dailyDoneToday(state, now()) && !dailyTriedToday(state, now()) && !!dailyPick(course, state, now(), new Set(lockedLessonIds(state))),
  };
}
const current = (state) => ({
  due: dueCount(), mistakes: notebookEntries(state).length,
  homeworkDone: (hwId, lessonId, kind) => {
    const hw = cachedHomework().find((x) => x.id === hwId);
    if (!hw) return true;   // taken back by the teacher
    const it = homeworkStatus(hw, state, now()).items.find((x) => x.l === lessonId && x.k === kind);
    return !it || it.done;
  },
});

/** Today's plan (made once a day, and again when the learner changes the time). */
export function todaysPlan(state, { minutes = null, fresh = false } = {}) {
  const day = dayKey(now());
  const b = state.brief;
  if (!fresh && minutes === null && b && b.day === day && Array.isArray(b.steps) && b.steps.length) return b;
  const mins = minutes || (b && MINUTES.includes(b.minutes) ? b.minutes : 20);
  state.brief = { day, minutes: mins, steps: planFor(mins, sources(state)).map((s) => ({ ...s, t: now() })), t: (b && b.day === day && b.t) || 0 };
  save();
  return state.brief;
}
/** How many steps are left today (for the badge on the Universe page), or 0 when no plan was made today. */
export function stepsLeft(state) {
  const b = state && state.brief;
  if (!b || b.day !== dayKey(now()) || !Array.isArray(b.steps)) return 0;
  const cur = current(state);
  return b.steps.filter((s) => !stepDone(s, state, now(), cur)).length;
}

const STEP = {
  memory: (s) => ({ icon: 'brain', title: `${s.n} memory ${s.n === 1 ? 'check' : 'checks'}`, sub: 'Things you learned before, answered from memory' }),
  notebook: (s) => ({ icon: 'notebook', title: `${s.n} ${s.n === 1 ? 'question' : 'questions'} from your notebook`, sub: 'Ones you missed. Get them right to clear them' }),
  practice: (s) => ({ icon: 'target', title: `Practise ${titleOf(s.id)}`, sub: 'A few fresh questions on it' }),
  daily: () => ({ icon: 'calendar', title: 'Daily challenge', sub: 'One question, new every day' }),
  lesson: (s) => ({ icon: 'rocket', title: titleOf(s.id), sub: (() => { const c = catalog.courseOf(s.id); return c && c !== currentCourse() ? `New lesson in ${c.title}` : 'New lesson'; })() }),
  homework: (s) => {
    const hw = cachedHomework().find((x) => x.id === s.hw);
    return { icon: 'school', title: `${s.kind === 'practice' ? 'Practise ' : ''}${titleOf(s.id)}`, sub: hw ? `Homework, ${dueText(hw.due_at, now()).replace(/^./, (c) => c.toLowerCase())}` : 'Homework' };
  },
};
function run(step) {
  const course = currentCourse();
  if (step.k === 'memory') launchReview();
  else if (step.k === 'notebook') launchNotebook();
  else if (step.k === 'daily') { if (course) launchDaily(course); } else {
    const c = catalog.courseOf(step.id);
    const l = catalog.findLesson(step.id);
    if (!c || !l) return;
    startHomeworkItem(c, l, step.k === 'homework' ? step.kind : step.k);
  }
}
/** Open one homework item: the lesson itself, or five questions on it. */
export function startHomeworkItem(course, lesson, kind) {
  if (kind === 'practice') {
    const session = lessonPracticeSession(course, lesson);
    if (session) { openPlayer({ session, course }); return; }
    if (dueCount(course)) { launchReview({ course, lesson }); return; }
  }
  launchLesson(course, lesson);
}

function lastCard(state, last) {
  const course = last && last.lessons.length ? catalog.courseOf(last.lessons[last.lessons.length - 1]) : currentCourse();
  if (!last) return null;
  const learned = last.lessons.map((id) => ({ id, goal: (catalog.findLesson(id) || { goals: [] }).goals[0] }));
  const again = last.shaky.slice(0, 3);
  return h('section.bf-card.bf-last', { 'aria-label': 'Last time' },
    h('header', course ? planetEl(course.id, { size: 74, label: '', eager: true }) : null,
      h('div', h('h2', `Last time, ${agoText(last.days)}`), h('p', course ? `${course.title} on ${planetOf(course.id).name}` : ''))),
    learned.length ? h('ul.bf-learned', learned.slice(-4).map((x) => h('li', h('b', titleOf(x.id)), x.goal ? h('span', String(x.goal).replace(/[`*]/g, '')) : null)))
      : h('p.bf-text', last.total ? `You practised ${joinNames(last.strong.concat(last.shaky).slice(0, 3).map(titleOf))}.` : 'You kept your streak alive.'),
    last.total ? h('p.bf-text', h('b', `${last.right} of ${last.total}`), ` right without help${last.right === last.total ? '. Every one of them.' : '.'}`) : null,
    again.length ? h('p.bf-again', h('span', 'Worth another look: '), joinNames(again.map(titleOf))) : null);
}

/** Open the briefing. `auto`: it opened by itself at the start of a visit. */
export function openBriefing({ auto = false, onClose } = {}) {
  if (open) return;
  const state = store.state;
  const appEl = document.getElementById('app');
  const before = document.activeElement;
  let plan = todaysPlan(state);
  plan.t = now(); save();
  const last = lastSession(state, now());
  log('fx_briefing_opened', { auto, steps: plan.steps.length, minutes: plan.minutes });
  const name = friendlyName(state.profile && state.profile.name);
  const word = greetingWord({ hour: new Date(now()).getHours(), away: daysAway(state, now()), started: true });
  const course = currentCourse();
  const next = course ? nextLesson(state, course) : null;
  const unit = next ? course.units.find((u) => u.id === next.unitId) : null;
  const unitLeft = unit ? { title: unit.title, left: unit.lessons.filter((l) => !(state.lessons[l.id] && state.lessons[l.id].done)).length } : null;

  const body = h('div.bf-plan-body');
  let lastEl = lastCard(state, last);
  const close = (then) => {
    if (!open) return;
    open = null;
    document.removeEventListener('keydown', onKey, true);
    if (appEl) appEl.inert = false;
    const done = () => { root.remove(); if (!then && before && before.isConnected && before.focus) before.focus({ preventScroll: true }); if (onClose) onClose(); if (then) then(); };
    if (reducedMotion()) done(); else { root.classList.add('is-leaving'); setTimeout(done, 240); }
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const items = [...root.querySelectorAll('button:not([disabled]), a[href]')];
    if (!items.length) return;
    if (e.shiftKey && document.activeElement === items[0]) { e.preventDefault(); items[items.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === items[items.length - 1]) { e.preventDefault(); items[0].focus(); }
  };

  const say = h('p.bf-say');
  function paint() {
    const cur = current(state);
    const steps = plan.steps.map((s) => ({ s, done: stepDone(s, state, now(), cur), ...STEP[s.k](s) }));
    const left = steps.filter((x) => !x.done);
    const first = left[0];
    const finished = steps.length > 0 && !left.length;
    const words = finished ? closing(state) : cheer({ state, now: now(), last, titleOf, unitLeft });
    say.replaceChildren(h('span', words[0]), ' ', h('span', words[1] || ''));
    const go = h('button.btn.btn--primary.btn--lg.bf-go', { type: 'button', onclick: () => {
      if (!first) { close(); return; }
      log('fx_briefing_start', { step: first.s.k, at: steps.indexOf(first) });
      close(() => run(first.s));
    } }, first ? (left.length === steps.length ? `Start: ${first.title}` : `Next: ${first.title}`) : 'Look around');
    body.replaceChildren(
      h('header.bf-plan-head',
        h('div', h('h2', finished ? 'Today\'s plan is done' : 'Your plan for today'),
          h('p', finished ? 'Anything more is a bonus.' : steps.length ? `About ${planMinutes(left.map((x) => x.s))} minutes` : 'Nothing is waiting. Pick any planet you like.')),
        finished ? null : h('div.bf-mins', { role: 'group', 'aria-label': 'How much time do you have?' }, MINUTES.map((m) => h('button', {
          type: 'button', 'aria-pressed': String(plan.minutes === m),
          onclick: () => { plan = todaysPlan(state, { minutes: m }); plan.t = now(); save(); paint(); root.querySelector(`.bf-mins [aria-pressed="true"]`).focus(); },
        }, `${m} min`)))),
      h('ol.bf-steps', steps.map((x, i) => h(`li${x.done ? '.is-done' : x === first ? '.is-next' : ''}`,
        h('button', { type: 'button', onclick: () => { log('fx_briefing_start', { step: x.s.k, at: i }); close(() => run(x.s)); } },
          h('span.bf-dot', { 'aria-hidden': 'true', html: x.done ? iconSvg('check') : '' }, x.done ? null : h('img', { src: `assets/img/ui/${x.icon}.webp`, alt: '', width: 34, height: 34 })),
          h('span.bf-step-text', h('b', x.title), h('small', x.sub)),
          h('span.bf-min', x.done ? 'Done' : `${x.s.min} min`))))),
      h('div.bf-actions', go, first ? h('button.bf-skip', { type: 'button', onclick: () => close() }, 'Look around first') : null));
  }

  const root = h('div.briefing', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'bf-title' },
    welcomeSky(),
    h('div.bf-in',
      h('header.bf-top',
        h('span.bf-nova', { 'aria-hidden': 'true' }, nova('cheer', state.profile && state.profile.color)),
        h('div.bf-words', h('h1', { id: 'bf-title' }, name ? `${word}, ${name}!` : `${word}!`), say)),
      h('div.bf-cols', lastEl, h('section.bf-card.bf-plan', { 'aria-label': 'Your plan for today' }, body))));
  paint();
  document.body.append(root);
  open = root;
  if (appEl) appEl.inert = true;
  document.addEventListener('keydown', onKey, true);
  const f = root.querySelector('.bf-go'); if (f) f.focus({ preventScroll: true });
  // The learner's other courses arrive a moment later: their memory checks belong in the plan too.
  const offCatalog = catalog.onCatalogChange(() => {
    offCatalog();
    if (!open || !root.isConnected) return;
    const again = lastCard(state, last);
    if (lastEl && again) { again.style.animation = 'none'; lastEl.replaceWith(again); lastEl = again; }
    if (!plan.steps.some((s) => stepDone(s, state, now(), current(state)))) { plan = todaysPlan(state, { fresh: true }); plan.t = now(); save(); }
    paint();
  });
  // Homework set since the last visit: ask the server once, and add it to a plan that has not been started.
  if (account()) loadHomework({ force: auto }).then(() => {
    if (!open || !root.isConnected) return;
    const known = new Set(plan.steps.filter((s) => s.k === 'homework').map((s) => `${s.hw}/${s.id}/${s.kind}`));
    const fresh = sources(state).homework.some((x) => !known.has(`${x.hw.id}/${x.item.l}/${x.item.k}`));
    const started = plan.steps.some((s) => stepDone(s, state, now(), current(state)));
    if (fresh && !started) { plan = todaysPlan(state, { fresh: true }); plan.t = now(); save(); paint(); }
  }).catch(() => {});
}

function closing(state) {
  const t = todaySoFar(state, now());
  if (t.lessons.length) return [`Today you learned ${joinNames(t.lessons.slice(-2).map(titleOf))}.`, 'Sleep on it. Tomorrow a short check helps it stay.'];
  if (t.total) return [`You answered ${t.right} of ${t.total} questions right on your own today.`, 'That is what keeps an idea for good.'];
  return ['You did what you planned.', 'See you next time.'];
}
