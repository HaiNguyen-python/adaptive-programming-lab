/**
 * Homework and the class diary on the class page.
 *  - Teacher: homeworkPanel (set, follow, feedback, reminder text), diaryPanel (lessons taught, attendance), studentSheet.
 *  - Student: studentHomework (what to do, how far, the teacher's words).
 * How far a student is comes from their own cloud progress (js/engine/homework-core.js), so nothing has to be handed in.
 */
import { h } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { planetEl } from '../lib/planets.js';
import { now, log } from '../app.js';
import { store } from '../store.js';
import * as catalog from '../catalog.js';
import { confirmSheet, openSheet, toast } from './common.js';
import { studentSummary } from '../class-stats.js';
import { dayKey } from '../engine/mastery.js';
import { dueText, gradeCsv, gradeRows, spreadWeeks, homeworkStatus, isFor, reminderText, sortForStudent, suggestItems, suggestTitle } from '../engine/homework-core.js';
import * as hwApi from '../homework.js';

const lessonTitle = (id) => { const l = catalog.findLesson(id); return l ? l.title : 'A lesson'; };
const itemText = (it) => `${it.k === 'practice' ? 'Practise' : 'Lesson'}: ${lessonTitle(it.l)}`;
const stars = (n) => h('span.stars', { role: 'img', 'aria-label': `${n} of 5 stars` }, '★'.repeat(n) + '☆'.repeat(5 - n));
const dateText = (v) => new Date(v).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const isPro = (course, lesson) => course.units.findIndex((u) => u.id === lesson.unitId) > 0;
/** Local date and time for <input type="datetime-local">. */
const localValue = (t) => { const d = new Date(t - new Date(t).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
const endOfDay = (t) => { const d = new Date(t); d.setHours(21, 0, 0, 0); return d.getTime(); };
const offNote = () => h('p.muted', 'Homework is not switched on for this app yet.');
const fail = (e) => toast(e.message || 'That did not work. Try again.', 'x');

// ================================================================ student

/** The learner's homework, open ones first. `start(course, lesson, kind)` opens an item. */
export function studentHomework(start) {
  const box = h('section.stack.hw-mine', { 'aria-label': 'Your homework', hidden: true });
  const paint = (list) => {
    if (!list.length) { box.hidden = true; return; }
    const state = store.state;
    const all = sortForStudent(list, state, now());
    const open = all.filter((x) => !x.st.complete);
    const done = all.filter((x) => x.st.complete);
    const card = ({ hw, st }) => h('li.hw',
      h('div.hw-head', h('h3', hw.title),
        h(`span.hw-due${st.overdue ? '.is-late' : st.complete ? '.is-ok' : ''}`, st.complete ? (st.late ? 'Finished late' : 'Finished') : dueText(hw.due_at, now()))),
      h('p.small.muted', { style: { margin: 0 } }, `${hw.className}. ${st.done} of ${st.total} done.`),
      hw.note ? h('p.hw-note', hw.note) : null,
      h('ul.hw-items', st.items.map((it) => {
        const lesson = catalog.findLesson(it.l);
        const course = catalog.courseOf(it.l);
        return h('li', h(`span.hw-tick${it.done ? '.is-on' : ''}`, { html: it.done ? iconSvg('check') : '', role: 'img', 'aria-label': it.done ? 'Done' : 'To do' }),
          h('span.grow', itemText(it), it.k === 'practice' && !it.done && it.total ? h('small.muted', ` ${it.total} answered`) : null),
          !it.done && lesson && course ? h('button.btn.btn--sm', { type: 'button', onclick: () => start(course, lesson, it.k) }, 'Start') : null);
      })),
      hw.feedback && (hw.feedback.comment || hw.feedback.stars) ? h('div.hw-fb', h('b', 'Your teacher: '), hw.feedback.stars ? stars(hw.feedback.stars) : null, hw.feedback.comment ? ` ${hw.feedback.comment}` : null) : null);
    const total = list.reduce((n, x) => n + ((x.feedback && x.feedback.stars) || 0), 0);
    box.replaceChildren(h('div.hw-row', h('h2.grow', { style: { margin: 0 } }, 'Your homework'), total ? h('span.hw-stars', h('span.stars', { 'aria-hidden': 'true' }, '★'), ` ${total} ${total === 1 ? 'star' : 'stars'} from your teacher`) : null),
      open.length ? h('ul.hw-list', open.map(card)) : h('p.muted', 'All done. Nothing is waiting for you.'),
      done.length ? h('details', h('summary', `Finished (${done.length})`), h('ul.hw-list', { style: { marginTop: '12px' } }, done.slice(0, 20).map(card))) : null);
    box.hidden = false;
    for (const { hw } of all) hwApi.markFeedbackSeen(hw);
  };
  paint(hwApi.cachedHomework());
  hwApi.loadHomework({ force: true }).then((l) => { if (box.isConnected) paint(l); }).catch(() => {});
  return box;
}

// ================================================================ teacher: homework

/**
 * cls: { k (class), members, states: Map(userId -> saved progress), otherClasses }
 */
export function homeworkPanel(cls) {
  const panel = h('div.stack', h('p.muted', 'Loading homework…'));
  let list = [];
  const load = async () => {
    try {
      const rows = await hwApi.classHomework(cls.k.id);
      if (!rows) { panel.replaceChildren(offNote()); return; }
      list = rows; cls.homework = rows;
      paint();
      if (cls.paintGrades) cls.paintGrades();
    } catch (e) { panel.replaceChildren(h('div.callout.callout--warn', `Could not load the homework: ${e.message}`)); }
  };
  const set = (preset) => setSheet(cls, { preset, done: load });
  function paint() {
    const course = mainCourse(cls);
    const idea = suggestItems(course, [...cls.states.values()], now());
    const head = h('div.hw-row', h('p.grow.muted', { style: { margin: 0 } }, list.length ? 'Progress is counted from what each student really does in the app.' : 'Pick lessons or practice, choose a date, and see who has done it. Students find it on their Universe page and in today\'s plan.'),
      h('button.btn.btn--primary', { type: 'button', onclick: () => set() }, 'Set homework'));
    const ideas = cls.members.length && (idea.next || idea.weak.length) ? h('div.card.stack-s', h('h3', { style: { margin: 0 } }, 'Ideas for this class'),
      h('div.sx-ideas', { style: { margin: 0 } },
        idea.next ? h('button.sx-chip', { type: 'button', onclick: () => set([{ k: 'lesson', c: course.id, l: idea.next.id }]) }, `Next lesson: ${idea.next.title}`) : null,
        idea.weak.map((w) => h('button.sx-chip', { type: 'button', onclick: () => set([{ k: 'practice', c: course.id, l: w.lesson.id }]) }, `Practise ${w.lesson.title} (${w.n} forgetting)`)))) : null;
    panel.replaceChildren(head, ideas || '', h('ul.hw-list', list.map((hw) => row(hw))));
  }
  function row(hw) {
    const who = cls.members.filter((m) => isFor(hw, m.user_id));
    const sts = who.map((m) => ({ m, st: homeworkStatus(hw, cls.states.get(m.user_id), now()) }));
    const done = sts.filter((x) => x.st.complete).length;
    return h('li.hw',
      h('div.hw-head', h('h3', hw.title), h('span.hw-due', dueText(hw.due_at, now()))),
      h('p.small.muted', { style: { margin: 0 } }, `${(hw.items || []).length} ${(hw.items || []).length === 1 ? 'task' : 'tasks'} for ${hw.assign_to ? `${who.length} ${who.length === 1 ? 'student' : 'students'}` : 'the whole class'}, set ${dateText(hw.created_at)}`),
      h('div.hw-row', h('span.hw-bar', { 'aria-hidden': 'true' }, h('i', { style: { width: `${who.length ? Math.round((done / who.length) * 100) : 0}%` } })), h('b', `${done} of ${who.length} finished`), h('span.grow'),
        h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => detail(hw, sts) }, 'Who did what')));
  }
  function detail(hw, sts) {
    const cell = (it, st) => {
      const due = hw.due_at ? Date.parse(hw.due_at) : null;
      const cls2 = it.done ? (due && it.at > due ? 'is-late' : 'is-done') : st.overdue ? 'is-missing' : '';
      const word = it.done ? (cls2 === 'is-late' ? 'done late' : 'done') : cls2 ? 'missing' : 'not yet';
      return h('span.hw-cell', { title: word }, h(`span.hw-dot${cls2 ? `.${cls2}` : ''}`, { role: 'img', 'aria-label': word }), it.total ? `${it.right}/${it.total}` : it.done ? 'done' : '');
    };
    const missing = sts.filter((x) => !x.st.complete).map((x) => x.m.display_name);
    const dueIn = h('input.input', { type: 'datetime-local', value: hw.due_at ? localValue(Date.parse(hw.due_at)) : '', 'aria-label': 'Due date' });
    const sheet = openSheet({ title: hw.title, wide: true, body: h('div.stack-l',
      hw.note ? h('p.hw-note', hw.note) : null,
      sts.length ? h('div.table-wrap', h('table.hw-grid',
        h('thead', h('tr', h('th', 'Student'), hw.items.map((it) => h('th', itemText(it))), h('th', 'Finished'))),
        h('tbody', sts.map(({ m, st }) => {
          const fb = (hw.feedback || []).find((f) => f.user_id === m.user_id);
          return h('tr', h('td', h('button', { type: 'button', title: 'Write feedback', onclick: () => { sheet.close(); feedbackSheet(hw, m, st, fb, load); } }, m.display_name), fb && fb.stars ? h('div', stars(fb.stars)) : null),
            st.items.map((it) => h('td', cell(it, st))),
            h('td.small', st.complete ? `${dateText(st.at)}${st.late ? ', late' : ''}` : `${st.done} of ${st.total}`));
        })))) : h('p.muted', 'No students in this class yet.'),
      h('div.hw-key', h('span.hw-cell', h('span.hw-dot.is-done'), 'Done'), h('span.hw-cell', h('span.hw-dot.is-late'), 'Done late'), h('span.hw-cell', h('span.hw-dot.is-missing'), 'Missing'), h('span.hw-cell', h('span.hw-dot'), 'Not yet'), h('span', '5/6 = right without help')),
      h('p.small.muted', { style: { margin: 0 } }, 'Click a name to write feedback.'),
      h('div.hw-row', h('label.stack-s', h('span.small', 'Due date'), dueIn),
        h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: async () => {
          try { await hwApi.changeHomework(hw.id, { due_at: dueIn.value ? new Date(dueIn.value).toISOString() : null }); toast('Due date saved.', 'check'); sheet.close(); load(); } catch (e) { fail(e); }
        } }, 'Save date'))) ,
    foot: [
      h('button.btn.btn--quiet', { type: 'button', onclick: async () => {
        sheet.close();
        if (!(await confirmSheet({ title: `Delete "${hw.title}"?`, text: 'Students no longer see it, and your feedback on it is deleted. What they learned stays.', yes: 'Delete homework', danger: true }))) return;
        try { await hwApi.removeHomework(hw.id); toast('Homework deleted.', 'check'); load(); } catch (e) { fail(e); }
      } }, 'Delete'),
      h('button.btn.btn--primary', { type: 'button', onclick: async () => {
        const text = reminderText({ hw, lines: hw.items.map(itemText), due: dueText(hw.due_at, now()), missing, url: `${location.origin}${location.pathname}#/class` });
        try { await navigator.clipboard.writeText(text); toast('Copied. Paste it in your class chat.', 'check'); } catch { openSheet({ title: 'Message for the class', body: h('textarea.input', { rows: 9, readonly: true }, text) }); }
      } }, 'Copy a reminder')] });
  }
  cls.setHomework = set;
  load();
  return panel;
}

