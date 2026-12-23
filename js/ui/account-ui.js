/** Account screens: the Settings card and the sign-in / create-account sheet. */
import { h, md } from '../lib/dom.js';
import { account, signIn, signUp, signOut, reconcile, pushProgress, deleteCloudCopy, onAccountChange, PROVIDERS, enabledProviders, signInWithProvider, signInWithHaiEduTech, resendConfirmation, requestPasswordReset, updatePassword } from '../account.js';
import { openSheet, confirmSheet, toast } from './common.js';
import { access, subscription, subIsLive, openPortal, setCancelled, deleteAccountOnServer, onAccessChange } from '../billing.js';
import { PLANS, PRO_ENABLED } from '../config.js';
import { emitChange, log } from '../app.js';

// The providers' own marks, as their sign-in button guidelines ask for.
const SOCIAL_MARKS = {
  google: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8.1z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9l3.7-2.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.6l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>',
  apple: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M16.4 12.6c0-2.5 2-3.7 2.1-3.8a4.6 4.6 0 0 0-3.6-2c-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.8a4.9 4.9 0 0 0-4.1 2.5c-1.8 3.1-.5 7.6 1.3 10.1.8 1.2 1.8 2.6 3.1 2.5 1.3 0 1.7-.8 3.2-.8s1.9.8 3.2.8c1.4 0 2.2-1.2 3-2.5a10 10 0 0 0 1.4-2.8 4.3 4.3 0 0 1-2.5-4.1zM14 5.2c.7-.8 1.1-2 1-3.2-1 .1-2.2.7-3 1.5-.6.7-1.2 1.9-1 3.1 1.1.1 2.3-.6 3-1.4z"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4h-3V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"/><path fill="#fff" d="M16.7 15.5l.5-3.5h-3.4V9.8c0-1 .5-1.9 2-1.9h1.5v-3s-1.4-.2-2.7-.2c-2.7 0-4.5 1.6-4.5 4.7V12h-3v3.5h3v8.4a12 12 0 0 0 3.7 0v-8.4h2.9z"/></svg>',
};

const COOLDOWN = 60;
const EMAIL_RE = /^\S+@\S+\.\S+$/;

/** A password field with a Show / Hide button, so people can check what they typed. */
function passwordField({ label, autocomplete, placeholder, name = 'password' }) {
  const input = h('input.input', { type: 'password', name, autocomplete, placeholder, 'aria-label': label, autocapitalize: 'off', spellcheck: 'false' });
  const toggle = h('button.btn.btn--quiet.btn--sm.pw-toggle', { type: 'button', 'aria-pressed': 'false', 'aria-label': 'Show the password', onclick: () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
    toggle.setAttribute('aria-label', show ? 'Hide the password' : 'Show the password');
  } }, 'Show');
  return { input, el: h('div.pw-field', input, toggle) };
}

/**
 * The sign-in sheet. mode: 'in' or 'up'. It also holds the "forgot password" and "check your email" screens.
 * After signing in, progress is reconciled with the cloud copy and onDone(result) runs ('cloud', 'local' or 'new').
 */
