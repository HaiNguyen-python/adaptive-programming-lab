/**
 * Practice hub: saved data and pure rules (docs/GROWTH_BRIEF.md). No DOM, no storage calls: callers save().
 *
 * state.fx.practice = {
 *   ratings: { [lessonId]: { r, n, t } }   a calm per-idea practice level (Elo-like), never compared with others
 *   items:   { [itemId]: { n, ok } }       how often this learner got an item (or its variants) right first time
 *   bugs:    [{ id, itemId, lessonId, kind, code, t, n, fixed }]   the learner's own wrong code, kept only with their progress
 *   sessions: number of practice hub sessions started
 *   quickDay: the day of the last 2-minute session (the Learn notice shows once a day)
 *   lastMix:  the last pair of lessons mixed in "Which idea fits?" (the next mix prefers another pair)
 * }
 */
export const START_RATING = 1000;
export const MAX_BUGS = 60;
export const MAX_ITEM_STATS = 300;
export const MAX_BUG_CHARS = 2000;
export const GYM_SIZE = 5;
export const QUICK_SIZE = 3;

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/** The practice data, created or repaired when needed (old saved states have no `fx`). */
export function practiceData(state) {
  if (!state.fx || typeof state.fx !== 'object') state.fx = {};
  const p = obj(state.fx.practice);
  p.ratings = obj(p.ratings);
  p.items = obj(p.items);
  if (!Array.isArray(p.bugs)) p.bugs = [];
  if (!Number.isFinite(p.sessions)) p.sessions = 0;
  state.fx.practice = p;
  return p;
}

/** Read without creating anything (for render code that must not change state). */
export function peekPractice(state) {
  const p = state && state.fx && state.fx.practice;
  return { ratings: obj(p && p.ratings), items: obj(p && p.items), bugs: Array.isArray(p && p.bugs) ? p.bugs : [], sessions: (p && p.sessions) || 0, quickDay: (p && p.quickDay) || null };
}

// ---------------------------------------------------------------- level and difficulty

export const ratingOf = (state, lessonId) => {
  const r = peekPractice(state).ratings[lessonId];
  return r && Number.isFinite(r.r) ? r.r : START_RATING;
};

const lineCount = (code) => (code ? String(code).split('\n').filter((l) => l.trim()).length : 0);

/**
 * How hard an item is, on the same scale as the rating: its level, the length of its code, its kind, and how often
 * this learner got it (or a variant of it) right on the first try (smoothed, so one answer moves it a little).
 */
export function itemDifficulty(item, stats = null) {
  const level = Math.max(1, Math.min(3, item.level || 1));
  const lines = Math.min(12, lineCount(item.code || item.starter));
  let d = 880 + 90 * (level - 1) + 12 * lines;
  if (item.kind === 'predict' && item.mode === 'type') d += 30;
  if (item.kind === 'fill') d += 20 * Math.max(0, (item.blanks || []).length - 1);
  if (item.fx && item.fx.variant) d += 20;     // new values: the answer cannot be remembered
  if (stats && stats.n) d += 240 * (0.5 - (stats.ok + 1) / (stats.n + 2));
  return Math.round(d);
}

/** Chance of a right first answer at rating r on an item of difficulty d. */
export const expected = (r, d) => 1 / (1 + 10 ** ((d - r) / 400));

/** Update the rating for one first answer. Moves faster at the start, then settles. Returns the new rating. */
export function updateRating(state, lessonId, difficulty, correct, now) {
  const p = practiceData(state);
  const cur = p.ratings[lessonId] && Number.isFinite(p.ratings[lessonId].r) ? p.ratings[lessonId] : { r: START_RATING, n: 0, t: 0 };
  const k = Math.max(16, 48 - 4 * cur.n);
  const r = Math.round(Math.max(600, Math.min(1800, cur.r + k * ((correct ? 1 : 0) - expected(cur.r, difficulty)))));
  p.ratings[lessonId] = { r, n: cur.n + 1, t: now };
  return r;
}

/** Record a first answer on an item (variants count for the item they came from). Keeps the list small. */
export function recordItemStat(state, itemId, correct, now) {
  const p = practiceData(state);
  const s = p.items[itemId] || { n: 0, ok: 0, t: 0 };
  p.items[itemId] = { n: s.n + 1, ok: s.ok + (correct ? 1 : 0), t: now };
  const keys = Object.keys(p.items);
  if (keys.length > MAX_ITEM_STATS) {
    keys.sort((a, b) => (p.items[a].t || 0) - (p.items[b].t || 0));
    for (const k of keys.slice(0, keys.length - MAX_ITEM_STATS)) delete p.items[k];
  }
}

/** A calm level from 1 to 10 for a rating, and how far it is towards the next level (0 to 1). */
export function levelOf(r) {
  const x = (r - 760) / 80;
  const level = Math.max(1, Math.min(10, Math.floor(x) + 1));
  return { level, toNext: level >= 10 ? 1 : Math.max(0, Math.min(1, x - Math.floor(x))) };
}

