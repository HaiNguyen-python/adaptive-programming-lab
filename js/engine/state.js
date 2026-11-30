/**
 * The learner's saved state. Everything lives on the learner's own device.
 */

export const STATE_VERSION = 3;

export const DEFAULT_SETTINGS = {
  theme: 'night',           // night (default since v3) | day | auto (follows the device)
  sound: true,
  textSize: 'm',            // s | m | l
  reduceMotion: false,
  dailyGoal: 50,            // XP per day
  weeklyDays: 5,            // how many days a week the learner wants to learn (weekly goal)
  reminder: '18:00',        // time for the calendar reminder (Settings > Daily reminder)
  helpMode: 'adaptive',     // adaptive | fixed
  allow: { hint: true, explain: true, worked: true, walkthrough: true },
  confidence: 'checks',     // checks | all | off
  floor: 0.2,               // minimum probability of each kind of help (adaptive mode)
  costWeight: 0.05,         // how much the cost of more specific help counts against it
  unitTests: true,          // offer a pre-test before each unit and a post-test after it (always on in a study)
  ai: { enabled: false, model: 'claude-opus-5-5' },   // optional AI tutor (js/ai.js); the key is stored separately
};

/** A short, random code that identifies the learner in exported data without using a name. */
export function learnerCode(rand = Math.random) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = 'L-';
  for (let i = 0; i < 6; i++) s += chars[Math.floor(rand() * chars.length)];
  return s;
}

export function newState(profile) {
  return {
    v: STATE_VERSION,
    profile,                 // { id, name, color, code, createdAt }
    settings: structuredClone(DEFAULT_SETTINGS),
    onboarded: false,
    study: null,             // set when the learner was enrolled in a study: { id, pid, cond, ... }
    course: null,
    xp: 0,
    days: {},                // 'YYYY-MM-DD' -> XP earned that day
    lessons: {},             // lessonId -> { done, runs, testedOut }
    concepts: {},            // lessonId -> mastery and memory-check record
    bandit: {},              // help policy beliefs
    decisions: [],           // help decisions with their outcomes
    counters: { items: 0, firstTry: 0, comeback: 0, explains: 0, runs: 0, nudges: 0, cleared: 0, helps: { hint: 0, explain: 0, worked: 0, walkthrough: 0 } },
    badges: {},
    placement: {},
    tests: {},               // unitId -> { pre, post, delayed: { t, right, total, items }, preSkipped }
    recentItems: [],
    quickfire: {},           // courseId -> best Quick fire score (practice for fun, not in studies)
    tour: null,              // when the guided tour was finished or skipped (null: not yet)
    freeze: { have: 0, used: [], earnedAt: 0 }, // streak freezes (js/engine/rewards.js updateFreezes)
    daily: { last: null, streak: 0, best: 0, total: 0 }, // daily challenge (js/engine/habits.js)
    mistakes: [],            // mistake notebook: [{ itemId, lessonId, t, n }] (js/engine/habits.js)
    league: { on: false },   // weekly league: joined on this device (js/leagues.js); the ranking itself is on the server
    model: null,             // personal memory model, learned on this device (js/engine/forecast.js)
    coach: { dismissed: {} }, // coach cards the learner closed: id -> time (js/engine/coach.js)
    quests: null,            // this week's goals (js/engine/quests.js); not used in studies
  };
}

/** Fill in anything missing, so states saved by older versions keep working. */
export function repairState(state) {
  const fresh = newState(state.profile);
  const out = { ...fresh, ...state };
  out.settings = { ...fresh.settings, ...(state.settings || {}) };
  out.settings.allow = { ...fresh.settings.allow, ...((state.settings && state.settings.allow) || {}) };
  out.settings.ai = { ...fresh.settings.ai, ...((state.settings && state.settings.ai) || {}) };
  out.counters = { ...fresh.counters, ...(state.counters || {}) };
  out.counters.helps = { ...fresh.counters.helps, ...((state.counters && state.counters.helps) || {}) };
  for (const key of ['days', 'lessons', 'concepts', 'bandit', 'badges', 'placement', 'tests', 'quickfire']) {
    if (!out[key] || typeof out[key] !== 'object') out[key] = {};
  }
  if (!Array.isArray(out.decisions)) out.decisions = [];
  if (!Array.isArray(out.recentItems)) out.recentItems = [];
  if (!Array.isArray(out.mistakes)) out.mistakes = [];
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  out.daily = { ...fresh.daily, ...obj(out.daily) };
  out.league = { ...fresh.league, ...obj(out.league) };
  out.freeze = { ...fresh.freeze, ...obj(out.freeze) };
  out.coach = { ...fresh.coach, ...obj(out.coach) };
  out.coach.dismissed = obj(out.coach.dismissed);
  if (out.quests !== null && (typeof out.quests !== 'object' || !Array.isArray(out.quests.items))) out.quests = null;
  if (!Array.isArray(out.freeze.used)) out.freeze.used = [];
  for (const k of ['have', 'earnedAt']) if (!Number.isFinite(out.freeze[k])) out.freeze[k] = 0;
  for (const k of ['streak', 'best', 'total']) if (!Number.isFinite(out.daily[k])) out.daily[k] = 0;
  // Version 2 made the bright day theme the default: learners still on the old default move to it once.
  if ((state.v || 1) < 2 && out.settings.theme === 'auto') out.settings.theme = 'day';
  // Version 3 (the studio design) made the dark theme the default: learners move to it once; they can switch back.
  if ((state.v || 1) < 3 && out.settings.theme === 'day') out.settings.theme = 'night';
  out.v = STATE_VERSION;
  return out;
}
