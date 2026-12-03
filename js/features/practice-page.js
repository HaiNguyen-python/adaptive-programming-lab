/**
 * The Practice hub page (#/practice): four ways to practise finished lessons, each with one sentence on why it
 * helps. The current course comes first. Loaded lazily by js/features/practice.js.
 */
import { h, md, plural } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { store } from '../store.js';
import { now, log } from '../app.js';
import * as catalog from '../catalog.js';
import { isDone } from '../engine/tutor.js';
import { strength } from '../engine/mastery.js';
import { bar } from '../ui/common.js';
import { lockedFor, currentCourse } from '../ui/learn.js';
import { peekPractice, ratingOf, levelOf } from './practice-data.js';
import { canPractise, launchGym, launchMix, launchBugs, launchTwoMinute, fixableBugs, twoMinuteKind } from './practice-modes.js';
import { pickConfusable } from './practice-mix.js';

let chosenCourse = null;     // the course picked on this page (this visit only)
let showAll = false;
let openedLogged = false;  // one fx_practice_opened per visit, not per re-render (the page re-renders after a session)
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => { if (!String(location.hash).startsWith('#/practice')) openedLogged = false; });

/** Courses with at least one finished lesson, the current course first. */
function practiceCourses(state) {
  const cur = currentCourse();
  const list = catalog.courses().filter((c) => c.lessons.some((l) => isDone(state, l.id)));
  list.sort((a, b) => (b === cur) - (a === cur));
  if (cur && !list.includes(cur)) list.unshift(cur);
  return list;
}

function modeCard({ icon, title, why, children, cls = '' }) {
  return h(`section.card.fxp-card${cls ? `.${cls}` : ''}`, { 'aria-label': title },
    h('div.fxp-card-head', h('span.fxp-ic', { html: iconSvg(icon) }), h('h2', title)),
    md(why, 'fxp-why'),
    children);
}

function lessonRow(state, lesson) {
  const r = ratingOf(state, lesson.id);
  const lv = levelOf(r);
  const tried = !!peekPractice(state).ratings[lesson.id];
  return h('li.fxp-lesson',
    h('div.grow',
      h('b', lesson.title),
      h('div.fxp-meta',
        h('span.small.muted', tried ? `Level ${lv.level} of 10` : 'Not practised here yet'),
        tried ? h('div.fxp-level', { role: 'img', 'aria-label': `Practice level ${lv.level} of 10` }, bar(lv.toNext, 'fxp-bar')) : null)),
    h('button.btn.btn--sm', { type: 'button', 'aria-label': `Practise ${lesson.title}`, onclick: () => launchGym(lesson) }, 'Practise'));
}

