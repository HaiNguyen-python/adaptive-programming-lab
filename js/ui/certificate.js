/**
 * Certificates in the HaiEduTech design (js/ui/cert-art.js). Every learner who finishes a course gets one to print or
 * save as PDF. Signed in (with Pro, which is free for now), it is also issued online: it gets a certificate ID, a QR code
 * and a link that anyone can open to check it (#/verify/CODE). The server keeps only the name on the certificate, the
 * course, the lesson count and the date.
 */
import { h, md } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { APP, RESEARCH_DB } from '../config.js';
import { api, account } from '../account.js';
import { access } from '../billing.js';
import { log } from '../app.js';
import { toast } from './common.js';
import { signInSheet } from './account-ui.js';
import { proSheet } from './pro.js';
import { certificateArt, savedCertificate, saveCertificate } from './cert-art.js';

export const verifyUrl = (code) => `${location.origin}${location.pathname}#/verify/${code}`;

/** The "Share" part of the certificate sheet. onIssued() is called when the certificate was issued online. */
export function sharePanel(state, course, { onIssued = null } = {}) {
  const box = h('div.cert-share.stack');
  if (state.study) return null;
  const paint = () => {
    box.replaceChildren();
    const me = account();
    const saved = me ? savedCertificate(course.id, me.userId) : null;
    if (saved) { showLink(saved.code, saved.name); return; }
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
        const who = name.value.trim();
        const code = await api('rpc/codelab_issue_certificate', { method: 'POST', body: { p_course: course.id, p_title: `${course.title} foundations`, p_name: who, p_lessons: course.lessons.length } });
        log('certificate_shared', { course: course.id });
        const me = account();
        saveCertificate(course.id, { code, name: who, issued: Date.now(), userId: me ? me.userId : null });
        if (onIssued) onIssued();
        showLink(code, who);
      } catch (e) { toast(e.message === 'pro' ? 'Sharing certificates is part of Pro.' : e.message, 'x'); btn.disabled = false; }
    } }, 'Issue my certificate');
    box.append(md('**Get your verified certificate.** It gets a certificate ID and a QR code, and a link anyone can open to check it, ready for your CV or LinkedIn.', 'small'),
      h('label.small', h('b', 'Your full name on the certificate')), name, md('Anyone with the link sees this name, the course, the number of lessons and the date.', 'tiny.muted'), h('div', btn));
  };
  function showLink(code, who) {
    const url = verifyUrl(code);
    const field = h('input.input', { type: 'text', readonly: true, value: url, 'aria-label': 'Certificate link', onfocus: (e) => e.target.select() });
    const li = new URL('https://www.linkedin.com/profile/add');
    li.searchParams.set('startTask', 'CERTIFICATION_NAME');
    li.searchParams.set('name', `${course.title} foundations`);
    li.searchParams.set('organizationName', 'HaiEduTech');
    li.searchParams.set('certUrl', url);
    li.searchParams.set('certId', code);
    box.replaceChildren(h('b.small', `Verified certificate for ${who} · ID ${code}`), field,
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
  status.replaceWith(h('div.verified', { html: iconSvg('check') }, h('span', 'Verified certificate issued by HaiEduTech')));
  wrap.append(h('div.hcert-wrap', certificateArt({ name: c.name, course: c.course, lessons: c.lessons, issued: c.issued, code, verifyUrl: verifyUrl(code) })),
    h('p.small', h('a', { href: './' }, `Learn to code with ${APP.name}`)));
}
