/** Homework on the Learn page: one row per open homework (at most two), and new words from the teacher. Off in a study. */
import { h } from '../lib/dom.js';
import { register } from './registry.js';
import { account } from '../account.js';
import { now, log } from '../app.js';
import { cachedHomework, loadHomework } from '../homework.js';
import { dueText, homeworkStatus, sortForStudent } from '../engine/homework-core.js';

function row({ title, text, action }) {
  return h('div.notice.notice--homework', h('span.notice-ic', h('img', { src: 'assets/img/ui/school.webp', alt: '', width: 30, height: 30 })),
    h('div.grow', h('h2.notice-title', title), h('p', text)),
    h('button.btn.btn--sm', { type: 'button', onclick: () => { log('fx_homework_opened', {}); location.hash = '#/class'; } }, action));
}
function rows(state) {
  const list = cachedHomework();
  const open = sortForStudent(list, state, now()).filter((x) => !x.st.complete && x.st.total).slice(0, 2)
    .map(({ hw, st }) => row({ title: hw.title, text: `Homework for ${hw.className}. ${dueText(hw.due_at, now())}. ${st.done} of ${st.total} done.`, action: 'Open' }));
  const said = list.find((hw) => hw.feedback && !hw.feedback.seen_at && (hw.feedback.comment || hw.feedback.stars));
  if (said) open.push(row({ title: 'Your teacher wrote to you', text: `About "${said.title}".`, action: 'Read' }));
  return open;
}
register('notices', ({ state }) => {
  if (!account()) return null;
  const wrap = h('div', { style: { display: 'contents' } });
  const fill = () => wrap.replaceChildren(...rows(state));
  fill();
  loadHomework().then(() => { if (wrap.isConnected) fill(); }).catch(() => {});
  return wrap;
});
/** Open homework plus unread feedback (badge on the Classroom button). */
export function homeworkBadge(state) {
  if (!account() || !state || state.study) return 0;
  return cachedHomework().filter((hw) => hw.items.length && (!homeworkStatus(hw, state, now()).complete || (hw.feedback && !hw.feedback.seen_at))).length;
}
