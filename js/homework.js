/**
 * Homework, sessions taught and private notes: the server calls (tables codelab_homework, codelab_homework_feedback,
 * codelab_class_sessions, codelab_student_notes in the HaiEduTech database; supabase/class-homework.sql). Row Level
 * Security decides who sees what: a teacher everything of their own classes, a student only homework set for them and
 * the feedback on it. Until the tables exist every call answers with `null` and the app shows nothing.
 */
import { api, account } from './account.js';
import { store } from './store.js';
import { isMissingBackend } from './features/class-goals-core.js';
import { cleanItems, isFor, homeworkStatus } from './engine/homework-core.js';

export const server = { missing: false };
const CACHE = 'hcl.homework';
const MIN = { headers: { Prefer: 'return=minimal' } };

async function call(path, opts) {
  try { return await api(path, opts); } catch (e) {
    if (isMissingBackend(e)) { server.missing = true; return null; }
    throw e;
  }
}
const one = (r) => (Array.isArray(r) ? r[0] : r);

// ---------------------------------------------------------------- student

let mem = null;      // { userId, at, list }
let loading = null;

function readCache() {
  const a = account();
  if (!a) return null;
  if (!mem) { try { mem = JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch { mem = null; } }
  return mem && mem.userId === a.userId && Array.isArray(mem.list) ? mem : null;
}
/** Homework already known on this device (no waiting). */
export const cachedHomework = () => { const c = readCache(); return c ? c.list : []; };

/** This student's homework of the last 60 days, with the class name and the teacher's feedback. At most every 2 minutes. */
export function loadHomework({ force = false } = {}) {
  const a = account();
  if (!a || server.missing || (store.state && store.state.study)) return Promise.resolve([]);
  const c = readCache();
  if (!force && c && Date.now() - c.at < 120000) return Promise.resolve(c.list);
  if (loading) return loading;
  const since = new Date(Date.now() - 60 * 86400000).toISOString();
  loading = (async () => {
    const mine = await call(`codelab_class_members?user_id=eq.${a.userId}&select=class_id`);
    if (!mine || !mine.length) { mem = { userId: a.userId, at: Date.now(), list: [] }; return []; }
    const rows = await call(`codelab_homework?class_id=in.(${mine.map((m) => m.class_id).join(',')})&created_at=gte.${since}&select=id,class_id,title,note,items,assign_to,due_at,created_at,classes:codelab_classes(name),feedback:codelab_homework_feedback(user_id,comment,stars,seen_at,updated_at)&order=created_at.desc&limit=60`);
    if (!rows) return [];
    const list = rows.filter((r) => isFor(r, a.userId)).map((r) => ({
      id: r.id, class_id: r.class_id, className: (r.classes && r.classes.name) || 'Class', title: r.title, note: r.note || '',
      items: cleanItems(r.items), assign_to: null, due_at: r.due_at, created_at: r.created_at,
      feedback: (r.feedback || []).find((f) => f.user_id === a.userId) || null,
    }));
    mem = { userId: a.userId, at: Date.now(), list };
    try { localStorage.setItem(CACHE, JSON.stringify(mem)); } catch { /* storage full: asked again next time */ }
    return list;
  })().finally(() => { loading = null; });
  return loading;
}

/** Homework this learner still has to finish. */
export const openHomework = (state, now) => cachedHomework().filter((hw) => hw.items.length && !homeworkStatus(hw, state, now).complete);

/** The student has read the teacher's feedback. */
export async function markFeedbackSeen(hw) {
  if (!hw.feedback || hw.feedback.seen_at) return;
  hw.feedback.seen_at = new Date().toISOString();
  try { await call('rpc/codelab_feedback_seen', { method: 'POST', body: { p_homework: hw.id } }); } catch { /* shown as new again next time */ }
}

// ---------------------------------------------------------------- teacher

export const classHomework = (classId) => call(`codelab_homework?class_id=eq.${classId}&select=*,feedback:codelab_homework_feedback(user_id,comment,stars,seen_at,updated_at)&order=created_at.desc&limit=200`);

export async function setHomework({ classIds, title, note, items, assignTo, dueAt }) {
  const rows = classIds.map((id) => ({
    class_id: id, title: title.trim().slice(0, 120), note: (note || '').trim().slice(0, 1000) || null, items: cleanItems(items),
    assign_to: classIds.length === 1 && assignTo && assignTo.length ? assignTo : null, due_at: dueAt || null,
  }));
  const r = await call('codelab_homework', { method: 'POST', body: rows, headers: { Prefer: 'return=representation' } });
  if (!r) throw new Error('Homework is not switched on in the database yet.');
  return r;
}
/** Several homeworks at once, one for each week: parts = [{ title, items, dueAt }]. */
export async function setHomeworkPlan({ classIds, note, assignTo, parts }) {
  const rows = classIds.flatMap((id) => parts.map((p) => ({
    class_id: id, title: p.title.slice(0, 120), note: (note || '').trim().slice(0, 1000) || null, items: cleanItems(p.items),
    assign_to: classIds.length === 1 && assignTo && assignTo.length ? assignTo : null, due_at: new Date(p.dueAt).toISOString(),
  })));
  const r = await call('codelab_homework', { method: 'POST', body: rows, headers: { Prefer: 'return=representation' } });
  if (!r) throw new Error('Homework is not switched on in the database yet.');
  return r;
}
export const changeHomework = (id, patch) => call(`codelab_homework?id=eq.${id}`, { method: 'PATCH', body: patch, ...MIN });
export const removeHomework = (id) => call(`codelab_homework?id=eq.${id}`, { method: 'DELETE', ...MIN });
export const giveFeedback = (hwId, userId, { comment, stars }) => call('codelab_homework_feedback?on_conflict=homework_id,user_id', {
  method: 'POST', body: { homework_id: hwId, user_id: userId, comment: comment.trim().slice(0, 1000), stars: stars || null, seen_at: null, updated_at: new Date().toISOString() },
  headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
});

export const classSessions = (classId) => call(`codelab_class_sessions?class_id=eq.${classId}&select=*&order=held_on.desc&limit=200`);
export async function saveSession(row) {
  const body = { class_id: row.class_id, held_on: row.held_on, topic: row.topic.trim().slice(0, 200), note: (row.note || '').trim().slice(0, 2000) || null, present: row.present || [] };
  return one(row.id
    ? await call(`codelab_class_sessions?id=eq.${row.id}`, { method: 'PATCH', body, headers: { Prefer: 'return=representation' } })
    : await call('codelab_class_sessions', { method: 'POST', body, headers: { Prefer: 'return=representation' } }));
}
export const removeSession = (id) => call(`codelab_class_sessions?id=eq.${id}`, { method: 'DELETE', ...MIN });

export const classNotes = (classId) => call(`codelab_student_notes?class_id=eq.${classId}&select=user_id,note,updated_at`);
export const saveNote = (classId, userId, note) => (note.trim()
  ? call('codelab_student_notes?on_conflict=class_id,user_id', { method: 'POST', body: { class_id: classId, user_id: userId, note: note.trim().slice(0, 2000), updated_at: new Date().toISOString() }, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } })
  : call(`codelab_student_notes?class_id=eq.${classId}&user_id=eq.${userId}`, { method: 'DELETE', ...MIN }));
export const changeClass = (id, patch) => api(`codelab_classes?id=eq.${id}`, { method: 'PATCH', body: patch, ...MIN });
export const removeStudent = (classId, userId) => api(`codelab_class_members?class_id=eq.${classId}&user_id=eq.${userId}`, { method: 'DELETE', ...MIN });
