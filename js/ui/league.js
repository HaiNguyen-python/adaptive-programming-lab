/** The League screen: this week's group, the learner's rank, and joining or leaving (opt-in, nickname only). */
import { h, md } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { leagueEmblem } from '../lib/league-art.js';
import { store, save } from '../store.js';
import { now, log } from '../app.js';
import { account, onAccountChange } from '../account.js';
import { LEAGUES, zones, syncLeague, joinLeague, leaveLeague, weeklyXp, leagueAvailable } from '../leagues.js';
import { signInSheet } from './account-ui.js';
import { confirmSheet, toast } from './common.js';
import { NOVA_COLORS } from '../lib/art.js';
import { checkBadges } from '../engine/rewards.js';
import * as catalog from '../catalog.js';

const NAME_RE = /^[\p{L}\p{N} _.-]{2,20}$/u;
let offAccount = null;

function shield(lg, size = 56, opts = {}) {
  const t = LEAGUES[lg] ? lg : 0;
  return h('div.league-emblem-box', { style: { '--lg': LEAGUES[t].color, width: `${size}px`, height: `${size}px` }, html: leagueEmblem(t, { size, ...opts }) });
}

/** The six leagues in order; with `current` set, higher tiers are locked and the current one is marked. */
function ladder(current = null) {
  return h('ol.league-ladder', { 'aria-label': 'League ladder' }, LEAGUES.map((L, i) => h(`li.league-step${i === current ? '.is-current' : ''}${current !== null && i > current ? '.is-locked' : ''}`,
    { style: { '--lg': L.color }, ...(i === current ? { 'aria-current': 'step' } : {}) },
    h('div.league-emblem-box', { html: leagueEmblem(i, { size: 34, locked: current !== null && i > current, glow: i === current, decorative: true }) }),
    h('span.tiny', L.name))));
}

function endsText(iso) {
  const ms = Date.parse(iso) - now();
  if (!(ms > 0)) return 'Ends soon';
  const d = Math.floor(ms / 86400000);
  const hrs = Math.floor((ms % 86400000) / 3600000);
  return d >= 1 ? `Ends in ${d} ${d === 1 ? 'day' : 'days'}` : `Ends in ${Math.max(1, hrs)} ${hrs === 1 ? 'hour' : 'hours'}`;
}

function lastResult(last) {
  if (!last || last.seen) return null;
  const from = LEAGUES[last.from] ? LEAGUES[last.from].name : '';
  let title;
  let text;
  if (last.away) { title = `Down to ${LEAGUES[Math.max(0, last.from - 1)].name}`; text = 'You were away for a while, so you start one league lower. Earn XP this week to climb again.'; }
  else if (last.change > 0) { title = `Promoted to ${LEAGUES[last.from + 1].name}!`; text = `You finished #${last.rank} of ${last.of} in ${from} with ${last.xp} XP.`; }
  else if (last.change < 0) { title = `Back to ${LEAGUES[last.from - 1].name}`; text = `You finished #${last.rank} of ${last.of} in ${from}. A few short sessions this week will move you up again.`; }
  else { title = `You stayed in ${from}`; text = `You finished #${last.rank} of ${last.of} with ${last.xp} XP. Reach the top ${7} to move up.`; }
  const up = !last.away && last.change > 0;
  const to = last.away ? Math.max(0, last.from - 1) : Math.max(0, Math.min(LEAGUES.length - 1, last.from + (last.change || 0)));
  return h(`div.callout.league-last${up ? '.is-up' : ''}`, { style: { '--lg': LEAGUES[to].color } },
    h('div.league-last-emblem', { html: leagueEmblem(to, { size: 56, decorative: true, glow: up }) }),
    h('div.stack-s', h('b', title), md(text, 'small')));
}

function joinCard(root, state) {
  const nick = h('input.input', { type: 'text', maxlength: '20', autocomplete: 'off', placeholder: 'A nickname, for example CodeFox', 'aria-label': 'Nickname' });
  const agree = h('input', { type: 'checkbox', id: 'league-agree' });
  const msg = h('div.small', { role: 'status' });
  const btn = h('button.btn.btn--primary', { type: 'button', onclick: async () => {
    const name = nick.value.trim();
    if (!NAME_RE.test(name)) { msg.textContent = 'Use 2 to 20 letters, digits, spaces, _ . or -.'; nick.focus(); return; }
    if (!agree.checked) { msg.textContent = 'Tick the box to show your nickname to others.'; return; }
    btn.disabled = true;
    try {
      await joinLeague(state, name, (NOVA_COLORS[state.profile.color] || NOVA_COLORS.ember).edge);
      save();
      toast('You joined the league. Good luck this week!', 'trophy');
      leaguePage(root);
    } catch (e) { msg.textContent = /another nickname/.test(e.message) ? 'Please choose another nickname.' : e.message; btn.disabled = false; }
  } }, 'Join the league');
  return h('div.card.stack',
    h('div.row', shield(0), h('div.grow', h('h2.h3', 'Weekly leagues'), md('Earn XP from lessons, memory checks and the daily challenge. Each week you are ranked with up to 30 learners. The **top 7 move up** a league, from Bronze to Diamond. Every Monday a new week starts, so anyone can win.', 'small'))),
    ladder(),
    h('label.small', { for: 'league-nick' }, h('b', 'Your nickname')),
    Object.assign(nick, { id: 'league-nick' }),
    md('Others see only this nickname, your colour and your XP this week. **Do not use your real full name.** You can leave at any time; leaving deletes your league data.', 'small.muted'),
    h('label.row.small', agree, h('span', 'Show my nickname and weekly XP to other learners in my league')),
    msg, h('div', btn));
}

