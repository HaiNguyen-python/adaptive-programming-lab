/** Account screens: the Settings card and the sign-in / create-account sheet. */
import { h, md } from '../lib/dom.js';
import { account, signIn, signUp, signOut, reconcile, pushProgress, deleteCloudCopy, onAccountChange } from '../account.js';
import { openSheet, confirmSheet, toast } from './common.js';
import { emitChange, log } from '../app.js';

/**
 * The sign-in sheet. `mode` 'in' or 'up'. After signing in, progress is reconciled with the cloud copy and
 * `onDone(result)` runs ('cloud', 'local' or 'new').
 */
export function signInSheet({ mode = 'in', onDone } = {}) {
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
  const body = h('div.stack.account-form',
    md('With an account your progress is saved in the cloud, so you can continue on any device, and you can talk to **Nova, your tutor**.', 'small.muted'),
    email, pass, note,
    md('Your email is used only to sign in. Your progress is visible only to you.', 'tiny.muted'));
  const sheet = openSheet({ title: 'Your account', body: h('div.stack', title, body), foot: [swap, main] });
  title.className = 'account-mode';
  setTimeout(() => email.focus(), 50);
  return sheet;
}

/** The Account card at the top of Settings. */
export function accountCard() {
  const box = h('section.set-group.account-card', { 'aria-label': 'Account' });
  const paint = () => {
    const a = account();
    if (!a) {
      box.replaceChildren(h('h2', 'Account'),
        h('div.set-row', h('div.grow', h('b', 'Save your progress in the cloud'), h('span', 'Continue on any device, and chat with Nova, your tutor. The app also works without an account.')),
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
      h('div.set-row', h('div.grow', h('b', 'Delete the cloud copy'), h('span', 'Removes your saved progress from the server. Progress on this device stays.')),
        h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: async () => {
          if (!(await confirmSheet({ title: 'Delete the cloud copy?', text: 'Your progress on the server is deleted and cannot be brought back. Progress on this device stays.', yes: 'Delete', danger: true }))) return;
          try { await deleteCloudCopy(); toast('Cloud copy deleted.', 'check'); } catch (e) { toast(e.message, 'x'); }
        } }, 'Delete')));
  };
  paint();
  const off = onAccountChange(() => { if (!box.isConnected) { off(); return; } paint(); });
  return box;
}
