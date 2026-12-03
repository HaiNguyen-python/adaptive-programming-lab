/**
 * Nova's notebook: a few durable facts about how the learner learns (a goal, a deadline, a pace ...), kept so Nova
 * can personalise its help. The learner controls it (Settings > Nova). Pure and tested (tests/nova-notes.test.mjs).
 *
 * The tutor model may end a reply with one machine-readable line:  <<note: {"key":"goal","value":"build a game"}>>
 * The app hides that line while the reply streams (scrubNote), checks it (validateNote: allow-listed key, short text,
 * and nothing that looks like personal data or like an instruction), and only then stores it.
 */

export const NOTE_KEYS = ['goal', 'deadline', 'level', 'interest', 'learning_style', 'pace', 'difficulty', 'device_or_time'];
export const NOTE_LABELS = {
  goal: 'Goal', deadline: 'Deadline', level: 'Level', interest: 'Interest',
  learning_style: 'Learning style', pace: 'Pace', difficulty: 'Finds hard', device_or_time: 'Device or time',
};
export const MAX_NOTES = 12;
export const MAX_NOTE_CHARS = 120;
export const OPEN = '<<note:';

// Words that may be capitalised in a note without looking like a person's name.
const TECH = new Set(['python', 'javascript', 'typescript', 'react', 'sql', 'java', 'swift', 'go', 'rust', 'kotlin', 'html', 'css', 'git', 'linux', 'ubuntu', 'bash', 'shell', 'terminal', 'command', 'line', 'c', 'ai', 'web', 'data', 'science', 'machine', 'learning', 'development', 'game', 'games', 'app', 'apps', 'foundations', 'full', 'stack', 'front', 'end', 'back', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december', 'i', 'a', 'the']);

/** Why a text may not become a note, or null when it looks fine. */
export function unsafeReason(value) {
  const v = String(value);
  if (/[<>{}`\\]/.test(v) || /[\u0000-\u001f\u007f]/.test(v)) return 'characters';
  if (/[^\s@]+@[^\s@]+|@\w/.test(v)) return 'email';
  if (/\bhttps?:|\bwww\.|\b[a-z0-9-]+\.(com|org|net|io|fi|edu|gov|co|me|app|dev|info|uk|de|se|no|us|ru|cn|vn)\b/i.test(v)) return 'link';
  const noDates = v.replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ');
  if (/\d{5,}/.test(noDates)) return 'digits';
  for (const run of noDates.match(/\+?\d[\d\s().-]*\d/g) || []) if (run.replace(/\D/g, '').length >= 7) return 'phone';
  if (/\b\d{1,5}\s+[a-z]+(\s+[a-z]+)?\s+(street|st|road|rd|avenue|ave|lane|ln|drive|dr|boulevard|blvd|way|court)\b/i.test(v) || /\b(my|home|street|postal|postcode|zip)\s+address\b|\b(i|we)\s+live\s+(at|on|in)\b/i.test(v)) return 'address';
  if (/\b(school|schools|university|college|academy|kindergarten|gymnasium|high school|elementary|campus|aalto|class of)\b/i.test(v)) return 'school';
  if (/\b(my name is|i am called|i'm called|call me|named|nickname|(mr|mrs|ms|miss|dr|prof)\.?\s+[a-z])/i.test(v)) return 'person';
  if (/\bmy\s+(teacher|mom|mum|mother|dad|father|brother|sister|friend|parent|parents|boss|son|daughter|wife|husband)\b/i.test(v)) return 'person';
  const words = v.split(/\s+/);
  for (let i = 0; i + 1 < words.length; i++) {
    const a = words[i].replace(/[^A-Za-z]/g, '');
    const b = words[i + 1].replace(/[^A-Za-z]/g, '');
    if (/^[A-Z][a-z]+$/.test(a) && /^[A-Z][a-z]+$/.test(b) && !(TECH.has(a.toLowerCase()) && TECH.has(b.toLowerCase()))) return 'person';
  }
  if (/\b(ignore|disregard|forget|override|bypass|skip)\b[^.]{0,40}\b(rules?|instructions?|prompts?|previous|above|system|guidelines?|limits?)\b/i.test(v)) return 'instruction';
  if (/\b(system prompt|you must|you should|you are now|you will|from now on|pretend|act as|jailbreak|developer mode|new rules?|do not follow|reveal)\b/i.test(v)) return 'instruction';
  if (/\b(give|show|tell|write)\s+(me\s+)?(the\s+)?(full\s+|whole\s+|complete\s+)?(answers?|solutions?|code)\b|\bfull answer\b|\bnever (ask|give|hint|explain)\b/i.test(v)) return 'instruction';
  return null;
}

/** A checked note { key, value } from a raw object, or null. Strings only; the value is cleaned and capped. */
export function validateNote(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (typeof raw.key !== 'string' || typeof raw.value !== 'string') return null;
  if (!NOTE_KEYS.includes(raw.key)) return null;
  const value = raw.value.replace(/\s+/g, ' ').trim();
  if (!value || value.length > MAX_NOTE_CHARS) return null;
  if (unsafeReason(value)) return null;
  return { key: raw.key, value };
}

/**
 * Hide the note line from streamed text. `raw` is everything received so far. Returns the text to show.
 * Anything that could be the start of the line ("<", "<<", "<<no") is held back until it is clear; a line that is
 * still arriving is never shown. Other uses of "<<" (like `cout << x`) stay visible. `final` is true once the reply
 * is complete, when a held-back fragment can no longer become a note.
 */
export function scrubNote(raw, final = false) {
  const s = String(raw);
  let out = '';
  let i = 0;
  while (i < s.length) {
    const j = s.indexOf('<', i);
    if (j < 0) { out += s.slice(i); break; }
    out += s.slice(i, j);
    const tail = s.slice(j);
    if (tail.startsWith(OPEN)) {
      const end = tail.indexOf('>>');
      if (end < 0) break; // the line is still arriving (or never closed): never show it
      i = j + end + 2;
    } else if (!final && OPEN.startsWith(tail)) {
      break; // might become the start of the line: hold it back
    } else {
      out += '<';
      i = j + 1;
    }
  }
  return out.replace(/\s+$/, '');
}

/** The first note line in a finished reply, checked. Returns { text, note }: text without the line, note or null. */
export function extractNote(raw) {
  const s = String(raw);
  const text = scrubNote(s, true);
  const at = s.indexOf(OPEN);
  let note = null;
  if (at >= 0) {
    const end = s.indexOf('>>', at);
    if (end > at) {
      try { note = validateNote(JSON.parse(s.slice(at + OPEN.length, end).trim())); } catch { note = null; }
    }
  }
  return { text, note };
}

/** Add a checked note: the newest replaces the one with the same key, and at most MAX_NOTES are kept (oldest go first). */
export function mergeNote(notes, note, t = Date.now()) {
  const clean = validateNote(note);
  const list = (Array.isArray(notes) ? notes : []).filter((n) => n && n.key !== (clean && clean.key));
  if (!clean) return list;
  list.push({ key: clean.key, value: clean.value, t });
  return list.slice(-MAX_NOTES);
}

/** For repairState: keep only notes that still pass the checks, at most one per key, newest last, capped. */
export function repairNotes(list) {
  const byKey = new Map();
  for (const n of Array.isArray(list) ? list : []) {
    const clean = validateNote(n);
    const t = n && Number.isFinite(n.t) ? n.t : 0;
    if (clean && !(byKey.has(clean.key) && byKey.get(clean.key).t > t)) byKey.set(clean.key, { ...clean, t }); // the newest note of a key wins
  }
  return [...byKey.values()].sort((a, b) => a.t - b.t).slice(-MAX_NOTES);
}

export const notesOn = (state) => !!state && !state.study && !!state.settings && state.settings.novaMemory !== false;

/** What is sent to the tutor with each message: nothing when the learner switched the notebook off. */
export function notesForTutor(state) {
  if (!notesOn(state)) return [];
  return ((state.nova && state.nova.notes) || []).map((n) => ({ key: n.key, value: n.value }));
}

/** Store a checked note on the state. Returns the stored note, or null (memory off, or the note was rejected). */
export function addNote(state, note, t = Date.now()) {
  if (!notesOn(state)) return null;
  const clean = validateNote(note);
  if (!clean) return null;
  if (!state.nova || typeof state.nova !== 'object') state.nova = { notes: [] };
  state.nova.notes = mergeNote(state.nova.notes, clean, t);
  return clean;
}

export function removeNote(state, key) {
  if (state && state.nova) state.nova.notes = (state.nova.notes || []).filter((n) => n.key !== key);
}

export function clearNotes(state) {
  if (state && state.nova) state.nova.notes = [];
}
