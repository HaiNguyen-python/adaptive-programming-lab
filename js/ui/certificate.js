/**
 * Shareable certificates: a Pro learner who finished a course gets a link that anyone can open to check it
 * (#/verify/CODE). The server keeps only the name on the certificate, the course, the lesson count and the date.
 */
import { h, md, formatDate } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { APP, RESEARCH_DB } from '../config.js';
import { api, account } from '../account.js';
import { access } from '../billing.js';
import { log } from '../app.js';
import { toast } from './common.js';
import { signInSheet } from './account-ui.js';
import { proSheet } from './pro.js';

export const verifyUrl = (code) => `${location.origin}${location.pathname}#/verify/${code}`;

/** The "Share" part of the certificate sheet. */
export function sharePanel(state, course) {
  const box = h('div.cert-share.stack');
  if (state.study) return null;
  const paint = () => {
    box.replaceChildren();
    if (access(state) === 'free') {
      box.append(md('**Share it with a link.** With Pro you get a link anyone can open to check your certificate, ready for your CV or LinkedIn.', 'small'),
        h('div', h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => proSheet() }, 'See Pro')));
      return;
    }
    if (!account()) {
      box.append(md('**Share it with a link.** Sign in so the certificate can be checked online.', 'small'),
        h('div', h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => signInSheet({ mode: 'in', reason: 'Sign in to share your certificate.', onDone: paint }) }, 'Sign in')));
      return;
    }
    const name = h('input.input', { type: 'text', maxlength: '60', value: state.profile.name, 'aria-label': 'Name on the certificate' });
    const btn = h('button.btn.btn--primary.btn--sm', { type: 'button', html: iconSvg('award'), onclick: async () => {
      if (!name.value.trim()) { name.focus(); return; }
      btn.disabled = true;
      try {
        const code = await api('rpc/codelab_issue_certificate', { method: 'POST', body: { p_course: course.id, p_title: `${course.title} foundations`, p_name: name.value.trim(), p_lessons: course.lessons.length } });
        log('certificate_shared', { course: course.id });
        showLink(code, name.value.trim());
      } catch (e) { toast(e.message === 'pro' ? 'Sharing certificates is part of Pro.' : e.message, 'x'); btn.disabled = false; }
    } }, 'Create a share link');
    box.append(h('label.small', h('b', 'Name on the shared certificate')), name, md('Anyone with the link sees this name, the course, the number of lessons and the date.', 'tiny.muted'), h('div', btn));
  };
  function showLink(code, who) {
    const url = verifyUrl(code);
    const field = h('input.input', { type: 'text', readonly: true, value: url, 'aria-label': 'Certificate link', onfocus: (e) => e.target.select() });
    const li = new URL('https://www.linkedin.com/profile/add');
    li.searchParams.set('startTask', 'CERTIFICATION_NAME');
    li.searchParams.set('name', `${course.title} foundations`);
    li.searchParams.set('organizationName', APP.name);
    li.searchParams.set('certUrl', url);
    li.searchParams.set('certId', code);
    box.replaceChildren(h('b.small', `Certificate for ${who}`), field,
      h('div.row',
        h('button.btn.btn--primary.btn--sm', { type: 'button', html: iconSvg('check'), onclick: async () => {
          try { await navigator.clipboard.writeText(url); toast('Link copied.', 'check'); } catch { field.select(); }
        } }, 'Copy link'),
        h('a.btn.btn--ghost.btn--sm', { href: li.toString(), target: '_blank', rel: 'noopener' }, 'Add to LinkedIn'),
        h('a.btn.btn--quiet.btn--sm', { href: url, target: '_blank', rel: 'noopener' }, 'Open')));
  }
  paint();
  return box;
}

/** The public check page: #/verify/CODE. Works without an account. */
export async function verifyPage(root) {
  const code = (location.hash.split('/')[2] || '').replace(/[^0-9A-Za-z]/g, '').slice(0, 20);
  const wrap = h('div.page.stack-l.verify-page');
  root.replaceChildren(wrap);
  wrap.append(h('h1', 'Check a certificate'));
  if (!code) { wrap.append(md('This link has no certificate code.')); return; }
  const status = h('p.muted', 'Checking…');
  wrap.append(status);
  let c = null;
  try {
    const res = await fetch(`${RESEARCH_DB.url}/rest/v1/rpc/codelab_verify_certificate`, {
      method: 'POST',
      headers: { apikey: RESEARCH_DB.key, Authorization: `Bearer ${RESEARCH_DB.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_code: code }),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    c = await res.json();
    if (Array.isArray(c)) c = c[0] || null;
  } catch (e) {
    status.replaceWith(h('div.callout.callout--warn', `The certificate could not be checked just now (${e.message}). Try again later.`));
    return;
  }
  if (!c) { status.replaceWith(h('div.callout.callout--warn', h('b', 'No certificate with this code. '), 'Check that the link is complete.')); return; }
  status.replaceWith(h('div.card.cert.cert--verified',
    h('div.verified', { html: iconSvg('check') }, h('span', 'Verified certificate')),
    h('div.small', APP.name),
    h('h2', 'Certificate of completion'),
    h('p', 'This certifies that'),
    h('div.name', c.name),
    h('p', `has completed all ${c.lessons} lessons of`),
    h('h2', c.course),
    h('p.small', `${Number.isNaN(Date.parse(c.issued)) ? '' : `Issued ${formatDate(Date.parse(c.issued))} · `}Code ${code}`)),
  h('p.small', h('a', { href: './' }, `Learn to code with ${APP.name}`)));
}