/** The course most of the class is working in. */
function mainCourse(cls) {
  const n = new Map();
  for (const s of cls.states.values()) {
    const id = (s && s.course) || null;
    if (id) n.set(id, (n.get(id) || 0) + 1);
  }
  const top = [...n.entries()].sort((a, b) => b[1] - a[1])[0];
  return catalog.getCourse(top ? top[0] : 'python') || catalog.courses()[0];
}

function feedbackSheet(hw, m, st, fb, done) {
  let n = (fb && fb.stars) || 0;
  const pick = h('div.sx-kind', { role: 'group', 'aria-label': 'Stars' });
  const paint = () => pick.replaceChildren(...[1, 2, 3, 4, 5].map((i) => h('button', { type: 'button', 'aria-pressed': String(i <= n), 'aria-label': `${i} stars`, onclick: () => { n = n === i ? 0 : i; paint(); } }, '★')));
  paint();
  const text = h('textarea.input', { rows: 4, maxlength: '1000', placeholder: 'What went well, and one thing to try next', 'aria-label': 'Feedback' });
  text.value = (fb && fb.comment) || '';
  const save = h('button.btn.btn--primary', { type: 'button', onclick: async () => {
    if (!text.value.trim() && !n) { text.focus(); return; }
    save.disabled = true;
    try { await hwApi.giveFeedback(hw.id, m.user_id, { comment: text.value, stars: n }); log('class_feedback', {}); toast(`${m.display_name} sees it next time.`, 'check'); sheet.close(); done(); } catch (e) { fail(e); save.disabled = false; }
  } }, 'Send');
  const sheet = openSheet({ title: `Feedback for ${m.display_name}`, foot: [save], body: h('div.stack',
    h('p.muted', { style: { margin: 0 } }, `${hw.title}: ${st.done} of ${st.total} done${st.score !== null ? `, ${Math.round(st.score * 100)}% right without help` : ''}.`), pick, text) });
}

