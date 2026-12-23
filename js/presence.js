/**
 * "Studying now": who else is learning on HaiEduTech at the same time. Shared with haiedutech.com and
 * space.haiedutech.com through one private Realtime presence channel that only signed-in accounts may join
 * (policy in the HaiEduTech repository, supabase/migrations/20261201150000_studying_now_presence.sql).
 *
 * Each signed-in learner with this app open and visible shares only a first name and the subject ("codelab").
 * Nothing is stored. "Show me as online" can be switched off; the learner still sees the others.
 */
import { RESEARCH_DB } from './config.js';
import { account, accessToken, api, onAccountChange } from './account.js';

const TOPIC = 'studying-now';
const SUBJECT = 'codelab';
const REFRESH_MS = 5 * 60 * 1000;

/** Common Vietnamese family names: when a full name starts with one, the given name is the last word. */
const VI_SURNAMES = new Set(['nguyễn', 'trần', 'lê', 'phạm', 'hoàng', 'huỳnh', 'phan', 'vũ', 'võ', 'đặng', 'bùi', 'đỗ', 'hồ', 'ngô',
  'dương', 'lý', 'đinh', 'trịnh', 'đoàn', 'lâm', 'mai', 'trương', 'tạ', 'cao', 'lương', 'hà', 'tô', 'châu', 'quách', 'thái', 'tăng',
  'kiều', 'la', 'lưu', 'triệu', 'vương', 'đàm', 'khúc', 'nghiêm']);

/** Same rule as haiedutech.com: "Nguyễn Văn Minh" -> "Minh", "Anna Smith" -> "Anna". */
export function displayFirstName(fullName) {
  const words = String(fullName || '').normalize('NFC').trim().split(/\s+/).filter((w) => /\p{L}/u.test(w));
  if (!words.length) return '';
  const pick = words.length > 1 && VI_SURNAMES.has(words[0].toLowerCase()) ? words[words.length - 1] : words[0];
  const clean = pick.replace(/[^\p{L}\p{M}'-]/gu, '').slice(0, 14);
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : '';
}

const listeners = new Set();
let learners = [];          // [{ key, first, subject, me }]
let client = null, channel = null, joined = false, myKey = '', first = '', userId = null, refreshTimer = null;

export function onStudyingChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const changed = () => { for (const fn of [...listeners]) { try { fn(); } catch { /* ignore */ } } };
export const studyingLearners = () => learners;
/** True while this signed-in learner is connected to the channel (the pill shows even when nobody else is). */
export const studyingActive = () => !!channel;

const visibleKey = (id) => `hai-studying-visible:${id}`;
export function showMe() {
  if (!userId) return true;
  try { return localStorage.getItem(visibleKey(userId)) !== '0'; } catch { return true; }
}
export function setShowMe(on) {
  if (!userId) return;
  try { localStorage.setItem(visibleKey(userId), on ? '1' : '0'); } catch { /* storage blocked */ }
  syncTracking();
  changed();
}

async function presenceKey(id) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`studying-now:${id}`)));
  return Array.from(bytes.slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
}

function syncTracking() {
  if (!channel || !joined) return;
  if (showMe() && document.visibilityState === 'visible') channel.track({ first, subject: SUBJECT });
  else channel.untrack();
}

async function stop() {
  clearInterval(refreshTimer);
  refreshTimer = null;
  joined = false;
  if (channel && client) { try { await client.removeChannel(channel); } catch { /* ignore */ } }
  channel = null;
  learners = [];
  changed();
}

// Account events fire often (every cloud save): run one start-up at a time, then check again.
let starting = null, again = false;
function start() {
  if (starting) { again = true; return starting; }
  starting = doStart().catch(() => {}).finally(() => {
    starting = null;
    if (again) { again = false; start(); }
  });
  return starting;
}

async function doStart() {
  const acc = account();
  if (!acc) { userId = null; await stop(); return; }
  if (acc.userId === userId && channel) return;
  await stop();
  userId = acc.userId;
  const token = await accessToken();
  if (!token) return;
  try {
    const rows = await api(`profiles?id=eq.${encodeURIComponent(userId)}&select=full_name`);
    first = displayFirstName(rows && rows[0] && rows[0].full_name);
  } catch { first = ''; }
  if (!first) first = displayFirstName((acc.email || '').split('@')[0]);
  myKey = await presenceKey(userId);
  if (!client) {
    const { RealtimeClient } = await import('./lib/realtime-client.mjs');
    client = new RealtimeClient(RESEARCH_DB.url.replace(/^http/, 'ws') + '/realtime/v1', { params: { apikey: RESEARCH_DB.key } });
  }
  client.setAuth(token);
  channel = client.channel(TOPIC, { config: { private: true, presence: { key: myKey } } });
  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      learners = Object.entries(state).map(([key, metas]) => ({
        key, first: (metas[0] && metas[0].first) || '', subject: (metas[0] && metas[0].subject) || 'general', me: key === myKey,
      }));
      changed();
    })
    .subscribe((status) => {
      joined = status === 'SUBSCRIBED';
      if (joined) syncTracking();
    });
  changed();
  // The access token expires after an hour: hand the channel a fresh one regularly.
  refreshTimer = setInterval(async () => {
    try { const t = await accessToken(); if (t && client) client.setAuth(t); } catch { /* try again next time */ }
  }, REFRESH_MS);
}

/** Call once at start-up. Follows sign-in and sign-out, and the tab being hidden or shown. */
export function startStudyingNow() {
  start();
  onAccountChange(() => { start(); });
  document.addEventListener('visibilitychange', syncTracking);
}
