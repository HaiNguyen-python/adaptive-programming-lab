/**
 * Celebration moments: a short full-screen overlay with Nova, a big emblem and one warm line.
 * One tap on Continue (or Escape, or a tap outside) closes it. Sound only if sound is on, nothing moves when the
 * learner (or the device) wants less motion. Which moments are real milestones is decided in js/engine/milestones.js.
 */
import { h } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { novaSvg, medalSvg, svgEl } from '../lib/art.js';
import { play, confetti, motionAllowed } from '../lib/effects.js';
import { store } from '../store.js';
import { now } from '../app.js';
import * as catalog from '../catalog.js';
import { milestoneText } from '../engine/milestones.js';
import { equippedOutfit, outfitById } from '../engine/outfits.js';

const FOCUSABLE = 'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/** The outfit the current learner has put on Nova (null in a study, or when none is chosen). */
export const wornOutfit = () => (store.state ? equippedOutfit(store.state, now(), catalog.courses()) : null);

/** Nova for the current learner: their colour and the outfit they chose. */
export const myNovaSvg = (mood, cls = 'nova') => novaSvg(mood, store.state ? store.state.profile.color : 'ember', cls, wornOutfit());

const MOOD = { level: 'cheer', streak: 'wow', course: 'proud', badge: 'cheer' };

/** The large emblem for a milestone, as SVG text. */
export function emblemSvg(m) {
  if (m.kind === 'badge') return medalSvg(m.icon);
  if (m.kind === 'course') {
    return '<svg class="cel-emblem-svg" viewBox="0 0 96 96" aria-hidden="true"><path d="M48 4l38 22v44L48 92 10 70V26z" fill="#f2b01e"/><path d="M48 12l31 18v36L48 84 17 66V30z" fill="none" stroke="#fff3d6" stroke-width="2" stroke-opacity=".7"/>'
      + `<svg x="26" y="26" width="44" height="44" viewBox="0 0 24 24" style="color:#26303f">${iconSvg('trophy').replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg></svg>`;
  }
  const num = m.kind === 'level' ? m.level : m.days;
  const size = String(num).length > 2 ? 30 : 40;
  const fill = m.kind === 'level' ? '#3ddc97' : '#ef7d17';
  const ink = m.kind === 'level' ? '#04140c' : '#fff';
  const shape = m.kind === 'level'
    ? `<path d="M48 4l38 22v44L48 92 10 70V26z" fill="${fill}"/><path d="M48 12l31 18v36L48 84 17 66V30z" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>`
    : `<path transform="translate(-4 -2) scale(4.15)" d="M12.4 2.2c.5 3.3 5.4 5.6 5.4 11.2a5.8 5.8 0 0 1-11.6 0c0-2.3 1-4 2.3-5.3.2 1.7.9 2.8 1.9 3.2.2-3.5-.3-6.5 2-9.1z" fill="${fill}"/>`;
  const ty = m.kind === 'level' ? 61 : 70;
  return `<svg class="cel-emblem-svg" viewBox="0 0 96 96" aria-hidden="true">${shape}<text x="48" y="${ty}" text-anchor="middle" font-size="${size}" font-weight="800" fill="${ink}" font-family="var(--font-ui), sans-serif">${num}</text></svg>`;
}

/**
 * Show the celebration for up to two milestones in ONE overlay (one tap). Returns { close, el }.
 * opts.outfits: ids of outfits that were just unlocked, mentioned in a small line.
 * opts.onClose runs once when it closes.
 */
export function celebrate(list, opts = {}) {
  const layer = document.getElementById('layer');
  const items = (list || []).slice(0, 2);
  if (!layer || !items.length) return { close() {}, el: null };
  const [m, second] = items;
  const previous = document.activeElement;
  const still = !motionAllowed();
  const t = milestoneText(m);
  const color = store.state ? store.state.profile.color : 'ember';
  const mood = MOOD[m.kind] || 'cheer';

  const btn = h('button.btn.btn--primary.btn--lg', { type: 'button' }, 'Continue');
  const outfitNames = (opts.outfits || []).map((id) => (outfitById(id) || {}).name).filter(Boolean);
  const card = h('div.cel-card',
    h('div.cel-stage',
      h('div.cel-rays', { 'aria-hidden': 'true' }),
      h('div.cel-nova', { html: novaSvg(mood, color, 'nova', wornOutfit()) }),
      h('div.cel-emblem', { html: emblemSvg(m) })),
    h('div.cel-kicker', t.kicker),
    h('h2.cel-title', { id: 'cel-title' }, t.line),
    second ? h('div.cel-second', h('span.cel-mini', { html: emblemSvg(second) }), h('span', h('b', milestoneText(second).kicker), ` ${milestoneText(second).line}`)) : null,
    outfitNames.length ? h('div.cel-outfit', `Nova can wear something new: ${outfitNames.join(', ')}. Find it on the Me page.`) : null,
    btn);
  const el = h(`div.celebrate${still ? '.is-still' : ''}`, { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'cel-title', 'data-kind': m.kind }, card);

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    el.remove();
    document.removeEventListener('keydown', onKey, true);
    if (previous && previous.isConnected && previous.focus) previous.focus({ preventScroll: true });
    if (opts.onClose) opts.onClose();
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key === 'Tab') { e.preventDefault(); btn.focus(); return; }
    // The lesson player listens for Enter on the whole page: keep it from also acting behind this overlay.
    if (e.key === 'Enter') e.stopPropagation();
  }
  btn.addEventListener('click', close);
  el.addEventListener('mousedown', (e) => { if (e.target === el) close(); });
  document.addEventListener('keydown', onKey, true);
  layer.append(el);
  btn.focus({ preventScroll: true });
  play('done');
  try { confetti(2000); } catch { /* confetti is optional */ }
  return { close, el };
}
