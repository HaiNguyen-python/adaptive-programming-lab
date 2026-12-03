// Growth feature: due. See docs/GROWTH_BRIEF.md.
// A Learn notice that names exactly what is due today (memory checks by lesson, one-week unit tests), only when
// something is due, and a calendar reminder (.ics) that repeats daily and names the lessons on days with checks.
// No web push, no server, no network: the file goes to the learner's own calendar app.
import { register, featuresOn } from './registry.js';
import { h, md, plural, formatDate } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { lanternSvg, svgEl } from '../lib/art.js';
import { save } from '../store.js';
import { now, log } from '../app.js';
import * as catalog from '../catalog.js';
import { APP } from '../config.js';
import { dueDelayedTests } from '../engine/unit-tests.js';
import { openSheet, toast } from '../ui/common.js';
import { dueChecks, dueTitle, dueByDay, buildIcs } from './memory-core.js';

/** What is due right now: memory checks by lesson, and one-week unit tests when unit tests are on. */
export function dueNow(state, t = now()) {
  const checks = dueChecks(state, catalog.allLessonIds(), t, catalog.findLesson);
  const tests = state.settings && state.settings.unitTests
    ? dueDelayedTests(state, catalog.courses(), t).map(({ course, unit }) => ({ course, unit, unitTitle: unit.title }))
    : [];
  return { checks, tests };
}

/** The reminder file. In a study (Settings only) it is the plain daily reminder: no lesson list. */
export function reminderText(state, time, t = now()) {
  const dueDays = featuresOn(state) ? dueByDay(state, catalog.allLessonIds(), t, catalog.findLesson, 14) : [];
  const url = typeof location !== 'undefined' ? `${location.origin}${location.pathname}` : '';
  const host = (typeof location !== 'undefined' && location.hostname) || 'app';
  return { text: buildIcs({ time, now: t, url, appName: APP.name, host, dueDays }), dueDays };
}

/** Build the .ics and start the download. Returns the days with checks that it lists. */
export function downloadReminder(state, time) {
  const { text, dueDays } = reminderText(state, time);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
  a.download = 'daily-coding-reminder.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return dueDays;
}

/** A time field and a download button, sharing the reminder time with Settings. */
function calendarControls(state, from) {
  const s = state.settings;
  const time = h('input.input', { type: 'time', value: s.reminder || '18:00', 'aria-label': 'Reminder time', style: { width: 'auto' } });
  time.addEventListener('change', () => { s.reminder = time.value || '18:00'; save(); });
  const add = h('button.btn.btn--ghost.btn--sm', { type: 'button', html: iconSvg('calendar'), onclick: () => {
    const days = downloadReminder(state, time.value || '18:00');
    log('fx_due_calendar', { from, time: time.value || '18:00', days: days.length, checks: days.reduce((n, d) => n + d.titles.length, 0) });
    toast('Open the downloaded file to add the reminder to your calendar.', 'calendar');
  } }, 'Add to my calendar');
  return h('div.row-wrap.due-cal', time, add);
}

const CAL_TEXT = 'A daily reminder in your own calendar app, at the time you choose. On days with memory checks, it names the lessons. It is a snapshot: the app always has the latest list.';

function dueSheet(state, { checks, tests }) {
  log('fx_due_opened', { checks: checks.length, tests: tests.length });
  const byCourse = new Map();
  for (const c of checks) {
    const course = catalog.courseOf(c.id);
    const key = course ? course.title : '';
    if (!byCourse.has(key)) byCourse.set(key, []);
    byCourse.get(key).push(c.title);
  }
  const body = h('div.stack-l.due-sheet');
  if (checks.length) {
    body.append(h('div.stack',
      h('h3', `Memory checks: ${plural(checks.length, 'idea')}`),
      h('p.small.muted', checks.length > 8 ? 'One question each, from memory and without help. Nova checks up to 8 at a time.' : 'One question each, from memory and without help. About a minute each.'),
      h('ul.due-list', [...byCourse.entries()].map(([course, titles]) => h('li', course ? h('span.small.muted', course) : null, h('b', titles.join(', ')))))));
  }
  if (tests.length) {
    body.append(h('div.stack',
      h('h3', tests.length === 1 ? 'One-week unit test' : `One-week unit tests: ${tests.length}`),
      h('p.small.muted', 'One question per lesson, no help. It shows what stayed with you.'),
      h('ul.due-list', tests.map((x) => h('li', h('span.small.muted', x.course.title), h('b', x.unit.title))))));
  }
  body.append(h('div.card.stack.due-cal-card', h('b', 'Calendar reminder'), h('p.small.muted', CAL_TEXT), calendarControls(state, 'sheet')));
  // One-week tests go first: they give no feedback, so they come before a memory check on the same lessons.
  const first = tests[0];
  const go = first
    ? h('button.btn.btn--primary', { type: 'button', onclick: async () => {
      sheet.close(); log('fx_due_start', { what: 'test', unit: first.unit.id });
      (await import('../ui/learn.js')).launchTest(first.course, first.unit, 'delayed');
    } }, 'Start the one-week test')
    : h('button.btn.btn--primary', { type: 'button', onclick: async () => {
      sheet.close(); log('fx_due_start', { what: 'checks', n: checks.length });
      (await import('../ui/learn.js')).launchReview();
    } }, 'Start the memory checks');
  const sheet = openSheet({ title: 'Due today', body, foot: [h('button.btn.btn--ghost', { type: 'button', onclick: () => sheet.close() }, 'Later'), go] });
}

register('notices', ({ state }) => {
  const due = dueNow(state);
  const title = dueTitle(due.checks, due.tests);
  if (!title) return null;
  const parts = [];
  if (due.checks.length) parts.push(`${plural(due.checks.length, 'memory check')}, one question each`);
  if (due.tests.length) parts.push(due.tests.length === 1 ? 'a one-week unit test' : `${due.tests.length} one-week unit tests`);
  return h('div.notice.notice--memory.notice--due', svgEl(lanternSvg(true)),
    h('div.grow', h('h2.notice-title', title), h('p', `${parts.join(' and ')}. See the list, start, or add a calendar reminder.`)),
    h('button.btn.btn--sm', { type: 'button', onclick: () => dueSheet(state, dueNow(state)) }, 'See the list'));
});

register('meCards', ({ state }) => {
  const t = now();
  const days = dueByDay(state, catalog.allLessonIds(), t, catalog.findLesson, 14);
  const next = days[0];
  const line = next
    ? `Next memory checks: ${formatDate(next.day)}, ${plural(next.titles.length, 'idea')}.`
    : 'No memory checks in the next two weeks.';
  return h('div.card.stack.due-me', h('div.row', h('span.due-me-ic', { html: iconSvg('calendar') }), h('h2.h3.grow', 'Calendar reminder')),
    md(CAL_TEXT, 'small.muted'), h('p.small', line), calendarControls(state, 'me'));
});
