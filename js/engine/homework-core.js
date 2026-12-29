/**
 * Homework (pure): what a teacher set, and how far a student is with it, worked out from the student's own saved
 * progress (the same copy the class page reads). Nothing extra has to be reported by the student's device.
 *
 * A homework: { id, class_id, title, note, items: [{ k, c, l }], assign_to: [userId] | null, due_at, created_at }.
 * Item kinds: 'lesson' (finish the lesson) and 'practice' (answer PRACTICE_N questions on it again after it was set).
 */
export const KINDS = ['lesson', 'practice'];
export const MAX_ITEMS = 30;
export const PRACTICE_N = 4;

const time = (v) => { const t = typeof v === 'number' ? v : Date.parse(v || ''); return Number.isFinite(t) ? t : null; };

/** Only well-formed items, without repeats. */
export function cleanItems(items) {
  const seen = new Set();
  const out = [];
  for (const it of Array.isArray(items) ? items : []) {
    if (!it || !KINDS.includes(it.k) || typeof it.c !== 'string' || typeof it.l !== 'string' || !it.c || !it.l) continue;
    const key = `${it.k}/${it.c}/${it.l}`;
    if (seen.has(key) || out.length >= MAX_ITEMS) continue;
    seen.add(key);
    out.push({ k: it.k, c: it.c, l: it.l });
  }
  return out;
}

/** One item for one student: { done, at (when it was finished), right, total (unaided questions since it was set) }. */
export function itemStatus(item, state, setAt) {
  const s = state || {};
  const rec = (s.lessons || {})[item.l];
  const checks = (((s.concepts || {})[item.l] || {}).checks || []).filter((x) => x && typeof x.t === 'number');
  if (item.k === 'practice') {
    const since = checks.filter((x) => x.t >= setAt);
    const done = since.length >= PRACTICE_N;
    return { done, at: done ? since[PRACTICE_N - 1].t : null, right: since.filter((x) => x.ok).length, total: since.length };
  }
  const done = !!(rec && rec.done && !rec.testedOut);
  return { done, at: done ? rec.done : null, right: checks.filter((x) => x.ok).length, total: checks.length };
}

/**
 * One homework for one student: { done, total, complete, late, at, score (0..1 or null), overdue, items }.
 * `late`: finished, but after the due time. `overdue`: not finished and the due time has passed.
 */
export function homeworkStatus(hw, state, now) {
  const setAt = time(hw.created_at) || 0;
  const due = time(hw.due_at);
  const items = cleanItems(hw.items).map((it) => ({ ...it, ...itemStatus(it, state, setAt) }));
  const done = items.filter((x) => x.done).length;
  const complete = items.length > 0 && done === items.length;
  const at = complete ? Math.max(...items.map((x) => x.at || 0)) : null;
  const right = items.reduce((n, x) => n + x.right, 0);
  const total = items.reduce((n, x) => n + x.total, 0);
  return {
    items, done, total: items.length, complete, at,
    late: !!(complete && due && at > due),
    overdue: !!(!complete && due && now > due),
    score: total ? right / total : null,
  };
}

/** Is this homework for this student? (assign_to null: the whole class) */
export const isFor = (hw, userId) => !Array.isArray(hw.assign_to) || !hw.assign_to.length || hw.assign_to.includes(userId);

