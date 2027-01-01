/** The Pro page (#/pro), the paywall sheet, and the Pro badge. */
import { COURSES } from '../../content/index.js';
import { h, md } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { PLANS, APP } from '../config.js';
import { store } from '../store.js';
import { account } from '../account.js';
import { access, billingReady, openCheckout, subscription, subIsLive, onAccessChange, testMode } from '../billing.js';
import { signInSheet } from './account-ui.js';
import { openSheet, toast } from './common.js';
import { emitChange, log } from '../app.js';
import * as catalog from '../catalog.js';

const FREE = [`The first unit of all ${COURSES.length} courses`, 'The code playground', 'Memory checks and your progress charts', 'Save your progress in the cloud'];
const PRO = () => [`Every unit of every course: ${catalog.courses().reduce((n, c) => n + c.lessons.length, 0)} lessons`, 'Nova, your personal AI tutor', 'Certificates when you finish a course'];

/**
 * Start the checkout, signing in first if needed. Stripe's payment form opens in a sheet inside the app, so the
 * learner never leaves the coding site.
 */
export async function buy(plan, statusEl) {
  const say = (t) => { if (statusEl) statusEl.textContent = t; };
  if (!billingReady()) { toast('Subscriptions open very soon. Until then, enjoy the free lessons.', 'clock'); return; }
  const go = async () => {
    log('checkout_open', { plan });
    const status = h('p.small.muted.pay-status', { role: 'status' }, 'Opening the secure payment form…');
    const host = h('div.pay-host');
    let remove = null;
    const p = PLANS[plan];
    const sheet = openSheet({
      title: `Pro, ${p.title}`,
      wide: true,
      body: h('div.stack.pay-sheet',
        h('div.pay-summary', h('span.pro-badge', 'PRO'), h('b', `${p.price} / ${p.per}`), h('span.small.muted', `${PLANS.trialDays} days free first. ${p.note}. Cancel any time.`)),
        status, host,
        md(testMode() ? '**Test mode:** use the card 4242 4242 4242 4242, any future date and any CVC. Nothing is charged.' : 'Payments are processed securely by **Stripe**. Your card details go to Stripe, never to us.', 'tiny.muted')),
      onClose: () => { if (remove) remove(); },
    });
    try {
      remove = await openCheckout(plan, {
        host,
        onStatus: (t) => { status.textContent = t; },
        onDone: (sub) => {
          sheet.close();
          say('');
          log('pro_started', { plan, status: sub.status });
          emitChange();
          toast(sub.status === 'trialing' ? `Your ${PLANS.trialDays}-day free trial has started. Enjoy Pro!` : 'Welcome to Pro! Everything is unlocked.', 'check');
        },
      });
      status.textContent = '';
    } catch (e) { status.textContent = e.message; }
  };
  if (account()) go();
  else signInSheet({ mode: 'up', reason: 'Create a free account first. Your subscription belongs to your account, so it works on every device.', onDone: () => go() });
}

function planCard(plan, { best = false } = {}) {
  const p = PLANS[plan];
  const status = h('p.small.muted', { role: 'status' });
  return h(`div.plan-card${best ? '.is-best' : ''}`,
    best ? h('span.plan-flag', 'Best value') : null,
    h('h3', p.title),
    h('div.plan-price', h('b', p.price), h('span', ` / ${p.per}`)),
    h('p.small.muted', p.note),
    h('button.btn.btn--primary.btn--block', { type: 'button', disabled: !billingReady(), onclick: () => buy(plan, status) }, billingReady() ? `Start ${PLANS.trialDays}-day free trial` : 'Opening soon'),
    status);
}

function featureList(items, on) {
  return h('ul.feature-list', items.map((t) => h(`li${on ? '.is-on' : ''}`, { html: iconSvg('check') }, t)));
}

