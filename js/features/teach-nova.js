// Growth feature: Teach Nova (learning by teaching, the protégé effect). See docs/GROWTH_BRIEF.md.
//
// On a finished lesson, a "Teach Nova" button in the lesson sheet opens Nova's chat in teach mode: the learner explains
// the lesson's idea, Nova plays a curious beginner who asks one short question at a time, and after 3 to 5 turns Nova
// gives a short, kind summary of what the explanation covered and what was missing (judged against the lesson's goals
// and concept). The chat and the server do the work (js/ui/tutor-chat.js, supabase/functions/tutor/index.ts, mode
// "teach"). Like the chat, it needs a signed-in learner with Nova available; otherwise the button explains why.
// Off in a study (the registry calls no hooks there).
import { register } from './registry.js';
import { h, md } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';

/** Only a finished lesson with something to explain can be taught. */
export const canTeach = (lesson, status) => status === 'done' && !!lesson && !!(lesson.concept || (lesson.goals && lesson.goals.length));

async function teach(lesson, course, close) {
  const chat = await import('../ui/tutor-chat.js');
  const { log } = await import('../app.js');
  const status = chat.novaStatus();
  if (status === 'study') return;
  if (status !== 'ok' || chat.teachNeedsNewServer()) {
    log('fx_teach_unavailable', { reason: status === 'ok' ? 'old_server' : status, lessonId: lesson.id });
    explain(status === 'ok' ? 'old_server' : status, close);
    return;
  }
  close();
  chat.startTeachNova(lesson, course);
}

async function explain(reason, closeLesson) {
  const { openSheet } = await import('../ui/common.js');
  const text = {
    signin: 'When you explain an idea to someone else, you understand it better. Here you teach Nova the idea of this lesson, and Nova asks questions like a curious beginner.\n\nTeaching Nova needs a free account, like the chat with Nova.',
    pro: 'When you explain an idea to someone else, you understand it better. Here you teach Nova the idea of this lesson, and Nova asks questions like a curious beginner.\n\nTeaching Nova is part of Pro, like the chat with Nova.',
    old_server: 'Teaching Nova needs the newest version of Nova, which is not switched on yet. Please try again later. The normal chat with Nova still works.',
  }[reason];
  if (!text) return;
  const { signInSheet } = reason === 'signin' ? await import('../ui/account-ui.js') : {};
  let sheet = null;
  const shut = () => sheet && sheet.close();
  const foot = [h('button.btn.btn--ghost', { type: 'button', onclick: shut }, 'Close')];
  if (reason === 'signin') {
    foot.push(
      h('button.btn.btn--ghost', { type: 'button', onclick: () => { shut(); signInSheet({ mode: 'in' }); } }, 'Sign in'),
      h('button.btn.btn--primary', { type: 'button', onclick: () => { shut(); signInSheet({ mode: 'up' }); } }, 'Create an account'));
  } else if (reason === 'pro') {
    foot.push(h('a.btn.btn--primary', { href: '#/pro', onclick: () => { shut(); closeLesson(); } }, 'See Pro'));
  }
  sheet = openSheet({ title: 'Teach Nova', body: h('div.stack', md(text)), foot });
}

register('lessonActions', ({ course, lesson, status, close }) => {
  if (!canTeach(lesson, status)) return null;
  return h('button.btn.btn--ghost.btn--sm.fx-teach-btn', {
    type: 'button',
    'aria-label': `Teach Nova: explain ${lesson.title} to Nova`,
    onclick: () => { teach(lesson, course, close); },
  }, h('span.fx-teach-icon', { html: iconSvg('users'), 'aria-hidden': 'true' }), 'Teach Nova');
});
