// Growth feature: memory-map. See docs/GROWTH_BRIEF.md.
// A calm map of every finished lesson of a course, grouped by unit: each lesson is a star whose fill shows how
// strongly it is remembered today (the app's own estimate, js/engine/mastery.js strength()). The page itself lives
// in memory-map-page.js and is loaded only when opened. Here: the page, a Learn side card and a Me card.
import { register, registerPage } from './registry.js';
import { h, plural } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { now } from '../app.js';
import * as catalog from '../catalog.js';
import { courseMemory, summaryLine, countTiles } from './memory-core.js';

registerPage('memory-map', (el) => import('./memory-map-page.js').then((m) => m.memoryMapPage(el)));

const DOT = { strong: 'is-strong', fading: 'is-fading', due: 'is-due', new: 'is-new' };

/** A small row of dots, one per finished lesson (decoration: the summary line says the same in words). */
function dots(tiles) {
  const shown = tiles.slice(0, 40);
  return h('div.mm-dots', { 'aria-hidden': 'true' }, shown.map((t) => h(`i.${DOT[t.status]}`, { style: { '--s': t.strength.toFixed(2) } })));
}

register('sideCards', ({ state, course }) => {
  if (!course) return null;
  const { units, counts } = courseMemory(state, course, now());
  if (!counts.total) return null;
  return h('div.side-card.mm-side',
    h('div.side-row', h('span', 'Memory map'), h('b', plural(counts.total, 'idea'))),
    dots(units.flatMap((u) => u.tiles)),
    h('p', `${summaryLine(counts)}.`),
    h('a.side-link', { href: `#/memory-map/${course.id}` }, 'Open the memory map'));
});

register('meCards', ({ state }) => {
  const t = now();
  const tiles = [];
  let best = null;
  for (const course of catalog.courses()) {
    const m = courseMemory(state, course, t);
    tiles.push(...m.units.flatMap((u) => u.tiles));
    if (m.counts.total && (!best || m.counts.total > best.n)) best = { id: course.id, n: m.counts.total };
  }
  if (!tiles.length) return null;
  const current = catalog.getCourse(state.course);
  const target = current && courseMemory(state, current, t).counts.total ? current.id : best.id;
  return h('div.card.stack.mm-me',
    h('div.row', h('span.mm-me-ic', { html: iconSvg('star') }), h('h2.h3.grow', 'Memory map')),
    dots(tiles),
    h('p.small', `${summaryLine(countTiles(tiles))}.`),
    h('p.small.muted', 'Every lesson you finished, as a star that shows how well it has stuck. An estimate from your checks.'),
    h('div.row', h('a.btn.btn--ghost.btn--sm', { href: `#/memory-map/${target}` }, 'Open the memory map')));
});
