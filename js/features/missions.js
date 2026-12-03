// Growth feature: workplace missions for the career courses (Data Engineering & AI, Cybersecurity, Software
// Engineering, Game Development). See docs/GROWTH_BRIEF.md. A mission is a short task from a teammate, made of 3 or 4
// existing items of a finished unit, framed by a brief before and a debrief after. It runs as a drill session.
// The logic lives in missions-core.js; this file only adds the cards and starts the sessions.
import { register, registerDrillSummary, featuresOn } from './registry.js';
import {
  MISSION_COURSES, DRILL_KIND, missionsFor, loadMissions, missionForUnit, missionState, missionEntries,
  recordMission, firstName,
} from './missions-core.js';
import { h, md, formatDate, plural } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { store, save } from '../store.js';
import { now, log, emitChange } from '../app.js';
import * as catalog from '../catalog.js';
import { startDrill, testItemsFor } from '../engine/tutor.js';
import { openPlayer } from '../ui/player.js';
import { lockedFor } from '../ui/learn.js';

const isCareer = (course) => !!course && MISSION_COURSES.includes(course.id);

/** The missions of a course, or null while they load (the Learn screen is drawn again once they arrive). */
function listFor(course) {
  const list = missionsFor(course.id);
  if (list) return list;
  loadMissions(course.id).then((l) => { if (l.length) emitChange(); });
  return null;
}

const stateOf = (state, course, mission) => missionState(state, course, mission, { lockedFor });

const WAIT_TEXT = {
  memory: 'Opens again after your memory check in this unit.',
  'unit-test': 'Opens again after the one-week test of this unit.',
  study: 'Opens again later.',
};

function recordText(rec) {
  return `Done on ${formatDate(rec.at)}. Best: ${rec.best} of ${rec.of} right on the first try.`;
}

/** Start a mission as a drill session. Checks the unlock rule again, so a stale button cannot open it. */
export function startMission(course, mission) {
  const state = store.state;
  if (!featuresOn(state) || !course) return;
  if (stateOf(state, course, mission).status !== 'ready') return;
  const entries = missionEntries(course, mission, { reserved: (lesson) => testItemsFor(state, lesson) });
  const items = entries.filter((e) => e.item).length;
  if (!items) return;
  const session = startDrill({
    kind: DRILL_KIND, title: 'Mission', entries, now: now(), log,
    meta: { missionId: mission.id, courseId: course.id },
  });
  log('fx_missions_started', { mission: mission.id, course: course.id, unit: mission.unitId, items, again: !!stateOf(state, course, mission).record });
  save();
  openPlayer({ session, course });
}

/** The card under a finished unit's header on the course map. */
function unitCard({ state, course, unit }) {
  if (!isCareer(course)) return null;
  const list = listFor(course);
  const mission = list && missionForUnit(list, unit.id);
  if (!mission) return null;
  const st = stateOf(state, course, mission);
  if (st.status === 'later') return null;
  const done = !!st.record;
  const sub = st.status === 'wait' ? WAIT_TEXT[st.reason] || WAIT_TEXT.study
    : done ? recordText(st.record)
      : `A short task at work, with ${plural(mission.steps.length, 'question')} from this unit.`;
  const btn = st.status === 'ready'
    ? h(`button.btn.btn--sm${done ? '.btn--ghost' : '.btn--primary'}`, {
      type: 'button', 'aria-label': `${done ? 'Do again' : 'Start'}: ${mission.title}`,
      onclick: () => startMission(course, mission),
    }, done ? 'Do again' : 'Start')
    : null;
  return h(`div.mission-card${done ? '.is-done' : ''}${st.status === 'wait' ? '.is-waiting' : ''}`,
    h('span.mission-ic', { 'aria-hidden': 'true', html: iconSvg(done ? 'check' : st.status === 'wait' ? 'clock' : 'target') }),
    h('div.mission-text',
      h('p.mission-title', `Mission from ${firstName(mission.from)}: `, h('b', mission.title)),
      h('p.mission-sub', sub)),
    btn);
}

/** The course's missions in the Learn side column. */
function sideCard({ state, course }) {
  if (!isCareer(course)) return null;
  const list = listFor(course);
  if (!list || !list.length) return null;
  const rows = list.map((m) => {
    const st = stateOf(state, course, m);
    const ui = course.units.findIndex((u) => u.id === m.unitId);
    const where = ui >= 0 ? `Unit ${ui + 1}` : '';
    const sub = st.status === 'later' ? `After unit ${ui + 1}`
      : st.status === 'wait' ? (st.reason === 'unit-test' ? 'After the one-week test' : 'After your memory check')
        : st.record ? `Done, best ${st.record.best} of ${st.record.of}` : 'Ready';
    const icon = st.record ? 'check' : st.status === 'later' ? 'lock' : st.status === 'wait' ? 'clock' : 'target';
    const body = [h('span.mission-row-ic', { 'aria-hidden': 'true', html: iconSvg(icon) }),
      h('span.mission-row-text', h('b', m.title), h('small', st.status === 'later' ? sub : `${where}. ${sub}`))];
    return h(`li.mission-row.is-${st.record ? 'done' : st.status}`, st.status === 'ready'
      ? h('button.mission-row-btn', { type: 'button', onclick: () => startMission(course, m) }, ...body)
      : h('div.mission-row-btn', ...body));
  });
  const finished = list.filter((m) => missionState(state, course, m).record).length;
  return h('div.side-card.mission-side',
    h('div.side-row', h('h3', 'Missions'), h('b', `${finished}/${list.length}`)),
    h('p', 'Small tasks from a team at work. Each one opens when you finish its unit.'),
    h('ol.mission-list', rows));
}

/** The debrief on the summary of a finished mission, and the saved result. */
function summary({ session, state }) {
  if (!featuresOn(state)) return null;
  const meta = (session.drill && session.drill.meta) || {};
  const course = catalog.getCourse(meta.courseId);
  const list = (course && missionsFor(course.id)) || [];
  if (course && !missionsFor(course.id)) loadMissions(course.id);
  const mission = list.find((m) => m.id === meta.missionId) || { id: meta.missionId, title: 'Mission', from: '', debrief: '' };
  if (!mission.id) return null;
  const { record, fresh } = recordMission(state, mission, session, now());
  if (fresh) {
    const right = session.results.filter((r) => r.firstTry).length;
    log('fx_missions_finished', { mission: mission.id, course: meta.courseId, right, n: session.results.length, times: record.times });
    save();
  }
  return h('div.note-card.mission-done', { html: iconSvg('trophy', 'ic') },
    h('div',
      h('h4', 'Mission complete'),
      h('p.mission-done-title', mission.from ? `${mission.title}, for ${firstName(mission.from)}` : mission.title),
      mission.debrief ? md(mission.debrief, 'small') : null,
      h('p.small.muted', `Best so far: ${record.best} of ${record.of} right on the first try.`)));
}

register('unitExtras', unitCard);
register('sideCards', sideCard);
registerDrillSummary(DRILL_KIND, summary);
