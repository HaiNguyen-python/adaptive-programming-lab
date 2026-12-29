/** The Learn screen: the next lesson with its code, memory checks that are due, Quick fire and the course map. */
import { h, md, plural, relDay, esc } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { nova, lanternSvg, svgEl } from '../lib/art.js';
import { store, save } from '../store.js';
import { now, log, emitChange, rng } from '../app.js';
import * as catalog from '../catalog.js';
import { APP, PLANS } from '../config.js';
import { startLesson, startReview, startPlacement, startDaily, startNotebook, startLessonPractice, lessonStatus, nextLesson, courseProgress, isDone, studyHoldsPractice } from '../engine/tutor.js';
import { dailyPick, dailyStreak, dailyDoneToday, dailyTriedToday, notebook, DAILY_XP } from '../engine/habits.js';
import { needsPro, unitNeedsPro, proSheet } from './pro.js';
import { startTour } from './tour.js';
import { access } from '../billing.js';
import { dueConcepts, flames, isDue, daysBetween, strength } from '../engine/mastery.js';
import { levelInfo, streak } from '../engine/rewards.js';
import { openSheet, flamesEl, bar, codeBlock, resultTable, previewFrame } from './common.js';
import { openQuickFire, quickFirePool } from './quickfire.js';
import { openPlayer } from './player.js';
import { teachView } from './items.js';
import { sharePanel, verifyUrl } from './certificate.js';
import { certificateArt, savedCertificate, printCertificate } from './cert-art.js';
import { account } from '../account.js';
import { coachNotice, goalsCard } from './coach-ui.js';
import { pathsView, fieldsView } from './paths-ui.js';
import { heroModel } from '../engine/hero.js';
import { shareButton } from './share-card.js';
import { warmUp } from '../run/runners.js';
import { setLessonFocus } from '../tutor-profile.js';
import { testStatus, startUnitTest, skipPreTest, dueDelayedTests } from '../engine/unit-tests.js';
import { collect, featuresOn } from '../features/registry.js';
import { planetOf, planetEl, shipSvg } from '../lib/planets.js';

export function currentCourse() {
  const state = store.state;
  return catalog.getCourse(state.course) || catalog.courses()[0] || null;
}

/** Unit tests are offered when the learner turned them on, and always in a study. */
export const testsOn = (state) => !!(state.study || state.settings.unitTests);

export function launchTest(course, unit, kind, after) {
  const session = startUnitTest({ state: store.state, course, unit, kind, now: now(), log });
  save();
  openPlayer({ session, course, onClose: (s) => { if (after && s.done) after(); } });
}

function startNow(course, lesson) {
  const session = startLesson({ state: store.state, course, lesson, now: now(), log });
  save();
  openPlayer({ session, course });
}

/** Start a lesson. Before the first lesson of a unit, offer the starting check (the unit's pre-test). */
export function launchLesson(course, lesson) {
  const state = store.state;
  // Units after the first are part of Pro (lessons already finished stay open for practice).
  const rec = state.lessons[lesson.id];
  if (needsPro(course, lesson, state) && (!isDone(state, lesson.id) || (rec && rec.testedOut))) { proSheet(); return; }
  const unit = course.units.find((u) => u.id === lesson.unitId);
  if (!unit || !testsOn(state) || testStatus(state, unit, now()).next !== 'pre') { startNow(course, lesson); return; }
  const n = unit.lessons.filter((l) => l.pool.length).length;
  const foot = [h('button.btn.btn--primary', { type: 'button', onclick: () => { sheet.close(); launchTest(course, unit, 'pre', () => startNow(course, lesson)); } }, 'Take the check')];
  if (!state.study) {
    foot.unshift(h('button.btn.btn--ghost', { type: 'button', onclick: () => {
      skipPreTest(state, unit, now());
      log('test_skipped', { test: 'pre', unit: unit.id, course: course.id });
      save(); sheet.close(); startNow(course, lesson);
    } }, 'Skip'));
  }
  const sheet = openSheet({
    title: 'First, a quick starting check',
    body: h('div.stack', h('div.help-kind', nova('think', state.profile.color), h('div', h('h3', unit.title), h('div.small.muted', `${plural(n, 'question')}, one try each, no help`))),
      md('Answer what you can, and it is fine to guess or get things wrong: you have not learned this yet. After the unit you take a similar test, so you can see how much you learned. You see your score at the end.')),
    foot,
  });
}

/** Which unit a lesson belongs to, so review and practice can mix units instead of blocking them. */
export function unitGroupOf() {
  const map = new Map();
  for (const c of catalog.courses()) for (const u of c.units) for (const l of u.lessons) map.set(l.id, `${c.id}/${u.id}`);
  return (lessonId) => map.get(lessonId) || lessonId;
}

/**
 * Memory checks. With a course (from a lesson or a course page), only that course's ideas are checked, the opened
 * lesson first, so a Python lesson never opens checks from another course. Without one (the Memory page, the
 * due list), all courses are mixed. Buttons pass their click event here, which counts as "no course".
 */
export function launchReview(scope = null) {
  const course = scope && scope.course ? scope.course : null;
  const lessonIds = course ? course.lessons.map((l) => l.id) : catalog.allLessonIds();
  const session = startReview({ state: store.state, lessonIds, now: now(), log, groupOf: unitGroupOf(), first: scope && scope.lesson ? scope.lesson.id : null });
  openPlayer({ session, course });
}

/** Today's daily challenge for a course (lessons with an unaided check due are left out). */
export function launchDaily(course) {
  const state = store.state;
  const pick = dailyPick(course, state, now(), new Set(lockedLessonIds(state)));
  if (!pick) return;
  const session = startDaily({ pick, courseId: course.id, now: now(), log });
  openPlayer({ session, course });
}

/** The notebook entries that can be redone now (not in lessons with an unaided check due). */
export function notebookEntries(state) {
  const locked = new Set(lockedLessonIds(state));
  return notebook(state, catalog.findLesson).filter((e) => !locked.has(e.lessonId));
}

export function launchNotebook() {
  const session = startNotebook({ entries: notebookEntries(store.state), now: now(), log });
  openPlayer({ session, course: null });
}

export function launchPlacement(course) {
  if (store.state.study) return;   // a study measures with the unit's starting check instead
  const session = startPlacement({ course, now: now(), log });
  openPlayer({ session, course });
}

/** Ideas with a memory check due: in one course, or in all courses. */
export function dueCount(course = null) {
  return dueConcepts(store.state, now(), course ? course.lessons.map((l) => l.id) : catalog.allLessonIds()).length;
}

// ---------------------------------------------------------------- sheets

/**
 * Why a finished lesson cannot be practised or looked up right now: its memory check is due ('memory'), or the
 * one-week test of its unit is due ('unit-test'). Both are unaided measures, so they come first. In a study, a
 * lesson also waits until its one-week checks are done ('study'). Otherwise null.
 */