export function signInSheet({ mode = 'in', onDone, reason } = {}) {
  // Remember why the sheet opened, so a sign-in through Google, Apple or Facebook (which leaves the page) can
  // bring the learner back to the right place.
  if (reason) { try { sessionStorage.setItem('hcl.afterSignIn', location.hash || '#/learn'); } catch { /* ignore */ } }
  let kind = mode;          // 'in' | 'up' | 'forgot' | 'sent'
  let sentTo = '';
  let lead = '';
  let busy = false;
  let timer = null;
  const email = h('input.input', { type: 'email', name: 'email', autocomplete: 'email', inputmode: 'email', autocapitalize: 'off', spellcheck: 'false', placeholder: 'Email', 'aria-label': 'Email' });
  let pw = passwordField({ label: 'Password', autocomplete: 'current-password', placeholder: 'Password' });
  const note = h('p.small', { role: 'status', 'aria-live': 'polite' });
  const body = h('div.stack.account-form');
  const sheet = openSheet({ title: 'Your account', body });
  const say = (text, bad = false) => {
    note.textContent = text;
    note.className = bad ? 'small form-error' : 'small';
    note.setAttribute('role', bad ? 'alert' : 'status');
  };
  const setTitle = (t) => { const el = sheet.el.querySelector('.sheet-head h2'); if (el) el.textContent = t; };
  const stopTimer = () => { clearInterval(timer); timer = null; };
  const value = () => email.value.trim();

  async function finish() {
    // Signed in. Saving to the cloud is a separate step: if it fails the learner is still signed in.
    let result = 'new';
    let syncError = null;
    try { result = await reconcile(); } catch (e) { syncError = e; }
    log('account_signed_in', { result, syncError: !!syncError });
    sheet.close();
    emitChange();
    if (syncError) toast('Signed in. Your progress could not be synced just now. It will try again.', 'check');
    else if (result === 'study') toast('Signed in. Study progress stays on this device and goes to the researcher, not to the account.', 'check');
    else toast(result === 'cloud' ? 'Signed in. Your saved progress is back.' : 'Signed in. Your progress is saved in the cloud.', 'check');
    if (onDone) onDone(result);
  }

  let main;
  let swap;
  function paint() {
    if (!main) return;
    main.disabled = busy;
    main.textContent = busy ? 'Please wait…' : { in: 'Sign in', up: 'Create account', forgot: 'Send reset link' }[kind] || 'OK';
  }

  async function go() {
    if (busy) return;
    if (!EMAIL_RE.test(value())) { say('Enter a valid email address.', true); email.focus(); return; }
    if (kind === 'up' && pw.input.value.length < 8) { say('The password needs at least 8 characters.', true); pw.input.focus(); return; }
    if (kind === 'in' && !pw.input.value) { say('Enter your password.', true); pw.input.focus(); return; }
    busy = true;
    paint();
    say(kind === 'up' ? 'Creating your account…' : kind === 'forgot' ? 'Sending the email…' : 'Signing in…');
    try {
      if (kind === 'forgot') {
        await requestPasswordReset(value());
        sentTo = value();
        say(`If there is an account for ${sentTo}, we sent an email with a link to choose a new password. It can take a few minutes. Look in your spam folder too.`);
        busy = false;
        paint();
        return;
      }
      if (kind === 'up') {
        const r = await signUp(value(), pw.input.value);
        if (r.exists) {
          kind = 'in';
          busy = false;
          render();
          say('There is already an account with this email. Sign in, or choose "Forgot password" if you do not remember it.');
          return;
        }
        if (r.needsConfirm) { sentTo = value(); lead = ''; kind = 'sent'; busy = false; render(); return; }
      } else {
        await signIn(value(), pw.input.value);
      }
      busy = false;
      await finish();
    } catch (e) {
      busy = false;
      if (kind === 'in' && e.code === 'email_not_confirmed') { sentTo = value(); lead = 'This email address is not confirmed yet.'; kind = 'sent'; render(); return; }
      paint();
      say(e.message, true);
    }
  }

  function renderSent() {
    let left = COOLDOWN;
    const resend = h('button.btn.btn--ghost', { type: 'button', onclick: async () => {
      resend.disabled = true;
      try { await resendConfirmation(sentTo); say('We sent the email again.'); } catch (e) { say(e.message, true); }
      start();
    } });
    const paintResend = () => { resend.disabled = left > 0; resend.textContent = left > 0 ? `Send again in ${left} s` : 'Send the email again'; };
    const start = () => {
      stopTimer();
      left = COOLDOWN;
      paintResend();
      timer = setInterval(() => { if (!sheet.el.isConnected) { stopTimer(); return; } left -= 1; paintResend(); if (left <= 0) stopTimer(); }, 1000);
    };
    setTitle('Check your email');
    say('');
    body.replaceChildren(
      ...(lead ? [h('p', lead)] : []),
      h('p', 'We sent an email to ', h('b', sentTo), '. Open it and click the link to confirm your account. Then you are signed in.'),
      h('ul.small.muted.tips', h('li', 'It can take a few minutes to arrive.'), h('li', 'Look in your spam or junk folder.'), h('li', 'The link works once. If it has expired, send the email again.')),
      note,
      h('div.row-wrap', resend, h('button.btn.btn--ghost', { type: 'button', onclick: () => { stopTimer(); kind = 'up'; render(); } }, 'Use a different email')),
      h('div.row-wrap', h('button.btn.btn--quiet', { type: 'button', onclick: () => { stopTimer(); kind = 'in'; render(); } }, 'I confirmed it, sign in'), h('button.btn.btn--primary', { type: 'button', onclick: () => sheet.close() }, 'Close')));
    start();
  }

  function render() {
    stopTimer();
    if (kind === 'sent') { renderSent(); return; }
    setTitle({ in: 'Sign in', up: 'Create your account', forgot: 'Reset your password' }[kind]);
    pw = passwordField({ label: 'Password', autocomplete: kind === 'up' ? 'new-password' : 'current-password', placeholder: kind === 'up' ? 'Password (at least 8 characters)' : 'Password' });
    main = h('button.btn.btn--primary', { type: 'submit', style: { flex: '1' } });
    swap = h('button.btn.btn--ghost', { type: 'button', onclick: () => { kind = kind === 'up' ? 'in' : 'up'; say(''); render(); } }, kind === 'up' ? 'I have an account' : 'Create an account');
    const form = h('form.stack', { novalidate: true, onsubmit: (e) => { e.preventDefault(); go(); } },
      email,
      kind === 'forgot' ? null : pw.el,
      kind === 'in' ? h('button.btn.btn--quiet.btn--sm.forgot-link', { type: 'button', onclick: () => { kind = 'forgot'; say(''); render(); } }, 'Forgot password?') : null,
      note,
      h('div.row', kind === 'forgot' ? h('button.btn.btn--ghost', { type: 'button', onclick: () => { kind = 'in'; say(''); render(); } }, 'Back to sign in') : swap, main));
    // One account for every HaiEduTech site: sign in on haiedutech.com (email, password or Google) and come back.
    const haiedutech = kind === 'forgot' ? null : h('div.stack.social-signin',
      h('button.btn.btn-social.btn-social--google', {
        type: 'button',
        onclick: (e) => { e.currentTarget.disabled = true; say('Opening Google sign-in…'); signInWithHaiEduTech('google'); },
      }, 'Continue with Google'),
      h('button.btn.btn--primary', {
        type: 'button',
        onclick: (e) => { e.currentTarget.disabled = true; say('Opening haiedutech.com…'); signInWithHaiEduTech(); },
      }, 'Continue with your HaiEduTech account'),
      md('One account for every HaiEduTech site: use Google (any Gmail account) or the same account as on haiedutech.com. Your progress is saved to it.', 'tiny.muted'),
      h('div.or-line', h('span', 'or use your email')));
    const social = h('div.stack.social-signin');
    if (kind !== 'forgot') {
      enabledProviders().then((on) => {
        const list = PROVIDERS.filter((p) => on.includes(p.id));
        if (!list.length || !social.isConnected) return;
        social.replaceChildren(
          ...list.map((p) => h(`button.btn.btn-social.btn-social--${p.id}`, {
            type: 'button',
            onclick: async (e) => {
              e.currentTarget.disabled = true;
              say('Opening the sign-in page…');
              try { await signInWithProvider(p.id); } catch (err) { say(err.message, true); e.currentTarget.disabled = false; }
            },
          }, h('span.social-mark', { html: SOCIAL_MARKS[p.id], 'aria-hidden': 'true' }), p.label)),
          h('div.or-line', h('span', 'or use your email')));
      });
    }
    body.replaceChildren(
      md(kind === 'forgot' ? 'Enter your email. We send you a link to choose a new password.' : reason || 'With an account your progress is saved in the cloud, so you can continue on any device.', 'small.muted'),
      ...(haiedutech ? [haiedutech] : []), social, form,
      md('Your email is used only to sign in. Your progress is visible only to you.', 'tiny.muted'));
    paint();
  }

  render();
  setTimeout(() => email.focus(), 50);
  return sheet;
}

