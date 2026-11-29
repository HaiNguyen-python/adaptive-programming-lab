/** Account screens: the Settings card and the sign-in / create-account sheet. */
import { h, md } from '../lib/dom.js';
import { account, signIn, signUp, signOut, reconcile, pushProgress, deleteCloudCopy, onAccountChange, PROVIDERS, enabledProviders, signInWithProvider } from '../account.js';
import { openSheet, confirmSheet, toast } from './common.js';
import { access, subscription, subIsLive, openPortal, deleteAccountOnServer, onAccessChange } from '../billing.js';
import { PLANS, PRO_ENABLED } from '../config.js';
import { emitChange, log } from '../app.js';

// The providers' own marks, as their sign-in button guidelines ask for.
const SOCIAL_MARKS = {
  google: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8.1z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9l3.7-2.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.6l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>',
  apple: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M16.4 12.6c0-2.5 2-3.7 2.1-3.8a4.6 4.6 0 0 0-3.6-2c-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.8a4.9 4.9 0 0 0-4.1 2.5c-1.8 3.1-.5 7.6 1.3 10.1.8 1.2 1.8 2.6 3.1 2.5 1.3 0 1.7-.8 3.2-.8s1.9.8 3.2.8c1.4 0 2.2-1.2 3-2.5a10 10 0 0 0 1.4-2.8 4.3 4.3 0 0 1-2.5-4.1zM14 5.2c.7-.8 1.1-2 1-3.2-1 .1-2.2.7-3 1.5-.6.7-1.2 1.9-1 3.1 1.1.1 2.3-.6 3-1.4z"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4h-3V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"/><path fill="#fff" d="M16.7 15.5l.5-3.5h-3.4V9.8c0-1 .5-1.9 2-1.9h1.5v-3s-1.4-.2-2.7-.2c-2.7 0-4.5 1.6-4.5 4.7V12h-3v3.5h3v8.4a12 12 0 0 0 3.7 0v-8.4h2.9z"/></svg>',
};

/**
 * The sign-in sheet. `mode` 'in' or 'up'. After signing in, progress is reconciled with the cloud copy and
 * `onDone(result)` runs ('cloud', 'local' or 'new').
 */
export function signInSheet({ mode = 'in', onDone, reason } = {}) {
  // Remember why the sheet opened, so a sign-in through Google, Apple or Facebook (which leaves the page) can
  // bring the learner back to the right place.
  if (reason) { try { sessionStorage.setItem('hcl.afterSignIn', location.hash || '#/learn'); } catch { /* ignore */ } }
  let kind = mode;
  const email = h('input.input', { type: 'email', autocomplete: 'email', placeholder: 'Email', 'aria-label': 'Email' });
  const pass = h('input.input', { type: 'password', autocomplete: kind === 'up' ? 'new-password' : 'current-password', placeholder: 'Password (at least 8 characters)', 'aria-label': 'Password' });
  const note = h('p.small', { role: 'status' });
  const title = h('h3');
  const main = h('button.btn.btn--primary', { type: 'button', style: { flex: '1' } });
  const swap = h('button.btn.btn--ghost', { type: 'button' });
  const paint = () => {
    title.textContent = kind === 'up' ? 'Create your account' : 'Sign in';
    main.textContent = kind === 'up' ? 'Create account' : 'Sign in';
    swap.textContent = kind === 'up' ? 'I have an account' : 'Create an account';
    pass.autocomplete = kind === 'up' ? 'new-password' : 'current-password';
  };
  paint();
  swap.onclick = () => { kind = kind === 'up' ? 'in' : 'up'; note.textContent = ''; paint(); };
  const go = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.value.trim())) { note.textContent = 'Enter a valid email address.'; return; }
    if (pass.value.length < 8) { note.textContent = 'The password needs at least 8 characters.'; return; }
    main.disabled = true;
    note.textContent = kind === 'up' ? 'Creating your account…' : 'Signing in…';
    try {
      if (kind === 'up') {
        const r = await signUp(email.value.trim(), pass.value);
        if (r.needsConfirm) {
          note.textContent = '';
          body.replaceChildren(md(`We sent an email to **${email.value.trim()}**. Click the link in it to confirm your account, then come back and sign in.`));
          const foot = sheet.el.querySelector('.sheet-foot');
          if (foot) foot.replaceChildren(h('button.btn.btn--primary', { type: 'button', onclick: () => sheet.close() }, 'OK'));
          return;
        }
      } else {
        await signIn(email.value.trim(), pass.value);
      }
      const result = await reconcile();
      log('account_signed_in', { result });
      sheet.close();
      emitChange();
      toast(result === 'cloud' ? 'Signed in. Your saved progress is back.' : 'Signed in. Your progress is saved in the cloud.', 'check');
      if (onDone) onDone(result);
    } catch (e) {
      note.textContent = e.message;
    } finally {
      main.disabled = false;
    }
  };
  main.onclick = go;
  pass.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  // Google, Apple and Facebook buttons appear only for providers switched on in Supabase.
  const social = h('div.stack.social-signin');
  enabledProviders().then((on) => {
    const list = PROVIDERS.filter((p) => on.includes(p.id));
    if (!list.length) return;
    social.replaceChildren(
      ...list.map((p) => h(`button.btn.btn-social.btn-social--${p.id}`, {
        type: 'button',
        onclick: async (e) => {
          e.currentTarget.disabled = true;
          note.textContent = 'Opening the sign-in page…';
          try { await signInWithProvider(p.id); } catch (err) { note.textContent = err.message; e.currentTarget.disabled = false; }
        },
      }, h('span.social-mark', { html: SOCIAL_MARKS[p.id], 'aria-hidden': 'true' }), p.label)),
      h('div.or-line', h('span', 'or use your email')));
  });
  const body = h('div.stack.account-form',
    md(reason || 'With an account your progress is saved in the cloud, so you can continue on any device.', 'small.muted'),
    social, email, pass, note,
    md('Your email is used only to sign in. Your progress is visible only to you.', 'tiny.muted'));
  const sheet = openSheet({ title: 'Your account', body: h('div.stack', title, body), foot: [swap, main] });
  title.className = 'account-mode';
  setTimeout(() => email.focus(), 50);
  return sheet;
}

