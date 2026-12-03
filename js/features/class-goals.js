/**
 * Growth feature: cooperative class goals (docs/GROWTH_BRIEF.md). A teacher sets one weekly goal for the class on
 * the class page (js/ui/classroom.js); members see the shared progress here, as a notice on Learn, with their own
 * part. Nobody is ranked and no other member's number is shown. Needs an account, a class with a goal and the
 * backend in supabase/class-goals.sql; without any of these nothing is shown. Off in a study (the registry does not
 * call the hooks then).
 */
import { h } from '../lib/dom.js';
import { register, on } from './registry.js';
import { account } from '../account.js';
import { now, log } from '../app.js';
import { weekCounts } from '../class-stats.js';
import { goalView } from './class-goals-core.js';
import { cachedGoals, refreshGoals, goalBlock, markDirty } from './class-goals-ui.js';

function rowsFor(state, goals) {
  const local = weekCounts(state, now());
  return (goals || []).map((g) => goalView(g, local)).filter(Boolean).slice(0, 2)
    .map((v) => goalBlock(v, { notice: true, onOpen: () => { log('fx_class_goal_opened', { metric: v.metric, reached: v.reached }); location.hash = '#/class'; } }));
}

export function classGoalNotices({ state }) {
  if (!account()) return null;
  const c = cachedGoals(state, now());
  const wrap = h('div.fx-class-wrap');
  const fill = (goals) => {
    const rows = rowsFor(state, goals);
    wrap.replaceChildren(...rows);
    wrap.hidden = !rows.length;
  };
  fill(c ? c.goals : []);
  refreshGoals(state, now()).then((goals) => { if (goals && wrap.isConnected) fill(goals); }).catch(() => {});
  return wrap;
}

register('notices', classGoalNotices);
// A graded answer may add to a class goal: send the new counts on the next visit to Learn.
on('itemChecked', () => markDirty());