/** "Due today", "Due tomorrow", "Due Fri 2 Jan", "Was due 3 days ago", or "No due date". */
export function dueText(dueAt, now) {
  const due = time(dueAt);
  if (!due) return 'No due date';
  const day = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const diff = Math.round((day(due) - day(now)) / 86400000);
  if (due < now) return diff === 0 ? 'Was due earlier today' : diff === -1 ? 'Was due yesterday' : `Was due ${-diff} days ago`;
  if (diff === 0) return `Due today at ${new Date(due).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
  if (diff === 1) return 'Due tomorrow';
  return `Due ${new Date(due).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}`;
}

/** Open homework first (the nearest due date first, overdue at the top), finished ones last (newest first). */
export function sortForStudent(list, state, now) {
  return list.map((hw) => ({ hw, st: homeworkStatus(hw, state, now) })).sort((a, b) => {
    if (a.st.complete !== b.st.complete) return a.st.complete ? 1 : -1;
    if (a.st.complete) return (time(b.hw.created_at) || 0) - (time(a.hw.created_at) || 0);
    return (time(a.hw.due_at) || Infinity) - (time(b.hw.due_at) || Infinity);
  });
}

/** A short title from what was picked: one lesson keeps its name, several say how many and from where. */
export function suggestTitle(items, findLesson, findCourse) {
  const list = cleanItems(items);
  if (!list.length) return '';
  const first = findLesson(list[0].l);
  if (list.length === 1) return `${list[0].k === 'practice' ? 'Practise: ' : ''}${first ? first.title : 'One lesson'}`.slice(0, 120);
  const course = findCourse(list[0].c);
  const units = new Set(list.map((it) => { const l = findLesson(it.l); return l ? l.unitId : ''; }));
  const unit = units.size === 1 && course ? course.units.find((u) => u.id === [...units][0]) : null;
  return `${unit ? unit.title : course ? course.title : 'Coding'}: ${list.length} tasks`.slice(0, 120);
}

/**
 * What the class could do next in a course: `next` is the first lesson that fewer than half of the students have
 * finished; `weak` are finished lessons that several students are forgetting (their next check is overdue or failed).
 */
export function suggestItems(course, states, now) {
  const n = states.length;
  if (!course || !n) return { next: course ? course.lessons[0] : null, weak: [] };
  const did = (s, id) => !!(s && s.lessons && s.lessons[id] && s.lessons[id].done);
  const next = course.lessons.find((l) => states.filter((s) => did(s, l.id)).length < n / 2) || null;
  const weak = course.lessons.map((l) => ({
    lesson: l,
    n: states.filter((s) => {
      if (!did(s, l.id)) return false;
      const c = (s.concepts || {})[l.id];
      if (!c) return false;
      const last = (c.checks || []).slice(-1)[0];
      return (c.due && c.due < now - 2 * 86400000) || (last && !last.ok);
    }).length,
  })).filter((x) => x.n >= Math.max(1, Math.ceil(n / 4))).sort((a, b) => b.n - a.n).slice(0, 4);
  return { next, weak };
}

/** Text a teacher can paste in the class chat: what was set, when it is due, and (optionally) who still has to do it. */
export function reminderText({ hw, lines, due, missing = [], url }) {
  return [`Homework: ${hw.title}`, ...lines.map((l) => `- ${l}`), hw.note ? hw.note : null, due,
    missing.length ? `Still to do it: ${missing.join(', ')}` : null, url].filter(Boolean).join('\n');
}

/**
 * The grade sheet: one row per student over the homework given: [{ userId, name, cells: [status | null], done, given,
 * score (0..1 or null), stars }]. `null` in cells: not set for this student.
 */
export function gradeRows(homework, members, states, now) {
  return members.map((m) => {
    const cells = homework.map((hw) => (isFor(hw, m.user_id) ? homeworkStatus(hw, states.get(m.user_id), now) : null));
    const got = cells.filter(Boolean);
    const scored = got.filter((c) => c.score !== null);
    const stars = homework.reduce((n, hw) => n + (((hw.feedback || []).find((f) => f.user_id === m.user_id) || {}).stars || 0), 0);
    return {
      userId: m.user_id, name: m.display_name, cells, given: got.length, done: got.filter((c) => c.complete).length,
      score: scored.length ? scored.reduce((n, c) => n + c.score, 0) / scored.length : null, stars,
    };
  });
}

/** The grade sheet as CSV (names are typed by students, so a leading = + - @ is made harmless for spreadsheets). */
export function gradeCsv(homework, rows) {
  const esc = (v) => {
    let t = v === null || v === undefined ? '' : String(v);
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const cell = (c) => (!c ? '' : `${c.complete ? (c.late ? 'late' : 'done') : `${c.done} of ${c.total}`}${c.score === null ? '' : ` (${Math.round(c.score * 100)}%)`}`);
  return [['student', 'homework_finished', 'homework_given', 'right_without_help', 'stars', ...homework.map((x) => x.title)],
    ...rows.map((r) => [r.name, r.done, r.given, r.score === null ? '' : `${Math.round(r.score * 100)}%`, r.stars, ...r.cells.map(cell)])]
    .map((line) => line.map(esc).join(',')).join('\n') + '\n';
}

/** Split picked items over weeks: one homework for each group of `perWeek` items, due 7 days apart from `firstDue`. */
export function spreadWeeks(items, firstDue, perWeek = 1) {
  const list = cleanItems(items);
  const out = [];
  for (let i = 0; i < list.length; i += perWeek) {
    const d = new Date(firstDue); d.setDate(d.getDate() + 7 * out.length);
    out.push({ items: list.slice(i, i + perWeek), dueAt: d.getTime() });
  }
  return out;
}
