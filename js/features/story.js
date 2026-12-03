// Growth feature: story mode. See docs/GROWTH_BRIEF.md.
//
// Each course may have a light storyline in content/stories/<courseId>.js: a premise and, for every unit, a chapter
// with an intro (read before the unit) and an outro (it opens when the unit is finished). Stories add meaning, not
// rewards and not new technical content. A missing file means the course has no story. Off in a study (the registry
// calls no hooks there), and the learner can hide stories (state.fx.story.off).
//
// This module stays light: the course map card and the notice. The reading sheet lives in story-sheet.js and is
// imported only when the learner opens a chapter.
import { h } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { store, save } from '../store.js';
import { log, emitChange } from '../app.js';
import { isDone } from '../engine/tutor.js';
import { register, featuresOn } from './registry.js';

// ---------------------------------------------------------------- loading (lazy, cached per course)

const cache = new Map();    // courseId -> story object, or null when the course has no story
const pending = new Map();  // courseId -> Promise while loading

/** Check a story file's shape, so a broken file shows nothing instead of breaking the course map. */
export function validStory(story, courseId) {
  if (!story || typeof story !== 'object') return false;
  if (story.course !== courseId || typeof story.title !== 'string' || typeof story.premise !== 'string') return false;
  if (!story.chapters || typeof story.chapters !== 'object') return false;
  return Object.values(story.chapters).every((c) => c && typeof c.title === 'string' && typeof c.intro === 'string' && typeof c.outro === 'string');
}

/** The story of a course: a Promise of the story, or of null when there is none. */
export function loadStory(courseId) {
  const id = String(courseId || '');
  if (cache.has(id)) return Promise.resolve(cache.get(id));
  if (pending.has(id)) return pending.get(id);
  if (!/^[a-z0-9-]+$/.test(id)) { cache.set(id, null); return Promise.resolve(null); }
  const p = import(`../../content/stories/${id}.js`)
    .then((m) => (validStory(m && m.default, id) ? m.default : null))
    .catch(() => null)
    .then((story) => { cache.set(id, story); pending.delete(id); return story; });
  pending.set(id, p);
  return p;
}

/** The story if it is already loaded: the story, null (no story) or undefined (not loaded yet). */
export const storyFor = (courseId) => cache.get(String(courseId || ''));

// ---------------------------------------------------------------- saved data

/** state.fx.story, created when first needed: { off, seen: { courseId: 1 }, read: ['unitId', 'unitId:end'] } */
export function storyState(state, create = false) {
  const fx = state.fx || (create ? (state.fx = {}) : null);
  if (!fx) return { off: false, seen: {}, read: [] };
  if (!fx.story) {
    if (!create) return { off: false, seen: {}, read: [] };
    fx.story = { off: false, seen: {}, read: [] };
  }
  const s = fx.story;
  if (!s.seen || typeof s.seen !== 'object') s.seen = {};
  if (!Array.isArray(s.read)) s.read = [];
  return s;
}

export const storiesOn = (state) => featuresOn(state) && !storyState(state).off;

const READ_CAP = 400;
/** Remember that a chapter part was read (key 'unitId' for the intro, 'unitId:end' for the outro). */
export function markRead(state, key) {
  const s = storyState(state, true);
  if (s.read.includes(key)) return false;
  s.read.push(key);
  if (s.read.length > READ_CAP) s.read.splice(0, s.read.length - READ_CAP);
  return true;
}
export const wasRead = (state, key) => storyState(state).read.includes(key);

/** Hide or show stories. Logs the change (never in a study: stories are not reachable there). */
export function setStoriesOff(state, off, courseId = null) {
  storyState(state, true).off = !!off;
  save();
  if (featuresOn(state)) log(off ? 'fx_story_hidden' : 'fx_story_shown', { course: courseId || undefined });
  emitChange();
}

// ---------------------------------------------------------------- what a unit's chapter shows