/** Set homework: what, who, when, a few words. */
function setSheet(cls, { preset = null, done }) {
  const picked = new Map((preset || []).map((it) => [`${it.k}/${it.l}`, it]));
  let course = (preset && preset[0] && catalog.getCourse(preset[0].c)) || mainCourse(cls);
  let who = 'all';
  const chosen = new Set();
  const extra = new Set();
  let titleEdited = false;
  let weekly = false;
  const weekEl = h('div.sx-week');
  const states = [...cls.states.values()];
  const title = h('input.input', { type: 'text', maxlength: '120', 'aria-label': 'Title', oninput: () => { titleEdited = !!title.value.trim(); } });
  const note = h('textarea.input', { rows: 2, maxlength: '1000', placeholder: 'A few words for your students (optional)', 'aria-label': 'Note' });
  const due = h('input.input', { type: 'datetime-local', 'aria-label': 'Due date and time', value: localValue(endOfDay(now() + 7 * 86400000)) });
  const pickedEl = h('div.sx-picked', { 'aria-live': 'polite' });
  const lessonsEl = h('div.sx-pick');
  const coursesEl = h('div.sx-courses', { role: 'group', 'aria-label': 'Course' });
  const paintPicked = () => {
    const items = [...picked.values()];
    if (!titleEdited) title.value = suggestTitle(items, catalog.findLesson, catalog.getCourse);
    pickedEl.replaceChildren(...items.map((it) => h('span', itemText(it), h('button', { type: 'button', 'aria-label': `Take out ${lessonTitle(it.l)}`, html: iconSvg('x'), onclick: () => { picked.delete(`${it.k}/${it.l}`); paintPicked(); paintLessons(); } }))));
    send.disabled = !items.length;
    if (items.length < 2) weekly = false;
    title.disabled = weekly;
    send.textContent = weekly ? `Set ${items.length} weeks of homework` : items.length > 1 ? `Set ${items.length} tasks` : 'Set homework';
    weekEl.replaceChildren(...(items.length < 2 ? [] : [h('label', h('input', { type: 'checkbox', checked: weekly, onchange: (e) => {
      weekly = e.target.checked;
      if (weekly && !due.value) due.value = localValue(endOfDay(now() + 7 * 86400000));
      paintPicked();
      const box = weekEl.querySelector('input'); if (box) box.focus();
    } }), 'One task a week'), weekly ? h('p.small.muted', { style: { margin: 0 } }, `${items.length} homeworks, the first due on the date above, then one every week. Each takes the name of its lesson.`) : null].filter(Boolean)));
  };
  const paintLessons = () => {
    const opened = new Set([...lessonsEl.querySelectorAll('details[open]')].map((d) => d.dataset.unit));
    const top = lessonsEl.scrollTop;
    const next = suggestItems(course, states, now()).next;
    lessonsEl.replaceChildren(...course.units.map((u) => h('details', { dataset: { unit: u.id }, open: opened.has(u.id) || (!opened.size && (next ? next.unitId === u.id : u === course.units[0])) },
      h('summary', u.title, h('small', `${u.lessons.length} lessons`)),
      h('div.sx-lesson', h('span.grow'), h('button.sx-chip', { type: 'button', onclick: () => { for (const l of u.lessons) if (picked.size < 30) picked.set(`lesson/${l.id}`, { k: 'lesson', c: course.id, l: l.id }); paintPicked(); paintLessons(); } }, 'Whole unit')),
      u.lessons.map((l) => {
        const n = states.filter((s) => s && s.lessons && s.lessons[l.id] && s.lessons[l.id].done).length;
        const kind = (k, label) => h('button', { type: 'button', 'aria-pressed': String(picked.has(`${k}/${l.id}`)), 'aria-label': `${label}: ${l.title}`, onclick: () => {
          const key = `${k}/${l.id}`;
          if (picked.has(key)) picked.delete(key); else if (picked.size >= 30) { toast('30 tasks is the most for one homework.', 'info'); return; } else picked.set(key, { k, c: course.id, l: l.id });
          paintPicked(); paintLessons();
        } }, label);
        return h('div.sx-lesson', h('span.grow', l.title, h('small', `${cls.members.length ? `${n} of ${cls.members.length} finished` : ''}${isPro(course, l) ? `${cls.members.length ? '. ' : ''}Part of Pro` : ''}`)),
          h('span.sx-kind', kind('lesson', 'Lesson'), kind('practice', 'Practice')));
      }))));
    lessonsEl.scrollTop = top;
  };
  const paintCourses = () => coursesEl.replaceChildren(...[course, ...catalog.courses().filter((c) => c !== course)].map((c) => h('button', { type: 'button', 'aria-pressed': String(c === course), onclick: () => { course = c; paintCourses(); lessonsEl.replaceChildren(); paintLessons(); coursesEl.scrollLeft = 0; } }, planetEl(c.id, { size: 26, label: '' }), c.title)));
  const whoEl = h('div.sx-who');
  const paintWho = () => {
    whoEl.replaceChildren(...(who === 'some' ? cls.members.map((m) => {
      const box = h('input', { type: 'checkbox', onchange: () => { if (box.checked) chosen.add(m.user_id); else chosen.delete(m.user_id); } }); box.checked = chosen.has(m.user_id);
      return h('label', box, m.display_name);
    }) : cls.otherClasses.map((c) => {
      const box = h('input', { type: 'checkbox', onchange: () => { if (box.checked) extra.add(c.id); else extra.delete(c.id); } }); box.checked = extra.has(c.id);
      return h('label', box, `Also ${c.name}`);
    })));
  };
  const whoBtns = h('div.sx-kind', { role: 'group', 'aria-label': 'Who' });
  const paintWhoBtns = () => whoBtns.replaceChildren(...[['all', 'The whole class'], ['some', 'Some students']].map(([v, label]) => h('button', { type: 'button', 'aria-pressed': String(who === v), disabled: v === 'some' && !cls.members.length, onclick: () => { who = v; paintWhoBtns(); paintWho(); } }, label)));
  const quick = (label, t) => h('button.sx-chip', { type: 'button', onclick: () => { due.value = t === null ? '' : localValue(t); } }, label);
  const send = h('button.btn.btn--primary', { type: 'button', onclick: async () => {
    if (who === 'some' && !chosen.size) { toast('Choose at least one student.', 'info'); return; }
    if (due.value && new Date(due.value).getTime() < now()) { toast('That due date has passed. Choose a later one.', 'info'); due.focus(); return; }
    send.disabled = true;
    try {
      if (weekly) {
        await hwApi.setHomeworkPlan({ classIds: [cls.k.id, ...(who === 'all' ? extra : [])], note: note.value, assignTo: who === 'some' ? [...chosen] : null,
          parts: spreadWeeks([...picked.values()], new Date(due.value || endOfDay(now() + 7 * 86400000)).getTime()).map((p) => ({ ...p, title: suggestTitle(p.items, catalog.findLesson, catalog.getCourse) })) });
      } else await hwApi.setHomework({ classIds: [cls.k.id, ...(who === 'all' ? extra : [])], title: title.value.trim() || 'Homework', note: note.value, items: [...picked.values()], assignTo: who === 'some' ? [...chosen] : null, dueAt: due.value ? new Date(due.value).toISOString() : null });
      log('class_homework_set', { tasks: picked.size, some: who === 'some' });
      toast('Homework is set. Students see it next time they open the app.', 'check'); sheet.close(); done();
    } catch (e) { fail(e); send.disabled = false; }
  } });
  paintCourses(); paintLessons(); paintWhoBtns(); paintWho(); paintPicked();
  const sheet = openSheet({ title: 'Set homework', wide: true, foot: [send], body: h('div.sx',
    h('section.sx-step', h('h3', 'What'), coursesEl, lessonsEl, h('p.small.muted', { style: { margin: '8px 0 0' } }, 'Lesson: finish it for the first time. Practice: answer a few questions on it again. Lessons after the first unit are part of Pro for students on the free plan.'), pickedEl),
    h('section.sx-step', h('h3', 'Who'), whoBtns, whoEl),
    h('section.sx-step', h('h3', 'When'), h('div.sx-ideas', quick('Tomorrow', endOfDay(now() + 86400000)), quick('In 3 days', endOfDay(now() + 3 * 86400000)), quick('In a week', endOfDay(now() + 7 * 86400000)), quick('No due date', null)), due, weekEl),
    h('section.sx-step.stack-s', h('h3', { style: { margin: 0 } }, 'Title and note'), title, note)) });
}

