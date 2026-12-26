/** "🔥 23 learners studying now": a small pill (bottom left) and a list of who is studying across HaiEduTech. */
import { h } from '../lib/dom.js';
import { onStudyingChange, studyingLearners, studyingActive, showMe, setShowMe } from '../presence.js';

const SUBJECTS = {
  codelab: ['🧑‍💻', 'Adaptive Programming Lab'], space: ['🚀', 'Space trip'], english: ['🇬🇧', 'English'], chinese: ['🇨🇳', 'Chinese'],
  vietnamese: ['🇻🇳', 'Vietnamese'], finnish: ['🇫🇮', 'Finnish'], swedish: ['🇸🇪', 'Swedish'], technology: ['💻', 'Coding'],
  scholarship: ['🎓', 'Study abroad'], softskills: ['🌱', 'Soft skills'], bookstore: ['📚', 'Books'], dashboard: ['🏠', 'Dashboard'],
};
const subject = (s) => SUBJECTS[s] || ['✨', 'Exploring'];

function color(name) {
  let x = 0;
  for (const ch of name) x = (x * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${x} 70% 45%)`;
}
const initial = (l, size = 24) => h('span.sn-initial', {
  'aria-hidden': 'true',
  style: { width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.45)}px`, background: l.first ? color(l.first) : 'var(--text-3, #8a93a6)' },
}, (l.first || '?').charAt(0).toUpperCase());

let pill = null, panel = null;

function closePanel() { if (panel) { panel.remove(); panel = null; } }

function openPanel() {
  closePanel();
  const all = studyingLearners();
  const me = all.find((l) => l.me);
  const others = all.filter((l) => !l.me);
  const listed = [...(me ? [me] : []), ...others.slice().sort((a, b) => Number(!a.first) - Number(!b.first) || a.subject.localeCompare(b.subject))].slice(0, 40);
  const counts = {};
  for (const l of all) counts[l.subject] = (counts[l.subject] || 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const toggle = h('input', { type: 'checkbox', checked: showMe(), onchange: (e) => setShowMe(e.target.checked) });
  panel = h('div.sn-panel', { role: 'dialog', 'aria-label': 'Learners studying now' },
    h('div.sn-head',
      h('b', !others.length ? 'No one else is studying right now. When other learners join, their names will appear here 💪'
        : me ? `You and ${others.length} other ${others.length === 1 ? 'learner are' : 'learners are'} studying right now 💪`
        : `${others.length} ${others.length === 1 ? 'learner is' : 'learners are'} studying right now 💪`),
      others.length && top.length ? h('p.small.muted', top.map(([s, n]) => `${subject(s)[0]} ${n} ${subject(s)[1]}`).join('  ·  ')) : null),
    h('ul.sn-list', listed.map((l) => h('li',
      initial(l, 26),
      h('span.sn-name', l.first || 'A learner', l.me ? h('span.muted', ' (you)') : null),
      h('span.small.muted', `${subject(l.subject)[0]} ${subject(l.subject)[1]}`)))),
    all.length > listed.length ? h('p.small.muted.sn-more', `and ${all.length - listed.length} more`) : null,
    h('label.sn-switch', h('span', h('b', 'Show me as online'), h('span.small.muted', 'Only your first name and that you are in Adaptive Programming Lab are shown.')), toggle));
  document.body.append(panel);
}

function render() {
  const all = studyingLearners();
  const others = all.filter((l) => !l.me);
  // Signed-in learners always see the pill, even when nobody else is online yet.
  if (!studyingActive()) { if (pill) pill.hidden = true; closePanel(); return; }
  const count = all.length;
  const label = others.length ? `${count} ${count === 1 ? 'learner' : 'learners'} studying now`
    : all.length ? "You're studying now" : 'Study together';
  const next = h('button.sn-pill', { type: 'button', 'aria-label': label, onclick: () => (panel ? closePanel() : openPanel()) },
    h('span.sn-dot', { 'aria-hidden': 'true' }),
    h('span.sn-faces', others.slice(0, 3).map((l) => initial(l))),
    h('span', `🔥 ${label}`));
  if (pill) pill.replaceWith(next); else document.body.append(next);
  pill = next;
  if (panel) openPanel();   // keep an open list up to date
}

/** Call once at start-up (after startStudyingNow). */
export function mountStudyingNow() {
  onStudyingChange(render);
  // A tap outside the list (and outside the pill) closes it; Escape too.
  document.addEventListener('pointerdown', (e) => {
    if (panel && !panel.contains(e.target) && !(pill && pill.contains(e.target))) closePanel();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(); });
  render();
}
