/**
 * Classroom mode (#/class).
 *  - Teachers make a class and share its 6-letter code, then see each student's progress: lessons done, activity,
 *    ideas kept for a week, right on the first try, memory checks waiting, unit test before/after, and the ideas
 *    that are fading. Download as CSV.
 *  - Students join a class with the code. Joining shares their cloud progress with that teacher only (database
 *    rules enforce this); they can leave at any time.
 *  - Homework, feedback, a diary of lessons taught and one page per student: js/ui/class-homework.js.
 * Both need an account. Progress reaches the teacher through the cloud copy, which the app saves automatically.
 *  - Class goal (growth feature, never in a study): the teacher sets one weekly goal the class works on together;
 *    members see the shared progress and their own part, never anyone else's (js/features/class-goals-core.js).
 */
import { h, md } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { store } from '../store.js';
import { account, api, pushProgress, onAccountChange } from '../account.js';
import { log, now } from '../app.js';
import * as catalog from '../catalog.js';
import { studentSummary, classCsv, weekCounts } from '../class-stats.js';
import { signInSheet } from './account-ui.js';
import { confirmSheet, toast, segmented } from './common.js';
import { featuresOn } from '../features/registry.js';
import { METRICS, METRIC_IDS, backend, goalStatus, setGoal, suggestedTarget, teacherView, goalView, cleanTarget } from '../features/class-goals-core.js';
import { refreshGoals, goalBar, goalBlock } from '../features/class-goals-ui.js';
import { diaryPanel, editClassSheet, gradePanel, homeworkPanel, studentHomework, studentSheet } from './class-homework.js';
import { startHomeworkItem } from './briefing.js';

let offAccount = null;

async function rpc(name, body) {
  return api(`rpc/${name}`, { method: 'POST', body });
}

const pct = (v) => (v === null || v === undefined ? '–' : `${Math.round(v * 100)}%`);
const dayText = (d) => {
  if (!d) return 'not yet';
  const days = Math.round((Date.parse(new Date(now()).toISOString().slice(0, 10)) - Date.parse(d)) / 86400000);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
};

