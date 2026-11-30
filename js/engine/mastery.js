/**
 * What the learner knows, and when to check it again.
 *
 * Mastery is estimated per concept (one concept per lesson) with Bayesian knowledge tracing.
 * Only unaided first attempts count as evidence: finishing an item with help says little about
 * what the learner can do alone, which is the point of the research this app follows.
 *
 * Memory checks follow the research design: a check the next day and the main delayed check
 * one week later, then wider intervals to keep the concept alive.
 */

const DAY = 86400000;

export const BKT = { init: 0.15, learn: 0.18, learnAssisted: 0.08, slip: 0.1 };

/** Days until the next memory check, by stage. Stage 1 = lesson learned, 2 = next-day check passed, 3 = one-week check passed. */
export const INTERVALS = [0, 1, 7, 21, 60, 120];
export const MAX_STAGE = INTERVALS.length - 1;

export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/**
 * Personal spacing. The research design fixes the first two gaps (next day, one week). After that the gap is
 * stretched or shortened by `ease`, learned from the learner's own checks: a pass the learner felt sure about
 * (4 or 5 on the confidence scale) means the memory is strong, so the next gap grows; a pass that was a shaky
 * guess (1 or 2) or a miss means it is fragile, so the next gap shrinks. Ease stays between 0.7 and 1.5.
 */
export const EASE = { min: 0.7, max: 1.5, up: 1.15, down: 0.85, start: 1 };
export const easeOf = (concept) => (concept && Number.isFinite(concept.ease) ? clamp(concept.ease, EASE.min, EASE.max) : EASE.start);

/** Days until the next check once the concept is at `stage`. Stages 1 and 2 are never changed by ease. */
export function intervalFor(stage, ease = EASE.start) {
  const base = INTERVALS[Math.min(MAX_STAGE, Math.max(0, stage))];
  return stage >= 3 ? Math.max(INTERVALS[2] + 1, Math.round(base * clamp(ease, EASE.min, EASE.max))) : base;
}

/**
 * Mix ideas from different groups (units) instead of blocking them. Keeps the given priority order as far as
 * possible: each pick is the first remaining id whose group differs from the one just before it.
 * Interleaved retrieval practice helps learners tell ideas apart and keeps them from answering on autopilot.
 */