export function lockedFor(state, lesson) {
  // The one-week unit test gives no feedback, so it goes before a memory check with feedback on the same lesson.
  if (testsOn(state) && dueDelayedTests(state, catalog.courses(), now()).some(({ unit }) => unit.id === lesson.unitId)) return 'unit-test';
  if (isDue(state.concepts[lesson.id], now())) return 'memory';
  if (studyHoldsPractice(state, lesson.id, lesson.unitId)) return 'study';
  return null;
}

/** Lesson ids that lockedFor() would lock (for the practice session). */
export function lockedLessonIds(state) {
  return catalog.allLessonIds().filter((id) => { const l = catalog.findLesson(id); return l && lockedFor(state, l); });
}

/** The free practice session for one finished lesson (about 5 unaided questions), or null when it is not available now. Shared with Nova's chat. */
export function lessonPracticeSession(course, lesson) {
  const state = store.state;
  const lock = lockedFor(state, lesson);
  return startLessonPractice({ state, lesson, now: now(), log, max: 5, locked: !!lock, rng });
}

export function lessonSheet(course, lesson) {
  const state = store.state;
  setLessonFocus(lesson.id);
  const status = lessonStatus(state, course, lesson);
  const unit = course.units.find((u) => u.id === lesson.unitId);
  const concept = state.concepts[lesson.id];
  const minutes = Math.max(3, Math.round(lesson.steps.length * 0.55));
  const body = h('div.stack-l',
    h('div.row-wrap', h('span.tag', unit.title), h('span.tag', { html: iconSvg('clock') }, `About ${minutes} minutes`), status === 'done' ? flamesEl(flames(concept), true) : null),
    h('div.stack', h('h4', 'You will learn to'), h('ul.goal-list', lesson.goals.map((g) => h('li', md(g))))));
  if (status === 'done' && concept) {
    const due = isDue(concept, now());
    const days = concept.due ? daysBetween(now(), concept.due) : null;
    body.append(h('div.card.stack',
      h('div.row', h('span.grow', { style: { fontWeight: '600' } }, 'How well it has stuck'), h('span.small.muted', `${Math.round(strength(concept, now()) * 100)}%`)),
      bar(strength(concept, now())),
      md(due ? 'A memory check for this lesson is **ready now**.' : days !== null ? `Next memory check: **${relDay(days)}**.` : '', 'small.muted'),
      state.lessons[lesson.id].testedOut ? md('You skipped this lesson in the placement check. You can still do it any time.', 'small.muted') : null));
  }
  if (status === 'locked' && !needsPro(course, lesson, state)) {
    const prev = course.lessons[lesson.index - 1];
    body.append(h('div.callout', md(`Finish **${prev.title}** to open this lesson.`)));
  }
  const lock = status === 'done' ? lockedFor(state, lesson) : null;
  const unitOf = course.units.find((u) => u.id === lesson.unitId);
  const pro = needsPro(course, lesson, state) && (status !== 'done' || !!(state.lessons[lesson.id] && state.lessons[lesson.id].testedOut));
  let foot;
  if (pro) {
    body.append(h('div.callout.callout--pro', md(`This lesson is part of **Pro**. The first unit of every course is free; Pro opens every unit and Nova, your tutor. Try it free for ${PLANS.trialDays} days.`)));
    foot = [h('button.btn.btn--ghost', { type: 'button', onclick: () => sheet.close() }, 'Not now'), h('a.btn.btn--primary', { href: '#/pro', onclick: () => sheet.close() }, 'See Pro')];
  } else if (status === 'locked') foot = [h('button.btn.btn--primary', { type: 'button', onclick: () => sheet.close() }, 'OK')];
  else if (lock === 'memory') {
    body.append(h('div.callout', md('Take the **memory check** for this lesson first, from memory. Practice and notes open again right after.')));
    foot = [h('button.btn.btn--primary', { type: 'button', onclick: () => { sheet.close(); launchReview({ course, lesson }); } }, 'Take the memory check')];
  } else if (lock === 'study') {
    body.append(h('div.callout', md('In this study, a lesson opens again for practice and notes after its **one-week checks**. You will see them on the trail when they are ready.')));
    foot = [h('button.btn.btn--primary', { type: 'button', onclick: () => sheet.close() }, 'OK')];
  } else if (lock === 'unit-test') {
    body.append(h('div.callout', md('The **one-week test** for this unit is ready. Take it first, from memory. Practice and notes open again right after.')));
    foot = [h('button.btn.btn--primary', { type: 'button', onclick: () => { sheet.close(); launchTest(course, unitOf, 'delayed'); } }, 'Take the one-week test')];
  } else {
    foot = [h('button.btn.btn--primary', { type: 'button', onclick: () => { sheet.close(); launchLesson(course, lesson); } }, status === 'done' ? 'Practise again' : 'Start lesson')];
    if (status === 'done') foot.unshift(h('button.btn.btn--ghost', { type: 'button', onclick: () => { sheet.close(); notesSheet(course, lesson); } }, 'Read the notes'));
    // Retrieval practice on this idea: about five unaided questions. Free practice, so memory checks keep their dates.
    if (status === 'done' && !state.study && lesson.pool.length) {
      body.append(h('div.card.stack.practise-card',
        h('div.practise-text', h('b', 'Test yourself'), h('div.small.muted', 'About 5 quick questions on this lesson, from memory and without help. Trying to remember is what makes an idea stick.')),
        h('button.btn.btn--ghost.btn--sm.practise-go', { type: 'button', onclick: () => {
          const session = lessonPracticeSession(course, lesson);
          if (!session) return;
          sheet.close(); save(); openPlayer({ session, course });
        } }, 'Practise this idea')));
    }
  }
  if (!pro && status !== 'locked' && !lock) {
    const actions = collect('lessonActions', { state, course, lesson, status, close: () => sheet.close() });
    if (actions.length) body.append(h('div.row-wrap.feature-actions', actions));
  }
  // Outside a study the sheet wears the planet, like a level's "choose a mode" card in a game.
  const art = featuresOn(state) ? planetEl(course.id, { size: 96, label: '' }) : null;
  const sheet = openSheet({ title: lesson.title, body, foot, art });
}

/**
 * The lesson's explanations, to look things up after the lesson. While a memory check for the lesson is due the
 * notes stay closed, so the check still measures what the learner remembers without help. Every opening is logged.
 */
