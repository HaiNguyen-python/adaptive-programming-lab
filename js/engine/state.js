/**
 * The learner's saved state. Everything lives on the learner's own device.
 */

import { repairNotes } from './nova-notes.js';

export const STATE_VERSION = 3;

export const READ_FONTS = ['standard', 'easy', 'dyslexia'];
export const READ_LEADINGS = ['normal', 'roomy', 'extra'];
export const READ_WIDTHS = ['normal', 'narrow'];
export const CONTRASTS = ['normal', 'high'];
export const CODE_SIZES = ['text', 'large'];
export const NOVA_LEVELS = ['hint', 'guided', 'full'];


export const DEFAULT_SETTINGS = {
  theme: 'night',           // night (default since v3) | day | auto (follows the device)
  sound: true,
  textSize: 'm',            // s | m | l
  reduceMotion: false,
  // Reading comfort (Settings > Reading comfort; applied as data attributes by applyLook, css/comfort.css)
  readFont: 'standard',     // standard | easy | dyslexia
  readLeading: 'normal',    // normal | roomy | extra
  readWidth: 'normal',      // normal | narrow
  contrast: 'normal',       // normal | high
  codeSize: 'text',         // text (follows the text size) | large
  // Read aloud (js/lib/speech.js): the browser's own voices; nothing is sent anywhere
  listen: true,             // show the Listen buttons (only where the browser can speak)
  voice: '',                // voiceURI of the chosen voice ('' = the best local voice for English)
  speechRate: 1,            // 0.7 to 1.3
  // Reading comfort (Settings > Reading comfort; applied as data attributes by applyLook, css/comfort.css)
  dailyGoal: 50,            // XP per day
  weeklyDays: 5,            // how many days a week the learner wants to learn (weekly goal)
  reminder: '18:00',        // time for the calendar reminder (Settings > Daily reminder)
  helpMode: 'adaptive',     // adaptive | fixed
  allow: { hint: true, explain: true, worked: true, walkthrough: true },
  confidence: 'checks',     // checks | all | off
  floor: 0.2,               // minimum probability of each kind of help (adaptive mode)
  costWeight: 0.05,         // how much the cost of more specific help counts against it
  unitTests: true,          // offer a pre-test before each unit and a post-test after it (always on in a study)
  novaLevel: 'hint',        // how much help Nova's chat gives: hint | guided (steps) | full (full answer); js/ui/tutor-chat.js
  novaMemory: true,         // let Nova remember goals and preferences (state.nova.notes); Settings > Nova
  ai: { off: false },        // AI-written help in lessons (js/ai.js, on the server); the learner can switch it off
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
    goal: null,              // what the learner wants to do (js/engine/recommend.js), asked once in the welcome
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
    milestones: {},          // celebrations already shown: id -> time (js/engine/milestones.js)
    outfit: null,            // the outfit Nova wears (js/engine/outfits.js)
    nova: { notes: [] },     // Nova's notebook: durable notes the learner allowed, at most 12 (js/engine/nova-notes.js)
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
  if (typeof out.goal !== 'string' || !out.goal) out.goal = null;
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
  out.milestones = { ...obj(out.milestones) };
  if (typeof out.outfit !== 'string') out.outfit = null;
  if (!Array.isArray(out.freeze.used)) out.freeze.used = [];
  for (const k of ['have', 'earnedAt']) if (!Number.isFinite(out.freeze[k])) out.freeze[k] = 0;
  for (const k of ['streak', 'best', 'total']) if (!Number.isFinite(out.daily[k])) out.daily[k] = 0;
  // Version 2 made the bright day theme the default: learners still on the old default move to it once.
  if ((state.v || 1) < 2 && out.settings.theme === 'auto') out.settings.theme = 'day';
  // Version 3 (the studio design) made the dark theme the default: learners move to it once; they can switch back.
  if ((state.v || 1) < 3 && out.settings.theme === 'day') out.settings.theme = 'night';
  const pick = (k, allowed) => { if (!allowed.includes(out.settings[k])) out.settings[k] = fresh.settings[k]; };
  pick('readFont', READ_FONTS); pick('readLeading', READ_LEADINGS); pick('readWidth', READ_WIDTHS);
  pick('contrast', CONTRASTS); pick('codeSize', CODE_SIZES);
  pick('novaLevel', NOVA_LEVELS);
  out.settings.novaMemory = out.settings.novaMemory !== false;
  out.nova = { notes: repairNotes(obj(out.nova).notes) };
  out.settings.listen = out.settings.listen !== false;
  if (typeof out.settings.voice !== 'string') out.settings.voice = '';
  const rate = Number(out.settings.speechRate);
  out.settings.speechRate = Number.isFinite(rate) ? Math.min(1.3, Math.max(0.7, rate)) : 1;
  out.v = STATE_VERSION;
  return out;
}