// The byte order mark makes Excel read names such as "Nguyễn" as UTF-8 instead of garbling them.
function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([String.fromCharCode(0xFEFF), text], { type: 'text/csv;charset=utf-8' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** A number card of the teacher workspace, with its picture. */
function kpi(icon, label, value) {
  return h('div.tw-kpi', h('img', { src: `assets/img/ui/${icon}.webp`, alt: '', width: 40, height: 40 }), h('div', h('small', label), h('b', value)));
}

/** Tabs over panels (only the chosen panel shows; the others stay in the page, hidden). */
function tabs(list) {
  const panels = list.map((t, i) => h('div.tw-panel', { role: 'tabpanel', hidden: i !== 0 }, t.body));
  const bar = h('div.picker-tabs.tw-tabs', { role: 'tablist', 'aria-label': 'Class views' }, list.map((t, i) => h('button.picker-tab', {
    type: 'button', role: 'tab', 'aria-selected': String(i === 0),
    onclick: (e) => {
      panels.forEach((p, j) => { p.hidden = j !== i; });
      for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-selected', String(b === e.currentTarget));
    },
  }, t.label)));
  return [bar, ...panels];
}

export async function classPage(root) {
  const wrap = h('div.page.page--wide.stack-l.class-page');
  root.replaceChildren(wrap);
  const a = account();
  if (!a) {
    wrap.append(h('h1', 'Classroom'),
      h('div.empty-pic', h('img', { src: 'assets/img/ui/school.webp', alt: '', width: 120, height: 120 }), h('div.stack',
        md('**Students:** join your teacher\'s class with its code. Your homework shows up in your plan for today.'),
        md('**Teachers:** make a class, share its code, set homework, and see who has done it and who needs help.'),
        h('div', h('button.btn.btn--primary', { type: 'button', onclick: () => signInSheet({ mode: 'in', reason: 'Sign in to use Classroom.' }) }, 'Sign in')),
        h('p.small.muted', { style: { margin: 0 } }, 'Both need a free account.'))));
    if (offAccount) offAccount();
    offAccount = onAccountChange(() => { offAccount(); offAccount = null; if (wrap.isConnected) classPage(root); });
    return;
  }
  wrap.append(h('h1', 'Classroom'), h('p.muted', 'Loading your classes…'));
  await catalog.loadAll();
  let mine = [];
  let joined = [];
  try {
    [mine, joined] = await Promise.all([
      api(`codelab_classes?teacher_id=eq.${a.userId}&select=*&order=created_at`),
      api(`codelab_class_members?user_id=eq.${a.userId}&select=class_id,display_name,joined_at,classes:codelab_classes(name,teacher_id)`),
    ]);
  } catch (e) {
    wrap.replaceChildren(h('h1', 'Classroom'), h('div.callout.callout--warn', `Could not load your classes: ${e.message}`));
    return;
  }
  wrap.replaceChildren(h('h1', 'Classroom'));

  if (joined.length && !(store.state && store.state.study)) wrap.append(studentHomework(startHomeworkItem));

  // ---- teacher: my classes, as a small workspace (numbers on top, then a table of classes)
  let counts = new Map();
  if (mine.length) {
    try {
      const rows = await api(`codelab_class_members?class_id=in.(${mine.map((k) => k.id).join(',')})&select=class_id`);
      for (const r of rows || []) if (r && r.class_id !== undefined) counts.set(String(r.class_id), (counts.get(String(r.class_id)) || 0) + 1);
    } catch { counts = null; }
  }
  const studentsTotal = counts ? [...counts.values()].reduce((x, y) => x + y, 0) : null;
  const nameInput = h('input.input', { type: 'text', maxlength: '60', placeholder: 'Class name, for example 7B Programming', 'aria-label': 'Class name' });
  const createBtn = h('button.btn.btn--primary', { type: 'button', onclick: async () => {
    const name = nameInput.value.trim();
    if (!name) { nameInput.focus(); return; }
    createBtn.disabled = true;
    try {
      const k = await rpc('codelab_create_class', { p_name: name });
      log('class_created', {});
      toast(`Class created. Its code is ${(Array.isArray(k) ? k[0] : k).code}.`, 'check');
      classPage(root);
    } catch (e) { toast(e.message, 'x'); createBtn.disabled = false; }
  } }, 'Create class');
  wrap.append(h('section.stack.tw', { 'aria-label': 'Classes you teach' },
    h('div.tw-head', h('h2', 'Classes you teach'), h('span.small.muted', 'Make a class, share its code, set homework and follow each student.')),
    h('div.tw-kpis',
      kpi('school', 'Classes', String(mine.length)),
      kpi('flag', 'Students', studentsTotal === null ? '–' : String(studentsTotal)),
      kpi('notebook', 'Classes you are in', String(joined.length))),
    mine.length ? h('div.table-wrap', h('table.tw-table',
      h('thead', h('tr', h('th', 'Class'), h('th', 'Code'), h('th', 'Students'), h('th', 'Created'), h('th', h('span.sr', 'Open')))),
      h('tbody', mine.map((k) => h('tr',
        h('td', h('button.class-card.tw-link', { type: 'button', onclick: () => classDetail(root, k, mine) }, h('b', k.name)), k.schedule ? h('div.tiny.muted', k.schedule) : null),
        h('td', h('span.class-code', { title: 'Students join with this code' }, k.code)),
        h('td', counts ? String(counts.get(String(k.id)) || 0) : '–'),
        h('td.small.muted', k.created_at ? String(k.created_at).slice(0, 10) : ''),
        h('td', h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => classDetail(root, k, mine) }, 'Open'))))))) : md('No classes yet. Create one and give your students its code.', 'small.muted'),
    h('div.row-wrap.tw-create', nameInput, createBtn)));

  // ---- student: join a class
  const codeInput = h('input.input.class-code-input', { type: 'text', maxlength: '6', placeholder: 'ABC234', 'aria-label': 'Class code', autocapitalize: 'characters' });
  const shownName = h('input.input', { type: 'text', maxlength: '40', value: (store.state && store.state.profile.name) || '', 'aria-label': 'Your name for the teacher' });
  const agree = h('input', { type: 'checkbox', id: 'class-agree' });
  const joinBtn = h('button.btn.btn--primary', { type: 'button', onclick: async () => {
    const code = codeInput.value.trim().toUpperCase();
    if (!/^[A-Z2-9]{6}$/.test(code)) { toast('A class code has 6 letters and numbers.', 'info'); return; }
    if (!agree.checked) { toast('Tick the box to agree to share your progress with the teacher.', 'info'); return; }
    joinBtn.disabled = true;
    try {
      const name = await rpc('codelab_join_class', { p_code: code, p_name: shownName.value.trim() });
      if (!name) { toast('No class has that code. Check it with your teacher.', 'x'); joinBtn.disabled = false; return; }
      log('class_joined', {});
      try { await pushProgress(); } catch { /* it is saved again automatically */ }
      toast(`You joined ${name}.`, 'check');
      classPage(root);
    } catch (e) { toast(e.message, 'x'); joinBtn.disabled = false; }
  } }, 'Join');
  wrap.append(h('section.stack', h('h2', 'Classes you are in'),
    joined.length ? h('ul.class-joined', joined.map((m) => h('li',
      h('span.grow', h('b', (m.classes && m.classes.name) || 'A class'), h('span.small.muted', ` as ${m.display_name}`)),
      h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: async () => {
        if (!(await confirmSheet({ title: 'Leave this class?', text: 'Your teacher will no longer see your progress. You can join again with the code.', yes: 'Leave' }))) return;
        try { await api(`codelab_class_members?class_id=eq.${m.class_id}&user_id=eq.${a.userId}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); log('class_left', {}); classPage(root); } catch (e) { toast(e.message, 'x'); }
      } }, 'Leave'),
      h('div.fx-class-slot', { dataset: { classId: String(m.class_id) }, hidden: true })))) : md('You are not in a class yet.', 'small.muted'),
    h('div.card.stack',
      h('h3', 'Join a class'),
      h('div.row-wrap', h('label.stack', h('span.small', 'Class code'), codeInput), h('label.stack.grow', h('span.small', 'Your name for the teacher'), shownName)),
      h('label.row.class-agree', agree, h('span.small', 'I agree that the teacher of this class can see my progress: lessons, scores, memory checks and the name above. The teacher can also set me homework and keep notes for the class. I can leave the class at any time.')),
      h('div', joinBtn))));
  if (joined.length) memberGoals(wrap);
  wrap.append(md('Classroom uses the progress saved in each student\'s account. Students who learn without an account do not appear. See the privacy policy for details.', 'tiny.muted'));
}

async function classDetail(root, k, mine = []) {
  const wrap = h('div.page.page--wide.stack-l.class-page');
  root.replaceChildren(wrap);
  wrap.append(h('button.btn.btn--quiet.btn--sm', { type: 'button', onclick: () => classPage(root), html: iconSvg('left') }, 'All classes'),
    h('div.row-wrap', h('div.grow', h('h1', k.name), k.schedule ? h('p.muted', { style: { margin: 0 } }, k.schedule) : null),
      h('button.btn.btn--quiet.btn--sm', { type: 'button', onclick: () => editClassSheet(k, () => classDetail(root, k, mine)) }, 'Edit'), h('span.class-code.class-code--lg', { title: 'Students join with this code' }, k.code)),
    h('p.muted', 'Loading students…'));
  let members = [];
  let progress = [];
  try {
    members = await api(`codelab_class_members?class_id=eq.${k.id}&select=user_id,display_name,joined_at&order=display_name`);
    const ids = members.map((m) => m.user_id);
    progress = ids.length ? await api(`codelab_progress?user_id=in.(${ids.join(',')})&select=user_id,state,updated_at`) : [];
  } catch (e) {
    wrap.append(h('div.callout.callout--warn', `Could not load the class: ${e.message}`));
    return;
  }
  wrap.lastChild.remove();
  log('class_viewed', { students: members.length });
  const courses = catalog.courses();
  const byUser = new Map(progress.map((p) => [p.user_id, p]));
  const rows = members.map((member) => {
    const p = byUser.get(member.user_id);
    return { member, summary: p && p.state ? studentSummary(p.state, now(), courses) : null, savedAt: p ? p.updated_at : null };
  });
  const withData = rows.filter((r) => r.summary);
  const avg = (f) => (withData.length ? withData.reduce((s, r) => s + f(r.summary), 0) / withData.length : 0);

  // Who needs support: due memory checks, few right first tries, or not active this week (most reasons first).
  const support = rows.filter((r) => r.summary).map((r) => {
    const m = r.summary;
    const why = [];
    if (m.due) why.push(`${m.due} memory ${m.due === 1 ? 'check' : 'checks'} waiting`);
    if (m.firstTry !== null && m.firstTry < 0.6) why.push(`${pct(m.firstTry)} right on the first try`);
    if (!m.activeDays7) why.push(`last active ${dayText(m.lastActive)}`);
    if (m.weak.length) why.push(`fading: ${m.weak[0].title}`);
    return { name: r.member.display_name, why };
  }).filter((x) => x.why.length).sort((a, b) => b.why.length - a.why.length).slice(0, 8);
  const cls = { k, members, states: new Map(progress.map((p) => [p.user_id, p.state])), otherClasses: mine.filter((c) => c.id !== k.id) };
  const overview = h('div.stack',
    md(`Students join at **${location.origin}${location.pathname}#/class** with the code **${k.code}**.`, 'small'),
    h('div.tw-kpis.stat-row',
      kpi('flag', 'Students', String(members.length)),
      kpi('flame', 'Active this week', String(withData.filter((r) => r.summary.activeDays7 > 0).length)),
      kpi('rocket', 'Lessons each (average)', withData.length ? avg((m) => m.lessons).toFixed(1) : '–'),
      kpi('brain', 'Ideas kept a week (average)', withData.length ? String(Math.round(avg((m) => m.keptWeek))) : '–')),
    h('section.card.stack.tw-support', h('h3', 'Students needing support'),
      support.length ? h('ul.tw-support-list', support.map((x) => h('li', h('b', x.name), h('span.small.muted', x.why.join(' · ')))))
        : md(members.length ? 'Nobody needs extra help right now.' : 'No students yet. Give them the code above.', 'small.muted')));
  const table = members.length ? h('div.table-wrap', h('table.class-table',
    h('thead', h('tr', ...['Student', 'Last active', 'Lessons', 'Kept a week', 'Right first try', 'Checks waiting', 'Unit tests', 'Ideas to revisit'].map((t) => h('th', t)))),
    h('tbody', rows.map(({ member, summary: m }) => h('tr',
      h('td', h('button.tw-link', { type: 'button', onclick: () => studentSheet(cls, member, () => classDetail(root, k, mine)) }, h('b', member.display_name)), m && m.courses.length ? h('div.tiny.muted', m.courses.map((c) => `${c.title} ${c.done}/${c.total}`).join(' · ')) : null),
      h('td', m ? dayText(m.lastActive) : h('span.muted', 'no progress yet')),
      h('td', m ? String(m.lessons) : '–'),
      h('td', m ? String(m.keptWeek) : '–'),
      h('td', m ? pct(m.firstTry) : '–'),
      h('td', m ? (m.due ? h('span.pill-warn', String(m.due)) : '0') : '–'),
      h('td', m && m.tests ? `${pct(m.tests.pre)} → ${pct(m.tests.post)}` : '–'),
      h('td.small', m && m.weak.length ? m.weak.map((w) => w.title).join(', ') : '–')))))) : md('No students yet. Give them the code above.', 'muted');
  const studentsPanel = h('div.stack', table,
    h('div.row-wrap', h('button.btn.btn--ghost', { type: 'button', html: iconSvg('download'), onclick: () => download(`${k.name.replace(/[^\w-]+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`, classCsv(rows)) }, 'Download CSV')),
    md('**Kept a week:** ideas the student still knew in the one-week memory check. **Checks waiting:** memory checks that are due. **Unit tests:** average score in the starting check and in the test after the unit. **Ideas to revisit:** finished lessons the student is forgetting fastest.', 'tiny.muted'));
  const grades = gradePanel(cls, download);   // filled when the homework has loaded
  const views = [{ label: 'Overview', body: overview }, { label: 'Homework', body: homeworkPanel(cls) }, { label: 'Grades', body: grades }, { label: `Students (${members.length})`, body: studentsPanel }];
  views.push({ label: 'Lessons taught', body: diaryPanel(cls) });
  if (featuresOn(store.state)) views.push({ label: 'Class goal', body: teacherGoalCard(k, members.length) });
  wrap.append(...tabs(views),
    h('div.row-wrap.tw-danger',
      h('span.grow'),
      h('button.btn.btn--quiet.btn--sm', { type: 'button', html: iconSvg('trash'), onclick: async () => {
        if (!(await confirmSheet({ title: `Delete ${k.name}?`, text: 'The class and its member list are deleted. Students keep all their own progress.', yes: 'Delete class', danger: true }))) return;
        try { await api(`codelab_classes?id=eq.${k.id}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); toast('Class deleted.', 'check'); classPage(root); } catch (e) { toast(e.message, 'x'); }
      } }, 'Delete class')));
}

// ---------------------------------------------------------------- class goal (growth feature; never in a study)

/** Under each class the learner is in: that class's goal this week, if the teacher set one. */
function memberGoals(wrap) {
  const state = store.state;
  if (!featuresOn(state)) return;
  refreshGoals(state, now(), { force: true }).then((goals) => {
    if (!goals || !wrap.isConnected) return;
    const local = weekCounts(state, now());
    const slots = [...wrap.querySelectorAll('.fx-class-slot')];
    for (const g of goals) {
      const slot = slots.find((x) => x.dataset.classId === String(g.class_id));
      const v = goalView(g, local);
      if (!slot || !v) continue;
      slot.replaceChildren(goalBlock(v));
      slot.hidden = false;
    }
  }).catch(() => {});
}

/** The teacher's card: the goal and the shared progress, or a form to set one. */
function teacherGoalCard(k, students) {
  const head = () => h('h2.h3', 'Class goal this week');
  const card = h('section.card.stack.fx-class-card', { 'aria-label': 'Class goal' }, head(), h('p.small.muted', 'Loading the class goal…'));
  const paint = async () => {
    const row = await goalStatus(api, k.id);
    if (row === null) {
      card.replaceChildren(head(), h('p.small.muted', backend.missing
        ? 'Class goals are not switched on for this app yet.'
        : 'Could not load the class goal. Try again later.'));
      return;
    }
    const v = row ? teacherView(row) : null;
    if (!v) { card.replaceChildren(head(), goalForm(k, students, null, paint)); return; }
    card.replaceChildren(head(),
      h('div.fx-class-goal', h('div.grow.fx-class-body',
        h('h3.fx-class-title', v.title),
        h('p.fx-class-text', v.text),
        goalBar({ ...v, mineRatio: 0 }),
        h('p.tiny.muted', v.helpersText))),
      md('Students see the class total and their own part, never each other\'s numbers. Progress starts again every Monday.', 'tiny.muted'),
      h('div.row-wrap',
        h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => card.replaceChildren(head(), goalForm(k, students, row, paint)) }, 'Change goal'),
        h('button.btn.btn--quiet.btn--sm', { type: 'button', onclick: async () => {
          if (!(await confirmSheet({ title: 'Remove the class goal?', text: 'Students no longer see a class goal. You can set a new one at any time.', yes: 'Remove goal' }))) return;
          try { await setGoal(api, k.id, null, null); log('fx_class_goal_cleared', {}); toast('Class goal removed.', 'check'); paint(); } catch (e) { toast(e.message, 'x'); }
        } }, 'Remove goal')));
  };
  paint().catch(() => {});
  return card;
}

function goalForm(k, students, current, done) {
  let metric = current ? current.metric : 'checks';
  let edited = !!current;
  const input = h('input.input.fx-class-target', { type: 'number', min: '1', max: '100000', step: '1', inputmode: 'numeric', id: `fx-class-target-${k.id}`,
    value: String(current ? current.target : suggestedTarget(metric, students)), oninput: () => { edited = true; } });
  const hint = h('p.tiny.muted', { 'aria-live': 'polite' });
  const paintHint = () => {
    const m = METRICS[metric];
    hint.textContent = students
      ? `A suggestion for ${students} ${students === 1 ? 'student' : 'students'}: about ${m.each} ${m.many} each, ${suggestedTarget(metric, students)} together.`
      : `A suggestion: about ${m.each} ${m.many} for each student.`;
  };
  paintHint();
  const btn = h('button.btn.btn--primary', { type: 'button', onclick: async () => {
    const target = cleanTarget(input.value);
    if (!target) { toast('Type a number above 0.', 'info'); input.focus(); return; }
    btn.disabled = true;
    try {
      await setGoal(api, k.id, metric, target);
      log('fx_class_goal_set', { metric, target, students, changed: !!current });
      toast('Class goal saved.', 'check');
      done();
    } catch (e) { toast(e.message, 'x'); btn.disabled = false; }
  } }, current ? 'Save goal' : 'Set goal');
  return h('div.stack.fx-class-form',
    md('Set one goal the whole class works on together this week. Everyone sees the shared progress bar. Nobody is ranked, and students see only their own part.', 'small'),
    h('div.stack-s', h('span.small', h('b', 'What should the class do together?')),
      segmented(METRIC_IDS.map((id) => ({ value: id, label: METRICS[id].label })), metric, (v) => {
        metric = v;
        if (!edited) input.value = String(suggestedTarget(metric, students));
        paintHint();
      }, 'Kind of goal')),
    h('label.stack-s', { for: input.id }, h('span.small', h('b', 'How many this week, all together?'))),
    input, hint,
    h('div.row-wrap', btn, current ? h('button.btn.btn--quiet', { type: 'button', onclick: done }, 'Cancel') : null));
}
