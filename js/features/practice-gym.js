/**
 * Practice hub, unlimited practice (the practice gym): questions on one finished idea near the learner's level,
 * with fresh values each time where the code can be run and checked (see practice-variants.js).
 * No DOM; the runner is passed in, so this runs in tests too.
 */
import { POOL_KINDS } from '../engine/content.js';
import { itemDifficulty, peekPractice, ratingOf, pickNear } from './practice-data.js';
import { predictVariant, fillVariant, VARIANT_LANGS } from './practice-variants.js';

/** Items of a lesson that can be practised on their own: pool and practice steps, minus this learner's test items. */
export function gymCandidates(lesson, reserved = new Set()) {
  const seen = new Set();
  const out = [];
  for (const it of [...(lesson.pool || []), ...(lesson.steps || [])]) {
    if (!POOL_KINDS.includes(it.kind) || reserved.has(it.id) || seen.has(it.id)) continue;
    if (it.kind === 'predict' && (!it.code || it.answer === undefined)) continue;
    seen.add(it.id);
    out.push(it);
  }
  return out;
}

// Items that gave no checked variant this visit (only strings, or every try failed): not tried again.
const NO_VARIANT = new Set();

const canVary = (it) => VARIANT_LANGS.includes(it.lang) && (it.kind === 'predict' || (it.kind === 'fill' && it.lang !== 'sql'));

/**
 * Build up to n questions for one lesson. runner(lang, code) runs code for real (null: no variants). Returns
 * { entries: [{ item, lessonId }], variants, runnerDown }. Items near the rating come first; an item that can get
 * new values is asked with new values when a checked variant is found in time, otherwise as it is.
 */
export async function gymEntries(lesson, { state, n = 5, rng = Math.random, runner = null, reserved = new Set(), recent = new Set(), deadline = Infinity, clock = () => Date.now() }) {
  const stats = peekPractice(state).items;
  const rating = ratingOf(state, lesson.id);
  const cands = gymCandidates(lesson, reserved).map((item) => {
    const vary = !!runner && canVary(item);
    const probe = vary ? { ...item, mode: item.kind === 'predict' ? 'type' : item.mode, level: item.kind === 'predict' ? Math.max(2, item.level || 1) : item.level, fx: { variant: true } } : item;
    // Items that can get fresh values are preferred: they cannot be answered from memory of the last time.
    return { item, base: item.id, vary, diff: itemDifficulty(probe, stats[item.id]), bonus: vary ? 90 : 0 };
  });
  const picked = pickNear(cands, rating, Math.min(cands.length, n * 3), rng, recent);
  // First look for fresh versions, nearest to the level first, then fill up with the items as they are.
  const made = new Map();
  let runnerDown = !runner;
  for (const c of picked) {
    if (made.size >= n || runnerDown || clock() >= deadline) break;
    if (!c.vary || NO_VARIANT.has(c.base)) continue;
    const make = c.item.kind === 'predict' ? predictVariant : fillVariant;
    const v = await make(c.item, { runner, rng });
    if (v && v.unavailable) runnerDown = true;
    else if (v && v.item) made.set(c.base, v.item);
    else NO_VARIANT.add(c.base);
  }
  const chosen = [...picked.filter((c) => made.has(c.base)), ...picked.filter((c) => !made.has(c.base))].slice(0, n);
  const order = new Map(picked.map((c, i) => [c.base, i]));
  chosen.sort((a, b) => order.get(a.base) - order.get(b.base));
  const entries = chosen.map((c) => {
    const item = made.get(c.base) || c.item;
    return { item: { ...item, fx: { ...(item.fx || {}), base: c.base, diff: itemDifficulty(item, stats[c.base]) } }, lessonId: lesson.id };
  });
  return { entries, variants: chosen.filter((c) => made.has(c.base)).length, runnerDown };
}