/** 'before' (no lesson done), 'reading' (started) or 'done' (every lesson done). */
export function chapterPhase(state, unit) {
  const lessons = (unit && unit.lessons) || [];
  const done = lessons.filter((l) => isDone(state, l.id)).length;
  if (lessons.length && done === lessons.length) return 'done';
  return done ? 'reading' : 'before';
}

const openSheet = (what, args) => import('./story-sheet.js')
  .then((m) => m[what](args))
  .catch((e) => console.error('story sheet failed', e));

/** A slot that fills in once the course's story has loaded (the hooks are synchronous; the story file is not). */
function whenLoaded(courseId, build) {
  const story = storyFor(courseId);
  if (story === null) return null;
  if (story) return build(story);
  const slot = h('div.story-slot');
  loadStory(courseId).then((s) => {
    if (!s || !slot.isConnected || !storiesOn(store.state)) return;
    const el = build(s);
    if (el) slot.replaceWith(el);
  });
  return slot;
}

/** The small chapter card under a unit header on the course map. */
export function chapterCard({ state, course, unit, index }) {
  if (!storiesOn(state) || !course || !unit) return null;
  return whenLoaded(course.id, (story) => {
    const ch = story.chapters[unit.id];
    if (!ch) return null;
    const phase = chapterPhase(state, unit);
    const done = phase === 'done';
    const endNew = done && !wasRead(state, `${unit.id}:end`);
    const label = done ? (endNew ? 'Read the ending' : 'Read again') : wasRead(state, unit.id) ? 'Read again' : 'Read chapter';
    return h(`div.story-card${done ? '.is-done' : ''}`,
      h('span.story-ic', { html: iconSvg(done ? 'check' : 'book'), 'aria-hidden': 'true' }),
      h('div.grow',
        h('span.story-kicker', done ? `Chapter ${index + 1}: complete` : `Chapter ${index + 1}`),
        h('b.story-title', ch.title)),
      h(`button.btn.btn--sm${endNew ? '.btn--primary' : '.btn--ghost'}`, {
        type: 'button',
        'aria-label': `${label}: chapter ${index + 1}, ${ch.title}`,
        onclick: () => openSheet('openChapter', { story, course, unit, index }),
      }, label));
  });
}

/** The first time a learner opens a course with a story: a notice that offers the premise. */
export function premiseNotice({ state, course }) {
  if (!storiesOn(state) || !course || storyState(state).seen[course.id]) return null;
  return whenLoaded(course.id, (story) => {
    const el = h('div.notice.notice--story',
      h('span.notice-ic', { html: iconSvg('book'), 'aria-hidden': 'true' }),
      h('div.grow', h('h2.notice-title', `A story for this course: ${story.title}`),
        h('p', 'Each unit is a chapter. Read it before you start, if you like.')),
      h('button.btn.btn--sm', { type: 'button', onclick: () => { el.remove(); openSheet('openPremise', { story, course }); } }, 'Read'),
      h('button.btn.btn--quiet.btn--sm.story-x', {
        type: 'button', 'aria-label': 'Hide this story notice', title: 'Hide this notice', html: iconSvg('x'),
        onclick: () => { markSeen(store.state, course.id); el.remove(); },
      }));
    return el;
  });
}

export function markSeen(state, courseId) {
  const s = storyState(state, true);
  if (s.seen[courseId]) return;
  s.seen[courseId] = 1;
  save();
}

/** On Me, only while stories are hidden: the way to show them again (the switch also sits in every story sheet). */
function hiddenCard({ state }) {
  if (!featuresOn(state) || !storyState(state).off) return null;
  return h('div.card.story-me',
    h('div.row', h('span.story-ic', { html: iconSvg('book'), 'aria-hidden': 'true' }), h('h3.grow', 'Course stories are hidden')),
    h('p', 'Each course can tell a short story, one chapter per unit. It adds no new lessons.'),
    h('button.btn.btn--sm', { type: 'button', onclick: () => setStoriesOff(store.state, false) }, 'Show stories'));
}

register('unitExtras', chapterCard);
register('notices', premiseNotice);
register('meCards', hiddenCard);
