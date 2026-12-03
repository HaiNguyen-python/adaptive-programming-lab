/**
 * Portfolio share links: the shared page (#/portfolio/<code>) is rendered from data inside the link itself, so no
 * server keeps anything. The code holds a summary only: the display name the learner typed, how many steps of each
 * course project are finished, which courses are completed, and the date. No code, no answers, no ids.
 * Pure functions (no DOM), used by js/features/portfolio.js, portfolio-page.js and the tests.
 */

export const MAX_NAME = 30;
const ID = /^[a-z][a-z0-9-]{0,19}$/;
// Control characters, zero-width characters and direction marks: never shown in a shared name.
const HIDDEN = new RegExp('[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]', 'g');

/** A display name made safe to show: no control characters, single spaces, at most MAX_NAME characters. */
export function cleanName(name) {
  return String(name ?? '').replace(HIDDEN, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
}

/**
 * The summary that goes into a link.
 *   name      the display name the learner chose ('' for none)
 *   projects  { courseId: { done, total } }
 *   certs     [courseId] of finished courses
 *   at        a timestamp (only the day is kept)
 */
export function buildSummary({ name = '', projects = {}, certs = [], at = Date.now() } = {}) {
  const p = Object.entries(projects)
    .filter(([id, v]) => ID.test(id) && v && v.done > 0)
    .map(([id, v]) => [id, Math.min(99, Math.max(0, Math.floor(v.done))), Math.min(99, Math.max(0, Math.floor(v.total || v.done)))])
    .sort((a, b) => a[0].localeCompare(b[0]));
  const c = [...new Set(certs.filter((id) => ID.test(id)))].sort();
  return { v: 1, n: cleanName(name), p, c, d: new Date(at).toISOString().slice(0, 10) };
}

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(code) {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/** The code for a link (base64url of a small JSON object). */
export function encodePortfolio(summary) {
  return toBase64Url(JSON.stringify(summary));
}

/**
 * Read a link code back. Returns a clean summary, or null when the code is broken. Unknown courses are dropped
 * when `knownIds` is given, so a link can only name courses the app has.
 */
export function decodePortfolio(code, knownIds = null) {
  if (typeof code !== 'string' || !code || code.length > 2000 || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  let raw;
  try { raw = JSON.parse(fromBase64Url(code)); } catch { return null; }
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return null;
  const known = (id) => typeof id === 'string' && ID.test(id) && (!knownIds || knownIds.includes(id));
  const num = (x) => (Number.isInteger(x) && x >= 0 && x <= 99 ? x : null);
  const p = (Array.isArray(raw.p) ? raw.p : [])
    .filter((e) => Array.isArray(e) && known(e[0]) && num(e[1]) !== null && num(e[2]) !== null)
    .map(([id, done, total]) => [id, Math.min(done, Math.max(total, done)), Math.max(total, done)])
    .slice(0, 30);
  const c = (Array.isArray(raw.c) ? raw.c : []).filter(known).slice(0, 30);
  const d = typeof raw.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.d) ? raw.d : null;
  return { v: 1, n: cleanName(raw.n), p, c: [...new Set(c)], d };
}

/** The full link for a summary, on the page the app is served from. */
export const portfolioUrl = (summary, base) => `${base}#/portfolio/${encodePortfolio(summary)}`;