export function notesSheet(course, lesson) {
  const state = store.state;
  const lock = lockedFor(state, lesson);
  log('notes_opened', { lessonId: lesson.id, course: course.id, shown: !lock, lock: lock || undefined });
  if (lock) {
    const unitOf = course.units.find((u) => u.id === lesson.unitId);
    if (lock === 'study') {
      const held = openSheet({
        title: `Notes: ${lesson.title}`,
        body: h('div.stack', md('In this study, the notes for a lesson open again after its **one-week checks**.')),
        foot: [h('button.btn.btn--primary', { type: 'button', onclick: () => held.close() }, 'OK')],
      });
      return;
    }
    const sheet = openSheet({
      title: `Notes: ${lesson.title}`,
      body: h('div.stack', md(lock === 'memory'
        ? 'A **memory check** for this lesson is ready. Take it first, from memory: that is what makes it stick. The notes open again right after.'
        : 'The **one-week test** for this unit is ready. Take it first, from memory. The notes open again right after.')),
      foot: [h('button.btn.btn--ghost', { type: 'button', onclick: () => sheet.close() }, 'Later'),
        lock === 'memory'
          ? h('button.btn.btn--primary', { type: 'button', onclick: () => { sheet.close(); launchReview({ course, lesson }); } }, 'Take the memory check')
          : h('button.btn.btn--primary', { type: 'button', onclick: () => { sheet.close(); launchTest(course, unitOf, 'delayed'); } }, 'Take the one-week test')],
    });
    return;
  }
  const cards = lesson.steps.filter((st) => st.kind === 'teach').map((st) => h('div.note-block', { 'data-accent': course.accent }, teachView(st, course).el));
  const sheet = openSheet({
    title: `Notes: ${lesson.title}`,
    wide: true,
    body: h('div.notes', h('div.notes-goals', h('h4', 'In this lesson you learned to'), h('ul.recap-list', lesson.goals.map((g) => h('li', { html: iconSvg('check') }, md(g))))), cards),
    foot: [h('button.btn.btn--primary', { type: 'button', onclick: () => sheet.close() }, 'Close')],
  });
}

export function courseIntro(course) {
  const body = h('div.stack-l', { 'data-accent': course.accent },
    h('div.row', h('span.glyph.glyph--lg', { 'data-logo': course.id, 'aria-hidden': 'true' }, course.glyph), h('div', h('b', course.title), h('div.small.muted', `${plural(course.units.length, 'unit')}, ${plural(course.lessons.length, 'lesson')}`))),
    md(course.about || course.tagline),
    h('ol.unit-list', course.units.map((u, i) => h('li', h('span.n', String(i + 1)), h('div', h('b', u.title), h('div.small.muted', u.blurb))))));
  const sheet = openSheet({
    title: `Welcome to ${course.title}`,
    body,
    foot: [
      store.state.study ? null : h('button.btn.btn--ghost', { type: 'button', onclick: () => { sheet.close(); launchPlacement(course); } }, 'I know some already'),
      h('button.btn.btn--primary', { type: 'button', onclick: () => sheet.close() }, 'Start at the beginning'),
    ],
  });
}

export function coursePicker() {
  const state = store.state;
  let sheet;
  const choose = (c) => {
    const p = courseProgress(state, c);
    const first = p.done === 0 && !state.placement[c.id];
    state.course = c.id;
    save();
    sheet.close();
    emitChange();
    if (first) courseIntro(c);
  };
  const list = h('div.course-grid', catalog.courses().map((c) => {
      const p = courseProgress(state, c);
      return h(`button.course-row${c.id === state.course ? '.is-on' : ''}`, { type: 'button', 'data-accent': c.accent, onclick: () => choose(c) }, h('span.glyph.glyph--lg', { 'data-logo': c.id, 'aria-hidden': 'true' }, c.glyph), h('div.grow', h('b', c.title), h('span', c.tagline), h('div', { style: { marginTop: '8px' } }, bar(p.ratio, 'bar--thin'))), h('span.small.muted', `${p.done}/${p.total}`));
    }));
  const pick = (id) => { const c = catalog.getCourse(id); if (c) choose(c); };
  // Three views of the same courses: by field (Beginner, Foundations, Professional), all courses, learning paths.
  const views = { 'By field': fieldsView({ onPick: pick }), 'All courses': list, 'Learning paths': pathsView({ onPick: pick }) };
  const first = 'By field';
  for (const [name, el] of Object.entries(views)) el.hidden = name !== first;
  const tab = (label) => h('button.picker-tab', { type: 'button', role: 'tab', 'aria-selected': String(label === first), onclick: (e) => {
    for (const [name, el] of Object.entries(views)) el.hidden = name !== label;
    for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-selected', String(b === e.currentTarget));
  } }, label);
  sheet = openSheet({
    title: 'Choose a course',
    body: h('div.stack', h('div.picker-tabs', { role: 'tablist', 'aria-label': 'Courses by field, all courses or learning paths' }, Object.keys(views).map(tab)), ...Object.values(views)),
  });
}

export function certificate(course) {
  const state = store.state;
  const last = Math.max(...course.lessons.map((l) => (state.lessons[l.id] ? state.lessons[l.id].done : 0)));
  const title = `${course.title} foundations`;
  const art = h('div.hcert-wrap');
  // The certificate in the HaiEduTech design. Once it is issued online (signed in), it shows the certificate ID
  // and a QR code that opens the public check page.
  const paint = () => {
    const me = account();
    const saved = me ? savedCertificate(course.id, me.userId) : null;
    art.replaceChildren(certificateArt({
      name: saved ? saved.name : state.profile.name,
      course: title,
      lessons: course.lessons.length,
      units: course.units.length,
      issued: saved ? saved.issued : last,
      code: saved ? saved.code : null,
      verifyUrl: saved ? verifyUrl(saved.code) : '',
    }));
  };
  paint();
  const sheet = openSheet({
    title: 'Your certificate',
    wide: true,
    body: h('div.stack', art, sharePanel(state, course, { onIssued: paint })),
    foot: [
      h('button.btn.btn--ghost', { type: 'button', onclick: () => sheet.close() }, 'Close'),
      h('button.btn.btn--primary', { type: 'button', onclick: () => { log('certificate_printed', { course: course.id }); printCertificate(); }, html: iconSvg('printer') }, 'Print or save as PDF'),
    ],
  });
}

// ---------------------------------------------------------------- course map

/** Position of a lesson in its course (for the zigzag of the path). */
function firstIndexOf(course, lesson) { return course.lessons.indexOf(lesson); }

/** Three short bars: learned, kept the next day, kept for a week. */
function keptEl(n) {
  return h('span.kept', { role: 'img', 'aria-label': n >= 3 ? 'Kept for a week' : n === 2 ? 'Kept the next day' : 'Learned' },
    [0, 1, 2].map((i) => h(`i${i < n ? '.is-on' : ''}`)));
}

