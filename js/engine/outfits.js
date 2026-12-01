/**
 * Nova's wardrobe: cosmetic outfits unlocked by real achievements. Never bought, never time-limited, never lost.
 *
 * Pure: state in, unlocked ids out. Rules lean on facts that never go away (badges, level, best memory strength),
 * so an outfit stays unlocked even if a streak later breaks.
 */
import { levelInfo, streak } from './rewards.js';
import { allChecks } from './calibration.js';

const kept = (state) => Object.values(state.concepts || {}).filter((c) => c && c.best >= 3).length;
const hasBadge = (state, id) => !!(state.badges && state.badges[id]);
const soloPassed = (state) => allChecks(state).filter((c) => c.ok).length;
const lessonDone = (state, l) => !!(state.lessons && state.lessons[l.id] && state.lessons[l.id].done);
const courseDone = (state, catalog) => hasBadge(state, 'trail-blazer')
  || catalog.some((c) => c.lessons && c.lessons.length && c.lessons.every((l) => lessonDone(state, l)));
const unitDone = (state, catalog) => hasBadge(state, 'camp-reached')
  || catalog.some((c) => (c.units || []).some((u) => u.lessons.length && u.lessons.every((l) => lessonDone(state, l))));

export const OUTFITS = [
  { id: 'scarf', name: 'Cosy scarf', how: 'Learn 3 days in a row.', test: (s, now) => hasBadge(s, 'streak-3') || streak(s, now).count >= 3 },
  { id: 'headphones', name: 'Headphones', how: 'Pass a memory check a week after a lesson.', test: (s) => kept(s) >= 1 },
  { id: 'cap', name: 'Sporty cap', how: 'Reach level 5.', test: (s) => levelInfo(s.xp || 0).level >= 5 },
  { id: 'glasses', name: 'Round glasses', how: 'Pass 10 solo checks.', test: (s) => soloPassed(s) >= 10 },
  { id: 'crown', name: 'Little crown', how: 'Finish a whole course.', test: (s, now, cat) => courseDone(s, cat) },
  { id: 'camp-hat', name: 'Camp hat', how: 'Finish every lesson in a unit.', test: (s, now, cat) => unitDone(s, cat) },
  { id: 'star-badge', name: 'Star badge', how: 'Learn 7 days in a row.', test: (s, now) => hasBadge(s, 'streak-7') || streak(s, now).count >= 7 },
  { id: 'lantern', name: 'Lantern', how: 'Keep 7 ideas for a week.', test: (s) => kept(s) >= 7 },
  { id: 'sprout', name: 'Green sprout', how: 'Solve a daily challenge.', test: (s) => !!(s.daily && s.daily.total >= 1) },
];

export const outfitById = (id) => OUTFITS.find((o) => o.id === id) || null;

/** Ids of the outfits this learner has earned, in wardrobe order. */
export function unlockedOutfits(state, now, catalog = []) {
  return OUTFITS.filter((o) => o.test(state, now, catalog)).map((o) => o.id);
}

/** The outfit Nova wears: the chosen one if it is unlocked, else none. Always none in a research study. */
export function equippedOutfit(state, now, catalog = []) {
  if (state.study || !state.outfit) return null;
  const o = outfitById(state.outfit);
  return o && o.test(state, now, catalog) ? o.id : null;
}
