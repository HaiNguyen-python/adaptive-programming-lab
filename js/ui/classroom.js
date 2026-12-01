/**
 * Classroom mode (#/class).
 *  - Teachers make a class and share its 6-letter code, then see each student's progress: lessons done, activity,
 *    ideas kept for a week, right on the first try, memory checks waiting, unit test before/after, and the ideas
 *    that are fading. Download as CSV.
 *  - Students join a class with the code. Joining shares their cloud progress with that teacher only (database
 *    rules enforce this); they can leave at any time.
 * Both need an account. Progress reaches the teacher through the cloud copy, which the app saves automatically.
 */
import { h, md } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { store } from '../store.js';
import { account, api, pushProgress, onAccountChange } from '../account.js';
import { log, now } from '../app.js';
import * as catalog from '../catalog.js';
import { studentSummary, classCsv } from '../class-stats.js';
import { signInSheet } from './account-ui.js';
import { confirmSheet, toast } from './common.js';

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

export async function classPage(root) {
  const wrap = h('div.page.page--wide.stack-l.class-page');
  root.replaceChildren(wrap);
  const a = account();
  if (!a) {
    wrap.append(h('h1', 'Classroom'),
      md('Teachers: make a class, share its code, and follow each student\'s progress. Students: join your teacher\'s class with the code. Both need a free account.'),
      h('button.btn.btn--primary', { type: 'button', onclick: () => signInSheet({ mode: 'in', reason: 'Sign in to use Classroom.' }) }, 'Sign in'));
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
      api(`codelab_classes?teacher_id=eq.${a.userId}&select=id,name,code,created_at&order=created_at`),
      api(`codelab_class_members?user_id=eq.${a.userId}&select=class_id,display_name,joined_at,classes:codelab_classes(name,teacher_id)`),
    ]);
  } catch (e) {
    wrap.replaceChildren(h('h1', 'Classroom'), h('div.callout.callout--warn', `Could not load your classes: ${e.message}`));
    return;
  }
  wrap.replaceChildren(h('h1', 'Classroom'));

  // ---- teacher: my classes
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
  wrap.append(h('section.stack', h('h2', 'Classes you teach'),
    mine.length ? h('div.class-list', mine.map((k) => h('button.class-card', { type: 'button', onclick: () => classDetail(root, k) },
      h('b', k.name), h('span.class-code', { title: 'Students join with this code' }, k.code), h('span.small.muted', 'Open the class')))) : md('No classes yet. Create one and give your students its code.', 'small.muted'),
    h('div.row-wrap', nameInput, createBtn)));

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
      } }, 'Leave')))) : md('You are not in a class yet.', 'small.muted'),
    h('div.card.stack',
      h('h3', 'Join a class'),
      h('div.row-wrap', h('label.stack', h('span.small', 'Class code'), codeInput), h('label.stack.grow', h('span.small', 'Your name for the teacher'), shownName)),
      h('label.row.class-agree', agree, h('span.small', 'I agree that the teacher of this class can see my progress: lessons, scores, memory checks and the name above. I can leave the class at any time.')),
      h('div', joinBtn))));
  wrap.append(md('Classroom uses the progress saved in each student\'s account. Students who learn without an account do not appear. See the privacy policy for details.', 'tiny.muted'));
}