// ================================================================ teacher: grade sheet

/** Every student against every homework, with averages and stars. `download(name, text)` saves the CSV. */
export function gradePanel(cls, download) {
  const panel = h('div.stack', h('p.muted', 'Loading…'));
  let days = 30;
  const paint = () => {
    const from = days ? now() - days * 86400000 : 0;
    const list = (cls.homework || []).filter((hw) => Date.parse(hw.created_at) >= from).slice().reverse();
    const rows = gradeRows(list, cls.members, cls.states, now());
    const range = h('div.sx-kind', { role: 'group', 'aria-label': 'Period' }, [[30, '30 days'], [90, '90 days'], [0, 'All']].map(([v, label]) => h('button', { type: 'button', 'aria-pressed': String(days === v), onclick: () => { days = v; paint(); } }, label)));
    const cell = (c) => (!c ? h('span.muted', '–') : h('span.hw-cell', { title: c.complete ? (c.late ? 'done late' : 'done') : c.overdue ? 'missing' : 'not yet' },
      h(`span.hw-dot${c.complete ? (c.late ? '.is-late' : '.is-done') : c.overdue ? '.is-missing' : ''}`, { role: 'img', 'aria-label': c.complete ? (c.late ? 'done late' : 'done') : c.overdue ? 'missing' : 'not yet' }),
      c.score === null ? `${c.done}/${c.total}` : `${Math.round(c.score * 100)}%`));
    panel.replaceChildren(h('div.hw-row', range, h('span.grow'), list.length && rows.length ? h('button.btn.btn--ghost.btn--sm', { type: 'button', html: iconSvg('download'), onclick: () => download(`${cls.k.name.replace(/[^\w-]+/g, '_')}_grades_${dayKey(now())}.csv`, gradeCsv(list, rows)) }, 'Download CSV') : null),
      !list.length || !rows.length ? h('p.muted', rows.length ? 'No homework in this period.' : 'No students yet.') : h('div.table-wrap', h('table.hw-grid.hw-grades',
        h('thead', h('tr', h('th', 'Student'), h('th', 'Finished'), h('th', 'Right without help'), h('th', 'Stars'), list.map((hw) => h('th', { title: hw.title }, hw.title)))),
        h('tbody', rows.map((x) => h('tr', h('td', h('b', x.name)), h('td', `${x.done} of ${x.given}`), h('td', x.score === null ? '–' : `${Math.round(x.score * 100)}%`), h('td', x.stars ? `★ ${x.stars}` : '–'), x.cells.map((c) => h('td', cell(c)))))))));
  };
  cls.paintGrades = paint;
  return panel;
}

