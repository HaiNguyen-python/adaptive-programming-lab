// Growth feature: the Practice hub (docs/GROWTH_BRIEF.md). One page, #/practice, with four ways to practise
// finished lessons: unlimited practice on one idea, "Which idea fits?" (look-alike ideas mixed), the learner's own
// bug collection, and a 2-minute mode. This module only registers hooks; the page and the modes load lazily.
import { h, md } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { save } from '../store.js';
import { log, now } from '../app.js';
import * as catalog from '../catalog.js';
import { dayKey, dueConcepts } from '../engine/mastery.js';
import { bar } from '../ui/common.js';
import { register, registerPage, registerNav, registerDrillSummary, on } from './registry.js';
import {
  practiceData, peekPractice, saveBug, markBugFixed, updateRating, recordItemStat, itemDifficulty, ratingOf, levelOf, codeFromAnswer,
} from './practice-data.js';

const PRACTICE_KINDS = ['practice-gym', 'practice-quick', 'practice-mix', 'practice-bugs'];

registerNav({ id: 'practice', label: 'Practice', icon: 'target' });
registerPage('practice', (el) => import('./practice-page.js').then((m) => m.practicePage(el)));

// ---------------------------------------------------------------- answers (quick: runs after every graded attempt)

on('itemChecked', ({ state, session, entry, item, correct, attempt, answer }) => {
  if (!state || !item || !entry) return;
  const kind = session && session.drill ? session.drill.kind : null;
  const fx = item.fx || {};
  const t = now();
  if (kind === 'practice-bugs') {
    if (correct && fx.bug && markBugFixed(state, fx.bug, t)) {
      log('fx_practice_bug_fixed', { itemId: fx.base || item.id, lessonId: entry.lessonId, attempt });
      save();
    }
    return;   // a wrong try at fixing an old bug is not kept as a new one
  }
  if (PRACTICE_KINDS.includes(kind) && attempt === 1 && !fx.idea) {
    updateRating(state, entry.lessonId, Number.isFinite(fx.diff) ? fx.diff : itemDifficulty(item), correct, t);
    recordItemStat(state, fx.base || item.id, correct, t);
    save();
  }
  // The bug collection: the learner's own wrong code for a write or fill task (not for new versions of a task).
  if (!correct && (item.kind === 'write' || item.kind === 'fill') && !fx.variant && !fx.bug) {
    const bug = saveBug(state, { itemId: item.id, lessonId: entry.lessonId, kind: item.kind, code: codeFromAnswer(answer), starter: item.starter || '' }, t);
    if (bug) {
      if (bug.n === 1) log('fx_practice_bug_saved', { itemId: item.id, lessonId: entry.lessonId, kind: item.kind });
      save();
    }
  }
});

// ---------------------------------------------------------------- Learn: the 2-minute notice

const doneCount = (state) => Object.values(state.lessons || {}).filter((l) => l && l.done).length;

register('notices', ({ state, course }) => {
  if (doneCount(state) < 3) return null;
  // Once a day is enough: after a 2-minute session today the row is not shown again until tomorrow.
  if (peekPractice(state).quickDay === dayKey(now())) return null;
  const due = dueConcepts(state, now(), catalog.allLessonIds()).length > 0;
  if (!due && (!course || !course.lessons.some((l) => state.lessons[l.id] && state.lessons[l.id].done))) return null;
  return h('div.notice.notice--fxp', h('span.notice-ic', { html: iconSvg('clock') }),
    h('div.grow', h('h2.notice-title', '2-minute practice'), h('p', due
      ? 'One memory check from your lessons, about a minute. Good for a short break.'
      : 'Three quick questions from ideas you have finished. Good for a short break.')),
    h('button.btn.btn--sm', { type: 'button', onclick: () => import('./practice-modes.js').then((m) => m.launchTwoMinute({ from: 'notice', course })) }, 'Start'));
});

// ---------------------------------------------------------------- drill summaries

/** "Again": finish the summary and start 5 more (the mode's onClose starts them). */
function againButton(session, label) {
  return h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: (e) => {
    session.fxAgain = true;
    log('fx_practice_again', { mode: session.drill.kind.replace('practice-', '') });
    const main = e.target.closest('.player') && e.target.closest('.player').querySelector('.player-bar .btn--lg');
    if (main) main.click();
  } }, label);
}

function logFinished(session, extra) {
  if (session.fxLogged) return;
  session.fxLogged = true;
  const qs = session.results.filter((r) => !String(r.itemId).endsWith('~idea'));
  log('fx_practice_finished', { mode: session.drill.kind.replace('practice-', ''), items: qs.length, right: qs.filter((r) => r.firstTry).length, ...extra });
}

registerDrillSummary('practice-gym', ({ session, state }) => {
  const meta = session.drill.meta || {};
  const lesson = catalog.findLesson(meta.lessonId);
  const r = ratingOf(state, meta.lessonId);
  const lv = levelOf(r);
  const was = levelOf(Number.isFinite(meta.before) ? meta.before : r).level;
  logFinished(session, { lessonId: meta.lessonId, rating: r, before: meta.before });
  return h('div.note-card.fxp-sum', { html: iconSvg('target', 'ic') }, h('div.stack',
    h('h4', `Practice level ${lv.level} of 10`),
    h('div.fxp-level', { role: 'img', 'aria-label': `Practice level ${lv.level} of 10` }, bar(lv.toNext, 'fxp-bar')),
    md(lv.level > was ? `Up from level ${was}${lesson ? ` for **${lesson.title}**` : ''}. The next questions will be a little harder.`
      : lv.level < was ? 'The next questions will be a little easier, so you can build up again.'
        : `This level is only for you${lesson ? `, for **${lesson.title}**` : ''}. It follows how you answer on your first try.`, 'small'),
    h('div.row', againButton(session, '5 more questions'))));
});

registerDrillSummary('practice-quick', ({ session }) => {
  logFinished(session, {});
  return h('div.note-card', { html: iconSvg('clock', 'ic') }, h('div',
    h('h4', 'Short and useful'), md('A few questions from memory now and then help ideas last. The Practice page has more when you have time.', 'small')));
});

registerDrillSummary('practice-mix', ({ session }) => {
  const ideas = session.results.filter((r) => String(r.itemId).endsWith('~idea'));
  const right = ideas.filter((r) => r.firstTry).length;
  logFinished(session, { lessons: (session.drill.meta || {}).lessons, ideas: ideas.length, ideasRight: right });
  return h('div.note-card', { html: iconSvg('paths', 'ic') }, h('div.stack',
    h('h4', `You named the idea ${right} of ${ideas.length} times`),
    md('Telling look-alike ideas apart is hard work, and that is why it helps: later you will know which one a task needs.', 'small'),
    h('div.row', againButton(session, 'Mix again'))));
});

registerDrillSummary('practice-bugs', ({ session, state }) => {
  const fixed = session.results.filter((r) => String(r.itemId).endsWith('~fix') && r.correct).length;
  const left = peekPractice(state).bugs.filter((b) => !b.fixed).length;
  logFinished(session, { fixed });
  return h('div.note-card', { html: iconSvg('wrench', 'ic') }, h('div.stack',
    h('h4', fixed ? `You fixed ${fixed === 1 ? 'one bug' : `${fixed} bugs`} in your own code` : 'Bugs can take a few tries'),
    md(left ? `${left === 1 ? 'One more is' : `${left} more are`} waiting in your bug collection.` : 'Your bug collection is empty for now.', 'small'),
    left ? h('div.row', againButton(session, 'Fix more')) : null));
});