function unitBlock(course, unit, unitIndex, openId) {
  const state = store.state;
  const n = unit.lessons.length;
  const doneCount = unit.lessons.filter((l) => isDone(state, l.id)).length;
  let testBtn = null;
  if (testsOn(state)) {
    const ts = testStatus(state, unit, now());
    if (ts.next === 'post') testBtn = h('button.btn.btn--accent.btn--sm', { type: 'button', html: iconSvg('award'), onclick: () => launchTest(course, unit, 'post') }, 'Take the unit test');
    else if (ts.next === 'delayed' && ts.due) testBtn = h('button.btn.btn--accent.btn--sm', { type: 'button', html: iconSvg('award'), onclick: () => launchTest(course, unit, 'delayed') }, 'Take the one-week test');
    else if (ts.next === 'delayed') testBtn = h('span.tag', { title: 'The unit test comes back one week after you took it' }, `One-week test ${relDay(daysBetween(now(), ts.dueAt))}`);
  }
  const state2 = doneCount === n ? 'is-done' : doneCount > 0 || unit.lessons.some((l) => l.id === openId) ? 'is-active' : 'is-later';
  const OFFSETS = [0, 52, 78, 52, 0, -52, -78, -52];
  let prevX = 0;
  const rows = unit.lessons.map((lesson, i) => {
    const status = lessonStatus(state, course, lesson);
    const concept = state.concepts[lesson.id];
    const due = status === 'done' && isDue(concept, now());
    const here = lesson.id === openId;
    const build = /^Build:/i.test(lesson.title);
    const x = OFFSETS[(firstIndexOf(course, lesson)) % OFFSETS.length];
    const dx = i === 0 ? 0 : x - prevX;
    prevX = x;
    const label = status === 'locked' ? `${lesson.title}. Locked.` : status === 'done' ? `${lesson.title}. Done.${due ? ' Memory check ready.' : ''}` : `${lesson.title}. Start.`;
    const icon = status === 'locked' ? 'lock' : status === 'done' ? 'check' : build ? 'wrench' : 'play';
    return h(`li.pnode.pnode--${status}${here ? '.is-here' : ''}${build ? '.pnode-build' : ''}`, { style: { '--x': `${x}px`, '--dx': `${dx}px` } },
      here ? h('span.pnode-start', { 'aria-hidden': 'true' }, 'START') : null,
      h('button.pnode-btn', { type: 'button', 'aria-label': label, onclick: () => lessonSheet(course, lesson), html: iconSvg(icon) }),
      h('span.pnode-label', lesson.title),
      h('span.pnode-meta', status === 'done' ? (due ? h('span.pnode-due', 'Check ready') : keptEl(flames(concept))) : null));
  });
  return h(`section.unit.${state2}`, { 'aria-label': `Unit ${unitIndex + 1}: ${unit.title}` },
    h('header.unit-head',
      h('span.unit-n', { 'aria-hidden': 'true' }, String(unitIndex + 1).padStart(2, '0')),
      h('div.unit-text',
        h('h2', unit.title, unitNeedsPro(unitIndex, state) ? h('span.pro-badge.pro-badge--sm', { title: 'Part of Pro' }, 'PRO') : null),
        h('p', unit.blurb)),
      h('div.unit-side',
        h('span.unit-count', `${doneCount} of ${n}`),
        h('span.unit-bar', { 'aria-hidden': 'true' }, h('i', { style: { width: `${Math.round((doneCount / n) * 100)}%` } })))),
    testBtn ? h('div.unit-test', testBtn) : null,
    ...collect('unitExtras', { state, course, unit, index: unitIndex }),
    h('ol.path', rows));
}

// ---------------------------------------------------------------- game map (outside a study)

/** Props beside the road, one per unit, in turn. */
const PROPS = ['gem', 'puzzle', 'toolbox', 'crown', 'map', 'chest', 'medal', 'gift', 'rocket', 'bolt'];

/** Where a stop sits across the road, in % of the map's width: a gentle S-curve down the planet. */
const roadX = (i) => Math.round(50 + 27 * Math.sin(i * 1.05 - 0.4));

/**
 * One unit as a stretch of a winding road (like a game level map): numbered stops, finished ones in the planet's
 * colour, the next one glowing with a START flag, later ones grey with a padlock. Each stop opens the lesson's
 * sheet, exactly like the classic map. The road between two stops is one small SVG whose stroke keeps its width
 * at any size (vector-effect), so the map stays light and sharp from a phone to a wide screen.
 */
function roadUnit(course, unit, unitIndex, openId, startAt) {
  const state = store.state;
  const n = unit.lessons.length;
  const doneCount = unit.lessons.filter((l) => isDone(state, l.id)).length;
  let testBtn = null;
  if (testsOn(state)) {
    const ts = testStatus(state, unit, now());
    if (ts.next === 'post') testBtn = h('button.btn.btn--accent.btn--sm', { type: 'button', html: iconSvg('award'), onclick: () => launchTest(course, unit, 'post') }, 'Take the unit test');
    else if (ts.next === 'delayed' && ts.due) testBtn = h('button.btn.btn--accent.btn--sm', { type: 'button', html: iconSvg('award'), onclick: () => launchTest(course, unit, 'delayed') }, 'Take the one-week test');
    else if (ts.next === 'delayed') testBtn = h('span.tag', { title: 'The unit test comes back one week after you took it' }, `One-week test ${relDay(daysBetween(now(), ts.dueAt))}`);
  }
  const stops = unit.lessons.map((lesson, i) => {
    const k = startAt + i;
    const status = lessonStatus(state, course, lesson);
    const concept = state.concepts[lesson.id];
    const due = status === 'done' && isDue(concept, now());
    const here = lesson.id === openId;
    const build = /^Build:/i.test(lesson.title);
    const x = roadX(k);
    const px = roadX(k - 1);
    const label = status === 'locked' ? `Lesson ${k + 1}: ${lesson.title}. Locked.` : status === 'done' ? `Lesson ${k + 1}: ${lesson.title}. Done.${due ? ' Memory check ready.' : ''}` : `Lesson ${k + 1}: ${lesson.title}. Start.`;
    // The road from the previous stop to this one (none before the very first stop of the course).
    const road = k === 0 ? null : svgEl(`<svg class="rm-road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="rm-road-edge" d="M${px} 0 C${px} 50 ${x} 50 ${x} 100" vector-effect="non-scaling-stroke"/><path class="rm-road-top" d="M${px} 0 C${px} 50 ${x} 50 ${x} 100" vector-effect="non-scaling-stroke"/><path class="rm-road-dash" d="M${px} 0 C${px} 50 ${x} 50 ${x} 100" vector-effect="non-scaling-stroke"/></svg>`);
    const corner = status === 'locked' ? h('span.rm-lock', { html: iconSvg('lock') }) : status === 'done' ? h('span.rm-check', { html: iconSvg('check') }) : build ? h('span.rm-build', { html: iconSvg('wrench') }) : null;
    return h(`li.rm-stop.rm-stop--${status}${here ? '.is-here' : ''}${due ? '.is-due' : ''}`, { style: { '--x': `${x}%` } },
      road,
      h('div.rm-spot',
        here ? h('span.rm-flag', { 'aria-hidden': 'true' }, 'START') : null,
        // Nova's ship waits beside the next stop, on the side away from the edge of the map.
        here ? h(`span.rm-ship${x > 55 ? '.rm-ship--left' : ''}`, { 'aria-hidden': 'true' }, svgEl(shipSvg('ship'))) : null,
        h('button.rm-btn', { type: 'button', 'aria-label': label, onclick: () => lessonSheet(course, lesson) },
          h('span.rm-num', { 'aria-hidden': 'true' }, String(k + 1)), corner),
        h('span.rm-plate', { 'aria-hidden': 'true' },
          h('small', `Unit ${unitIndex + 1} \u00b7 Lesson ${i + 1}`), h('b', lesson.title)),
        status === 'done' ? h('span.rm-meta', due ? h('span.pnode-due', 'Check ready') : keptEl(flames(concept))) : null));
  });
  const stateCls = doneCount === n ? 'is-done' : doneCount > 0 || unit.lessons.some((l) => l.id === openId) ? 'is-active' : 'is-later';
  return h(`section.rm-unit.${stateCls}`, { 'aria-label': `Unit ${unitIndex + 1}: ${unit.title}` },
    h('header.rm-sign',
      h('span.rm-sign-n', { 'aria-hidden': 'true' }, doneCount === n ? h('img', { src: 'assets/img/ui/trophy.webp', alt: '', width: 30, height: 30 }) : String(unitIndex + 1)),
      h('div.rm-sign-text', h('h2', unit.title, unitNeedsPro(unitIndex, state) ? h('span.pro-badge.pro-badge--sm', { title: 'Part of Pro' }, 'PRO') : null), h('p', unit.blurb)),
      h('span.rm-sign-count', { title: `${doneCount} of ${n} lessons done` }, `${doneCount}/${n}`)),
    testBtn ? h('div.rm-test', testBtn) : null,
    ...collect('unitExtras', { state, course, unit, index: unitIndex }),
    h('ol.rm-road-list', stops),
    // One small prop beside each stretch of road (a picture already used by the app, so it is usually cached).
    h(`img.rm-prop${unitIndex % 2 ? '.rm-prop--left' : ''}`, { src: `assets/img/ui/${PROPS[unitIndex % PROPS.length]}.webp`, alt: '', width: 72, height: 72, loading: 'lazy', decoding: 'async', 'aria-hidden': 'true' }));
}

