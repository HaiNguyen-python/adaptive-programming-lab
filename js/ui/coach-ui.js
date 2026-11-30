/**
 * The learning coach on screen: coach cards on the Learn page, weekly goals, and the "Your memory" section of the
 * Me page (memory forecast, ideas about to fade, pace, best time of day, help over time, optional AI note).
 * Everything is computed on the device from the learner's own data (js/insights.js). Hidden in research studies.
 */
import { h, md, plural } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { store, save } from '../store.js';
import { now, log, emitChange } from '../app.js';
import * as catalog from '../catalog.js';
import { dayKey } from '../engine/mastery.js';
import { startPractice } from '../engine/tutor.js';
import { coachCards, dismissCard } from '../engine/coach.js';
import { ensureQuests, questProgress, QUEST_TEXT, QUEST_XP, QUEST_BONUS_XP, questsOn, weekStartTs } from '../engine/quests.js';
import { computeInsights, coachFacts, RISK_BELOW, PARTS_OF_DAY } from '../insights.js';
import { modelQuality, getModel } from '../engine/forecast.js';
import { aiActive, aiModel, coachNote } from '../ai.js';
import { readEvents } from '../log.js';
import { openPlayer } from './player.js';
import { bar, toast } from './common.js';

const NOTE_KEY = 'hcl.coach.note';
const pct = (x) => `${Math.round(x * 100)}%`;
export const coachOn = (state) => !state.study;

const unitGroups = () => {
  const map = new Map();
  for (const c of catalog.courses()) for (const u of c.units) for (const l of u.lessons) map.set(l.id, `${c.id}/${u.id}`);
  return (id) => map.get(id) || id;
};

export const currentInsights = (events = null) => computeInsights({ state: store.state, courses: catalog.courses(), now: now(), events });

// ---------------------------------------------------------------- actions

/** Quick practice on the ideas in `ids` (weakest first, units mixed). Returns false when nothing could be started. */
async function practice(ids, max) {
  const state = store.state;
  const { lockedLessonIds } = await import('./learn.js');
  const session = startPractice({ state, lessonIds: ids, now: now(), log, max, exclude: lockedLessonIds(state), groupOf: unitGroups() });
  if (session.queue.length <= 1) return false;
  openPlayer({ session, course: null });
  return true;
}

export async function runCoachAction(kind, ins, action = {}) {
  log('coach_action', { kind });
  if (kind === 'course' && action.courseId) { store.state.course = action.courseId; save(); emitChange(); location.hash = '#/learn'; return; }
  if (kind === 'learn') { location.hash = '#/learn'; return; }
  if (kind === 'settings') { location.hash = '#/settings'; return; }
  const all = catalog.allLessonIds();
  const ids = kind === 'rescue' ? ins.atRisk.map((r) => r.id) : all;
  const started = await practice(ids, kind === 'rescue' ? 5 : 3);
  if (!started) {
    const { launchReview } = await import('./learn.js');
    if (ins.rows.some((r) => r.due)) launchReview();
    else toast('Nothing needs practice right now. Well done.', 'check');
  }
}

// ---------------------------------------------------------------- coach cards

function cardEl(card, ins, { onGone }) {
  const el = h(`div.notice.notice--coach.tone-${card.tone}`, { 'data-card': card.id },
    h('span.notice-ic', { html: iconSvg(card.icon) }),
    h('div.grow', h('h2.notice-title', card.title), h('p', card.text)),
    card.action ? h('button.btn.btn--sm', { type: 'button', onclick: () => runCoachAction(card.action.kind, ins, card.action) }, card.action.label) : null,
    h('button.btn.btn--quiet.btn--sm.coach-x', { type: 'button', 'aria-label': `Hide: ${card.title}`, title: 'Hide for a few days', html: iconSvg('x'), onclick: () => {
      dismissCard(store.state, card.id, now());
      save();
      el.remove();
      if (onGone) onGone();
    } }));
  return el;
}

/** The most useful coach card for the Learn page (or nothing). */
export function coachNotice() {
  const state = store.state;
  if (!coachOn(state)) return null;
  const ins = currentInsights();
  const [card] = coachCards(ins, state, now(), { max: 1 });
  return card ? cardEl(card, ins, {}) : null;
}

