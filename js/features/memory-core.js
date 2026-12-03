/**
 * Memory map and due banner: the pure logic (no DOM), shared by js/features/memory-map.js, js/features/due.js and
 * the calendar reminder in Settings. Everything here reads the app's own memory model (js/engine/mastery.js); it
 * never changes a concept, a due date or a check.
 */
import { strength, isDue, startOfDay, daysBetween } from '../engine/mastery.js';

/** At or above this estimated strength an idea counts as strong (the same line Today's plan uses for "fading"). */
export const STRONG_AT = 0.6;

/** The "kept" stages a lesson can reach, from the concept's best stage. */
export const KEPT_STAGES = [
  { stage: 1, label: 'Learned', text: 'You finished the lesson.' },
  { stage: 2, label: 'Next day', text: 'You still had it the day after, without help.' },
  { stage: 3, label: 'One week', text: 'You still had it a week later.' },
  { stage: 4, label: 'Later', text: 'You still had it weeks later.' },
];

export const STATUS_WORDS = { strong: 'Strong', fading: 'Fading', due: 'Ready to check', new: 'Not checked yet' };

const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || `${one}s`)}`;

/** 'due' when a memory check is due, otherwise 'strong' or 'fading' by the estimated strength; 'new' without data. */
export function classify(concept, t) {
  if (!concept || !(concept.stage >= 1)) return 'new';
  if (isDue(concept, t)) return 'due';
  return strength(concept, t) >= STRONG_AT ? 'strong' : 'fading';
}

/** One finished lesson as a tile on the map. */
export function tileOf(state, lesson, t) {
  const concept = state.concepts && state.concepts[lesson.id];
  const s = concept ? strength(concept, t) : 0;
  const best = (concept && concept.best) || 0;
  const due = concept && concept.stage >= 1 && Number.isFinite(concept.due) ? concept.due : null;
  return {
    id: lesson.id,
    title: lesson.title,
    status: classify(concept, t),
    strength: Math.max(0, Math.min(1, Number.isFinite(s) ? s : 0)),
    due,
    dueDays: due === null ? null : daysBetween(t, due),
    kept: KEPT_STAGES.map((k) => best >= k.stage),
  };
}

const done = (state, id) => !!(state.lessons && state.lessons[id] && state.lessons[id].done);

/** Count tiles by status. */
export function countTiles(tiles) {
  const c = { strong: 0, fading: 0, due: 0, new: 0, total: tiles.length };
  for (const tile of tiles) c[tile.status] += 1;
  return c;
}

/**
 * The map of one course: its units in order, each with a tile per finished lesson, and the counts.
 * Units with no finished lesson are kept (with no tiles) so the page can say how many are still ahead.
 */
export function courseMemory(state, course, t) {
  if (!course || !Array.isArray(course.units)) return { units: [], counts: countTiles([]) };
  const units = course.units.map((unit) => ({
    id: unit.id,
    title: unit.title,
    total: (unit.lessons || []).length,
    tiles: (unit.lessons || []).filter((l) => done(state, l.id)).map((l) => tileOf(state, l, t)),
  }));
  return { units, counts: countTiles(units.flatMap((u) => u.tiles)) };
}

/** "12 ideas strong, 3 fading, 2 ready to check". Empty parts are left out. */
export function summaryLine(counts) {
  const parts = [];
  const add = (n, word) => {
    if (!n) return;
    parts.push(parts.length ? `${n} ${word}` : `${plural(n, 'idea')} ${word}`);
  };
  add(counts.strong, 'strong');
  add(counts.fading, 'fading');
  add(counts.due, 'ready to check');
  add(counts.new, 'not checked yet');
  return parts.length ? parts.join(', ') : 'No finished lessons yet';
}

/** Lessons with a memory check due now, most overdue first: [{ id, title, due }]. Unknown lessons are skipped. */
export function dueChecks(state, lessonIds, t, findLesson) {
  const out = [];
  for (const id of lessonIds) {
    const c = state.concepts && state.concepts[id];
    if (!isDue(c, t)) continue;
    const lesson = findLesson(id);
    if (lesson) out.push({ id, title: lesson.title, due: c.due });
  }
  return out.sort((a, b) => a.due - b.due);
}

/** The banner title: "Due today: For loops, Lists and 2 more". tests: [{ unitTitle }]. */
export function dueTitle(checks, tests = []) {
  const names = [...checks.map((c) => c.title), ...tests.map((x) => `one-week test on ${x.unitTitle}`)];
  if (!names.length) return '';
  const shown = names.slice(0, 2);
  const rest = names.length - shown.length;
  if (rest > 0) return `Due today: ${shown.join(', ')} and ${rest} more`;
  return `Due today: ${shown.join(' and ')}`;
}

/**
 * Memory checks by calendar day for the next `days` days (today first). Checks already overdue count for today.
 * Returns [{ day, titles }] for the days that have at least one check, in date order.
 */
export function dueByDay(state, lessonIds, t, findLesson, days = 14) {
  const today = startOfDay(t);
  const map = new Map();
  for (const id of lessonIds) {
    const c = state.concepts && state.concepts[id];
    if (!c || !(c.stage >= 1) || !Number.isFinite(c.due)) continue;
    const off = Math.max(0, daysBetween(today, c.due));
    if (off >= days) continue;
    const lesson = findLesson(id);
    if (!lesson) continue;
    if (!map.has(off)) map.set(off, []);
    map.get(off).push({ title: lesson.title, due: c.due });
  }
  return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([off, list]) => {
    const d = new Date(today);
    d.setDate(d.getDate() + off);
    return { day: d.getTime(), titles: list.sort((a, b) => a.due - b.due).map((x) => x.title) };
  });
}

// ---------------------------------------------------------------- iCalendar (RFC 5545)

/** Escape a TEXT value: backslash, semicolon, comma and line breaks. */
export function icsEscape(text) {
  return String(text == null ? '' : text)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

const utf8Len = (ch) => { const c = ch.codePointAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; };

/** Fold a content line to at most 75 octets per line (continuation lines start with one space). */
export function icsFold(line) {
  const out = [];
  let cur = '';
  let len = 0;
  for (const ch of String(line)) {
    const n = utf8Len(ch);
    if (len + n > 75) { out.push(cur); cur = ` ${ch}`; len = 1 + n; } else { cur += ch; len += n; }
  }
  out.push(cur);
  return out.join('\r\n');
}

const p2 = (n) => String(n).padStart(2, '0');
/** Local date and time without a time zone ("floating"): the reminder follows the learner when they travel. */
export const icsLocal = (ts, hh, mm) => { const d = new Date(ts); return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}T${p2(hh)}${p2(mm)}00`; };
export const icsUtc = (ts) => new Date(ts).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');

