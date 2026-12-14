/**
 * The memory map page (#/memory-map/<courseId>), loaded only when opened. See js/features/memory-map.js.
 * Each finished lesson is a star: the fill shows the app's estimate of how strongly it is remembered today, and the
 * same thing is always written in words (Strong, Fading, Ready to check) with the next check date and the "kept"
 * stages. Fading stars invite a short practice; a star with a check due offers the memory check instead.
 */
import { h, md, plural, relDay, formatDate } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { nova } from '../lib/art.js';
import { store, save } from '../store.js';
import { now, log, rng } from '../app.js';
import * as catalog from '../catalog.js';
import { startDrill, testItemsFor } from '../engine/tutor.js';
import { openSheet, bar } from '../ui/common.js';
import { openPlayer } from '../ui/player.js';
import { launchReview, launchTest, lessonSheet, lockedFor } from '../ui/learn.js';
import { courseMemory, summaryLine, KEPT_STAGES, STATUS_WORDS } from './memory-core.js';

const HONEST = 'Strength is an estimate from your checks and practice, not a test score.';
const pct = (x) => `${Math.round(x * 100)}%`;
let clipN = 0;

/** A star whose inside fills from the bottom up to the estimated strength. Decorative: the text says it in words. */
function starSvg(status, s) {
  const id = `mm-clip-${++clipN}`;
  const y = (24 - 24 * Math.max(0.04, s)).toFixed(2);
  const star = 'M12 2.6l2.85 5.9 6.45.86-4.7 4.5 1.17 6.4L12 17.2l-5.77 3.06 1.17-6.4-4.7-4.5 6.45-.86z';
  return h(`span.mm-star.mm-star--${status}`, { 'aria-hidden': 'true', html:
    `<svg viewBox="0 0 24 24" focusable="false"><defs><clipPath id="${id}"><rect x="0" y="${y}" width="24" height="24"/></clipPath></defs>`
    + `<path class="mm-star-bg" d="${star}"/><path class="mm-star-fill" d="${star}" clip-path="url(#${id})"/><path class="mm-star-line" d="${star}"/>`
    + (status === 'due' ? '<circle class="mm-star-ring" cx="12" cy="12" r="11"/>' : '') + '</svg>' });
}

function keptPips(kept) {
  const reached = KEPT_STAGES.filter((k, i) => kept[i]).map((k) => k.label.toLowerCase());
  return h('span.mm-kept', { title: `Kept: ${reached.join(', ') || 'not yet'}` },
    KEPT_STAGES.map((k, i) => h(`i${kept[i] ? '.is-on' : ''}`, { 'aria-hidden': 'true' })),
    h('span.sr', `Kept: ${reached.join(', ') || 'not yet'}.`));
}

function nextText(tile) {
  if (tile.status === 'due') return 'Check ready now';
  if (tile.dueDays === null) return 'No check planned';
  return `Next check ${relDay(tile.dueDays)}`;
}

/** Up to 4 practice questions from the lesson's pool, never this learner's unit-test or one-week-test items. */
function practiceEntries(state, lesson) {
  const reserved = new Set(testItemsFor(state, lesson));
  const pool = (lesson.pool || []).filter((it) => !reserved.has(it.id));
  const picked = [];
  const rest = [...pool];
  while (rest.length && picked.length < 4) picked.push(rest.splice(Math.floor(rng() * rest.length), 1)[0]);
  return picked.map((item) => ({ item, lessonId: lesson.id }));
}

