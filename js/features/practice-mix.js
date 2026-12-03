/**
 * Practice hub, "Which idea fits?": mixed review of ideas that are easy to confuse (interleaving). Two or three
 * finished lessons of one course are mixed; before each question the learner says which idea it is about.
 * Pure functions, no DOM (tests: tests/fx-practice.test.mjs).
 */
import { POOL_KINDS } from '../engine/content.js';
import PAIRS from './practice-pairs.js';

/** Lessons that only combine earlier ideas (projects, capstones) are not one idea, so they are not mixed here. */
const isMixed = (lesson) => /^(combining|building|ranking|scoring)\b/i.test(String(lesson.concept || '')) || /capstone|build-|project/.test(lesson.id);

const usable = (lesson, reserved) => (lesson.pool || []).filter((it) => POOL_KINDS.includes(it.kind) && !reserved.has(it.id));

const shuffle = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

/**
 * Two or three finished lessons of a course that are easy to confuse. canUse(lesson) says whether a lesson may be
 * practised now (finished, no memory check due, not locked). Known look-alike pairs come first, then lessons of the
 * same unit, then of neighbouring units. Returns [lesson, lesson(, lesson)] or null.
 */
export function pickConfusable(course, canUse, rng = Math.random, { pairs = PAIRS, reserved = new Set(), avoid = [] } = {}) {
  if (!course || !course.lessons) return null;
  const ok = course.lessons.filter((l) => canUse(l) && !isMixed(l) && usable(l, reserved).length >= 2 && l.concept);
  if (ok.length < 2) return null;
  const byId = new Map(ok.map((l) => [l.id, l]));
  const unitIdx = new Map(course.units.map((u, i) => [u.id, i]));
  const ui = (l) => unitIdx.get(l.unitId) ?? 0;
  const avoidKey = new Set(avoid);
  const key = (a, b) => [a.id, b.id].sort().join('|');
  const known = (pairs[course.id] || []).map(([a, b]) => [byId.get(a), byId.get(b)])
    .filter(([a, b]) => a && b && a.concept !== b.concept);
  let pair = null;
  const freshKnown = known.filter(([a, b]) => !avoidKey.has(key(a, b)));
  if (freshKnown.length) pair = freshKnown[Math.floor(rng() * freshKnown.length)];
  if (!pair) {
    const auto = [];
    for (let i = 0; i < ok.length; i++) {
      for (let j = i + 1; j < ok.length; j++) {
        const a = ok[i];
        const b = ok[j];
        const gap = Math.abs(ui(a) - ui(b));
        if (gap > 1 || a.concept === b.concept) continue;
        auto.push({ a, b, s: gap + Math.abs(a.index - b.index) * 0.1 + (avoidKey.has(key(a, b)) ? 5 : 0) + rng() * 0.3 });
      }
    }
    auto.sort((x, y) => x.s - y.s);
    if (auto.length) pair = [auto[0].a, auto[0].b];
    else if (known.length) pair = known[0];
  }
  if (!pair) return null;
  // Sometimes a third idea from the same unit as one of the two, if there is one.
  const third = ok.filter((l) => !pair.includes(l) && pair.some((p) => p.unitId === l.unitId) && pair.every((p) => p.concept !== l.concept));
  const group = [...pair];
  if (third.length && rng() < 0.5) group.push(third.sort((x, y) => Math.min(...pair.map((p) => Math.abs(p.index - x.index))) - Math.min(...pair.map((p) => Math.abs(p.index - y.index))))[0]);
  return group.sort((x, y) => x.index - y.index);
}

const clip = (t, n) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1).trimEnd()}...` : s; };
const upperFirst = (t) => String(t).charAt(0).toUpperCase() + String(t).slice(1);

/**
 * The "Which idea is this about?" question before a mixed question: an mcq in the content format (one right
 * option, a `why` on every wrong one that does not give away the right one), graded by the normal player.
 */
export function ideaItem(question, lesson, group) {
  const options = group.map((l) => (l.id === lesson.id
    ? { t: upperFirst(l.concept), ok: true }
    : { t: upperFirst(l.concept), why: `That idea is from your lesson **${l.title}**. Look at the part of this code that does the main work. Which lesson taught that?` }));
  const withCode = !!question.code;
  return {
    kind: 'mcq',
    id: `${question.id}~idea`,
    lessonId: lesson.id,
    lang: question.lang,
    prompt: withCode ? 'Which idea is the next question about? Read the code first.' : `Which idea is the next question about? It asks: ${clip(question.prompt, 200)}`,
    code: withCode ? question.code : undefined,
    options,
    explain: `This question comes from the lesson **${lesson.title}**. Telling look-alike ideas apart helps you pick the right tool later.`,
    level: 1,
    hints: [],
    pool: false,
    fx: { idea: true, base: question.id },
  };
}

/**
 * Drill entries: `questions` questions from the group's pool items, mixed so the same lesson never comes twice in a
 * row, each one after its "Which idea?" question. `reserved`: item ids kept for this learner's unit tests.
 */
export function mixEntries(group, { rng = Math.random, reserved = new Set(), questions = 5 } = {}) {
  const left = new Map(group.map((l) => [l.id, shuffle(usable(l, reserved), rng)]));
  const order = [];
  let last = null;
  while (order.length < questions) {
    const open = group.filter((l) => left.get(l.id).length && l.id !== last);
    if (!open.length) break;
    // The lesson with the most questions left goes next (ties at random), so the mix stays even.
    open.sort((a, b) => left.get(b.id).length - left.get(a.id).length || rng() - 0.5);
    const l = open[0];
    order.push({ lesson: l, item: left.get(l.id).shift() });
    last = l.id;
  }
  const entries = [];
  for (const { lesson, item } of order) {
    entries.push({ item: ideaItem(item, lesson, group), lessonId: lesson.id });
    entries.push({ item, lessonId: lesson.id });
  }
  return entries;
}