export async function leaguePage(root) {
  const state = store.state;
  const wrap = h('div.page.stack-l.league-page');
  root.replaceChildren(wrap);
  const head = h('div.page-head', h('h1', 'League'));
  wrap.append(head);
  if (!leagueAvailable(state)) {
    wrap.append(h('div.card', md('Leagues are switched off while you take part in a research study, so rankings cannot change how people learn in the study.')));
    return;
  }
  if (!account()) {
    wrap.append(h('div.card.stack', h('div.row', shield(2), h('div.grow', h('h2.h3', 'Climb the weekly leagues'),
      md('Compete with learners at your level, one week at a time. Leagues need a free account, so your rank follows you on every device.', 'small'))),
    h('div', h('button.btn.btn--primary', { type: 'button', onclick: () => signInSheet({ mode: 'in', reason: 'Sign in to join the league.' }) }, 'Sign in or create an account'))));
    if (offAccount) offAccount();
    offAccount = onAccountChange(() => { offAccount(); offAccount = null; if (wrap.isConnected) leaguePage(root); });
    return;
  }
  if (!state.league || !state.league.on) { wrap.append(joinCard(root, state)); return; }

  const loading = h('p.muted', 'Loading this week\'s league…');
  wrap.append(loading);
  let b;
  try { b = await syncLeague(state, now(), { force: true }); } catch (e) {
    loading.replaceWith(h('div.callout.callout--warn', `Could not load the league: ${e.message}`));
    return;
  }
  if (!b) {
    // Joined on another device, then left there: offer to join again.
    state.league = { on: false };
    save();
    loading.replaceWith(joinCard(root, state));
    return;
  }
  loading.remove();
  if (b.last && b.last.change > 0 && !state.league.promoted) { state.league.promoted = true; const fresh = checkBadges(state, now(), catalog.courses()); save(); if (fresh.length) toast(`New badge: ${fresh[0].name}`, 'trophy'); }
  const L = LEAGUES[b.league] || LEAGUES[0];
  const rows = b.rows || [];
  const meIdx = rows.findIndex((r) => r.me);
  const z = zones(rows.length, b.league);
  log('league_viewed', { league: b.league, rank: meIdx + 1, of: rows.length });

  wrap.append(h('div.card.league-hero', { style: { '--lg': L.color } },
    shield(b.league, 72),
    h('div.grow', h('h2', `${L.name} league`), h('div.small.muted', `${endsText(b.ends)}. Top ${z.up || 0} move up${z.downFrom < Infinity ? `, bottom ${rows.length - z.downFrom} move down` : ''}.`)),
    h('div.league-me', h('b', meIdx >= 0 ? `#${meIdx + 1}` : '–'), h('span.tiny.muted', `${weeklyXp(state, now())} XP`))));
  wrap.append(h('div.card', ladder(b.league)));
  const lr = lastResult(b.last);
  if (lr) wrap.append(lr);

  const list = h('ol.league-list', { 'aria-label': `${L.name} league ranking` });
  rows.forEach((r, i) => {
    if (i === z.up && z.up > 0 && z.up < rows.length) list.append(h('li.league-line.is-up', { 'aria-hidden': 'true' }, h('span', 'Promotion zone ↑')));
    if (i === z.downFrom) list.append(h('li.league-line.is-down', { 'aria-hidden': 'true' }, h('span', 'Demotion zone ↓')));
    list.append(h(`li.league-row${r.me ? '.is-me' : ''}${i < z.up ? '.is-up' : ''}${i >= z.downFrom ? '.is-down' : ''}`,
      h('span.league-rank', String(i + 1)),
      h('span.league-dot', { style: { background: /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : '#888' }, 'aria-hidden': 'true' }, (r.name || '?').slice(0, 1).toUpperCase()),
      h('span.league-name', r.name, r.me ? h('span.tag', 'You') : null),
      r.daily ? h('span.league-daily', { title: 'Solved the daily challenge', html: iconSvg('flame') }) : h('span.league-daily'),
      h('span.league-xp', `${r.xp} XP`)));
  });
  wrap.append(h('div.card', rows.length > 1 ? null : md('You are the first in your group this week. Others join as they start learning.', 'small.muted'), list));

  wrap.append(h('div.row.small.muted', md(`Playing as **${b.nickname}**. XP from this device is sent when you open this page or finish a session.`, 'grow'),
    h('button.btn.btn--quiet.btn--sm', { type: 'button', onclick: async () => {
      const ok = await confirmSheet({ title: 'Leave the league?', text: 'Your nickname and league results are deleted. You can join again later, starting in Bronze.', yes: 'Leave', no: 'Stay' });
      if (!ok) return;
      try { await leaveLeague(state); save(); toast('You left the league.', 'check'); leaguePage(root); } catch (e) { toast(e.message, 'x'); }
    } }, 'Leave the league')));
}