/** The Pro page. */
export function proPage(root) {
  const state = store.state;
  const level = access(state);
  const sub = subscription();
  const wrap = h('div.page.stack-l.pro-page');
  if (level === 'study') {
    wrap.append(h('h1', 'Everything is open for you'), md('You take part in a research study, so every lesson is open, free. Thank you for helping research into how people learn to code.'));
    root.replaceChildren(wrap);
    return;
  }
  if (level === 'pro') {
    const end = sub && sub.current_period_end ? new Date(sub.current_period_end).toLocaleDateString([], { dateStyle: 'long' }) : null;
    wrap.append(h('div.pro-hero', h('span.pro-badge', 'PRO'), h('h1', 'You have Pro'),
      md(sub && sub.status === 'trialing' ? `Your free trial runs until **${sub.trial_end ? new Date(sub.trial_end).toLocaleDateString([], { dateStyle: 'long' }) : end}**. Cancel before then and you pay nothing.`
        : sub && sub.cancel_at ? `Your subscription is cancelled. Pro stays open until **${new Date(sub.cancel_at).toLocaleDateString([], { dateStyle: 'long' })}**.`
          : end ? `Your subscription renews on **${end}**. You can change or cancel it any time in Settings.` : 'Thank you for supporting the app.')),
    featureList(PRO(), true),
    h('a.btn.btn--ghost', { href: '#/settings' }, 'Manage your subscription in Settings'));
    root.replaceChildren(wrap);
    return;
  }
  wrap.append(
    h('div.pro-hero',
      h('span.pro-badge', 'PRO'),
      h('h1', 'Learn every language, with a tutor at your side'),
      md(`Try every unit of all ${COURSES.length} courses and Nova, your AI tutor, free for **${PLANS.trialDays} days**. Cancel any time before the trial ends and you pay nothing.`)),
    h('div.plan-grid', planCard('year', { best: true }), planCard('half')),
    md('Prices include VAT. You pay right here, in a secure form from **Stripe**, the same payment service as haiedutech.com; Stripe emails your receipts. You can cancel any time in Settings; Pro stays open until the end of the period you paid for.', 'small.muted'),
    h('div.compare',
      h('div.card.stack', h('h2.h3', 'Free'), featureList(FREE, false)),
      h('div.card.stack.is-pro', h('h2.h3', 'Pro'), featureList([...PRO(), ...FREE.slice(1)], true))),
    h('section.stack', h('h2', 'Questions'),
      ...[
        ['What happens after the free trial?', `Unless you cancel, your plan starts when the ${PLANS.trialDays} days are over: ${PLANS.year.price} for a year or ${PLANS.half.price} for 6 months, and it renews at the end of each period. Stripe emails you a receipt for every payment.`],
        ['Can I cancel?', 'Yes, any time, in Settings > Manage subscription. You keep Pro until the end of the period you paid for, and you are not charged again.'],
        ['Can I get my money back?', 'If you are not happy, write to us within 14 days of a payment and you get a full refund. See the terms for details.'],
        ['Does my progress stay if I stop Pro?', 'Yes. Everything you learned stays, and the first unit of every course stays open. Memory checks keep working for every lesson you finished.'],
        ['Is it suitable for children?', 'Yes, from about 10 years old. A parent or guardian must create the account and buy the subscription for anyone under 18.'],
      ].map(([q, a]) => h('details.faq', h('summary', q), md(a, 'small')))),
    h('p.small.muted', h('a', { href: '#/terms' }, 'Terms'), ' · ', h('a', { href: '#/privacy' }, 'Privacy'), ' · ', h('a', { href: '#/contact' }, 'Contact'), ' · ', h('a', { href: '#/withdraw' }, 'Withdraw from a contract here')));
  root.replaceChildren(wrap);
  const off = onAccessChange(() => { off(); if (wrap.isConnected) proPage(root); });
}

/** Shown when a free learner opens something that needs Pro. */
export function proSheet({ title = 'This is part of Pro', text } = {}) {
  log('paywall_shown', { title });
  const status = h('p.small.muted', { role: 'status' });
  const sheet = openSheet({
    title,
    body: h('div.stack',
      md(text || `The first unit of every course is free. Pro opens **all units of all ${COURSES.length} courses** and **Nova, your AI tutor**. Try it free for ${PLANS.trialDays} days.`),
      h('div.plan-mini',
        h('button.plan-mini-btn.is-best', { type: 'button', onclick: () => { sheet.close(); buy('year', status); } }, h('b', PLANS.year.price), h('span', ' / year'), h('small', 'Best value')),
        h('button.plan-mini-btn', { type: 'button', onclick: () => { sheet.close(); buy('half', status); } }, h('b', PLANS.half.price), h('span', ' / 6 months'))),
      status,
      md(`Cancel any time. Prices include VAT. ${billingReady() ? '' : '**Subscriptions open very soon.**'}`, 'tiny.muted')),
    foot: [
      h('button.btn.btn--ghost', { type: 'button', onclick: () => sheet.close() }, 'Not now'),
      h('a.btn.btn--primary', { href: '#/pro', onclick: () => sheet.close() }, 'See what Pro includes'),
    ],
  });
  return sheet;
}

/** Is this lesson part of Pro for the current learner? (Units 2 and later, for free learners.) */
export function needsPro(course, lesson, state = store.state) {
  if (access(state) !== 'free') return false;
  const i = course.units.findIndex((u) => u.id === lesson.unitId);
  return i > 0;
}
export const unitNeedsPro = (unitIndex, state = store.state) => unitIndex > 0 && access(state) === 'free';
export { subIsLive, APP };