export function interleave(ids, groupOf) {
  const rest = [...ids];
  const out = [];
  while (rest.length) {
    const last = out.length ? groupOf(out[out.length - 1]) : null;
    let i = rest.findIndex((id) => groupOf(id) !== last);
    if (i < 0) i = 0;
    out.push(rest.splice(i, 1)[0]);
  }
  return out;
}

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(ts) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function startOfDay(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Start of the local day that is n days after ts. A check due "tomorrow" opens at midnight. */
export function daysLater(ts, n) {
  const d = new Date(startOfDay(ts));
  d.setDate(d.getDate() + n);
  return d.getTime();
}

/** Whole calendar days from a to b. */
export function daysBetween(a, b) {
  return Math.round((startOfDay(b) - startOfDay(a)) / DAY);
}

/** Chance of getting an item right without knowing the concept. */
export function guessProb(item) {
  switch (item.kind) {
    case 'mcq': return 1 / Math.max(2, item.options.length);
    case 'predict': return item.mode === 'choose' ? 1 / (item.options.length + 1) : 0.03;
    case 'spot': return 1 / Math.max(2, String(item.code).split('\n').length);
    case 'fill': return clamp(Math.pow(1 / Math.max(2, item.bank.length), item.blanks.length), 0.02, 0.5);
    case 'order': return 0.03;
    default: return 0.02;
  }
}

/**
 * One knowledge-tracing step.
 * correct: was the first, unaided attempt right?
 * assisted: the item was then finished with help, so the "practised it" gain is smaller.
 */
export function updateMastery(pL, { correct, guess, assisted = false }) {
  const s = BKT.slip;
  const posterior = correct
    ? (pL * (1 - s)) / (pL * (1 - s) + (1 - pL) * guess)
    : (pL * s) / (pL * s + (1 - pL) * (1 - guess));
  const learn = assisted ? BKT.learnAssisted : BKT.learn;
  return clamp(posterior + (1 - posterior) * learn, 0.01, 0.995);
}

export function newConcept(pL = BKT.init) {
  return { pL, stage: 0, best: 0, due: null, learned: null, last: null, checks: [], seen: {} };
}

export function getConcept(state, lessonId) {
  if (!state.concepts[lessonId]) state.concepts[lessonId] = newConcept();
  return state.concepts[lessonId];
}

/** Called when a lesson is finished for the first time: the next-day check is scheduled. */
export function markLearned(concept, now) {
  if (!concept.learned) concept.learned = now;
  if (concept.stage < 1) {
    concept.stage = 1;
    concept.due = daysLater(now, INTERVALS[1]);
  }
  concept.best = Math.max(concept.best, 1);
  // `lastCheck` is when the concept was last learned or checked by a memory check. Practising a lesson
  // again updates `last` (used for strength) but not `lastCheck`, so memory-check gaps stay correct.
  if (!concept.lastCheck) concept.lastCheck = now;
  concept.last = now;
}

/** Days since the concept was learned or last checked (the gap recorded on a memory check). */
export const checkGapDays = (concept, now) => {
  const from = concept.lastCheck || concept.last;
  return from ? daysBetween(from, now) : 0;
};

/**
 * Apply the result of a memory check (an unaided item on a concept that was due).
 * Pass: move to the next, longer interval. Miss: go back one stage and check again tomorrow.
 * Returns what happened, for the summary screen.
 */
export function applyMemoryCheck(concept, ok, now, { conf = null } = {}) {
  const before = concept.stage;
  const gapDays = checkGapDays(concept, now);
  let ease = easeOf(concept);
  if (ok) {
    if (conf >= 4) ease *= EASE.up;
    else if (conf && conf <= 2) ease *= EASE.down;
  } else ease *= EASE.down;
  concept.ease = Math.round(clamp(ease, EASE.min, EASE.max) * 1000) / 1000;
  if (ok) {
    concept.stage = Math.min(MAX_STAGE, Math.max(1, before) + 1);
    concept.best = Math.max(concept.best, concept.stage);
    concept.due = daysLater(now, intervalFor(concept.stage, concept.ease));
  } else {
    concept.stage = Math.max(1, before - 1);
    concept.due = daysLater(now, 1);
  }
  concept.last = now;
  concept.lastCheck = now;
  return { before, after: concept.stage, gapDays, nextInDays: daysBetween(now, concept.due), ease: concept.ease };
}

/** Flames shown on a lesson: 1 learned, 2 remembered the next day, 3 remembered after a week. */
export const flames = (concept) => (concept ? Math.min(3, concept.best || 0) : 0);

export const isDue = (concept, now) => !!(concept && concept.stage >= 1 && concept.due !== null && concept.due <= now);

/** Concepts due for a memory check, most overdue first. */
export function dueConcepts(state, now, lessonIds) {
  return lessonIds
    .filter((id) => isDue(state.concepts[id], now))
    .sort((a, b) => state.concepts[a].due - state.concepts[b].due);
}

/** Estimated chance the concept is still remembered right now, for the strength bars. */
export function strength(concept, now) {
  if (!concept || concept.stage < 1) return concept ? concept.pL * 0.5 : 0;
  const base = [1, 2, 9, 30, 90, 180][Math.min(concept.stage, 5)];
  const halfLife = concept.stage >= 3 ? base * easeOf(concept) : base;
  const days = Math.max(0, (now - (concept.last || now)) / DAY);
  return concept.pL * Math.pow(0.5, days / halfLife);
}

/**
 * Choose a check item from a lesson's pool: one the learner has not seen if possible,
 * otherwise the one seen longest ago. Marks it as seen.
 */
export function pickPoolItem(lesson, concept, rng, now, exclude = []) {
  const pool = lesson.pool.filter((it) => !exclude.includes(it.id));
  if (!pool.length) return null;
  const unseen = pool.filter((it) => !concept.seen[it.id]);
  let chosen;
  if (unseen.length) chosen = unseen[Math.floor(rng() * unseen.length)];
  else chosen = [...pool].sort((a, b) => concept.seen[a.id] - concept.seen[b.id])[0];
  concept.seen[chosen.id] = now;
  return chosen;
}