// ================================================================ teacher: lessons taught

export function diaryPanel(cls) {
  const panel = h('div.stack', h('p.muted', 'Loading…'));
  const names = new Map(cls.members.map((m) => [m.user_id, m.display_name]));
  const load = async () => {
    try {
      const rows = await hwApi.classSessions(cls.k.id);
      if (!rows) { panel.replaceChildren(offNote()); return; }
      cls.sessions = rows;
      panel.replaceChildren(
        h('div.hw-row', h('p.grow.muted', { style: { margin: 0 } }, rows.length ? `${rows.length} ${rows.length === 1 ? 'lesson' : 'lessons'} taught.` : 'Write down what you taught and who was there. Only you see this.'),
          h('button.btn.btn--primary', { type: 'button', onclick: () => edit(null) }, 'Add a lesson')),
        rows.length && cls.members.length ? h('div.hw-key', cls.members.map((m) => h('span', `${m.display_name} ${rows.filter((r) => (r.present || []).includes(m.user_id)).length}/${rows.length}`))) : '',
        h('ul.diary', rows.map((r) => {
          const away = cls.members.filter((m) => !(r.present || []).includes(m.user_id)).map((m) => m.display_name);
          return h('li', h('time', { datetime: r.held_on }, dateText(`${r.held_on}T12:00:00`)),
            h('div', h('b', r.topic), r.note ? h('p', r.note) : null, h('p.small', `${(r.present || []).filter((id) => names.has(id)).length} of ${cls.members.length} present${away.length && away.length <= 6 ? `. Away: ${away.join(', ')}` : ''}`)),
            h('button.btn.btn--quiet.btn--sm', { type: 'button', onclick: () => edit(r) }, 'Edit'));
        })));
    } catch (e) { panel.replaceChildren(h('div.callout.callout--warn', `Could not load the lessons: ${e.message}`)); }
  };
  function edit(r) {
    const date = h('input.input', { type: 'date', value: r ? r.held_on : dayKey(now()), max: dayKey(now() + 366 * 86400000), 'aria-label': 'Date' });
    const topic = h('input.input', { type: 'text', maxlength: '200', value: r ? r.topic : '', placeholder: 'What you taught, for example: for loops', 'aria-label': 'Topic' });
    const note = h('textarea.input', { rows: 3, maxlength: '2000', placeholder: 'Notes for yourself (optional)', 'aria-label': 'Notes' });
    note.value = (r && r.note) || '';
    const here = new Set(r ? r.present : cls.members.map((m) => m.user_id));
    const save = h('button.btn.btn--primary', { type: 'button', onclick: async () => {
      if (!topic.value.trim()) { topic.focus(); return; }
      if (!date.value) { date.focus(); return; }
      save.disabled = true;
      try { await hwApi.saveSession({ id: r && r.id, class_id: cls.k.id, held_on: date.value, topic: topic.value, note: note.value, present: [...here] }); toast('Lesson saved.', 'check'); sheet.close(); load(); } catch (e) { fail(e); save.disabled = false; }
    } }, 'Save');
    const sheet = openSheet({ title: r ? 'Edit lesson' : 'Lesson taught', foot: [r ? h('button.btn.btn--quiet', { type: 'button', onclick: async () => {
      sheet.close();
      if (!(await confirmSheet({ title: 'Delete this lesson?', text: 'The topic, notes and attendance of this day are deleted.', yes: 'Delete', danger: true }))) return;
      try { await hwApi.removeSession(r.id); load(); } catch (e) { fail(e); }
    } }, 'Delete') : null, save].filter(Boolean),
    body: h('div.stack', date, topic, note, cls.members.length ? h('div.stack-s', h('b', 'Who was there'), h('div.att', cls.members.map((m) => {
      const box = h('input', { type: 'checkbox', onchange: () => { if (box.checked) here.add(m.user_id); else here.delete(m.user_id); } }); box.checked = here.has(m.user_id);
      return h('label', box, m.display_name);
    }))) : null) });
  }
  load();
  return panel;
}