/** Choose a new password: after the reset link in an email, or from Settings. */
export function newPasswordSheet({ recovery = false } = {}) {
  const first = passwordField({ label: 'New password', autocomplete: 'new-password', placeholder: 'New password (at least 8 characters)', name: 'new-password' });
  const second = passwordField({ label: 'Repeat the new password', autocomplete: 'new-password', placeholder: 'Repeat the new password', name: 'new-password-repeat' });
  const note = h('p.small', { role: 'status', 'aria-live': 'polite' });
  const save = h('button.btn.btn--primary', { type: 'submit' }, 'Save password');
  let busy = false;
  const say = (t, bad = false) => { note.textContent = t; note.className = bad ? 'small form-error' : 'small'; note.setAttribute('role', bad ? 'alert' : 'status'); };
  const sheet = openSheet({
    title: recovery ? 'Choose a new password' : 'Change your password',
    body: h('form.stack.account-form', { novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      if (busy) return;
      if (first.input.value.length < 8) { say('The password needs at least 8 characters.', true); first.input.focus(); return; }
      if (first.input.value !== second.input.value) { say('The two passwords are not the same.', true); second.input.focus(); return; }
      busy = true;
      save.disabled = true;
      say('Saving…');
      try {
        await updatePassword(first.input.value);
        log('password_changed', { recovery });
        sheet.close();
        toast('Your password was changed.', 'check');
      } catch (err) { say(err.message, true); busy = false; save.disabled = false; }
    } },
    md(recovery ? 'You opened the link from your email, so you are signed in. Choose a new password for your account.' : 'Choose a new password for your account. You stay signed in on this device.', 'small.muted'),
    first.el, second.el, note, h('div.row', h('button.btn.btn--ghost', { type: 'button', onclick: () => sheet.close() }, recovery ? 'Not now' : 'Cancel'), save)),
  });
  setTimeout(() => first.input.focus(), 50);
  return sheet;
}