/**
 * "Random" on the map (like a game's random level): a finished lesson to practise, picked at random, or the next
 * lesson while nothing is finished yet. It opens the stop's sheet, so the usual rules (memory checks first) apply.
 */
function randomStop(course) {
  const state = store.state;
  const done = course.lessons.filter((l) => isDone(state, l.id) && !lockedFor(state, l));
  const pick = done.length ? done[Math.floor(rng() * done.length)] : nextLesson(state, course);
  if (pick) lessonSheet(course, pick);
}

/** The next lesson as a compact card for the quest board, with the one main button. */
function nextCard(course) {
  const state = store.state;
  const next = nextLesson(state, course);
  const m = heroModel({ state, course, next, now: now() });
  if (!next) {
    return h('section.qb-next.next', { 'aria-label': 'Your course' },
      h('p.qb-greet', m.greeting), h('h2', 'You finished the course'),
      h('button.btn.btn--primary.btn--lg', { type: 'button', onclick: () => certificate(course), html: iconSvg('award') }, m.button));
  }
  const unit = course.units.find((u) => u.id === next.unitId);
  return h('section.qb-next.next', { 'aria-label': 'Your next lesson' },
    h('p.qb-greet.hero-greet', m.greeting),
    m.line ? h('p.hero-line', m.line) : null,
    h('small', `Unit ${course.units.indexOf(unit) + 1}, lesson ${unit.lessons.indexOf(next) + 1} of ${unit.lessons.length}`),
    h('h2.next-title', next.title),
    h('div.qb-next-row',
      h('button.btn.btn--primary.btn--lg', { type: 'button', onclick: () => launchLesson(course, next) }, m.button),
      h('span.next-time', `About ${Math.max(3, Math.round(next.steps.length * 0.55))} min`),
      streak(state, now()).count >= 1 ? shareButton({ kind: 'streak', label: '', cls: 'btn.btn--quiet.btn--sm.share-btn--icon' }) : null),
    h('div.qb-rings',
      h('div.hero-stat', ringEl(m.course.ratio, { size: 56, stroke: 7, center: `${m.course.pct}%`, label: `${course.title}: ${m.course.done} of ${m.course.total} lessons done`, cls: 'pring--course' }), h('div', h('b', 'Course'), h('span', `${m.course.done} of ${m.course.total}`))),
      h('div.hero-stat', ringEl(m.goal.ratio, { size: 56, stroke: 7, center: `${m.goal.pct}%`, label: `Today's goal: ${m.goal.today} of ${m.goal.goal} XP`, cls: 'pring--goal' }), h('div', h('b', 'Today'), h('span', `${Math.min(m.goal.today, m.goal.goal)}/${m.goal.goal} XP`)))));
}

/** Learn as a planet's level map: the road of lessons in the middle, the quest board (next lesson, today, goals) beside it. */
function gameLearn(root, course, notices) {
  const state = store.state;
  const next = nextLesson(state, course);
  let at = 0;
  const units = course.units.map((u, i) => { const el = roadUnit(course, u, i, next ? next.id : null, at); at += u.lessons.length; return el; });
  const planet = planetOf(course.id);
  const map = h('div.rm', { 'data-accent': course.accent },
    h('div.rm-head',
      h('a.rm-planet', { href: '#/universe', title: 'Fly to another planet' }, planetEl(course.id, { size: 120, eager: true, label: planet.name })),
      h('div.rm-head-text', h('small', `Planet ${planet.name}`), h('h1', course.title), h('p', `${plural(course.units.length, 'unit')}, ${plural(course.lessons.length, 'lesson')}`)),
      h('div.rm-head-actions',
        h('a.rm-pill', { href: '#/universe' }, h('img', { src: 'assets/img/ui/planet.webp', alt: '', width: 28, height: 28 }), 'Change planet'),
        h('a.rm-pill', { href: '#/sheet' }, h('img', { src: 'assets/img/ui/notebook.webp', alt: '', width: 28, height: 28 }), 'Cheat sheet'),
        h('button.rm-pill', { type: 'button', onclick: () => randomStop(course) }, h('img', { src: 'assets/img/ui/gem.webp', alt: '', width: 28, height: 28 }), 'Random'))),
    h('div.rm-units', units),
    h('div.rm-end', { 'aria-hidden': 'true' }, h('img', { src: 'assets/img/ui/flag.webp', alt: '', width: 56, height: 56 }), h('span', next ? 'The end of the road: your certificate' : 'You reached the end of the road!')));
  // What is due now (memory checks, one-week tests) stays at the top on phones; the other rows go after the road.
  const isUrgent = (n) => n.classList && ['notice--due', 'notice--week-test', 'notice--memory'].some((c) => n.classList.contains(c));
  const urgent = notices.filter(isUrgent);
  const rest = notices.filter((n) => !isUrgent(n));
  const board = h('aside.qb', { 'aria-label': 'Your quests' },
    nextCard(course),
    urgent.length ? h('div.qb-urgent.notices', urgent) : null,
    rest.length ? h('div.qb-notices.notices', rest) : null,
    ...sideCards(course),
    h('div.side-card.side-how', h('h3', 'How Nova teaches'),
      h('ol',
        h('li', h('b', 'Try first. '), 'Help opens after your first attempt: a hint or a similar example, never the answer.'),
        h('li', h('b', 'Prove it alone. '), 'After help, one question on your own.'),
        h('li', h('b', 'Keep it. '), 'Nova checks again the next day and one week later.')),
      h('a.side-link', { href: '#/method' }, 'Why it works: the research')));
  // The map is always drawn at night (like the Universe), so its cards keep the night colours in the day theme too.
  const page = h('div.page.page--map', { 'data-accent': course.accent, 'data-theme': 'night' },
    h('div.rm-sky', { 'aria-hidden': 'true' }, h('i.rm-glow'), h('i.u-stars')),
    h('div.rm-grid', map, board));
  root.append(page);
  // Bring the next stop into view (inside the scrolling main area only, never the whole window).
  setTimeout(() => {
    const here = page.querySelector('.rm-stop.is-here');
    const main = page.closest('.main');
    if (!here || !main || main.scrollTop > 0) return;
    const top = here.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - main.clientHeight * 0.35;
    if (top > 200) main.scrollTo({ top, behavior: 'auto' });
  }, 30);
  return page;
}