// ================================================================ teacher: one student

/** Everything about one student in one place: progress, homework, attendance, a private note, remove. */
export function studentSheet(cls, member, reload) {
  const state = cls.states.get(member.user_id);
  const m = state ? studentSummary(state, now(), catalog.courses()) : null;
  const hws = (cls.homework || []).filter((hw) => isFor(hw, member.user_id)).map((hw) => ({ hw, st: homeworkStatus(hw, state, now()) }));
  const sessions = cls.sessions || [];
  const fact = (label, v) => h('div', h('small.muted', { style: { display: 'block' } }, label), h('b', v));
  const note = h('textarea.input', { rows: 3, maxlength: '2000', placeholder: 'Only you see this', 'aria-label': 'Private note', disabled: true });
  const save = h('button.btn.btn--ghost.btn--sm', { type: 'button', disabled: true, onclick: async () => {
    try { await hwApi.saveNote(cls.k.id, member.user_id, note.value); toast('Note saved.', 'check'); } catch (e) { fail(e); }
  } }, 'Save note');
  hwApi.classNotes(cls.k.id).then((rows) => {
    if (!rows) return;
    note.value = (rows.find((r) => r.user_id === member.user_id) || {}).note || '';
    note.disabled = false; save.disabled = false;
  }).catch(() => {});
  const sheet = openSheet({ title: member.display_name, wide: true, body: h('div.stack-l',
    m ? h('div.hw-row', { style: { gap: '14px 32px' } }, fact('Last active', m.lastActive ? dateText(`${m.lastActive}T12:00:00`) : 'Not yet'), fact('Days active this week', String(m.activeDays7)), fact('Lessons', String(m.lessons)),
      fact('Right first try', m.firstTry === null ? '–' : `${Math.round(m.firstTry * 100)}%`), fact('Homework finished', hws.length ? `${hws.filter((x) => x.st.complete).length} of ${hws.length}` : '–'),
      fact('At class', sessions.length ? `${sessions.filter((s) => (s.present || []).includes(member.user_id)).length} of ${sessions.length}` : '–')) : h('p.muted', 'No progress saved to the account yet.'),
    m && m.courses.length ? h('p', { style: { margin: 0 } }, m.courses.map((c) => `${c.title} ${c.done}/${c.total}`).join(', ')) : null,
    m && m.weak.length && cls.setHomework ? h('div.stack-s', h('b', 'Forgetting'), h('div.sx-ideas', m.weak.map((w) => h('button.sx-chip', { type: 'button', onclick: () => { const c = catalog.courseOf(w.lessonId); sheet.close(); if (c) cls.setHomework([{ k: 'practice', c: c.id, l: w.lessonId }]); } }, `Set practice: ${w.title}`)))) : null,
    hws.length ? h('div.stack-s', h('b', 'Homework'), h('ul.hw-items', hws.slice(0, 12).map(({ hw, st }) => h('li', h(`span.hw-dot${st.complete ? (st.late ? '.is-late' : '.is-done') : st.overdue ? '.is-missing' : ''}`), h('span.grow', hw.title), h('span.small.muted', st.complete ? (st.late ? 'Finished late' : 'Finished') : `${st.done} of ${st.total}`))))) : null,
    h('div.stack-s', h('b', 'Your private note'), note, h('div', save))),
  foot: [h('button.btn.btn--quiet', { type: 'button', onclick: async () => {
    sheet.close();
    if (!(await confirmSheet({ title: `Remove ${member.display_name}?`, text: 'They leave this class, and your note and feedback about them are deleted. They keep their own progress and can join again with the code.', yes: 'Remove student', danger: true }))) return;
    try { await hwApi.removeStudent(cls.k.id, member.user_id); toast('Student removed.', 'check'); reload(); } catch (e) { fail(e); }
  } }, 'Remove from class')] });
}

/** Rename the class and say when it meets. */
export function editClassSheet(k, reload) {
  const name = h('input.input', { type: 'text', maxlength: '60', value: k.name, 'aria-label': 'Class name' });
  const when = h('input.input', { type: 'text', maxlength: '80', value: k.schedule || '', placeholder: 'For example: Saturday 10:00', 'aria-label': 'When the class meets' });
  const save = h('button.btn.btn--primary', { type: 'button', onclick: async () => {
    if (!name.value.trim()) { name.focus(); return; }
    const patch = { name: name.value.trim() };
    if (!hwApi.server.missing) patch.schedule = when.value.trim() || null;
    try { await hwApi.changeClass(k.id, patch); Object.assign(k, patch); toast('Saved.', 'check'); sheet.close(); reload(); } catch (e) { fail(e); }
  } }, 'Save');
  const sheet = openSheet({ title: 'Edit class', foot: [save], body: h('div.stack', h('label.stack-s', h('span.small', 'Name'), name), hwApi.server.missing ? null : h('label.stack-s', h('span.small', 'When it meets'), when)) });
}