function tileSheet(course, tile, rerender) {
  const state = store.state;
  const lesson = catalog.findLesson(tile.id);
  if (!lesson) return;
  const unit = course.units.find((u) => u.id === lesson.unitId);
  log('fx_memory_tile', { course: course.id, lesson: lesson.id, status: tile.status, strength: Math.round(tile.strength * 100) / 100 });
  const lock = lockedFor(state, lesson);
  const body = h('div.stack-l.mm-sheet',
    h('div.row', starSvg(tile.status, tile.strength), h('div.grow', h('b', STATUS_WORDS[tile.status]), h('div.small.muted', unit ? unit.title : course.title))),
    h('div.stack',
      h('div.row', h('span.grow', 'How well it has stuck'), h('span.small.muted', `about ${pct(tile.strength)}`)),
      bar(tile.strength),
      h('p.small.muted', HONEST)),
    h('div.stack',
      h('p', tile.status === 'due' ? 'A memory check for this lesson is ready now.'
        : tile.due !== null ? `Next memory check: ${relDay(tile.dueDays)} (${formatDate(tile.due)}).` : 'No memory check is planned.'),
      h('ul.mm-kept-list', KEPT_STAGES.map((k, i) => h(`li${tile.kept[i] ? '.is-on' : ''}`,
        h('span.mm-kept-mark', { html: iconSvg(tile.kept[i] ? 'check' : 'clock') }),
        h('span', h('b', k.label), ' ', h('span.small.muted', tile.kept[i] ? k.text : 'Not yet'))))),
    ));
  const close = () => sheet.close();
  const foot = [];
  if (tile.status === 'due' || lock === 'memory') {
    body.append(md('Take the memory check first, from memory and without help. Practice opens again right after.', 'small.muted'));
    foot.push(h('button.btn.btn--primary', { type: 'button', onclick: () => { close(); log('fx_memory_check', { course: course.id, lesson: lesson.id }); launchReview({ course, lesson }); } }, 'Take the memory check'));
  } else if (lock === 'unit-test' && unit) {
    body.append(md('The **one-week test** for this unit is ready. Take it first, from memory.', 'small.muted'));
    foot.push(h('button.btn.btn--primary', { type: 'button', onclick: () => { close(); launchTest(course, unit, 'delayed'); } }, 'Take the one-week test'));
  } else if (!lock) {
    const entries = practiceEntries(state, lesson);
    const open = h(`button.btn.${tile.status === 'fading' && entries.length ? 'btn--ghost' : 'btn--primary'}`, { type: 'button', onclick: () => { close(); lessonSheet(course, lesson); } }, 'Open the lesson');
    foot.push(open);
    if (entries.length) {
      if (tile.status === 'fading') body.append(md('This idea is fading. A few questions from memory now help it stick. Your memory check dates stay the same.', 'small.muted'));
      const practise = h(`button.btn.${tile.status === 'fading' ? 'btn--primary' : 'btn--ghost'}`, { type: 'button', onclick: () => {
        close();
        const session = startDrill({ kind: 'memory-map', title: `Quick practice: ${lesson.title}`, entries: practiceEntries(state, lesson), now: now(), log, meta: { lessonId: lesson.id } });
        log('fx_memory_practice', { course: course.id, lesson: lesson.id, status: tile.status, items: entries.length });
        save();
        openPlayer({ session, course, onClose: () => { if (rerender) rerender(); } });
      } }, `Quick practice (${plural(entries.length, 'question')})`);
      if (tile.status === 'fading') foot.push(practise); else foot.unshift(practise);
    }
  } else {
    foot.push(h('button.btn.btn--primary', { type: 'button', onclick: close }, 'OK'));
  }
  const sheet = openSheet({ title: lesson.title, body, foot });
}

function tileEl(course, tile, rerender) {
  const label = `${tile.title}. ${STATUS_WORDS[tile.status]}, about ${pct(tile.strength)} remembered. ${nextText(tile)}.`;
  return h(`li.mm-tile.mm-tile--${tile.status}`,
    h('button.mm-tile-btn', { type: 'button', 'aria-label': label, onclick: () => tileSheet(course, tile, rerender) },
      starSvg(tile.status, tile.strength),
      h('span.mm-tile-text',
        h('span.mm-tile-title', tile.title),
        h('span.mm-tile-status', STATUS_WORDS[tile.status]),
        h('span.mm-tile-next', nextText(tile))),
      keptPips(tile.kept)));
}

function legend() {
  return h('ul.mm-legend', { 'aria-label': 'What the stars mean' },
    h('li', starSvg('strong', 0.9), h('span', h('b', 'Strong'), ' still well remembered')),
    h('li', starSvg('fading', 0.35), h('span', h('b', 'Fading'), ' a short practice helps')),
    h('li', starSvg('due', 0.5), h('span', h('b', 'Ready to check'), ' a memory check is due')),
    h('li', h('span.mm-kept', { 'aria-hidden': 'true' }, h('i.is-on'), h('i.is-on'), h('i'), h('i')), h('span', h('b', 'Kept'), ' learned, next day, one week, later')));
}

