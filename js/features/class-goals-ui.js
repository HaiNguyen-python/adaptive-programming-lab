/**
 * Cooperative class goals: the shared pieces of screen and the cached refresh (used by the Learn notice in
 * js/features/class-goals.js and by the class page in js/ui/classroom.js). See js/features/class-goals-core.js.
 */
import { h } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { save } from '../store.js';
import { log } from '../app.js';
import { account, api } from '../account.js';
import { featuresOn } from './registry.js';
import { weekCounts } from '../class-stats.js';
import { syncGoals, goalView } from './class-goals-core.js';

const FRESH_MS = 5 * 60 * 1000;
let lastSync = 0;
let pending = null;
let dirty = false;

/** Something was learned: the next Learn visit sends the new counts (not more often than every 30 seconds). */
export function markDirty() { dirty = true; }

/** The cached goals of this week ({ week, goals }), or null. */
export function cachedGoals(state, now) {
  const c = state && state.fx && state.fx.class;
  if (!c || !Array.isArray(c.goals) || c.week !== weekCounts(state, now).week) return null;
  return c;
}

/**
 * Send this learner's week counts and refresh the cached class goals. Resolves to the rows, or null when nothing
 * could be loaded (no account, no backend, offline, in a study). Calls are shared and spaced out.
 */
export function refreshGoals(state, now, { force = false } = {}) {
  if (!featuresOn(state) || !account()) return Promise.resolve(null);
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(null);
  if (pending) return pending;
  const age = Date.now() - lastSync;
  // Someone in no class with a goal is asked again only every 30 minutes (a new goal can wait that long).
  const c = cachedGoals(state, now);
  const freshFor = c && c.goals.length ? FRESH_MS : 6 * FRESH_MS;
  if (!force && lastSync && age < freshFor && !(dirty && age > 30000 && c && c.goals.length)) return Promise.resolve(c ? c.goals : null);
  lastSync = Date.now();
  dirty = false;
  pending = syncGoals(api, state, now).then((rows) => {
    pending = null;
    if (!rows) return null;
    const goals = rows.map((r) => ({ class_id: r.class_id, class_name: String(r.class_name || '').slice(0, 60), metric: r.metric, target: r.target, total: r.total, helpers: r.helpers, members: r.members, mine: r.mine }));
    const week = weekCounts(state, now).week;
    state.fx = state.fx || {};
    const old = state.fx.class || {};
    const next = { week, goals, reached: Array.isArray(old.reached) ? old.reached.slice(-20) : [] };
    const local = weekCounts(state, now);
    for (const g of goals) {
      const v = goalView(g, local);
      const key = `${g.class_id}:${week}`;
      if (v && v.reached && !next.reached.includes(key)) { next.reached.push(key); log('fx_class_goal_reached', { metric: v.metric, target: v.target, members: v.members }); }
    }
    if (JSON.stringify(next) !== JSON.stringify(old)) { state.fx.class = next; save(); }
    return goals;
  }, () => { pending = null; return null; });
  return pending;
}

/** A progress bar with the learner's own part in a second colour (no other person's part is ever shown). */
export function goalBar(v) {
  const pct = (r) => `${Math.round(Math.max(0, Math.min(1, r)) * 100)}%`;
  const othersRatio = Math.max(0, v.ratio - (v.mineRatio || 0));
  return h(`div.fx-class-bar${v.reached ? '.is-reached' : ''}`, {
    role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(v.target), 'aria-valuenow': String(Math.min(v.total, v.target)),
    'aria-label': `${v.total} of ${v.target}`,
  },
  h('i.fx-class-bar-all', { style: { width: pct(othersRatio) } }),
  v.mineRatio ? h('i.fx-class-bar-mine', { style: { width: pct(Math.min(v.mineRatio, v.ratio)) } }) : null);
}

/** One class goal as a block (class page) or a Learn notice row. */
export function goalBlock(v, { notice = false, onOpen = null } = {}) {
  const legend = v.mine > 0 && !v.reached ? h('div.fx-class-legend.tiny.muted', h('span.fx-class-key.is-mine'), 'Your part', h('span.fx-class-key'), 'Everyone else') : null;
  const body = h('div.grow.fx-class-body',
    h(notice ? 'h2.notice-title' : 'h3.fx-class-title', v.title),
    h('p.fx-class-text', notice ? `${v.className}. ${v.text}` : v.text),
    goalBar(v),
    legend,
    v.helpersText && !v.reached ? h('p.tiny.muted', v.helpersText) : null);
  if (!notice) return h('div.fx-class-goal', body);
  return h('div.notice.notice--class.fx-class-notice',
    h('span.notice-ic', { html: iconSvg(v.reached ? 'trophy' : 'users') }),
    body,
    onOpen ? h('button.btn.btn--sm', { type: 'button', onclick: onOpen, 'aria-label': `Open the class page for ${v.className}` }, 'Open') : null);
}