let typedOnce = false;

/** The lesson's first worked code, set large: the one bold element on the Learn screen. */
function codeShowcase(course, lesson) {
  const step = lesson.steps.find((s) => s.kind === 'teach' && s.code) || lesson.steps.find((s) => s.code);
  if (!step) return null;
  const lang = step.shell || step.lang === 'shell' ? 'shell' : course.lang;
  const file = { shell: 'terminal', python: 'lesson.py', javascript: 'lesson.js', typescript: 'lesson.ts', react: 'App.jsx', sql: 'query.sql', web: 'page.html', java: 'Main.java', c: 'main.c', go: 'main.go', rust: 'main.rs', kotlin: 'Main.kt', csharp: 'Program.cs', swift: 'main.swift' }[lang] || 'lesson';
  const shows = ['python', 'javascript', 'typescript', 'java', 'c', 'go', 'rust', 'kotlin', 'csharp', 'swift'].includes(lang) || (lang === 'react' && step.output !== undefined);
  const block = codeBlock(step.code, lang === 'web' ? 'web' : lang, shows ? { output: step.error ? `${step.output ? `${step.output}\n` : ''}${step.error}` : step.output, error: !!step.error, outLabel: lang === 'react' ? 'The page shows' : undefined } : {});
  const extra = lang === 'sql' && step.result ? resultTable(step.result) : lang === 'web' && step.preview ? previewFrame(step.code, 120) : null;
  // Long lines get a smaller font, so the large showcase shows them whole (about 25 characters fit at full size).
  const longest = Math.max(...String(step.code).split('\n').map((l) => l.length));
  const fit = longest > 25 ? Math.max(0.72, 25 / longest) : 1;
  const panel = h('figure.showcase', { 'aria-label': `Code from ${lesson.title}`, style: { '--fit': String(fit) } },
    h('figcaption.showcase-bar', h('span.showcase-dots', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), h('span', file)),
    block, extra);
  const reduce = document.documentElement.dataset.motion === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!typedOnce && !reduce) {
    typedOnce = true;
    const codeEl = block.querySelector('pre.code code');
    const out = block.querySelector('pre.out');
    const html = codeEl.innerHTML;
    const text = step.code;
    codeEl.textContent = '';
    if (out) out.style.visibility = 'hidden';
    const per = Math.max(8, Math.min(28, 900 / text.length));
    let i = 0;
    const tick = () => {
      if (!codeEl.isConnected) return;
      i = Math.min(text.length, i + 2);
      codeEl.textContent = text.slice(0, i);
      codeEl.classList.add('is-typing');
      if (i < text.length) setTimeout(tick, per);
      else { codeEl.innerHTML = html; codeEl.classList.remove('is-typing'); if (out) { out.style.visibility = ''; out.classList.add('is-arrived'); } }
    };
    setTimeout(tick, 250);
  }
  return panel;
}

/** A progress ring (an SVG circle) with a label in the middle. ratio 0 to 1. */
export function ringEl(ratio, { size = 84, stroke = 9, center = '', label, cls = '' } = {}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const r1 = Math.max(0, Math.min(1, ratio));
  const wrap = h(`div.pring${cls ? `.${cls}` : ''}`, { style: { '--pring-size': `${size}px` } },
    svgEl(`<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(label || '')}"><circle class="pring-track" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}"/>`
      + (r1 <= 0 ? '' : `<circle class="pring-fill" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${(c * r1).toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>`) + '</svg>'),
    h('span.pring-center', center));
  return wrap;
}

