/** Progress charts for the Me page: activity calendar, how ideas are kept, accuracy trend and a skill map. */
import { h } from '../lib/dom.js';
import { activityWeeks, keepLevels, accuracyTrend, unitProgress } from '../progress-stats.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A calendar of the last 16 weeks: one square per day, darker for more XP. */
export function activityCalendar(state, now, goal) {
  const weeks = activityWeeks(state, now, 16);
  const cell = 14;
  const gap = 4;
  const level = (xp) => (xp === null ? -1 : xp <= 0 ? 0 : xp < goal / 2 ? 1 : xp < goal ? 2 : xp < goal * 2 ? 3 : 4);
  let rects = '';
  weeks.forEach((w, wi) => w.forEach((d, di) => {
    const lv = level(d.xp);
    if (lv < 0) return;
    rects += `<rect x="${wi * (cell + gap)}" y="${di * (cell + gap)}" width="${cell}" height="${cell}" rx="3" class="hm hm-${lv}"><title>${esc(d.key)}: ${d.xp} XP</title></rect>`;
  }));
  const width = weeks.length * (cell + gap) - gap;
  const height = 7 * (cell + gap) - gap;
  const activeDays = weeks.flat().filter((d) => d.xp > 0).length;
  return h('div.card.stack.span-2.chart-card',
    h('div.row', h('h2.h3.grow', 'Your learning calendar'), h('span.small.muted', `${activeDays} active ${activeDays === 1 ? "day" : "days"} in 16 weeks`)),
    h('div.hm-wrap', { html: `<svg class="hm-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="XP per day for the last 16 weeks. ${activeDays} active days.">${rects}</svg>` }),
    h('div.hm-legend', h('span', 'Less'), ...[0, 1, 2, 3, 4].map((l) => h(`i.hm-${l}`)), h('span', 'More (daily goal reached = darker)')));
}

/** How well the learner's ideas are kept, as one stacked bar. */
export function keepChart(state) {
  const k = keepLevels(state);
  const total = k.learned + k.nextDay + k.week;
  const seg = (n, cls, label) => (n ? h(`span.keep-seg.${cls}`, { style: { flex: String(n) }, title: `${label}: ${n}` }) : null);
  return h('div.card.stack.chart-card',
    h('h2.h3', 'How your ideas are kept'),
    total
      ? h('div.keep-bar', { role: 'img', 'aria-label': `${k.learned} learned, ${k.nextDay} kept the next day, ${k.week} kept a week` },
        seg(k.learned, 'is-learned', 'Learned'), seg(k.nextDay, 'is-day', 'Kept the next day'), seg(k.week, 'is-week', 'Kept a week'))
      : h('p.small.muted', 'Finish a lesson, and your ideas show up here.'),
    h('ul.keep-legend',
      h('li', h('i.is-learned'), h('b', String(k.learned)), ' learned'),
      h('li', h('i.is-day'), h('b', String(k.nextDay)), ' kept the next day'),
      h('li', h('i.is-week'), h('b', String(k.week)), ' kept a week')),
    h('p.small.muted', 'Memory checks move ideas to the right. An idea kept a week is learning that lasts.'));
}

/** Right on the first try, per day, for the last 14 days. Takes the event log. */
export function accuracyChart(events, now) {
  const pts = accuracyTrend(events, now, 14);
  const W = 320;
  const H = 120;
  const pad = 8;
  const x = (i) => pad + (i * (W - 2 * pad)) / (pts.length - 1);
  const y = (v) => H - pad - v * (H - 2 * pad);
  const have = pts.map((p, i) => ({ ...p, i })).filter((p) => p.value !== null);
  let path = '';
  have.forEach((p, j) => { path += `${j ? 'L' : 'M'}${x(p.i).toFixed(1)} ${y(p.value).toFixed(1)}`; });
  const dots = have.map((p) => `<circle cx="${x(p.i).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="4" class="acc-dot"><title>${esc(p.key)}: ${Math.round(p.value * 100)}% of ${p.total}</title></circle>`).join('');
  const grid = [0, 0.5, 1].map((v) => `<line x1="${pad}" x2="${W - pad}" y1="${y(v)}" y2="${y(v)}" class="acc-grid"/>`).join('');
  const avg = have.length ? have.reduce((s, p) => s + p.value * p.total, 0) / have.reduce((s, p) => s + p.total, 0) : null;
  return h('div.card.stack.chart-card',
    h('div.row', h('h2.h3.grow', 'Right on the first try'), h('span.small.muted', avg === null ? 'last 14 days' : `${Math.round(avg * 100)}% over 14 days`)),
    have.length
      ? h('div', { html: `<svg class="acc-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Share right on the first try per day, last 14 days">${grid}<path d="${path}" class="acc-line"/>${dots}</svg>` })
      : h('p.small.muted', 'Answer some questions, and your daily accuracy appears here.'),
    h('p.small.muted', 'Top line is 100%. Some days lower is normal when you start something new.'));
}

/** Per unit of a course: a bar for lessons done, with the part kept a week in a deeper shade. */
export function skillMap(state, course) {
  const rows = unitProgress(state, course);
  if (!rows.some((r) => r.done)) return null;
  return h('div.card.stack.chart-card', { 'data-accent': course.accent },
    h('div.row', h('span.glyph', { 'data-logo': course.id, 'aria-hidden': 'true' }, course.glyph), h('h2.h3.grow', `${course.title} skill map`)),
    h('div.skillmap', rows.map((r) => h('div.sm-row',
      h('span.sm-title', { title: r.title }, r.title),
      h('span.sm-bar', { role: 'img', 'aria-label': `${r.done} of ${r.n} lessons done, ${r.kept} kept a week` },
        h('i.sm-done', { style: { width: `${(r.done / r.n) * 100}%` } }),
        h('i.sm-kept', { style: { width: `${(r.kept / r.n) * 100}%` } })),
      h('span.sm-n', `${r.done}/${r.n}`)))),
    h('p.small.muted', 'Light: lessons done. Deep: kept for a week.'));
}
