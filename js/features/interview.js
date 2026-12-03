// Growth feature: interview practice. See docs/GROWTH_BRIEF.md.
//
// Timed "explain this code" practice at #/interview: a piece of code from a finished lesson (a predict or teach card),
// an optional 2-minute timer, the learner's written explanation (what it does, why, an edge case), then a self-check
// rubric built from the item's own explanation and the lesson's goals (3 points), and, when Nova is available,
// feedback from Nova in teach style (specific, no answers handed over). History in state.fx.interview.
// Entry points: a card on Me, and a button on finished lessons of code courses. Off in a study (no hooks, no page).
import { register, registerPage } from './registry.js';
import { h, md, plural, formatDate } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { interviewCourse, snippetsOf, interviewSummary } from './nova-interview-core.js';

registerPage('interview', (el) => import('./nova-interview-page.js').then((m) => m.interviewPage(el)));

register('lessonActions', ({ state, course, lesson, status, close }) => {
  if (status !== 'done' || !interviewCourse(course) || !snippetsOf(lesson).length) return null;
  return h('a.btn.btn--ghost.btn--sm.fx-interview-btn', {
    href: `#/interview/${encodeURIComponent(lesson.id)}`,
    'aria-label': `Interview practice: explain code from ${lesson.title}`,
    onclick: () => close(),
  }, h('span.fx-teach-icon', { html: iconSvg('clock'), 'aria-hidden': 'true' }), 'Explain the code');
});

register('meCards', ({ state }) => {
  const s = interviewSummary(state);
  return h('div.card.stack.fx-interview-card',
    h('div.row', h('span.fx-interview-mark', { html: iconSvg('clock'), 'aria-hidden': 'true' }), h('h2.h3.grow', 'Interview practice')),
    md(s.count
      ? `You explained code **${plural(s.count, 'time')}**, from ${plural(s.lessons, 'lesson')}. Last time: ${formatDate(s.last)}.`
      : 'Explain a short piece of code in your own words: what it does, why it works, and one edge case. Many technical interviews ask for exactly this.', 'small.muted'),
    h('a.btn.btn--ghost.btn--sm', { href: '#/interview' }, s.count ? 'Practise again' : 'Try it'));
});
