/**
 * Weekly goals: three small goals each week that reward what makes learning last, not only XP.
 *
 *  - days      learn on some days (a steady rhythm beats one long session),
 *  - rescue    pass memory checks from memory, with no help (retrieval practice),
 *  - lessons   finish new lessons (while the learner has too few ideas to check yet),
 *  - notebook  redo questions from the mistake notebook (learning from errors),
 *  - solo      solve questions right on the first try with no help.
 *
 * Goals are chosen from the learner's own state, count only real learning events, and pay XP once. Finishing all
 * three pays a bonus. A week runs Monday to Sunday on the learner's clock. Nothing here costs the learner
 * anything: a missed goal takes nothing away. Goals are not shown in research studies.
 */
import { dayKey, daysLater, clamp } from './mastery.js';
import { addXp } from './rewards.js';

export const QUEST_XP = 25;
export const QUEST_BONUS_XP = 40;
export const questsOn = (state) => !state.study;

/** Start of this week's Monday (local clock). */
export const weekStartTs = (now) => daysLater(now, -((new Date(now).getDay() + 6) % 7));
export const weekKey = (now) => dayKey(weekStartTs(now));

export const QUEST_TEXT = {
  days: { title: (q) => `Learn on ${q.target} days`, hint: 'Even five minutes counts.', icon: 'calendar' },
  rescue: { title: (q) => `Keep ${q.target} ideas alive`, hint: 'Pass memory checks from memory, with no help.', icon: 'flame' },
  lessons: { title: (q) => `Finish ${q.target} new ${q.target === 1 ? 'lesson' : 'lessons'}`, hint: 'Each lesson gives you new ideas to keep.', icon: 'play' },
  notebook: { title: (q) => `Fix ${q.target} mistakes`, hint: 'Redo questions from your mistake notebook.', icon: 'book' },
  solo: { title: (q) => `Solve ${q.target} questions on your own`, hint: 'Right on the first try, with no help.', icon: 'solo' },
};

function pick(state, now) {
  const learned = Object.values(state.concepts || {}).filter((c) => c && c.stage >= 1).length;
  const mistakes = (state.mistakes || []).length;
  const lessonsDone = Object.values(state.lessons || {}).filter((l) => l && l.done).length;
  const items = [{ id: 'days', kind: 'days', target: lessonsDone ? clamp(state.settings.weeklyDays || 5, 2, 5) : 3 }];
  items.push(learned >= 3 ? { id: 'rescue', kind: 'rescue', target: 3 } : { id: 'lessons', kind: 'lessons', target: 2 });
  items.push(mistakes >= 3 ? { id: 'notebook', kind: 'notebook', target: mistakes >= 5 ? 5 : 3 } : { id: 'solo', kind: 'solo', target: 10 });
  const c = state.counters || {};
  return items.map((q) => ({ ...q, base: q.kind === 'notebook' ? c.cleared || 0 : q.kind === 'solo' ? c.firstTry || 0 : 0, paid: false }));
}

/** This week's goals; a new set is made when a new week starts. Returns null when goals are off. */
export function ensureQuests(state, now) {
  if (!questsOn(state)) return null;
  const week = weekKey(now);
  if (!state.quests || state.quests.week !== week) state.quests = { week, items: pick(state, now), bonusPaid: false };
  return state.quests;
}

/** { value, target, done } for one goal. */
export function questProgress(state, q, now) {
  const from = weekStartTs(now);
  const c = state.counters || {};
  let value = 0;
  if (q.kind === 'days') {
    for (let o = 0; o < 7; o++) { const t = daysLater(from, o); if (t <= now && (state.days[dayKey(t)] || 0) > 0) value++; }
  } else if (q.kind === 'rescue') {
    for (const co of Object.values(state.concepts || {})) for (const k of (co && co.checks) || []) if (k.ok && (k.role === 'memory' || k.role === 'warmup') && k.t >= from) value++;
  } else if (q.kind === 'lessons') {
    value = Object.values(state.lessons || {}).filter((l) => l && l.done && !l.testedOut && l.done >= from).length;
  } else if (q.kind === 'notebook') value = Math.max(0, (c.cleared || 0) - q.base);
  else if (q.kind === 'solo') value = Math.max(0, (c.firstTry || 0) - q.base);
  return { value: Math.min(value, q.target), target: q.target, done: value >= q.target };
}

/**
 * Pay goals that are now complete (once each) and the weekly bonus. Returns what was paid, for a message:
 * { done: [goal ids], allDone, xp }, or null when nothing changed.
 */
export function completeQuests(state, now) {
  const qs = ensureQuests(state, now);
  if (!qs) return null;
  const out = { done: [], allDone: false, xp: 0 };
  for (const q of qs.items) {
    if (!q.paid && questProgress(state, q, now).done) { q.paid = true; out.done.push(q.id); out.xp += QUEST_XP; }
  }
  if (!qs.bonusPaid && qs.items.every((q) => q.paid)) {
    qs.bonusPaid = true;
    out.allDone = true;
    out.xp += QUEST_BONUS_XP;
    state.counters.questWeeks = (state.counters.questWeeks || 0) + 1;
  }
  if (!out.xp) return null;
  addXp(state, out.xp, now);
  return out;
}
