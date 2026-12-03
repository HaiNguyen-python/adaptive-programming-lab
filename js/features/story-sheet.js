// Story mode: the reading sheet (premise and chapters). Imported only when the learner opens a story.
import { h, md } from '../lib/dom.js';
import { plainText } from '../lib/speech.js';
import { store, save } from '../store.js';
import { log, emitChange } from '../app.js';
import { openSheet, switchEl, toast } from '../ui/common.js';
import { listenButton } from '../ui/listen.js';
import { chapterPhase, markRead, markSeen, setStoriesOff, storyState } from './story.js';

/** Read aloud: only when the browser can speak and the Listen setting is on (listenButton returns null otherwise). */
function listenRow(getText) {
  const btn = listenButton(getText);
  return btn ? h('div.story-listen', btn) : null;
}

/** The switch that hides stories. It sits in the sheet itself; Me offers the way back. */
function hideRow(close, courseId) {
  return h('div.story-hide',
    h('div.grow', h('b', 'Show course stories'), h('p', 'You can turn them on again on the Me page.')),
    switchEl(!storyState(store.state).off, (on) => {
      if (on) return;
      close();
      setStoriesOff(store.state, true, courseId);
      toast('Stories are hidden. You can show them again on the Me page.', 'book');
    }, 'Show course stories'));
}

/** The premise of a course's story, with a way into chapter 1. */
export function openPremise({ story, course }) {
  const state = store.state;
  markSeen(state, course.id);
  log('fx_story_premise_opened', { course: course.id });
  const first = course.units.find((u) => story.chapters[u.id]);
  let sheet = null;
  const close = () => sheet && sheet.close();
  const body = h('div.stack.story-sheet',
    h('p.story-kicker', `${course.title}: the story`),
    md(story.premise, 'story-text'),
    h('p.small.story-note', 'Each unit of the course is one chapter. A chapter tells you where the story goes; the lessons teach the code.'),
    listenRow(() => `${story.title}. ${plainText(story.premise)}`),
    hideRow(close, course.id));
  sheet = openSheet({
    title: story.title,
    body,
    foot: [
      h('button.btn.btn--ghost', { type: 'button', onclick: close }, 'Close'),
      first ? h('button.btn.btn--primary', { type: 'button', onclick: () => { close(); openChapter({ story, course, unit: first, index: course.units.indexOf(first) }); } }, 'Read chapter 1') : null,
    ],
  });
  return sheet;
}

/** A chapter: the intro, and the outro once the unit is finished. */
export function openChapter({ story, course, unit, index }) {
  const state = store.state;
  const ch = story.chapters[unit.id];
  if (!ch) return null;
  const done = chapterPhase(state, unit) === 'done';
  markSeen(state, course.id);
  log('fx_story_chapter_opened', { course: course.id, unit: unit.id, part: done ? 'outro' : 'intro' });
  let sheet = null;
  const close = () => sheet && sheet.close();
  const speech = () => [`Chapter ${index + 1}. ${ch.title}.`, plainText(ch.intro), done ? `Chapter complete. ${plainText(ch.outro)}` : ''].join(' ').trim();
  const body = h('div.stack.story-sheet',
    h('p.story-kicker', story.title),
    md(ch.intro, 'story-text'),
    done
      ? h('div.story-end', h('h3', 'Chapter complete'), md(ch.outro, 'story-text'))
      : h('p.small.story-note', `The end of this chapter opens when you finish the unit "${unit.title}".`),
    listenRow(speech),
    hideRow(close, course.id));
  const finish = () => {
    const a = markRead(state, unit.id);
    const b = done ? markRead(state, `${unit.id}:end`) : false;
    save();
    log('fx_story_chapter_read', { course: course.id, unit: unit.id, part: done ? 'outro' : 'intro', again: !(a || b) || undefined });
    close();
    if (a || b) emitChange(); // the card's button label changes
  };
  sheet = openSheet({
    title: `Chapter ${index + 1}: ${ch.title}`,
    body,
    foot: [
      h('button.btn.btn--ghost', { type: 'button', onclick: close }, 'Close'),
      h('button.btn.btn--primary', { type: 'button', onclick: finish }, 'Done reading'),
    ],
  });
  return sheet;
}