async function classDetail(root, k) {
  const wrap = h('div.page.page--wide.stack-l.class-page');
  root.replaceChildren(wrap);
  wrap.append(h('button.btn.btn--quiet.btn--sm', { type: 'button', onclick: () => classPage(root), html: iconSvg('left') }, 'All classes'),
    h('div.row-wrap', h('h1.grow', k.name), h('span.class-code.class-code--lg', { title: 'Students join with this code' }, k.code)),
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

  wrap.append(
    md(`Students join at **${location.origin}${location.pathname}#/class** with the code **${k.code}**.`, 'small'),
    h('div.stat-row',
      h('div.tile', h('b', String(members.length)), h('span', 'students')),
      h('div.tile', h('b', String(withData.filter((r) => r.summary.activeDays7 > 0).length)), h('span', 'active this week')),
      h('div.tile', h('b', withData.length ? avg((m) => m.lessons).toFixed(1) : '–'), h('span', 'lessons each (average)')),
      h('div.tile', h('b', withData.length ? String(Math.round(avg((m) => m.keptWeek))) : '–'), h('span', 'ideas kept a week (average)'))),
    members.length ? h('div.table-wrap', h('table.class-table',
      h('thead', h('tr', ...['Student', 'Last active', 'Lessons', 'Kept a week', 'Right first try', 'Checks waiting', 'Unit tests', 'Ideas to revisit'].map((t) => h('th', t)))),
      h('tbody', rows.map(({ member, summary: m }) => h('tr',
        h('td', h('b', member.display_name), m && m.courses.length ? h('div.tiny.muted', m.courses.map((c) => `${c.title} ${c.done}/${c.total}`).join(' · ')) : null),
        h('td', m ? dayText(m.lastActive) : h('span.muted', 'no progress yet')),
        h('td', m ? String(m.lessons) : '–'),
        h('td', m ? String(m.keptWeek) : '–'),
        h('td', m ? pct(m.firstTry) : '–'),
        h('td', m ? (m.due ? h('span.pill-warn', String(m.due)) : '0') : '–'),
        h('td', m && m.tests ? `${pct(m.tests.pre)} → ${pct(m.tests.post)}` : '–'),
        h('td.small', m && m.weak.length ? m.weak.map((w) => w.title).join(', ') : '–')))))) : md('No students yet. Give them the code above.', 'muted'),
    h('div.row-wrap',
      h('button.btn.btn--ghost', { type: 'button', html: iconSvg('download'), onclick: () => download(`${k.name.replace(/[^\w-]+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`, classCsv(rows)) }, 'Download CSV'),
      h('span.grow'),
      h('button.btn.btn--quiet.btn--sm', { type: 'button', html: iconSvg('trash'), onclick: async () => {
        if (!(await confirmSheet({ title: `Delete ${k.name}?`, text: 'The class and its member list are deleted. Students keep all their own progress.', yes: 'Delete class', danger: true }))) return;
        try { await api(`codelab_classes?id=eq.${k.id}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); toast('Class deleted.', 'check'); classPage(root); } catch (e) { toast(e.message, 'x'); }
      } }, 'Delete class')),
    md('**Kept a week:** ideas the student still knew in the one-week memory check. **Checks waiting:** memory checks that are due. **Unit tests:** average score in the starting check and in the test after the unit. **Ideas to revisit:** finished lessons the student is forgetting fastest.', 'tiny.muted'));
}new Blob([String.fromCharCode(0xFEFF)/**
 * Classroom mode (#/class).
 *  - Teachers make a class and share its 6-letter code, then see each student's progress: lessons done, activity,
 *    ideas kept for a week, right on the first try, memory checks waiting, unit test before/after, and the ideas
 *    that are fading. Download as CSV.
 *  - Students join a class with the code. Joining shares their cloud progress with that teacher only (database
 *    rules enforce this); they can leave at any time.
 * Both need an account. Progress reaches the teacher through the cloud copy, which the app saves automatically.
 */
import { h, md } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { store } from '../store.js';
import { account, api, pushProgress, onAccountChange } from '../account.js';
import { log, now } from '../app.js';
import * as catalog from '../catalog.js';
import { studentSummary, classCsv } from '../class-stats.js';
import { signInSheet } from './account-ui.js';
import { confirmSheet, toast } from './common.js';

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

export async function classPage(root) {
  const wrap = h('div.page.page--wide.stack-l.class-page');
  root.replaceChildren(wrap);
  const a = account();
  if (!a) {
    wrap.append(h('h1', 'Classroom'),
      md('Teachers: make a class, share its code, and follow each student\'s progress. Students: join your teacher\'s class with the code. Both need a free account.'),
      h('button.btn.btn--primary', { type: 'button', onclick: () => signInSheet({ mode: 'in', reason: 'Sign in to use Classroom.' }) }, 'Sign in'));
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
      api(`codelab_classes?teacher_id=eq.${a.userId}&select=id,name,code,created_at&order=created_at`),
      api(`codelab_class_members?user_id=eq.${a.userId}&select=class_id,display_name,joined_at,classes:codelab_classes(name,teacher_id)`),
    ]);
  } catch (e) {
    wrap.replaceChildren(h('h1', 'Classroom'), h('div.callout.callout--warn', `Could not load your classes: ${e.message}`));
    return;
  }
  wrap.replaceChildren(h('h1', 'Classroom'));

  // ---- teacher: my classes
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
  wrap.append(h('section.stack', h('h2', 'Classes you teach'),
    mine.length ? h('div.class-list', mine.map((k) => h('button.class-card', { type: 'button', onclick: () => classDetail(root, k) },
      h('b', k.name), h('span.class-code', { title: 'Students join with this code' }, k.code), h('span.small.muted', 'Open the class')))) : md('No classes yet. Create one and give your students its code.', 'small.muted'),
    h('div.row-wrap', nameInput, createBtn)));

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
      } }, 'Leave')))) : md('You are not in a class yet.', 'small.muted'),
    h('div.card.stack',
      h('h3', 'Join a class'),
      h('div.row-wrap', h('label.stack', h('span.small', 'Class code'), codeInput), h('label.stack.grow', h('span.small', 'Your name for the teacher'), shownName)),
      h('label.row.class-agree', agree, h('span.small', 'I agree that the teacher of this class can see my progress: lessons, scores, memory checks and the name above. I can leave the class at any time.')),
      h('div', joinBtn))));
  wrap.append(md('Classroom uses the progress saved in each student\'s account. Students who learn without an account do not appear. See the privacy policy for details.', 'tiny.muted'));
}

async function classDetail(root, k) {
  const wrap = h('div.page.page--wide.stack-l.class-page');
  root.replaceChildren(wrap);
  wrap.append(h('button.btn.btn--quiet.btn--sm', { type: 'button', onclick: () => classPage(root), html: iconSvg('left') }, 'All classes'),
    h('div.row-wrap', h('h1.grow', k.name), h('span.class-code.class-code--lg', { title: 'Students join with this code' }, k.code)),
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

  wrap.append(
    md(`Students join at **${location.origin}${location.pathname}#/class** with the code **${k.code}**.`, 'small'),
    h('div.stat-row',
      h('div.tile', h('b', String(members.length)), h('span', 'students')),
      h('div.tile', h('b', String(withData.filter((r) => r.summary.activeDays7 > 0).length)), h('span', 'active this week')),
      h('div.tile', h('b', withData.length ? avg((m) => m.lessons).toFixed(1) : '–'), h('span', 'lessons each (average)')),
      h('div.tile', h('b', withData.length ? String(Math.round(avg((m) => m.keptWeek))) : '–'), h('span', 'ideas kept a week (average)'))),
    members.length ? h('div.table-wrap', h('table.class-table',
      h('thead', h('tr', ...['Student', 'Last active', 'Lessons', 'Kept a week', 'Right first try', 'Checks waiting', 'Unit tests', 'Ideas to revisit'].map((t) => h('th', t)))),
      h('tbody', rows.map(({ member, summary: m }) => h('tr',
        h('td', h('b', member.display_name), m && m.courses.length ? h('div.tiny.muted', m.courses.map((c) => `${c.title} ${c.done}/${c.total}`).join(' · ')) : null),
        h('td', m ? dayText(m.lastActive) : h('span.muted', 'no progress yet')),
        h('td', m ? String(m.lessons) : '–'),
        h('td', m ? String(m.keptWeek) : '–'),
        h('td', m ? pct(m.firstTry) : '–'),
        h('td', m ? (m.due ? h('span.pill-warn', String(m.due)) : '0') : '–'),
        h('td', m && m.tests ? `${pct(m.tests.pre)} → ${pct(m.tests.post)}` : '–'),
        h('td.small', m && m.weak.length ? m.weak.map((w) => w.title).join(', ') : '–')))))) : md('No students yet. Give them the code above.', 'muted'),
    h('div.row-wrap',
      h('button.btn.btn--ghost', { type: 'button', html: iconSvg('download'), onclick: () => download(`${k.name.replace(/[^\w-]+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`, classCsv(rows)) }, 'Download CSV'),
      h('span.grow'),
      h('button.btn.btn--quiet.btn--sm', { type: 'button', html: iconSvg('trash'), onclick: async () => {
        if (!(await confirmSheet({ title: `Delete ${k.name}?`, text: 'The class and its member list are deleted. Students keep all their own progress.', yes: 'Delete class', danger: true }))) return;
        try { await api(`codelab_classes?id=eq.${k.id}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); toast('Class deleted.', 'check'); classPage(root); } catch (e) { toast(e.message, 'x'); }
      } }, 'Delete class')),
    md('**Kept a week:** ideas the student still knew in the one-week memory check. **Checks waiting:** memory checks that are due. **Unit tests:** average score in the starting check and in the test after the unit. **Ideas to revisit:** finished lessons the student is forgetting fastest.', 'tiny.muted'));
}
