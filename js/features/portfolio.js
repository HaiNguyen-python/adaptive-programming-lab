// Growth feature: portfolio. See docs/GROWTH_BRIEF.md.
// A Me card lists the finished steps of every course project and the courses the learner has completed (the ones
// with a certificate). The learner can share a read-only page (#/portfolio/<code>) whose data is inside the link:
// nothing leaves the device until they press Share, and then only a summary (a name they choose, counts, courses).
import { register, registerPage } from './registry.js';
import { h, md, plural } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { save } from '../store.js';
import { now, log } from '../app.js';
import * as catalog from '../catalog.js';
import { toast } from '../ui/common.js';
import { doneCounts } from './projects-core.js';
import { loadProject, cachedProject, projectHref } from './projects.js';
import { buildSummary, portfolioUrl, cleanName, MAX_NAME } from './portfolio-link.js';

/** Courses whose every lesson is done (the learner has their certificate). Only loaded courses are known. */
export function finishedCourses(state, list = catalog.courses()) {
  return list.filter((c) => c.lessons.length && c.lessons.every((l) => state.lessons[l.id] && state.lessons[l.id].done));
}

/** { courseId: { done, total } } for every project with a finished step. Totals come from loaded project files. */
export function projectTotals(state) {
  const out = {};
  for (const [id, done] of Object.entries(doneCounts(state))) {
    const p = cachedProject(id);
    out[id] = { done, total: p ? p.steps.length : done };
  }
  return out;
}

const courseTitle = (id) => { const m = catalog.courseMetas().find((c) => c.id === id); return m ? m.title : id; };

function projectsList(state) {
  const counts = doneCounts(state);
  const ids = Object.keys(counts).sort((a, b) => courseTitle(a).localeCompare(courseTitle(b)));
  if (!ids.length) return null;
  return h('ul.fx-port-list', ids.map((id) => {
    const p = cachedProject(id);
    const d = state.fx.projects[id];
    const names = p ? p.steps.filter((s) => d.done[s.id]).map((s) => s.title) : [];
    return h('li.fx-port-item',
      h('div.row', h('b', p ? p.title : `${courseTitle(id)} project`), h('span.tag', p ? `${counts[id]} of ${p.steps.length}` : plural(counts[id], 'step'))),
      h('span.small.muted', courseTitle(id)),
      names.length ? h('ol.fx-port-steps', names.slice(-3).map((t) => h('li', t))) : null,
      h('a.side-link', { href: projectHref(id) }, 'Open the project'));
  }));
}

function shareBox(state) {
  const box = h('div.fx-port-share');
  const saved = (state.fx && state.fx.portfolio && state.fx.portfolio.name) || '';
  const id = 'fx-port-name';
  const input = h('input.input', { id, type: 'text', maxlength: String(MAX_NAME), value: saved, placeholder: 'A first name or a nickname', autocomplete: 'off' });
  const btn = h('button.btn.btn--primary.btn--sm', { type: 'button', html: iconSvg('arrowUp') }, 'Share');
  const result = h('div.stack', { 'aria-live': 'polite' });
  btn.addEventListener('click', () => {
    const name = cleanName(input.value);
    state.fx = state.fx || {};
    state.fx.portfolio = { ...(state.fx.portfolio || {}), name };
    save();
    const summary = buildSummary({ name, projects: projectTotals(state), certs: finishedCourses(state).map((c) => c.id), at: now() });
    const url = portfolioUrl(summary, `${location.origin}${location.pathname}`);
    log('fx_portfolio_shared', { projects: summary.p.length, steps: summary.p.reduce((a, e) => a + e[1], 0), certs: summary.c.length, named: !!name });
    const field = h('input.input', { type: 'text', readonly: true, value: url, 'aria-label': 'Link to your portfolio', onfocus: (e) => e.target.select() });
    result.replaceChildren(field, h('div.row',
      h('button.btn.btn--ghost.btn--sm', { type: 'button', html: iconSvg('check'), onclick: async () => {
        try { await navigator.clipboard.writeText(url); toast('Link copied.', 'check'); } catch { field.select(); }
      } }, 'Copy link'),
      h('a.btn.btn--quiet.btn--sm', { href: url, target: '_blank', rel: 'noopener' }, 'Open')));
  });
  box.append(
    h('label.small', { for: id }, h('b', 'Name on your shared page (you can leave it empty)')), input,
    md('Nothing is shared until you press **Share**. The link then holds only this name, the names of your courses, how many project steps you finished and the courses you completed. Your code and your answers stay on this device.', 'tiny.muted'),
    h('div', btn), result);
  return box;
}

export function portfolioCard(state) {
  const card = h('div.card.stack.span-2.fx-port-card');
  const paint = () => {
    const certs = finishedCourses(state);
    const list = projectsList(state);
    // replaceChildren() would print a null as the text "null", so empty parts are dropped first.
    card.replaceChildren(...[
      h('div.row', h('h2.h3.grow', 'Your portfolio'), h('span', { 'aria-hidden': 'true', html: iconSvg('award') })),
      list || certs.length ? null : h('div.empty-pic', h('img', { src: 'assets/img/ui/chest.webp', alt: '', width: 120, height: 120 }),
        h('div.stack', md('Finish a project step in a course, or a whole course, and it shows here. Projects are on the course map, under each unit.'), h('div', h('a.btn.btn--primary', { href: '#/learn' }, 'Go to the course map')))),
      list ? h('div.stack', h('h3.small', 'Your projects'), list) : null,
      certs.length ? h('div.stack', h('h3.small', 'Courses you completed'),
        h('ul.fx-port-list', certs.map((c) => h('li.fx-port-cert', { html: iconSvg('award') }, h('span', `${c.title} foundations: certificate`))))) : null,
      list || certs.length ? shareBox(state) : null].filter(Boolean));
  };
  paint();
  // Project titles come from the project files, loaded on demand: paint again once they are here.
  const missing = Object.keys(doneCounts(state)).filter((id) => !cachedProject(id));
  if (missing.length) Promise.all(missing.map(loadProject)).then(() => { if (card.isConnected) paint(); });
  return card;
}

register('meCards', ({ state }) => portfolioCard(state));

// The shared page shows only what is inside its link, so it may open before onboarding and in a study.
registerPage('portfolio', (el) => import('./portfolio-page.js').then((m) => m.portfolioPage(el)), { open: true });
