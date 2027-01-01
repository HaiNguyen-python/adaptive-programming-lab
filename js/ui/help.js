/** Help (#/help): how the app works, Pro, accounts, privacy in short, and fixes for common problems. */
import { h, md } from '../lib/dom.js';
import { APP, PLANS, PRO_ENABLED } from '../config.js';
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
  ['Keyboard shortcuts', [
    ['Which keys work in a lesson?', '**1** to **9** choose an answer, in the order the answers are shown. **Enter** presses the main button at the bottom (Check, then Continue), unless you are typing in a box or have a different button selected. In a one-line answer box, **Enter** checks your answer. **Escape** asks if you want to leave the lesson. **Tab** moves to the next button and **Shift** with **Tab** goes back.'],
    ['How do I type in the code box?', 'Press **Tab** to add an indent and **Shift** with **Tab** to remove one. **Enter** starts a new line and keeps your indent.'],
    ['Can the app read to me?', 'Yes. Press the **Listen** button on a lesson card or a question, and press it again (it says Stop) to stop. It reads the text and the answer choices, never the answers. It also stops when you move on. Choose the voice and the speed in Settings > Reading comfort. Where your browser cannot speak, the button is not shown.'],
    ['Can I make the text easier to read?', 'Yes: Settings > Reading comfort has an easier font, a dyslexia-friendly font, more line spacing, narrower lines, high contrast and larger code text.'],
  ]],
  ['Pro and payment', [
    ['What is free and what is Pro?', `The first unit of every course, the playground, memory checks and your progress are free. **Pro** opens every unit of every course, Nova the AI tutor and course certificates, for ${PLANS.half.price} for 6 months or ${PLANS.year.price} a year after a ${PLANS.trialDays}-day free trial. You pay inside the app, with Stripe.`],
    ['How do I cancel?', 'Settings > Cancel subscription. You keep Pro until the end of the period you paid for and are not charged again. "Card and receipts" opens Stripe\'s secure page to change your card or download receipts.'],
    ['Can I get a refund?', 'Yes: write to us within 14 days of a payment for a full refund. See the terms for details.'],
    ['I paid but Pro has not opened.', 'Pro usually opens within a minute. Make sure you are signed in with the same account you used to pay, then reload the app. If it still has not opened after 10 minutes, write to us.'],
  ]],
  ['Account and data', [
    ['Do I need an account?', `No. Without an account, your progress stays in this browser. With a free account, it is saved in the cloud so you can continue on any device${PRO_ENABLED ? ', and you can buy Pro' : ', join a weekly league and share certificates'}.`],
    ['How do leagues work?', 'Join on the League page (you need a free account and a nickname). Each week, from Monday to Sunday (UTC), you are ranked with up to 30 learners in your league by the XP you earn that week. The top 7 move up a league (Bronze, Silver, Gold, Sapphire, Ruby, Diamond), and the bottom 5 of a full group move down. Others see only your nickname, colour and weekly XP. You can leave at any time.'],
    ['What is the daily challenge?', 'One question a day from the lessons you have finished, with 15 bonus XP. Solve it on several days in a row to build a daily run. It never counts as a memory check, so your memory checks stay a fair test of what you remember.'],
    ['What is the mistake notebook?', 'When you miss a practice question in a lesson on the first try, it goes into your notebook. Redo the notebook from the Learn screen: a question you get right on the first try, without help, is cleared.'],
    ['How do I share my certificate?', 'Finish every lesson of a course, open the certificate from the course map and create a share link (you need to be signed in). Anyone with the link can check it, and you can add it to LinkedIn in one click.'],
    ['How does Classroom work?', 'A teacher opens Classroom, creates a class and gives students its 6-letter code. Students sign in, open Classroom, enter the code and agree to share their progress. The teacher then sees each student\'s lessons, memory checks, unit test scores and the ideas they are forgetting, and can download it all as a spreadsheet. Students can leave a class at any time.'],
    ['How does homework work?', 'In a class, the teacher opens Homework and picks lessons or practice, who it is for and when it is due. Students see it on the Universe page, in Classroom and in their plan for today, and it ticks itself off as they learn. The teacher sees who has finished, who was late and how many answers were right without help, and can write feedback.'],
    ['What is the plan I see when I come back?', 'It shows what you did last time and a few steps that fit the time you have: memory checks first, then homework, then something new. Choose 10, 20 or 30 minutes. You can open it again with Today on the Universe page.'],
    ['How do I delete my data?', 'Settings > Delete my coding data removes everything this app stores for you. Your sign-in is a HaiEduTech account (shared with haiedutech.com); delete it in the account settings on haiedutech.com. Without an account, Settings > Start over clears the progress in this browser.'],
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
    ...TOPICS.filter(([title]) => PRO_ENABLED || title !== 'Pro and payment').map(([title, items]) => h('section.stack', h('h2', title), ...items.map(([q, a]) => h('details.faq', h('summary', q), md(a, 'small'))))),
    h('div.card.stack', h('h2.h3', 'Still need help?'), md('Write to us through the contact page. We usually answer within two working days.'), h('a.btn.btn--ghost', { href: '#/contact' }, 'Contact us')),
    h('p.small.muted', h('a', { href: '#/terms' }, 'Terms'), ' · ', h('a', { href: '#/privacy' }, 'Privacy'), ' · ', h('a', { href: '#/contact' }, 'Contact'), ' · ', h('a', { href: '#/withdraw' }, 'Withdraw from a contract here'))));
}