/** "18:00" to [18, 0]; anything odd falls back to 18:00. */
export function parseTime(time) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(time || ''));
  const hh = m ? Number(m[1]) : 18;
  const mm = m ? Number(m[2]) : 0;
  return hh < 24 && mm < 60 ? [hh, mm] : [18, 0];
}

/**
 * A daily reminder at `time`, repeating every day from today. Days with memory checks (dueDays from dueByDay) get
 * their own instance of the same event (RECURRENCE-ID) that names the lessons in its title and description.
 * The list is a snapshot from the day the file is made, and the description says so.
 */
export function buildIcs({ time = '18:00', now, url = '', appName = 'Adaptive Programming Lab', host = 'app', dueDays = [] }) {
  const [hh, mm] = parseTime(time);
  const stamp = icsUtc(now);
  const uid = `daily-reminder@${host || 'app'}`;
  const made = new Date(now).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const alarm = (text) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(text)}`, 'TRIGGER:PT0M', 'END:VALARM'];
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${icsEscape(appName)}//Reminder//EN`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp}`, `DTSTART:${icsLocal(now, hh, mm)}`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY',
    `SUMMARY:${icsEscape(`Learn to code: ${appName}`)}`,
    `DESCRIPTION:${icsEscape(`A few minutes of learning a day. ${url}`.trim())}`];
  if (url) lines.push(`URL:${url}`);
  lines.push(...alarm('Time for a short lesson'), 'END:VEVENT');
  for (const { day, titles } of dueDays) {
    if (!titles || !titles.length) continue;
    const at = icsLocal(day, hh, mm);
    const text = `Ready for a memory check on this day: ${titles.join(', ')}.\n\nThis list was made on ${made}. If you learn or check more, the app shows the latest list. ${url}`.trim();
    lines.push('BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp}`, `RECURRENCE-ID:${at}`, `DTSTART:${at}`, 'DURATION:PT10M',
      `SUMMARY:${icsEscape(`Memory checks: ${plural(titles.length, 'idea')}`)}`, `DESCRIPTION:${icsEscape(text)}`);
    if (url) lines.push(`URL:${url}`);
    lines.push(...alarm(`${plural(titles.length, 'idea')} ready for a memory check`), 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return `${lines.map(icsFold).join('\r\n')}\r\n`;
}
