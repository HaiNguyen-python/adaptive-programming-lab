/**
 * What to look at again: the items a learner missed on the first try in a session, in plain words.
 * Pure functions, no DOM. Used by the lesson summary (js/ui/player.js).
 */

const clip = (text, n) => {
  const t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}...` : t;
};
const lines = (v) => String(v == null ? '' : v).split('\n');

/**
 * The correct answer as short plain text, or null when it is long code (the notes and the explanation do that job).
 * A write task shows its solution only when it is at most 3 short lines.
 */
export function answerText(item) {
  const short = (text, maxLines = 3, maxChars = 90) => {
    const t = String(text == null ? '' : text).trim();
    return t && lines(t).length <= maxLines && t.length <= maxChars ? t : null;
  };
  switch (item.kind) {
    case 'mcq': { const o = (item.options || []).find((x) => x.ok); return o ? clip(o.t, 120) : null; }
    case 'predict': return short(item.answer, 3, 80);
    case 'fill': {
      const toks = (item.blanks || []).map((b) => (Array.isArray(b) ? b[0] : b));
      return toks.length ? `The gaps are: ${toks.join(', ')}` : null;
    }
    case 'order': return short((item.lines || []).join('\n'), 4, 120);
    case 'spot': return item.fix ? (short(item.fix, 2, 80) ? `Line ${item.bugLine} should be: ${String(item.fix).trim()}` : null) : null;
    case 'write': return short(item.solution, 3, 90);
    default: return null;
  }
}

/** A short prompt that tells the learner which question it was. */
export function shortPrompt(item) {
  const first = lines(item.code || '').find((l) => l.trim()) || '';
  const p = clip(item.prompt || '', 110);
  return item.kind === 'predict' && first && (!item.prompt || /^What does/i.test(item.prompt)) ? `${p || 'What does this print?'} ` + '`' + clip(first, 40).replace(/`/g, "'") + '`' : p || clip(first, 60);
}

/**
 * Items missed on the first try, once each, in the order they came. A miss is an answered or walked-through item
 * that was not right on the first try, and not skipped. Entries come from the queue, so the item itself is known.
 * Returns [{ item, lessonId, kind, prompt, answer, explain }]. Empty in a study (nothing is offered there).
 */
export function missedItems({ session, state, max = 5 }) {
  if ((state && state.study) || !session) return [];
  const byId = new Map();
  for (const e of session.queue) if (e.type === 'item' && e.item) byId.set(e.item.id, e);
  const out = [];
  const seen = new Set();
  for (const r of session.results) {
    if (r.firstTry || r.skipped || seen.has(r.itemId) || !(r.attempts > 0 || r.walkthrough)) continue;
    const e = byId.get(r.itemId);
    if (!e) continue;
    seen.add(r.itemId);
    const item = e.item;
    out.push({ item, lessonId: r.lessonId, kind: item.kind, prompt: shortPrompt(item), answer: answerText(item), explain: clip(item.explain, 240) });
    if (out.length >= max) break;
  }
  return out;
}

