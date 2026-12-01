/** Learning paths: the recommended order through the courses, with progress. Used in the course picker. */
import { h, plural } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { store } from '../store.js';
import * as catalog from '../catalog.js';
import { courseProgress } from '../engine/tutor.js';
import { allPaths } from '../paths.js';
import { bar } from './common.js';

export const loadedPaths = () => allPaths(catalog.courses(), (c) => courseProgress(store.state, c));

const STATUS_LABEL = { done: 'Finished', current: 'Up next', later: '' };

/** The list of paths. onPick(courseId) is called when the learner chooses a course. */
export function pathsView({ onPick }) {
  const paths = loadedPaths();
  return h('div.paths', paths.map((p) => {
    const next = p.next ? p.items.find((i) => i.id === p.next) : null;
    return h(`section.path-card${p.finished ? '.is-done' : ''}`, { 'aria-label': `${p.title} path` },
      h('div.row', h('span.path-ic', { html: iconSvg(p.icon) }), h('div.grow', h('h3', p.title), h('p.small.muted', p.blurb)),
        h('span.small.muted', `${plural(p.items.length, 'course')}`)),
      bar(p.ratio, 'bar--thin' + (p.finished ? ' bar--ok' : '')),
      h('ol.path-steps', p.items.map((i, n) => h('li', { class: `is-${i.status}` },
        h('button.path-step', { type: 'button', 'data-accent': i.accent, 'aria-label': `${i.title}: ${i.done} of ${i.total} lessons${STATUS_LABEL[i.status] ? `, ${STATUS_LABEL[i.status].toLowerCase()}` : ''}`, onclick: () => onPick(i.id) },
          h('span.glyph', { 'data-logo': i.id, 'aria-hidden': 'true' }, i.glyph),
          h('span.path-step-name', h('b', i.title), h('span.tiny.muted', i.finished ? 'Finished' : `${i.done}/${i.total}`)),
          n < p.items.length - 1 ? h('span.path-arrow', { 'aria-hidden': 'true', html: iconSvg('right') }) : null)))),
      next ? h('div', h('button.btn.btn--primary.btn--sm', { type: 'button', onclick: () => onPick(next.id) }, next.done ? `Continue ${next.title}` : `Start ${next.title}`)) : h('p.small', { style: { color: 'var(--ok-text)' } }, 'Path finished. Well done.'));
  }));
}