/** Pro status, with a way to manage the subscription (Paddle's portal) or to get Pro. */
function subscriptionRow() {
  const lvl = access();
  if (lvl === 'study' || lvl === 'open') return null;
  const sub = subscription();
  const date = (d) => new Date(d).toLocaleDateString([], { dateStyle: 'medium' });
  if (lvl === 'pro' && sub) {
    const text = sub.status === 'trialing' && sub.trial_end ? `Free trial until ${date(sub.trial_end)}.`
      : sub.cancel_at ? `Cancelled. Pro stays open until ${date(sub.cancel_at)}.`
        : sub.status === 'past_due' ? 'The last payment did not go through. Update your card to keep Pro.'
          : sub.current_period_end ? `${sub.plan === 'year' ? 'Yearly' : 'Monthly'} plan. Renews on ${date(sub.current_period_end)}.` : 'Pro is active.';
    return h('div.set-row', h('div.grow', h('b', h('span.pro-badge.pro-badge--sm', 'PRO'), ' Your subscription'), h('span', text)),
      h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: async (e) => {
        e.currentTarget.disabled = true;
        try { await openPortal(); } catch (err) { toast(err.message, 'x'); }
        e.currentTarget.disabled = false;
      } }, 'Manage subscription'));
  }
  return h('div.set-row', h('div.grow', h('b', 'Pro'), h('span', `Every unit of every course and Nova, your tutor. ${PLANS.trialDays}-day free trial.`)),
    h('a.btn.btn--primary.btn--sm', { href: '#/pro' }, 'See Pro'));
}

/** The Account card at the top of Settings. */
export function accountCard() {
  const box = h('section.set-group.account-card', { 'aria-label': 'Account' });
  const paint = () => {
    const a = account();
    if (!a) {
      box.replaceChildren(h('h2', 'Account'),
        h('div.set-row', h('div.grow', h('b', 'Save your progress in the cloud'), h('span', `Continue on any device.${PRO_ENABLED ? ' You also need an account for Pro.' : ''} The app works without one.`)),
          h('div.row-wrap',
            h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => signInSheet({ mode: 'in' }) }, 'Sign in'),
            h('button.btn.btn--primary.btn--sm', { type: 'button', onclick: () => signInSheet({ mode: 'up' }) }, 'Create account'))));
      return;
    }
    const when = a.lastPush ? new Date(a.lastPush).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'not yet';
    box.replaceChildren(h('h2', 'Account'),
      h('div.set-row', h('div.grow', h('b', a.email), h('span', `Progress saved in the cloud: ${when}.`)),
        h('div.row-wrap',
          h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: async () => { try { await pushProgress(); toast('Saved.', 'check'); } catch (e) { toast(e.message, 'x'); } } }, 'Save now'),
          h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: async () => { await signOut(); toast('Signed out. Your progress stays on this device.', 'check'); emitChange(); } }, 'Sign out'))),
      subscriptionRow(),
      h('div.set-row', h('div.grow', h('b', 'Classroom'), h('span', 'Teach a class and follow your students, or join your teacher\'s class with a code.')),
        h('a.btn.btn--ghost.btn--sm', { href: '#/class' }, 'Open Classroom')),
      h('div.set-row', h('div.grow', h('b', 'Delete account'), h('span', `Deletes your account and everything stored with it on our server${PRO_ENABLED ? ', and cancels Pro' : ''}. Progress on this device stays.`)),
        h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: async () => {
          const sub = subscription();
          const paying = subIsLive(sub);
          if (!(await confirmSheet({ title: 'Delete your account?', text: `This permanently deletes the account **${a.email || ''}** and your saved progress on our server.${paying ? ' Your Pro subscription is cancelled now, and you are not charged again.' : ''} Progress on this device stays. This cannot be undone.`, yes: 'Delete my account', danger: true }))) return;
          try {
            await deleteAccountOnServer();
            log('account_deleted', {});
            await signOut({ skipPush: true });
            emitChange();
            toast('Your account was deleted.', 'check');
          } catch (e) { toast(e.message, 'x'); }
        } }, 'Delete account')),
      h('div.set-row', h('div.grow', h('b', 'Delete the cloud copy'), h('span', 'Removes your saved progress from the server but keeps the account. Progress on this device stays.')),
        h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: async () => {
          if (!(await confirmSheet({ title: 'Delete the cloud copy?', text: 'Your progress on the server is deleted and cannot be brought back. Progress on this device stays.', yes: 'Delete', danger: true }))) return;
          try { await deleteCloudCopy(); toast('Cloud copy deleted.', 'check'); } catch (e) { toast(e.message, 'x'); }
        } }, 'Delete')));
  };
  paint();
  const off = onAccountChange(() => { if (!box.isConnected) { off(); return; } paint(); });
  const off2 = onAccessChange(() => { if (!box.isConnected) { off2(); return; } paint(); });
  return box;
}
