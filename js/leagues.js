/**
 * Weekly leagues: learners who opt in are grouped with up to 30 others in their league each week and ranked by
 * the XP they earn that week. The top 7 move up a league, the bottom 5 of a full group move down. Only a nickname,
 * a colour, the week's XP and a daily-challenge mark are shown to others. The server (Supabase, league_* functions)
 * keeps the groups; hidden in research studies so rankings cannot affect the results.
 */
import { api, account } from './account.js';
import { dayKey } from './engine/mastery.js';
import { dailyState } from './engine/habits.js';
import { log } from './app.js';

export const LEAGUES = [
  { name: 'Bronze', color: '#c27a45' },
  { name: 'Silver', color: '#9aa7b8' },
  { name: 'Gold', color: '#e0b028' },
  { name: 'Sapphire', color: '#3b82f6' },
  { name: 'Ruby', color: '#e0445f' },
  { name: 'Diamond', color: '#5fd6e8' },
];
export const GROUP_SIZE = 30;
export const PROMOTE = 7;
export const DEMOTE = 5;

/** Monday 00:00 UTC of the current league week, as 'YYYY-MM-DD'. */
export function weekStart(now) {
  const d = new Date(now);
  const day = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10);
}

/** XP earned in the league week (local days from the week's Monday). */
export function weeklyXp(state, now) {
  const today = dayKey(now);
  const from = [dayKey(Date.parse(`${weekStart(now)}T00:00:00Z`)), today].sort()[0];
  let xp = 0;
  for (const [k, v] of Object.entries(state.days || {})) if (k >= from && k <= today) xp += v || 0;
  return xp;
}

export const leagueAvailable = (state) => !state.study;

/** Promotion and demotion zones for a group of n rows in league lg. */
export function zones(n, lg) {
  return {
    up: lg < LEAGUES.length - 1 ? Math.min(PROMOTE, n) : 0,
    downFrom: lg > 0 && n >= 10 ? n - DEMOTE : Infinity,
  };
}

let last = 0;
let cached = null;
let inFlight = null;

/** Report this week's XP and get the learner's group. Returns null when not joined. */
export async function syncLeague(state, now, { force = false } = {}) {
  if (!account() || !state.league || !state.league.on || !leagueAvailable(state)) return null;
  if (!force && cached && Date.now() - last < 60000) return cached;
  // The screen is drawn several times while the app starts; they all share one request
  // (before, each of them sent its own: about ten calls on every start).
  if (inFlight) return inFlight;
  const daily = dailyState(state).last;
  const body = { p_xp: weeklyXp(state, now), p_daily: daily === dayKey(now) ? daily : null };
  inFlight = api('rpc/codelab_league_sync', { method: 'POST', body })
    .then((res) => { cached = res; last = Date.now(); return res; })
    .finally(() => { inFlight = null; });
  return inFlight;
}

export async function joinLeague(state, nickname, color) {
  await api('rpc/codelab_league_join', { method: 'POST', body: { p_name: nickname, p_color: color } });
  state.league = { on: true, nickname };
  cached = null;
  log('league_joined', {});
}

export async function leaveLeague(state) {
  await api('rpc/codelab_league_leave', { method: 'POST', body: {} });
  state.league = { on: false };
  cached = null;
  log('league_left', {});
}
