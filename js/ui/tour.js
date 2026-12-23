/**
 * A short guided tour for new learners: a spotlight moves over the main parts of the app with a sentence each.
 * It starts once, on the Learn screen after the welcome (state.tour is set when it is finished or skipped), and
 * can be started again from Help. Steps whose element is not on the screen (for example on a phone) are skipped.
 */
import { COURSES } from '../../content/index.js';
import { h } from '../lib/dom.js';
import { store, save } from '../store.js';
import { log, now } from '../app.js';
import { access } from '../billing.js';

function steps() {
  const free = access() === 'free';
  return [
    { sel: '.course-btn, .rm-planet', title: 'Choose what to learn', text: `Switch between the ${COURSES.length} courses here. Your progress in each course is kept.` },
    { sel: '.next .btn--primary, .next .btn', title: 'Start here', text: 'Your next lesson is always here. Lessons are short: about 5 minutes.' },
    { sel: '.map .unit, .rm-unit', title: 'Your course map', text: free ? 'Each circle is a lesson. The first unit of every course is free; later units are part of Pro.' : 'Each circle is a lesson. Finished lessons show how well you remember them.' },
    { sel: 'a.rail-link[href="#/review"], .gb [href="#/review"], .gb-dock [href="#/review"]', title: 'Memory checks', text: 'A day and a week after a lesson, a short check from memory makes the learning last. The number shows how many are ready.' },
    { sel: '.notice--daily', title: 'Daily challenge', text: 'One question a day from your lessons, with bonus XP. Missed questions go to your mistake notebook, so you can try them again.' },
    { sel: 'a.rail-link[href="#/league"], .gb [href="#/league"], .gb-dock [href="#/league"]', title: 'Weekly leagues', text: 'If you like a little competition, join a league with a nickname. Each week you climb by learning. It is optional.' },
    { sel: 'a.rail-link[href="#/code"], .gb [href="#/code"], .gb-dock [href="#/code"]', title: 'Playground', text: 'Try your own ideas in Python, JavaScript, TypeScript, React, SQL or HTML. Nothing you do here can break anything.' },
    { sel: '.tutor-fab', title: 'Nova, your tutor', text: free ? 'Stuck? With Pro, Nova answers your questions with hints, so you still do the thinking.' : 'Stuck? Ask Nova. Nova gives hints and questions, so you still do the thinking.' },
    { sel: 'a.rail-link[href="#/me"], .gb [href="#/me"], .gb-dock [href="#/me"]', title: 'Your progress', text: 'See your learning calendar, how well your ideas are kept, and your skill map.' },
    { sel: 'a.rail-link[href="#/help"], a.rail-link[href="#/settings"], .gb-menu', title: 'Help is here', text: 'Answers to common questions, and this tour again, are in Help. Have fun!' },
  ];
}

let active = null;

/** The first element for a selector that is on screen (a page can have the same link in a hidden bar). */
function shown(sel) {
  return [...document.querySelectorAll(sel)].find((el) => el.getClientRects().length) || null;
}

export function startTour({ force = false } = {}) {
  const state = store.state;
  if (!state || active) return;
  if (!force && state.tour) return;
  const list = steps().filter((s) => shown(s.sel));
  if (!list.length) return;
  let i = 0;
  const hole = h('div.tour-hole', { 'aria-hidden': 'true' });
  const title = h('h2.tour-title', { id: 'tour-title' });
  const text = h('p.tour-text');
  const count = h('span.tour-count');
  const back = h('button.btn.btn--quiet.btn--sm', { type: 'button' }, 'Back');
  const next = h('button.btn.btn--primary.btn--sm', { type: 'button' }, 'Next');
  const skip = h('button.btn.btn--quiet.btn--sm', { type: 'button' }, 'Skip tour');
  const bubble = h('div.tour-bubble', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tour-title' },
    title, text, h('div.tour-foot', count, h('span.grow'), skip, back, next));
  const layer = h('div.tour-layer', hole, bubble);
  document.body.append(layer);
  active = layer;
  const prevFocus = document.activeElement;

  function place() {
    const s = list[i];
    const el = shown(s.sel);
    if (!el) { finish(false); return; }
    // Instant, not smooth: the hole and the bubble are placed from where the element is right after scrolling.
    el.scrollIntoView({ block: el.offsetHeight > window.innerHeight * 0.6 ? 'start' : 'center', inline: 'nearest', behavior: 'instant' });
    const r = el.getBoundingClientRect();
    const pad = 6;
    Object.assign(hole.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
    title.textContent = s.title;
    text.textContent = s.text;
    count.textContent = `${i + 1} of ${list.length}`;
    back.style.display = i === 0 ? 'none' : '';
    next.textContent = i === list.length - 1 ? 'Done' : 'Next';
    // The bubble goes below the element when there is room, otherwise above; kept inside the window.
    const bw = Math.min(340, window.innerWidth - 24);
    bubble.style.width = `${bw}px`;
    const bh = bubble.offsetHeight || 160;
    let top = r.bottom + 14;
    if (top + bh > window.innerHeight - 12) top = Math.max(12, r.top - bh - 14);
    const left = Math.min(Math.max(12, r.left + r.width / 2 - bw / 2), window.innerWidth - bw - 12);
    Object.assign(bubble.style, { top: `${top}px`, left: `${left}px` });
    next.focus();
  }
  function finish(completed) {
    window.removeEventListener('resize', place);
    document.removeEventListener('keydown', onKey, true);
    layer.remove();
    active = null;
    if (store.state) { store.state.tour = now(); save(); }
    log('tour_finished', { completed, step: i + 1, of: list.length });
    if (prevFocus && prevFocus.focus) prevFocus.focus();
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); next.click(); }
    else if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); back.click(); }
    else if (e.key === 'Tab') {
      // Keep keyboard focus inside the tour bubble.
      const f = [...bubble.querySelectorAll('button')].filter((b) => b.style.display !== 'none');
      const k = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  }
  next.onclick = () => { if (i < list.length - 1) { i++; place(); } else finish(true); };
  back.onclick = () => { if (i > 0) { i--; place(); } };
  skip.onclick = () => finish(false);
  window.addEventListener('resize', place);
  document.addEventListener('keydown', onKey, true);
  log('tour_started', { forced: force, steps: list.length });
  requestAnimationFrame(place);
}
