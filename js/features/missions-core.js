/**
 * Workplace missions: the pure logic (no DOM), shared by js/features/missions.js and the tests.
 *
 * A mission is a short task from a teammate in a career course, made of 3 or 4 items that already exist in the
 * course (content/missions/<courseId>.js, format in docs/GROWTH_BRIEF.md section 4). It opens when every lesson of
 * its unit is done, and waits while one of its lessons is locked (a memory check or a one-week test is due): those
 * are unaided measures and come first. Missions never run in a study (the registry calls no hooks there).
 */

export const MISSION_COURSES = ['dataeng', 'security', 'swe', 'gamedev'];
/** Item kinds a mission step may point to: practice items, never teach cards. */
export const STEP_KINDS = new Set(['write', 'fill', 'spot', 'predict']);
/** The kind of drill session a mission runs as (registerDrillSummary key). */
export const DRILL_KIND = 'mission';
const MAX_RECORDS = 60;

const LOADERS = {
  dataeng: () => import('../../content/missions/dataeng.js'),
  security: () => import('../../content/missions/security.js'),
  swe: () => import('../../content/missions/swe.js'),
  gamedev: () => import('../../content/missions/gamedev.js'),
};

const loaded = new Map();    // courseId -> mission list (an array; empty when the file could not be loaded)
const pending = new Map();   // courseId -> promise

/** The missions of a course if they are loaded, otherwise null (call loadMissions first). */
export function missionsFor(courseId) {
  return loaded.has(courseId) ? loaded.get(courseId) : null;
}

/** Load the missions of a course once (cached). Resolves to the list, or [] for other courses or on failure. */
export function loadMissions(courseId) {
  if (loaded.has(courseId)) return Promise.resolve(loaded.get(courseId));
  if (!LOADERS[courseId]) return Promise.resolve([]);
  if (!pending.has(courseId)) {
    pending.set(courseId, LOADERS[courseId]()
      .then((m) => (m && m.default && Array.isArray(m.default.missions) ? m.default.missions : []))
      .catch((e) => { console.error('Could not load the missions', e); return []; })
      .then((list) => { loaded.set(courseId, list); pending.delete(courseId); return list; }));
  }
  return pending.get(courseId);
}

/** The first name of a "Name, role" sender. */
export const firstName = (from) => String(from || '').split(',')[0].trim() || 'a teammate';

const lessonIn = (course, id) => (course && (course.byId ? course.byId[id] : (course.lessons || []).find((l) => l.id === id))) || null;

/** The item a step points to (`{ lessonId, pool: n }` or `{ lessonId, step: n }`), or null if it is not a practice item. */
export function stepItem(lesson, ref) {
  if (!lesson || !ref) return null;
  const list = ref.pool !== undefined ? lesson.pool : ref.step !== undefined ? lesson.steps : null;
  const idx = ref.pool !== undefined ? ref.pool : ref.step;
  const item = list && Number.isInteger(idx) ? list[idx] : null;
  return item && STEP_KINDS.has(item.kind) ? item : null;
}

/** The mission of one unit, or null. */
export function missionForUnit(list, unitId) {
  return (list || []).find((m) => m.unitId === unitId) || null;
}

/** The saved record of a finished mission ({ best, of, at, times }), or null. Works with an old state without `fx`. */
export function missionRecord(state, missionId) {
  const fx = state && state.fx && state.fx.missions;
  return (fx && fx.done && fx.done[missionId]) || null;
}

const unitDone = (state, unit) => !!unit && unit.lessons.length > 0
  && unit.lessons.every((l) => !!(state.lessons && state.lessons[l.id] && state.lessons[l.id].done));

/**
 * Where a mission stands for this learner:
 *   { status: 'later' }               its unit is not finished yet (or the unit is missing)
 *   { status: 'wait', reason }        a lesson it uses is locked (reason from lockedFor: 'memory', 'unit-test', 'study')
 *   { status: 'ready' }               it can be started
 * plus `record` (the saved result, or null). `lockedFor(state, lesson)` is the Learn screen's rule (js/ui/learn.js).
 */
export function missionState(state, course, mission, { lockedFor = () => null } = {}) {
  const record = missionRecord(state, mission.id);
  const unit = course && course.units ? course.units.find((u) => u.id === mission.unitId) : null;
  if (!state || !unit || !unitDone(state, unit)) return { status: 'later', record };
  for (const ref of mission.steps || []) {
    const lesson = lessonIn(course, ref.lessonId);
    const reason = lesson ? lockedFor(state, lesson) : null;
    if (reason) return { status: 'wait', reason, record };
  }
  return { status: 'ready', record };
}

/**
 * The drill entries of a mission: the brief as a card to read, then the items. Items reserved for this learner's
 * unit test or one-week test (`reserved(lesson)` gives their ids) are left out, so those tests stay a clean measure.
 */
export function missionEntries(course, mission, { reserved = () => [] } = {}) {
  const items = [];
  for (const ref of mission.steps || []) {
    const lesson = lessonIn(course, ref.lessonId);
    const item = stepItem(lesson, ref);
    if (!item) continue;
    if (ref.pool !== undefined && (reserved(lesson) || []).includes(item.id)) continue;
    items.push({ item, lessonId: lesson.id });
  }
  if (!items.length) return [];
  return [{ teach: { title: `Message from ${mission.from}`, text: `**${mission.title}**\n\n${mission.brief}` } }, ...items];
}

/**
 * Save a finished mission session once (keyed by the session id): the best result, the number of items, the date
 * and how often it was finished. Returns { record, first, fresh } (fresh: false when this session was saved before).
 */
export function recordMission(state, mission, session, now) {
  state.fx = state.fx || {};
  const fx = state.fx.missions = state.fx.missions || {};
  fx.done = fx.done || {};
  const results = (session && session.results) || [];
  const right = results.filter((r) => r.firstTry).length;
  const old = fx.done[mission.id] || null;
  if (old && session && old.sid === session.id) return { record: old, first: false, fresh: false };
  const rec = {
    best: old ? Math.max(old.best || 0, right) : right,
    of: results.length,
    at: now,
    first: old ? old.first || old.at : now,
    times: ((old && old.times) || 0) + 1,
    last: right,
    sid: session ? session.id : null,
  };
  fx.done[mission.id] = rec;
  const ids = Object.keys(fx.done);
  if (ids.length > MAX_RECORDS) for (const id of ids.slice(0, ids.length - MAX_RECORDS)) delete fx.done[id];
  return { record: rec, first: !old, fresh: true };
}