// ---------------------------------------------------------------- weekly goals

function daysLeftInWeek(t) {
  return Math.max(0, 7 - Math.floor((t - weekStartTs(t)) / 86400000));
}

export function goalsCard({ compact = false } = {}) {
  const state = store.state;
  if (!questsOn(state)) return null;
  const t = now();
  const before = state.quests && state.quests.week;
  const qs = ensureQuests(state, t);
  if (before !== qs.week) save();
  const rows = qs.items.map((q) => {
    const p = questProgress(state, q, t);
    const tx = QUEST_TEXT[q.kind];
    return h(`li.goal${p.done ? '.is-done' : ''}`,
      h('span.goal-ic', { html: iconSvg(p.done ? 'check' : tx.icon) }),
      h('div.grow', h('b', tx.title(q)), compact ? null : h('div.small.muted', tx.hint),
        bar(p.value / p.target, 'bar--thin' + (p.done ? ' bar--ok' : ''))),
      h('span.goal-count', p.done ? `+${QUEST_XP} XP` : `${p.value}/${p.target}`));
  });
  const all = qs.items.every((q) => q.paid);
  const left = daysLeftInWeek(t);
  return h(compact ? 'div.side-card.goals' : 'div.card.stack.goals',
    h('div.row', h(compact ? 'h3.grow' : 'h2.h3.grow', 'Goals this week'), h('span.small.muted', `${left} ${left === 1 ? 'day' : 'days'} left`)),
    h('ul.goal-list', rows),
    h('p.small.muted', all ? `All goals done. You earned a ${QUEST_BONUS_XP} XP bonus.` : `Finish all three for a ${QUEST_BONUS_XP} XP bonus. A missed goal costs nothing.`));
}

// ---------------------------------------------------------------- the Me page section

function forecastChart(ins) {
  const W = 320; const H = 150; const l = 32; const top = 12; const b = 26;
  const pw = W - l - 8; const ph = H - top - b;
  const x = (d) => l + (pw * d) / 14;
  const y = (v) => top + ph * (1 - v);
  const pts = ins.curve.map((c) => `${x(c.day).toFixed(1)} ${y(c.value).toFixed(1)}`);
  let s = `<svg class="chart fc-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Forecast of how much you remember if you do no practice: ${ins.memoryScore}% now, ${ins.memorySoon}% in 3 days, ${Math.round(ins.curve[14].value * 100)}% in 2 weeks.">`;
  for (const t of [0, 0.25, 0.5, 0.75, 1]) s += `<line class="gridline" x1="${l}" x2="${W - 8}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}"/><text x="${l - 6}" y="${(y(t) + 3.5).toFixed(1)}" text-anchor="end">${Math.round(t * 100)}%</text>`;
  s += `<line class="goal" stroke-dasharray="4 4" x1="${l}" x2="${W - 8}" y1="${y(RISK_BELOW).toFixed(1)}" y2="${y(RISK_BELOW).toFixed(1)}"/><text x="${W - 10}" y="${(y(RISK_BELOW) - 4).toFixed(1)}" text-anchor="end">starts to fade</text>`;
  s += `<path class="fc-area" d="M${x(0).toFixed(1)} ${y(0)} L${pts.join(' L')} L${x(14).toFixed(1)} ${y(0)}Z"/><path class="fc-line" d="M${pts.join(' L')}"/>`;
  s += `<circle class="fc-dot" cx="${x(0).toFixed(1)}" cy="${y(ins.curve[0].value).toFixed(1)}" r="4"/><circle class="fc-dot is-soon" cx="${x(3).toFixed(1)}" cy="${y(ins.curve[3].value).toFixed(1)}" r="4"/>`;
  for (const [d, label] of [[0, 'Today'], [7, '1 week'], [14, '2 weeks']]) s += `<text x="${x(d).toFixed(1)}" y="${H - 8}" text-anchor="${d === 0 ? 'start' : d === 14 ? 'end' : 'middle'}">${label}</text>`;
  return h('div.fc-wrap', { html: `${s}</svg>` });
}