/** Pro status, with ways to stop or restart the renewal, open Stripe's billing page, or get Pro. */
function subscriptionRow() {
  const lvl = access();
  if (lvl === 'study' || lvl === 'open') return null;
  const sub = subscription();
  const date = (d) => new Date(d).toLocaleDateString([], { dateStyle: 'medium' });
  if (lvl === 'pro' && sub) {
    const kind = sub.plan === 'year' ? '1-year plan' : sub.plan === 'half' ? '6-month plan' : 'Pro plan';
    const text = sub.status === 'trialing' && sub.trial_end && !sub.cancel_at ? `Free trial until ${date(sub.trial_end)}, then the ${kind} starts.`
      : sub.cancel_at ? `Cancelled. Pro stays open until ${date(sub.cancel_at)}, and you are not charged again.`
        : sub.status === 'past_due' ? 'The last payment did not go through. Update your card to keep Pro.'
          : sub.current_period_end ? `${kind[0].toUpperCase()}${kind.slice(1)}. Renews on ${date(sub.current_period_end)}.` : 'Pro is active.';
    const busy = async (e, fn) => {
      const b = e.currentTarget;
      b.disabled = true;
      try { await fn(); } catch (err) { toast(err.message, 'x'); }
      b.disabled = false;
    };
    const stop = sub.cancel_at
      ? h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: (e) => busy(e, async () => { await setCancelled(false); toast('Your subscription continues.', 'check'); }) }, 'Keep my subscription')
      : h('button.btn.btn--quiet.btn--sm', { type: 'button', onclick: (e) => busy(e, async () => {
        if (!(await confirmSheet({ title: 'Cancel your subscription?', text: `Pro stays open until the end of the period you paid for${sub.status === 'trialing' ? ' (the end of your free trial, so you pay nothing)' : ''}, and you are not charged again. You can restart it before then.`, yes: 'Cancel subscription', no: 'Keep Pro' }))) return;
        await setCancelled(true);
        toast('Cancelled. Pro stays open until the end of the period.', 'check');
      }) }, 'Cancel subscription');
    return h('div.set-row', h('div.grow', h('b', h('span.pro-badge.pro-badge--sm', 'PRO'), ' Your subscription'), h('span', text)),
      h('div.row-wrap',
        sub.status === 'past_due' || !sub.cancel_at ? h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: (e) => busy(e, () => openPortal()) }, sub.status === 'past_due' ? 'Update card' : 'Card and receipts') : null,
        stop));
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
    box.replaceChildren(...[h('h2', 'Account'),
      h('div.set-row', h('div.grow', h('b', a.email), h('span', `Progress saved in the cloud: ${when}.`)),
        h('div.row-wrap',
          h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: async () => {
            try {
              const r = await pushProgress();
              if (r === 'cloud') { toast('You learned more on another device. That progress is here now.', 'check'); emitChange(); }
              else if (r === 'study') toast('Study progress is not saved to the account. It goes to the researcher instead.', 'check');
              else if (r === 'other') toast('This account saves another learner on this device. Switch to that learner to save.', 'x');
              else if (r === 'busy') toast('Another device saved just now. Try again in a moment.', 'x');
              else toast('Saved.', 'check');
            } catch (e) { toast(e.message, 'x'); }
          } }, 'Save now'),
          h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: async () => { await signOut(); toast('Signed out. Your progress stays on this device.', 'check'); emitChange(); } }, 'Sign out'))),
      h('div.set-row', h('div.grow', h('b', 'Password'), h('span', 'Choose a new password for this account.')),
        h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => newPasswordSheet() }, 'Change password')),
      subscriptionRow(),
      h('div.set-row', h('div.grow', h('b', 'Classroom'), h('span', 'Teach a class and follow your students, or join your teacher\'s class with a code.')),
        h('a.btn.btn--ghost.btn--sm', { href: '#/class' }, 'Open Classroom')),
      h('div.set-row', h('div.grow', h('b', 'Delete my coding data'), h('span', `Deletes everything this app stores for you on our server${PRO_ENABLED ? ', and cancels Pro' : ''}. Your HaiEduTech account itself stays (it is shared with haiedutech.com). Progress on this device stays.`)),
        h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: async () => {
          const sub = subscription();
          const paying = subIsLive(sub);
          if (!(await confirmSheet({ title: 'Delete your coding data?', text: `This permanently deletes your saved progress, classes, league entries, certificates and Nova usage for **${a.email || ''}** on our server.${paying ? ' Your Pro subscription is cancelled now, and you are not charged again.' : ''} Your HaiEduTech account stays; to delete it too, use the account settings on haiedutech.com. Progress on this device stays. This cannot be undone.`, yes: 'Delete my coding data', danger: true }))) return;
          try {
            await deleteAccountOnServer();
            log('account_deleted', {});
            await signOut({ skipPush: true });
            emitChange();
            toast('Your coding data was deleted.', 'check');
          } catch (e) { toast(e.message, 'x'); }
        } }, 'Delete')),
      h('div.set-row', h('div.grow', h('b', 'Delete the cloud copy'), h('span', 'Removes your saved progress from the server but keeps the account. Progress on this device stays.')),
        h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: async () => {
          if (!(await confirmSheet({ title: 'Delete the cloud copy?', text: 'Your progress on the server is deleted and cannot be brought back. Progress on this device stays.', yes: 'Delete', danger: true }))) return;
          try { await deleteCloudCopy(); toast('Cloud copy deleted.', 'check'); } catch (e) { toast(e.message, 'x'); }
        } }, 'Delete'))].filter(Boolean));
  };
  paint();
  const off = onAccountChange(() => { if (!box.isConnected) { off(); return; } paint(); });
  const off2 = onAccessChange(() => { if (!box.isConnected) { off2(); return; } paint(); });
  return box;
}
