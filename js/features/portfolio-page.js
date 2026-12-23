/**
 * The shared portfolio page: #/portfolio/<code>. Read-only, and rendered only from the summary inside the link
 * (js/features/portfolio-link.js), so it shows exactly what the learner chose to share and nothing else. It opens
 * without an account, before onboarding and in a study (registered with { open: true }).
 */
import { h, md, plural, formatDate } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { APP } from '../config.js';
import { COURSES } from '../../content/index.js';
import { store } from '../store.js';
import { log } from '../app.js';
import { featuresOn } from './registry.js';
import { decodePortfolio } from './portfolio-link.js';
import { loadProject } from './projects.js';

const title = (id) => (COURSES.find((c) => c.id === id) || { title: id }).title;

export async function portfolioPage(root) {
  const code = location.hash.replace(/^#\/?/, '').split('/')[1] || '';
  const data = decodePortfolio(code, COURSES.map((c) => c.id));
  const wrap = h('div.page.stack-l.fx-port-page');
  root.replaceChildren(wrap);
  // Without a link code, a learner (outside a study) sees their own portfolio, with the box to share it.
  if (!code && featuresOn(store.state)) {
    const { portfolioCard } = await import('./portfolio.js');
    wrap.append(h('h1', 'Portfolio'), portfolioCard(store.state));
    return;
  }
  if (!data) {
    wrap.append(h('h1', 'A coding portfolio'),
      h('div.callout.callout--warn', h('b', 'This link does not work. '), 'Check that the whole link was copied.'),
      h('p', h('a', { href: './' }, `Learn to code with ${APP.name}`)));
    return;
  }
  // Viewing is logged only for a learner outside a study (featuresOn); visitors without a learner log nothing.
  if (featuresOn(store.state)) log('fx_portfolio_viewed', { projects: data.p.length, certs: data.c.length });
  const who = data.n || 'A learner';
  const steps = data.p.reduce((a, e) => a + e[1], 0);
  const list = h('ul.fx-port-list');
  for (const [id, done, total] of data.p) {
    const item = h('li.fx-port-item',
      h('div.row', h('b', `${title(id)} project`), h('span.tag', `${done} of ${total} steps`)),
      h('span.small.muted', done >= total ? 'Finished' : 'In progress'));
    list.append(item);
    // Step titles come from the app's own project files (the first `done` steps are the finished ones).
    loadProject(id).then((p) => {
      if (!p || !item.isConnected) return;
      item.firstChild.firstChild.textContent = p.title;
      item.append(h('ol.fx-port-steps', p.steps.slice(0, done).map((s) => h('li', s.title))));
    });
  }
  const certs = h('ul.fx-port-list', data.c.map((id) => h('li.fx-port-cert', { html: iconSvg('award') }, h('span', `${title(id)} foundations: all lessons finished`))));
  wrap.append(
    h('header.fx-port-hero',
      h('p.fx-proj-kicker', `${APP.name} portfolio`),
      h('h1', data.n ? `${who}'s coding portfolio` : 'A coding portfolio'),
      h('p.muted', `${plural(steps, 'project step')} built${data.c.length ? `, ${plural(data.c.length, 'course')} completed` : ''}${data.d ? `. Shared on ${formatDate(Date.parse(`${data.d}T12:00:00Z`))}` : ''}.`)),
    data.p.length ? h('section.card.stack', h('h2.h3', 'Projects'), md('Each project is one program the learner wrote and grew one step at a time. Every step was checked by running the code.', 'small.muted'), list) : null,
    data.c.length ? h('section.card.stack', h('h2.h3', 'Completed courses'), certs) : null,
    md('This page is read-only. It shows only what the learner chose to share: a name, course names and how far they got. It holds no code and no answers.', 'fx-port-note'),
    h('p', h('a.btn.btn--ghost', { href: './' }, `Learn to code with ${APP.name}`)));
}
