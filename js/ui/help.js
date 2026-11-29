/** Help (#/help): how the app works, Pro, accounts, privacy in short, and fixes for common problems. */
import { h, md } from '../lib/dom.js';
import { APP, PLANS } from '../config.js';
import { store } from '../store.js';
import { startTour } from './tour.js';

const TOPICS = [
  ['Getting started', [
    ['How do lessons work?', 'Each lesson is about 5 minutes. You read a short explanation, then **try first**: predict what code does, fill in gaps, put lines in order, find bugs and write small programs. If you get stuck, Nova offers a hint. At the end of a lesson you answer a few questions on your own.'],
    ['Why do I get questions again later?', 'A day and a week after a lesson, the **Memory** tab gives you a short check from memory. Remembering something a little later is one of the best ways to make learning last. Each finished lesson shows how well you remember it.'],
    ['Where can I look things up?', 'The **Cheat sheet** (on the course map) collects the goals, code examples and key terms of every lesson you have finished, with a search box. A lesson with a memory check waiting stays closed until you take the check, so the check still shows what you remember.'],
    ['What is a streak freeze?', 'You earn a streak freeze for every 7 days in a row (you can save 2). If you miss a day, a freeze is used automatically and your streak keeps going. See them under Your week on the Me page.'],
    ['Can the app remind me to learn?', 'Yes: Settings > Daily reminder adds a short daily reminder to your own calendar app at the time you choose. Set a weekly goal there too.'],
    ['What are the unit tests?', 'Before a unit you can take a short starting check, and after it a similar test, so you can see how much you learned. A week later the test comes back once more. You may skip the starting check.'],
    ['Which course should I start with?', 'If you are new to coding, **Python** is a friendly first language. To build websites, start with **HTML & CSS** and then **JavaScript**. AI Foundations needs the first five units of Python.'],
  ]],
  ['Pro and payment', [
    ['What is free and what is Pro?', `The first unit of every course, the playground, memory checks and your progress are free. **Pro** opens every unit of every course, Nova the AI tutor and course certificates, for ${PLANS.month.price} a month or ${PLANS.year.price} a year after a ${PLANS.trialDays}-day free trial.`],
    ['How do I cancel?', 'Settings > Manage subscription opens a secure page from Paddle, our payment partner, where you can cancel, change plan, update your card or download receipts. You keep Pro until the end of the period you paid for.'],
    ['Can I get a refund?', 'Yes: write to us or to Paddle within 14 days of a payment for a full refund. See the terms for details.'],
    ['I paid but Pro has not opened.', 'Pro usually opens within a minute. Make sure you are signed in with the same account you used to pay, then reload the app. If it still has not opened after 10 minutes, write to us.'],
  ]],
  ['Account and data', [
    ['Do I need an account?', 'No. Without an account, your progress stays in this browser. With a free account, it is saved in the cloud so you can continue on any device, and you can buy Pro.'],
    ['How does Classroom work?', 'A teacher opens Classroom, creates a class and gives students its 6-letter code. Students sign in, open Classroom, enter the code and agree to share their progress. The teacher then sees each student\'s lessons, memory checks, unit test scores and the ideas they are forgetting, and can download it all as a spreadsheet. Students can leave a class at any time.'],
    ['How do I delete my data?', 'Settings > Delete account removes your account and everything we store for it. Without an account, Settings > Start over clears the progress in this browser.'],
    ['What does Nova do with my messages?', 'Your message and a short summary of your progress (no name or email) are sent to our AI provider to write the reply. Do not share personal information in chats. Read the privacy policy for details.'],
  ]],
  ['Something is not working', [
    ['Python or the database takes long to start.', 'The first time, the app downloads Python or the database engine (a few megabytes). After that it starts quickly, also without internet.'],
    ['The app looks old after an update.', 'Close all tabs of the app and open it again. The newest version loads automatically.'],
    ['My progress is missing on another device.', 'Progress moves between devices only when you are signed in to the same account on both. Sign in, wait a few seconds, then reload.'],
  ]],
];

export function helpPage(root) {
  const signedIntoApp = !!(store.state && store.state.onboarded);
  root.replaceChildren(h('div.page.stack-l.help-page',
    signedIntoApp ? null : h('a.small', { href: '#/learn' }, `← ${APP.name}`),
    h('h1', 'Help'),
    signedIntoApp ? h('div.row-wrap',
      h('button.btn.btn--primary', { type: 'button', onclick: () => { location.hash = '#/learn'; setTimeout(() => startTour({ force: true }), 400); } }, 'Take the tour'),
      h('a.btn.btn--ghost', { href: '#/method' }, 'How the app teaches, and why')) : null,
    ...TOPICS.map(([title, items]) => h('section.stack', h('h2', title), ...items.map(([q, a]) => h('details.faq', h('summary', q), md(a, 'small'))))),
    h('div.card.stack', h('h2.h3', 'Still need help?'), md('Write to us through the contact page. We usually answer within two working days.'), h('a.btn.btn--ghost', { href: '#/contact' }, 'Contact us')),
    h('p.small.muted', h('a', { href: '#/terms' }, 'Terms'), ' · ', h('a', { href: '#/privacy' }, 'Privacy'), ' · ', h('a', { href: '#/contact' }, 'Contact'))));
}