export function practicePage(el) {
  const state = store.state;
  const courses = practiceCourses(state);
  if (!chosenCourse || !courses.some((c) => c.id === chosenCourse)) chosenCourse = courses.length ? courses[0].id : null;
  const course = courses.find((c) => c.id === chosenCourse) || null;
  if (!openedLogged) { openedLogged = true; log('fx_practice_opened', { course: course ? course.id : null }); }

  const head = h('div.fxp-head',
    h('h1', 'Practice'),
    md('Short practice on lessons you have finished. It keeps ideas fresh and never moves your memory checks.', 'muted'));

  if (!course || !course.lessons.some((l) => isDone(state, l.id))) {
    el.replaceChildren(h('div.page.page--wide.fxp', head,
      h('div.card.fxp-empty', h('span.fxp-ic', { html: iconSvg('target') }),
        h('div.stack', h('h2', 'Finish your first lesson'), md('Practice uses lessons you have finished. Start one on Learn, then come back here.'),
          h('div.row', h('a.btn.btn--primary', { href: '#/learn' }, 'Go to Learn'))))));
    return;
  }

  const t = now();
  const done = course.lessons.filter((l) => isDone(state, l.id));
  const ready = done.filter((l) => !lockedFor(state, l));
  const waiting = done.length - ready.length;

  // Course picker: only when there is more than one course with finished lessons.
  const picker = courses.length > 1 ? h('div.fxp-courses', { role: 'group', 'aria-label': 'Course' },
    courses.map((c) => h(`button.fxp-chip${c.id === course.id ? '.is-on' : ''}`, {
      type: 'button', 'aria-pressed': c.id === course.id ? 'true' : 'false',
      onclick: () => { chosenCourse = c.id; showAll = false; practicePage(el); },
    }, c.title))) : null;

  // 2-minute mode
  const quick = twoMinuteKind(state, course);
  const quickCard = h('section.card.fxp-quick', { 'aria-label': '2-minute practice' },
    h('span.fxp-ic', { html: iconSvg('clock') }),
    h('div.grow',
      h('h2', '2-minute practice'),
      md(quick === 'memory' ? 'A memory check is ready: one question from memory, about a minute.'
        : 'Three quick questions from the ideas that have faded the most. Good for a short moment.', 'small')),
    h('button.btn.btn--primary', { type: 'button', disabled: !quick, onclick: () => launchTwoMinute({ from: 'hub', course }) }, 'Start'));

  // Unlimited practice
  const order = ready.map((l) => ({ l, s: strength(state.concepts[l.id], t) })).sort((a, b) => a.s - b.s).map((x) => x.l);
  const shown = showAll ? order : order.slice(0, 5);
  const gym = modeCard({
    icon: 'target', title: 'Unlimited practice',
    why: 'Fresh questions on one idea, often with new numbers and names each time. Bringing an idea back from memory (**retrieval**) is what makes it stick.',
    children: [
      h('p.small.muted.fxp-count', ready.length ? `${plural(ready.length, 'idea')} ready${waiting ? `, ${waiting} waiting for a memory check first` : ''}` : 'Your finished ideas are waiting for their memory checks first.'),
      shown.length ? h('ul.fxp-lessons', shown.map((l) => lessonRow(state, l))) : null,
      order.length > 5 ? h('button.btn.btn--quiet.btn--sm', { type: 'button', onclick: () => { showAll = !showAll; practicePage(el); } }, showAll ? 'Show fewer' : `Show all ${order.length}`) : null,
    ],
  });

  // Which idea fits?
  const canMix = !!pickConfusable(course, (l) => ready.includes(l), () => 0.5);
  const mix = modeCard({
    icon: 'paths', title: 'Which idea fits?',
    why: 'Two or three ideas that look alike, mixed together. Deciding which idea a question needs (**interleaving**) helps you pick the right tool later.',
    children: [
      h('p.small.muted.fxp-count', canMix ? 'Before each question you say which idea it is about.' : 'Finish two lessons from the same part of this course to open this.'),
      h('div.row', h('button.btn.btn--sm', { type: 'button', disabled: !canMix, onclick: () => launchMix(course) }, 'Start a mix')),
    ],
  });

  // Your bug collection
  const all = peekPractice(state).bugs;
  const fixable = fixableBugs(state);
  const fixedCount = all.filter((b) => b.fixed).length;
  const later = all.filter((b) => !b.fixed).length - fixable.length;
  const bugs = modeCard({
    icon: 'wrench', title: 'Your bug collection',
    why: 'When code you write or fill in is not right yet, it is kept here. Finding the bug in your own earlier attempt is a strong way to **learn from mistakes**.',
    children: [
      h('p.small.muted.fxp-count', fixable.length
        ? `${plural(fixable.length, 'bug')} to fix${fixedCount ? `, ${fixedCount} fixed so far` : ''}${later > 0 ? `, ${later} more after their lessons are ready` : ''}`
        : all.length ? `Nothing to fix right now${fixedCount ? `. ${fixedCount} fixed so far` : ''}.` : 'Empty for now. Mistakes are welcome here: they are how you learn.'),
      h('div.row', h('button.btn.btn--sm', { type: 'button', disabled: !fixable.length, onclick: () => launchBugs() }, 'Start a bug hunt')),
      md('Only your own code is kept, with your progress on this device (and in your own account if you sign in). It is not shared with anyone.', 'fxp-privacy'),
    ],
  });

  el.replaceChildren(h('div.page.page--wide.fxp', head, picker, quickCard, h('div.fxp-grid', gym, mix, bugs),
    h('p.small.muted.fxp-foot', 'Practice here gives XP. Your memory checks keep their own schedule, and an idea with a memory check due waits until you have taken it.')));
}