/** The Continue hero: the next lesson as one large card, the course ring, today's goal ring and one main button. */
function nextPanel(course) {
  const state = store.state;
  const next = nextLesson(state, course);
  const m = heroModel({ state, course, next, now: now() });
  const rings = h('div.hero-rings',
    h('div.hero-stat', ringEl(m.course.ratio, { size: 76, stroke: 9, center: `${m.course.pct}%`, label: `${course.title}: ${m.course.done} of ${m.course.total} lessons done`, cls: 'pring--course' }),
      h('div', h('b', course.title), h('span', `${m.course.done} of ${m.course.total}`))),
    h(`div.hero-stat${m.goal.reached ? '.is-reached' : ''}`, ringEl(m.goal.ratio, { size: 76, stroke: 9, center: m.goal.reached ? h('span', { html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>' }) : `${m.goal.pct}%`, label: `Today's goal: ${m.goal.today} of ${m.goal.goal} XP`, cls: 'pring--goal' }),
      h('div', h('b', 'Today'), h('span', `${Math.min(m.goal.today, m.goal.goal)}/${m.goal.goal} XP`))));
  // Outside a study, the course is a planet of the Coding Universe: say where Nova has landed.
  const planetLine = featuresOn(state)
    ? h('a.hero-planet', { href: '#/universe', title: 'Open the Coding Universe' },
      h('span.hero-planet-art', { 'aria-hidden': 'true' }, planetEl(course.id, { size: 40, eager: true })),
      h('span', 'Planet ', h('b', planetOf(course.id).name)))
    : null;
  const top = h('div.hero-top', planetLine, h('p.hero-greet', m.greeting), h('p.hero-line', m.line));
  if (!next) {
    return h(`section.next.next--done.hero.hero--${m.mode}`, { 'aria-label': 'Your course' },
      h('div.next-text',
        top,
        h('p.next-where', `${course.title}, all lessons done`), h('h1.next-title', 'You finished the course'),
        h('div.next-actions', h('button.btn.btn--primary.btn--lg', { type: 'button', onclick: () => certificate(course), html: iconSvg('award') }, m.button)),
        rings));
  }
  const unit = course.units.find((u) => u.id === next.unitId);
  const ui = course.units.indexOf(unit);
  const li = unit.lessons.indexOf(next);
  return h(`section.next.hero.hero--${m.mode}`, { 'aria-label': 'Your next lesson' },
    h('div.next-text',
      top,
      h('p.next-where', `Unit ${ui + 1}, lesson ${li + 1} of ${unit.lessons.length}`),
      h('h1.next-title', next.title),
      h('div.next-actions',
        h('button.btn.btn--primary.btn--lg', { type: 'button', onclick: () => launchLesson(course, next) }, m.button),
        h('span.next-time', `About ${Math.max(3, Math.round(next.steps.length * 0.55))} min`)),
      rings),
    codeShowcase(course, next));
}

function noticeRow({ icon, title, text, action, onclick, tone = 'memory' }) {
  return h(`div.notice.notice--${tone}`, icon,
    h('div.grow', h('h2.notice-title', title), h('p', text)),
    h('button.btn.btn--sm', { type: 'button', onclick }, action));
}

function dailyRow(course) {
  const state = store.state;
  if (state.study) return null;
  const t = now();
  const run = dailyStreak(state, t);
  if (dailyDoneToday(state, t)) {
    return h('div.notice.notice--daily.is-done', h('span.notice-ic', { html: iconSvg('check') }),
      h('div.grow', h('h2.notice-title', 'Daily challenge solved'), h('p', run > 1 ? `${run} days in a row. A new one is ready tomorrow.` : 'A new one is ready tomorrow.')));
  }
  if (dailyTriedToday(state, t)) {
    return h('div.notice.notice--daily.is-done', h('span.notice-ic', { html: iconSvg('calendar') }),
      h('div.grow', h('h2.notice-title', 'Daily challenge'), h('p', 'Not this time. A new question is ready tomorrow.')));
  }
  if (!dailyPick(course, state, t, new Set(lockedLessonIds(state)))) return null;
  return noticeRow({
    icon: h('span.notice-ic', { html: iconSvg('calendar') }),
    title: 'Daily challenge',
    text: run ? `One question from your lessons, +${DAILY_XP} bonus XP. Keep your ${run}-day run going.` : `One question from your lessons, new every day. +${DAILY_XP} bonus XP.`,
    action: 'Solve',
    tone: 'daily',
    onclick: () => launchDaily(course),
  });
}

function notebookRow() {
  const state = store.state;
  if (state.study) return null;
  const n = notebookEntries(state).length;
  if (!n) return null;
  return noticeRow({
    icon: h('span.notice-ic', { html: iconSvg('book') }),
    title: 'Mistake notebook',
    text: `${plural(n, 'question')} you missed in lessons. Get one right on the first try to clear it.`,
    action: 'Redo',
    tone: 'notebook',
    onclick: launchNotebook,
  });
}

function quickFireRow(course) {
  const state = store.state;
  if (state.study) return null;
  const pool = quickFirePool(state, course);
  const best = (state.quickfire && state.quickfire[course.id]) || 0;
  if (pool.length < 4) {
    return h('div.notice.notice--fire.is-locked', h('span.notice-ic', { html: iconSvg('bolt') }),
      h('div.grow', h('h2.notice-title', 'Quick fire'), h('p', 'Finish two lessons to unlock a 60-second round of "what does this print?"')));
  }
  return noticeRow({
    icon: h('span.notice-ic', { html: iconSvg('bolt') }),
    title: 'Quick fire',
    text: best ? `60 seconds of "what does this print?" from your lessons. Your best: ${best}.` : '60 seconds of "what does this print?" from your lessons. Answer fast, build a combo.',
    action: 'Play',
    tone: 'fire',
    onclick: () => openQuickFire(course),
  });
}

/**
 * Today's plan, from the learner's own memory model: memory checks that are due first (they measure and
 * strengthen what was learned), then the next lesson, then the finished lesson that is fading the most.
 */
export function todayItems(course = currentCourse()) {
  if (!course) return [];
  const state = store.state;
  const t = now();
  const items = [];
  // This course's checks come first on its own page; checks from other courses are offered after them.
  const dueHere = dueCount(course);
  const dueAll = dueCount();
  if (dueHere) items.push({ icon: 'memory', title: `${plural(dueHere, 'memory check')} ready in ${course.title}`, sub: 'From memory, about a minute each', go: () => launchReview({ course }) });
  else if (dueAll) items.push({ icon: 'memory', title: `${plural(dueAll, 'memory check')} ready in other courses`, sub: 'From memory, about a minute each', go: () => launchReview() });
  const next = nextLesson(state, course);
  if (next) items.push({ icon: needsPro(course, next, state) ? 'lock' : 'play', title: next.title, sub: needsPro(course, next, state) ? 'Next lesson: part of Pro' : 'Next lesson', go: () => launchLesson(course, next) });
  const fading = course.lessons
    .filter((l) => isDone(state, l.id) && state.concepts[l.id] && !isDue(state.concepts[l.id], t) && !lockedFor(state, l))
    .map((l) => ({ l, s: strength(state.concepts[l.id], t) }))
    .filter((x) => x.s < 0.6)
    .sort((a, b) => a.s - b.s)[0];
  if (fading) items.push({ icon: 'reset', title: fading.l.title, sub: `Fading: ${Math.round(fading.s * 100)}% remembered. A quick practice helps.`, go: () => lessonSheet(course, fading.l) });
  items.push(...collect('todayItems', { state, course }));
  return items;
}

function todayPlan(course) {
  const items = todayItems(course);
  if (!items.length) return null;
  return h('div.side-card.today',
    h('h3', "Today's plan"),
    h('ol.today-list', items.slice(0, 3).map((it) => h('li', h('button.today-item', { type: 'button', onclick: it.go, html: iconSvg(it.icon) }, h('span', h('b', it.title), h('small', it.sub)))))));
}

function sideCards(course) {
  const state = store.state;
  const lv = levelInfo(state.xp);
  const p = courseProgress(state, course);
  const lasting = Object.values(state.concepts).filter((c) => c.best >= 3).length;
  return [
    todayPlan(course),
    goalsCard({ compact: true }),
    h('div.side-card',
      h('div.side-row', h('span', 'Level'), h('b', String(lv.level))), bar(lv.progress), h('p', `${lv.to - state.xp} XP to level ${lv.level + 1}`)),
    h('div.side-card',
      h('div.side-row', h('span', course.title), h('b', `${p.done}/${p.total}`)), bar(p.ratio),
      h('p', lasting ? `${plural(lasting, 'idea')} kept for a week.` : 'The three bars on a lesson fill as you keep it: learned, next day, one week.')),
    ...collect('sideCards', { state, course }),
  ];
}

export function learnPage(root) {
  const state = store.state;
  const course = currentCourse();
  if (!course) {
    root.append(h('div.page', h('div.empty', nova('oops'), h('h2', 'No courses could be loaded'), h('p', 'Reload the page to try again.'))));
    return;
  }
  if (state.course !== course.id) { state.course = course.id; save(); }
  const st = streak(state, now());
  const due = dueCount();
  const next = nextLesson(state, course);
  const page = h('div.page.page--wide', { 'data-accent': course.accent });
  const notices = [];
  // Outside a study the due banner (js/features/due.js) names what is due; this plain row stays for studies.
  const dueHere = dueCount(course);
  if (due && !featuresOn(state)) notices.push(noticeRow({ icon: svgEl(lanternSvg(true)), title: dueHere ? `${plural(dueHere, 'idea')} in ${course.title} ready for a memory check` : `${plural(due, 'idea')} in other courses ready for a memory check`, text: 'One question each, without help. It keeps what you learned.', action: 'Check now', onclick: () => launchReview(dueHere ? { course } : null) }));
  if (testsOn(state)) {
    for (const { course: c, unit } of dueDelayedTests(state, catalog.courses(), now())) {
      const row = noticeRow({ icon: svgEl(lanternSvg(true)), title: `One-week test: ${unit.title}`, text: 'A week has passed since your unit test. What stayed with you?', action: 'Start', onclick: () => launchTest(c, unit, 'delayed') });
      row.classList.add('notice--week-test');
      notices.push(row);
    }
  }
  const coach = coachNotice();
  if (coach) notices.push(coach);
  const daily = dailyRow(course);
  if (daily) notices.push(daily);
  const nb = notebookRow();
  if (nb) notices.push(nb);
  const qf = quickFireRow(course);
  if (qf) notices.push(qf);
  notices.push(...collect('notices', { state, course }));
  // One message per job: when the "Due today" banner is there, it already lists the memory checks and the
  // one-week tests, so the rows that say the same thing again ("ideas will fade", "2-minute practice",
  // the separate one-week test rows) are left out. Fewer rows, and the next step is clear.
  if (notices.some((n) => n && n.classList && n.classList.contains('notice--due'))) {
    const same = (n) => n && n.classList && (n.classList.contains('notice--week-test')
      || (n.classList.contains('notice--coach') && n.dataset.card === 'rescue')
      || n.classList.contains('notice--fxp'));
    for (let i = notices.length - 1; i >= 0; i--) if (same(notices[i])) notices.splice(i, 1);
  }
  if (featuresOn(state)) {
    const page = gameLearn(root, course, notices.filter(Boolean));
    setTimeout(() => { if (page.isConnected) warmUp(course.lang); }, 1500);
    const tryTourG = () => {
      if (!page.isConnected) return;
      if (document.querySelector('.splash, .briefing')) { setTimeout(tryTourG, 400); return; }
      if (!document.querySelector('.sheet, .player, .welcome, .briefing')) startTour();
    };
    if (!state.tour) setTimeout(tryTourG, 900);
    return { scrollTo: null };
  }
  const main = h('div.learn-main',
    h('div.topbar',
      // Outside a study the course button opens the Coding Universe (each course is a planet); in a study, the plain picker.
      featuresOn(state)
        ? h('button.course-btn', { type: 'button', 'aria-label': `Course: ${course.title}, on planet ${planetOf(course.id).name}. Fly to another planet.`, onclick: () => { location.hash = '#/universe'; } }, h('span.course-planet', { 'aria-hidden': 'true' }, planetEl(course.id, { size: 32, eager: true, label: '' })), h('span', course.title), h('span', { html: iconSvg('down') }))
        : h('button.course-btn', { type: 'button', 'aria-label': `Course: ${course.title}. Change course.`, onclick: coursePicker, html: `<span class="glyph" data-logo="${course.id}" aria-hidden="true">${course.glyph}</span><span>${course.title}</span>${iconSvg('down')}` }),
      h('span.grow'),
      access(state) === 'free' ? h('a.pill.pill--pro', { href: '#/pro', title: 'Try Pro free for 7 days' }, 'PRO') : null,
      h(`span.pill.pill--streak${st.doneToday ? '' : '.is-dim'}`, { title: st.doneToday ? 'Streak: days in a row' : 'Learn today to keep your streak', html: iconSvg('flame') }, h('span', String(st.count)), h('span.sr', ' day streak')),
      st.count >= 1 ? shareButton({ kind: 'streak', label: '', cls: 'btn.btn--quiet.btn--sm.share-btn--icon' }) : null,
      h('span.pill.pill--xp', { title: `Level ${levelInfo(state.xp).level}`, html: iconSvg('bolt') }, h('span', String(state.xp)), h('span.sr', ' XP'))),
    nextPanel(course),
    notices.length ? h('div.notices', notices) : null,
    h('div.map-head',
      featuresOn(state)
        ? h('a.map-planet', { href: '#/universe', title: 'Open the Coding Universe' }, h('span', planetEl(course.id, { size: 56, label: planetOf(course.id).name })), h('span', h('small', `Planet ${planetOf(course.id).name}`), h('h2', 'Course map')))
        : h('h2', 'Course map'), h('span', `${plural(course.units.length, 'unit')}, ${plural(course.lessons.length, 'lesson')}`),
      h('a.btn.btn--ghost.btn--sm.map-sheet', { href: '#/sheet', html: iconSvg('book') }, 'Cheat sheet')),
    h(`div.map${featuresOn(state) ? '.map--space' : ''}`, course.units.map((u, i) => unitBlock(course, u, i, next ? next.id : null))));
  page.append(h('div.learn-grid', main, h('aside.side.only-wide', { 'aria-label': 'Your progress' }, sideCards(course),
    h('div.side-card.side-how', h('h3', 'How Nova teaches'),
      h('ol',
        h('li', h('b', 'Try first. '), 'Help opens after your first attempt: a hint or a similar example, never the answer.'),
        h('li', h('b', 'Prove it alone. '), 'After help, one question on your own.'),
        h('li', h('b', 'Keep it. '), 'Nova checks again the next day and one week later.')),
      h('a.side-link', { href: '#/method' }, 'Why it works: the research')))));
  root.append(page);
  // Get this course's code runner ready in the background (Python, SQL, the TypeScript compiler for TypeScript
  // and React), so the first live preview or code check in a lesson does not wait for a download.
  setTimeout(() => { if (page.isConnected) warmUp(course.lang); }, 1500);
  // First visit after the welcome: a short guided tour (once; Help can start it again).
  // It waits while the "welcome back" splash is showing, so the two never cover each other.
  const tryTour = () => {
    if (!page.isConnected) return;
    if (document.querySelector('.splash, .briefing')) { setTimeout(tryTour, 400); return; }
    if (!document.querySelector('.sheet, .player, .welcome, .briefing')) startTour();
  };
  if (!state.tour) setTimeout(tryTour, 900);
  return { scrollTo: null };
}