function fadingList(ins) {
  const top = ins.atRisk.slice(0, 4);
  if (!top.length) return h('p.small.muted', ins.learned ? 'No idea is about to fade. Your memory checks are keeping things fresh.' : 'Finish a lesson, and your forecast appears here.');
  return h('div.stack', { style: { gap: '8px' } },
    h('h3.h4', `${plural(ins.atRisk.length, 'idea')} may fade in the next 3 days`),
    h('ul.fade-list', top.map((r) => h('li', h('span.grow', r.title), h('span.small.muted', `${Math.round(r.now * 100)}% now`), h('b', `${Math.round(r.soon * 100)}%`), h('span.small.muted', 'in 3 days')))),
    h('div', h('button.btn.btn--primary.btn--sm', { type: 'button', onclick: () => runCoachAction('rescue', ins) }, 'Practise these now')));
}

function memoryCard(ins) {
  if (!ins.learned) {
    return h('div.card.stack.span-2', h('h2.h3', 'Your memory'), h('p.small.muted', 'Finish a lesson, and Nova starts to forecast how long you will remember it.'));
  }
  const q = modelQuality(getModel(store.state));
  const learnedFrom = getModel(store.state).n;
  return h('div.card.stack.span-2.chart-card',
    h('div.row', h('h2.h3.grow', 'Your memory'), h('span.tag', ins.memoryScore >= 80 ? 'Strong' : ins.memoryScore >= 60 ? 'Good' : 'Needs attention')),
    h('div.row-wrap.memory-head', h('div.memory-num', h('b', `${ins.memoryScore}%`), h('span', 'remembered now')), h('div.memory-num', h('b', `${ins.memorySoon}%`), h('span', 'in 3 days, without practice'))),
    forecastChart(ins),
    fadingList(ins),
    h('p.tiny.muted', learnedFrom
      ? `This forecast is made on your device and learns how fast you forget (from ${plural(learnedFrom, 'memory check')}${q.better === true ? '; so far it is closer than the standard estimate' : ''}). It never changes when your checks are due.`
      : 'This forecast starts from a standard forgetting curve. After a few memory checks it adapts to you. It is made on your device and never changes when your checks are due.'));
}

function paceCard(ins) {
  const p = ins.pace;
  const a = ins.activity;
  return h('div.card.stack', h('h2.h3', 'Your pace'),
    p.finished >= 2
      ? md(`You finish about **${p.perWeek} lessons a week**. ${p.left !== null ? (p.weeks !== null ? `${plural(p.left, 'lesson')} left in ${ins.course.title}: about **${p.weeks} ${p.weeks === 1 ? 'week' : 'weeks'}**.` : '') : ''}`)
      : md('Finish two lessons in a month and Nova can estimate when you will finish the course.', 'small.muted'),
    md(`You learned on **${a.active14} of the last 14 days**.${a.bestWeekday !== null ? ` Your most active day is **${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][a.bestWeekday]}**.` : ''}`, 'small'));
}

function timeCard(ins) {
  const t = ins.timeOfDay;
  const rows = PARTS_OF_DAY.map((p) => t.rows.find((r) => r.id === p.id)).filter(Boolean);
  return h('div.card.stack', h('h2.h3', 'When you answer best'),
    rows.length
      ? h('div.stack', { style: { gap: '8px' } }, rows.map((r) => h('div.meter', { role: 'img', 'aria-label': `${r.label}: ${pct(r.accuracy)} right on the first try, ${r.total} answers` },
        h('div.meter-top', h('span', r.label.replace(/^./, (c) => c.toUpperCase())), h('b', pct(r.accuracy)), h('span.small.muted', `${r.total} answers`)),
        h('div.meter-track', h('i', { style: { width: `${Math.max(2, Math.round(r.accuracy * 100))}%` } })))))
      : h('p.small.muted', 'After about 20 answers in two parts of the day, Nova shows when you do best, so you can plan new lessons for then.'));
}

