/** Learning paths and fields: recommended orders through the courses, with progress. Used in the course picker. */
import { h, plural } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { store } from '../store.js';
import * as catalog from '../catalog.js';
import { courseProgress } from '../engine/tutor.js';
import { allPaths } from '../paths.js';
import { allFields } from '../fields.js';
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

/** Fields of work, each a ladder Beginner, Foundations, Professional. onPick(courseId) when a course is chosen. */
export function fieldsView({ onPick }) {
  const fields = allFields(catalog.courses(), (c) => courseProgress(store.state, c));
  return h('div.paths.fields', fields.map((f) => {
    const next = f.next ? f.levels.flatMap((lv) => lv.items).find((i) => i.id === f.next) : null;
    return h('section.path-card.field-card', { 'aria-label': `${f.title} field` },
      h('div.row', h('span.path-ic', { html: iconSvg(f.icon) }), h('div.grow', h('h3', f.title), h('p.small.muted', f.blurb))),
      h('ol.field-levels', f.levels.map((lv) => h(`li.field-level.is-${lv.id}`,
        h('div.field-level-head', h('span.tag', lv.label), h('span.tiny.muted', lv.blurb)),
        h('ul.path-steps', lv.items.map((i) => h(`li${i.finished ? '.is-done' : i.id === f.next ? '.is-current' : ''}`,
          h('button.path-step', { type: 'button', 'data-accent': i.accent, 'aria-label': `${i.title}, ${lv.label.toLowerCase()}: ${i.done} of ${i.total} lessons`, onclick: () => onPick(i.id) },
            h('span.glyph', { 'data-logo': i.id, 'aria-hidden': 'true' }, i.glyph),
            h('span.path-step-name', h('b', i.title), h('span.tiny.muted', i.finished ? 'Finished' : `${i.done}/${i.total}`))))))))),
      next ? h('div', h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => onPick(next.id) }, next.done ? `Continue ${next.title}` : `Next: ${next.title}`)) : null);
  }));
}