/**
 * Pick n items near the learner's level. Aims a little below the rating (about two in three right), so practice
 * feels doable; adds a little randomness so the same items do not always come first. cands: [{ item, diff, bonus? }]
 * (a bonus brings a candidate forward, for example one that can be asked with fresh values).
 */
export function pickNear(cands, rating, n, rng = Math.random, recent = new Set()) {
  const target = rating - 110;
  const scored = cands.map((c) => ({ c, s: Math.abs(c.diff - target) - (c.bonus || 0) + rng() * 60 + (recent.has(c.base || c.item.id) ? 150 : 0) }));
  scored.sort((a, b) => a.s - b.s);
  const out = [];
  const bases = new Set();
  for (const { c } of scored) {
    const b = c.base || c.item.id;
    if (bases.has(b)) continue;
    bases.add(b);
    out.push(c);
    if (out.length >= n) break;
  }
  return out;
}

// ---------------------------------------------------------------- bug collection

/** The code part of the answer text the player sends with itemChecked. */
export function codeFromAnswer(answer) {
  return String(answer || '').replace(/^Their (filled-in )?code:\r?\n/, '');
}

const squash = (code) => String(code).replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').trim();

/**
 * Keep a wrong write or fill answer: the learner's own code, the item id and the lesson id. The same code for the
 * same item is kept once (it moves to the front). At most MAX_BUGS: fixed ones go first, then the oldest.
 * Returns the saved entry, or null when nothing was kept.
 */
export function saveBug(state, { itemId, lessonId, kind, code, starter = '' }, now) {
  if (kind !== 'write' && kind !== 'fill') return null;
  const c = squash(code);
  if (!c || c.length > MAX_BUG_CHARS || c === squash(starter)) return null;
  const p = practiceData(state);
  const old = p.bugs.find((b) => b.itemId === itemId && squash(b.code) === c);
  if (old) {
    old.t = now;
    old.n = (old.n || 1) + 1;
    old.fixed = null;
    p.bugs.splice(p.bugs.indexOf(old), 1);
    p.bugs.push(old);
    return old;
  }
  const bug = { id: `b${Math.floor(now).toString(36)}${p.bugs.length.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, itemId, lessonId, kind, code: c, t: now, n: 1, fixed: null };
  p.bugs.push(bug);
  while (p.bugs.length > MAX_BUGS) {
    const i = p.bugs.findIndex((b) => b.fixed);
    p.bugs.splice(i >= 0 ? i : 0, 1);
  }
  return bug;
}

export function markBugFixed(state, bugId, now) {
  const b = practiceData(state).bugs.find((x) => x.id === bugId);
  if (!b || b.fixed) return false;
  b.fixed = now;
  return true;
}

/** Bugs still open, newest first, whose item still exists and whose lesson may be practised (canUse(lessonId)). */
export function openBugs(state, findItem, canUse = () => true) {
  const out = [];
  for (const b of peekPractice(state).bugs.slice().reverse()) {
    if (b.fixed || !canUse(b.lessonId)) continue;
    const item = findItem(b.lessonId, b.itemId);
    if (item && (item.kind === 'write' || item.kind === 'fill') && item.kind === b.kind) out.push({ bug: b, item });
  }
  return out;
}

/** The item of a lesson with this id (steps or pool), or null. */
export function itemIn(lesson, itemId) {
  if (!lesson) return null;
  return lesson.steps.find((s) => s.id === itemId) || lesson.pool.find((s) => s.id === itemId) || null;
}

export const BUG_PROMPT = 'This is your earlier attempt. Find and fix the bug.';

/**
 * Drill entries for a bug hunt. A write task starts from the learner's old code (same task, same checks). A fill
 * task shows the old filled-in code on a card first, then the same gaps again.
 */
export function bugEntries(list, max = 4) {
  const entries = [];
  for (const { bug, item } of list.slice(0, max)) {
    if (item.kind === 'write') {
      entries.push({ lessonId: bug.lessonId, item: { ...item, id: `${item.id}~fix`, starter: bug.code, prompt: `${BUG_PROMPT}\n\n${item.prompt}`, hints: [], fx: { bug: bug.id, base: item.id } } });
    } else {
      entries.push({ teach: { title: 'Your earlier attempt', text: `${BUG_PROMPT} Look at this code, then fill in the gaps so the program works.`, code: bug.code, lang: item.lang } });
      entries.push({ lessonId: bug.lessonId, item: { ...item, id: `${item.id}~fix`, prompt: `${BUG_PROMPT}\n\n${item.prompt || 'Fill in the gaps.'}`, hints: [], fx: { bug: bug.id, base: item.id } } });
    }
  }
  return entries;
}