function helpCard(ins) {
  const i = ins.independence;
  let body;
  if (i.recent.n < 8) body = h('p.small.muted', 'Answer about 8 practice questions and Nova shows how much help you need over time.');
  else {
    body = h('div.stack', { style: { gap: '6px' } },
      h('div.row', h('b.big', pct(i.recent.share)), h('span.small.muted', 'of practice questions solved on your own in the last 2 weeks')),
      i.change === null ? h('p.small.muted', 'Keep going: after 2 more weeks Nova can compare.')
        : md(i.change >= 0.05 ? `Up from **${pct(i.before.share)}** before. You lean on help less and less.` : i.change <= -0.05 ? `Down from **${pct(i.before.share)}**. New topics are harder, so this is normal. Try before you ask for a hint.` : `About the same as before (**${pct(i.before.share)}**).`, 'small'));
  }
  return h('div.card.stack', h('h2.h3', 'Needing less help'), body);
}

function noteCard(ins) {
  const state = store.state;
  const box = h('div.card.stack.span-2.coach-card', h('div.row', h('span.notice-ic', { html: iconSvg('spark') }), h('h2.h3.grow', 'Your coach')));
  const cards = coachCards(ins, state, now(), { max: 4 });
  if (cards.length) box.append(h('ul.coach-list', cards.map((c) => h('li', h('b', c.title), h('p.small', c.text), c.action ? h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => runCoachAction(c.action.kind, ins, c.action) }, c.action.label) : null))));
  else box.append(h('p.small.muted', 'Nothing to change right now. Keep doing what you are doing.'));
  const out = h('div.coach-note', { 'aria-live': 'polite' });
  const show = (n) => out.replaceChildren(h('p', n.summary), n.tryNext ? h('p', h('b', 'Try next: '), n.tryNext) : null, h('p.tiny.muted', 'Written by Claude from your numbers only. No name, code or answers are sent.'));
  try {
    const saved = JSON.parse(localStorage.getItem(NOTE_KEY) || 'null');
    if (saved && saved.day === dayKey(now())) show(saved);
  } catch { /* storage blocked */ }
  if (aiActive(state)) {
    const btn = h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: async () => {
      btn.disabled = true; btn.textContent = 'Writing…';
      try {
        const n = await coachNote({ facts: coachFacts(ins), model: aiModel(state) });
        try { localStorage.setItem(NOTE_KEY, JSON.stringify({ day: dayKey(now()), summary: n.summary, tryNext: n.tryNext })); } catch { /* ignore */ }
        show(n);
      } catch (e) { out.replaceChildren(h('p.small', { role: 'alert' }, 'The coach could not write a note now. Your numbers are safe. Try again later.')); }
      btn.disabled = false; btn.textContent = 'Write my coach note again';
    } }, out.childNodes.length ? 'Write my coach note again' : 'Write my coach note');
    box.append(btn, out);
  } else {
    box.append(h('p.small.muted', 'Turn on the AI tutor in Settings to get a short written note about your week, made from your numbers only.'), out);
  }
  return box;
}

/** The "Your memory" section of the Me page. Returns null in a study. The time-of-day and help cards fill in once the event log is read. */
export function insightsSection() {
  const state = store.state;
  if (!coachOn(state)) return null;
  const ins = currentInsights();
  const slotTime = h('div.card.stack', h('h2.h3', 'When you answer best'), h('p.small.muted', 'Loading…'));
  const slotHelp = h('div.card.stack', h('h2.h3', 'Needing less help'), h('p.small.muted', 'Loading…'));
  const el = h('div.stack-l',
    h('div.section-title', h('h2', 'Your memory and coach')),
    h('div.insight-grid', memoryCard(ins), goalsCard(), paceCard(ins), slotTime, slotHelp, noteCard(ins)));
  // A slow or blocked event log must never leave a card on "Loading…": after 4 seconds show the empty state.
  const slow = new Promise((resolve) => setTimeout(() => resolve([]), 4000));
  Promise.race([readEvents(state.profile.id), slow]).then((evs) => {
    if (!el.isConnected) return;
    const full = currentInsights(evs);
    slotTime.replaceWith(timeCard(full));
    slotHelp.replaceWith(helpCard(full));
  }).catch(() => { slotTime.querySelector('p').textContent = 'Not available.'; slotHelp.querySelector('p').textContent = 'Not available.'; });
  return el;
}