/** Loaded courses with at least one finished lesson (plus the one asked for, so the page never comes up empty-handed). */
function coursesWithWork(state, wantId) {
  return catalog.courses().filter((c) => c.id === wantId || c.lessons.some((l) => state.lessons[l.id] && state.lessons[l.id].done));
}

export function memoryMapPage(root) {
  const state = store.state;
  const fromHash = decodeURIComponent((location.hash.replace(/^#\/?/, '').split('/')[1] || ''));
  let courseId = fromHash || state.course;
  const page = h('div.page.page--wide.mm-page');
  root.append(page);
  let logged = false;

  function render() {
    const t = now();
    let list = coursesWithWork(state, null);
    let course = catalog.getCourse(courseId);
    if (!course || !list.includes(course)) course = list.find((c) => c.id === state.course) || list[0] || course;
    if (course && !list.includes(course)) list = [course, ...list];
    page.replaceChildren();
    if (course) page.dataset.accent = course.accent;
    page.append(h('div.page-head', h('h1', 'Memory map'),
      h('p.muted', 'Every lesson you finished, as a star. The fuller the star, the better it has stuck today.')));
    if (!course) {
      page.append(h('div.card.empty', nova('happy', state.profile.color), h('h2.h3', 'The courses are still loading'), h('p', 'This takes a moment.')));
      return;
    }
    const m = courseMemory(state, course, t);
    if (!logged) { logged = true; log('fx_memory_opened', { course: course.id, strong: m.counts.strong, fading: m.counts.fading, due: m.counts.due, total: m.counts.total }); }
    if (list.length > 1) {
      const sel = h('select.input.mm-switch', { 'aria-label': 'Course', onchange: () => {
        courseId = sel.value;
        history.replaceState(null, '', `#/memory-map/${courseId}`);
        log('fx_memory_course', { course: courseId });
        render();
      } }, list.map((c) => h('option', { value: c.id, selected: c.id === course.id ? true : null }, c.title)));
      page.append(h('div.row-wrap.mm-top', h('label.small.muted', { for: 'mm-switch' }, 'Course'), Object.assign(sel, { id: 'mm-switch' })));
    }
    if (!m.counts.total) {
      page.append(h('div.card.empty', nova('happy', state.profile.color), h('h2.h3', 'No stars here yet'),
        h('p', `Finish a lesson of ${course.title}, and it appears here as a star.`),
        h('a.btn.btn--primary', { href: '#/learn' }, 'Go to the lessons')));
      return;
    }
    page.append(h('div.card.stack.mm-summary',
      h('p.mm-summary-line', h('b', `${summaryLine(m.counts)}.`)),
      h('p.small.muted', HONEST),
      m.counts.due ? h('div.row-wrap',
        h('span.grow', `${plural(m.counts.due, 'idea')} in ${course.title} ${m.counts.due === 1 ? 'is' : 'are'} ready for a memory check.`),
        h('button.btn.btn--primary.btn--sm', { type: 'button', onclick: () => { log('fx_memory_check', { course: course.id, from: 'summary' }); launchReview({ course }); } }, 'Check now')) : null,
      legend()));
    const ahead = m.units.filter((u) => !u.tiles.length).length;
    m.units.filter((u) => u.tiles.length).forEach((u) => {
      const index = course.units.findIndex((x) => x.id === u.id);
      page.append(h('section.mm-unit', { 'aria-labelledby': `mm-u-${u.id}` },
        h('div.mm-unit-head', h('h2.h3', { id: `mm-u-${u.id}` }, `Unit ${index + 1}: ${u.title}`), h('span.small.muted', `${u.tiles.length} of ${u.total} finished`)),
        h('ul.mm-sky', u.tiles.map((tile) => tileEl(course, tile, render)))));
    });
    if (ahead) page.append(h('p.small.muted.mm-ahead', `${plural(ahead, 'unit')} still ahead. Their stars appear as you finish lessons.`));
  }

  render();
  // Courses load in the background: show the asked-for course once it arrives.
  const off = catalog.onCatalogChange(() => { if (!page.isConnected) { off(); return; } render(); });
}
