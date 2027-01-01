/**
 * Terms of service, privacy policy, contact page and withdrawal form (#/terms, #/privacy, #/contact, #/withdraw).
 * Seller details come from SELLER in js/config.js. Until they are filled in, they show as highlighted gaps and
 * tools/launch-check.mjs refuses to pass. Have a lawyer read these pages before launch: they are a careful
 * starting point for a small EU (Finnish) app, not legal advice.
 */
import { h, md } from '../lib/dom.js';
import { APP, SELLER, PLANS, PRO_ENABLED, RESEARCH_DB } from '../config.js';

export const LEGAL_UPDATED = '1 January 2027';

const field = (v, what) => (v ? v : `[${what}: to be filled in]`);
const seller = () => ({
  name: field(SELLER.name, 'seller name'),
  id: field(SELLER.businessId, 'business ID'),
  address: field(SELLER.address, 'postal address'),
  email: field(SELLER.email, 'email address'),
  country: SELLER.country || 'Finland',
});

function section(title, ...paras) {
  return h('section.legal-sec', h('h2', title), ...paras.map((p) => md(p)));
}

function terms() {
  const s = seller();
  return [
    md(`These terms apply when you use **${APP.name}** (the "app"), the website and app for learning to code at ${APP.host}. Please read them. By creating an account or buying Pro you agree to them.`),
    section('1. Who we are',
      `The app is run by **${s.name}**, business ID ${s.id}, ${s.address}, ${s.country}. Email: ${s.email}. Phone: ${SELLER.phone}.`,
      'Payments for Pro are processed by **Stripe**, the same payment service as haiedutech.com. Questions about an order, receipts and refunds: write to us at the email above.'),
    section('2. What the app offers',
      'The app teaches programming with short lessons, practice, memory checks and a code playground. Without an account, your progress stays in your browser. With a free account, a copy of your progress is kept on our server so you can continue on other devices.',
      PRO_ENABLED ? `**Free:** the first unit of every course, the playground, memory checks and progress charts. **Pro:** every unit of every course, Nova the AI tutor, and course certificates.` : 'At the moment every lesson and feature is free. A paid plan called Pro may be offered later; the rules for it are in section 4.'),
    section('3. Accounts and age',
      'You must give a correct email address and keep your password safe. One account is for one person.',
      'The app is suitable from about 10 years old. Anyone under 18 needs a parent or legal guardian to create the account and to buy Pro. In Finland, children under 13 need a parent\'s consent for the account; the app also works fully without an account.'),
    section('4. Pro, the free trial and payment',
      ...(PRO_ENABLED ? [] : ['Pro is not on sale at the moment, so nothing in this section applies to you today.']),
      `Pro costs **${PLANS.half.price} for 6 months** or **${PLANS.year.price} per year**. Prices include VAT. New subscribers get a **${PLANS.trialDays}-day free trial**: if you cancel before it ends, you pay nothing. Otherwise your plan starts when the trial ends and **renews automatically** every 6 months or every year (the plan you chose) until you cancel.`,
      'You pay inside the app, in a secure payment form from Stripe, which sends you a receipt. You can cancel at any time in Settings > Cancel subscription. After cancelling you keep Pro until the end of the period you have paid for, and you are not charged again.',
      'If we change the price, we tell you by email at least 30 days before it applies to you, and you can cancel before then.'),
    section('5. Cancelling and refunds',
      'If you are a consumer in the EU, you have the right to withdraw from a purchase within 14 days without giving a reason. To make this simple, we go further: **tell us within 14 days of any payment and you get a full refund**, even if you have used Pro. Refunds go back through Stripe to the card or account you paid with.',
      'The quickest way is the online form: the link **Withdraw from a contract here** is at the bottom of this page. You get a confirmation by email at once. You can also write to us by email or post.',
      'If something is wrong with Pro, the Finnish Consumer Protection Act covers you: write to us first. If we cannot agree, the Consumer Advisory Services (kkv.fi) can help you and the Consumer Disputes Board (kuluttajariita.fi) can give a decision.'),
    section('6. Using the app fairly',
      'Do not misuse the app: no attempts to break or overload it, to read other people\'s data, to get around the Pro limits, or to use Nova for anything unrelated to learning. Do not share your account. We may suspend an account that breaks these rules, after telling you why when we can.'),
    section('7. Lessons, your code and Nova',
      'The lessons, texts, pictures and software belong to us or our licensors; you may use them for your own learning. The code you write is yours.',
      'Nova is an AI tutor. It is designed to give hints rather than answers, but it **can be wrong**. Check what it says, and do not share personal information in chats. Each Pro account can send a fair daily number of messages to Nova.'),
    section('8. Research studies',
      'Some learners take part in research studies about how people learn to code, through a special study link. Taking part is voluntary and has its own information and consent. Study participants use every lesson free during the study.'),
    section('9. Availability and changes',
      'We work to keep the app available and correct, but it may sometimes be unavailable or contain mistakes. We may improve and change the app and these terms. We tell you about important changes to the terms by email or in the app before they apply.'),
    section('10. Responsibility',
      'Nothing in these terms limits your rights as a consumer under the law. Apart from that, we are not responsible for indirect losses, and our total responsibility for a paid subscription is limited to what you paid in the last 12 months.'),
    section('11. Law and disputes',
      'These terms follow the laws of Finland. If you are a consumer, you also keep the protection of the laws of the country where you live. If we cannot solve a problem together, consumers in Finland can contact the Consumer Advisory Service and take the matter to the Consumer Disputes Board (kuluttajariita.fi).'),
    section('12. Names and logos',
      'Programming language, tool and company names and logos (for example Python, JavaScript, Java, Git, React) belong to their owners. We show them only to help you recognise what each course teaches. They do not mean that the owners support or approve this app, and we are not connected with them. The credits are in the file docs/CREDITS.md of the source code.'),
    section('13. Contact', `Questions about these terms: ${s.email}.`),
  ];
}

function privacy() {
  const s = seller();
  return [
    md(`This policy explains what personal data **${APP.name}** uses, why, and your rights. The controller of your data is **${s.name}**, business ID ${s.id}, ${s.address}, ${s.country} (email ${s.email}).`),
    section('Without an account',
      'Your progress, settings and practice history are stored **only in your browser** (local storage). They are not sent to us. You can export or delete them in Settings.',
      'To run code, the app loads open-source tools (Python, SQLite, the TypeScript compiler, React) and fonts from public content networks (jsDelivr, cdnjs and Google Fonts). Like any website, these see your device\'s IP address when they send the files.'),
    section('With an account',
      'Your account is a **HaiEduTech account**: the same sign-in works on haiedutech.com and in this app, and HaiEduTech creates a basic profile for it. When you create an account we store your **email address** and a protected (hashed) version of your password, or the identity from **Google, Apple or Facebook** if you sign in with one of them (usually your email address and name). We also store a copy of your **learning progress**, including the nickname you chose, so you can continue on other devices, and how many messages you sent to Nova each day.',
      'This data is stored by our processor **Supabase** in the European Union (Stockholm, Sweden).'),
    section('Nova, the AI tutor',
      'When you write to Nova, your message, the conversation so far and a short summary of your progress (course, lessons done, ideas to revisit, the goal you chose and how well your confidence matches your results; no name or email) are sent to **Anthropic** (United States) to write the reply. Anthropic acts as our processor under its commercial terms, does not use this data to train its models, and keeps it only for a limited time for safety reasons. Transfers to the United States are protected by the EU standard contractual clauses. Your chat history stays in your browser tab and disappears when you close it. If you ask Nova about code in the Playground, that code and its output or error message are sent too, so do not put personal data or passwords in code you share with Nova.'),
      '**The notebook.** If you leave it on (Settings > Nova), Nova can note a few lasting things you tell it about your learning, such as your goal, a deadline, your level, what you like or find hard, or when you study. A note is a short phrase. The app refuses notes that look like personal data, such as names, contact details, links or addresses. Notes are stored on your device and, if you have an account, in your saved progress. They are sent to Nova (and so to Anthropic, as above) with your messages. You can see, delete or clear every note, and you can switch the notebook off in Settings > Nova: then nothing is noted and no notes are sent. Notes are not used in research studies, where the chat is not offered.',
      'Your memory forecast, your weekly goals and the coach messages are worked out on your device from your own answers and are not sent anywhere. Only if a teacher or researcher has turned on the AI tutor and you press "Write my coach note", a few totals about your learning (for example how many ideas you remember, days learned, lessons per week) are sent to **Anthropic** in the same way as above, with no name, no code and no answers.',
    section('Payments',
      '**Stripe** processes the payments for Pro. Stripe collects your name, email, country, payment details and, where needed for tax, your address, under its own privacy policy (stripe.com/privacy). We receive only what we need to give you Pro: the status and dates of your subscription and Stripe\'s customer and subscription numbers. We never see your card number.'),
    section('Weekly leagues',
      'Leagues are off until you join them, and you need an account. When you join, other learners in your league group see only the nickname you choose, your colour, the XP you earned that week and whether you solved the daily challenge. We store your league, your group and your weekly XP. Leaving the league deletes all of it. Leagues are switched off during research studies.'),
    section('Shared certificates',
      'If you create a share link for a certificate (Pro), we store the name you type for it, the course, the number of lessons and the date. Anyone with the link can see exactly these four things. Deleting your coding data (or your account) deletes your certificates.'),
    section('Classroom',
      'If you join a class with a code from a teacher, and agree to it, that teacher can see the progress saved in your account (lessons, scores, memory checks and the name you chose for the class). Nobody else can. The teacher can set you homework, write feedback on it, note which lessons you came to and keep a private note to help them teach you. Attendance, feedback and private notes about you are deleted when you leave the class. You can leave at any time in Classroom, and the teacher then no longer sees your progress. Teachers see only the classes they made.'),
    section('Research studies',
      'If you join a research study through a study link, you get separate information and give your consent first. Study data (your answers, timings and help used) is sent to the research database under a participant code, without your name or email, and is used only for that research.'),
    section('Why we use your data (legal bases)',
      'To provide the app and your account, Pro and Nova: performance of our contract with you. Research studies: your consent, which you can withdraw. Security and preventing misuse: our legitimate interest. Accounting records about payments are kept as the law requires (Finnish Accounting Act).'),
    section('How long we keep it',
      'Account data is kept until you delete it. **Settings > Delete my coding data** removes everything this app stores from our database at once; deleting your HaiEduTech account on haiedutech.com removes the account and everything stored with it (it may stay in encrypted backups for a short time). Nova usage counts are kept for 90 days. Study data is kept as described in the study information.'),
    section('Your rights',
      'You can ask for a copy of your data, correct it, delete it, take it with you (Settings > Download backup), object to or restrict its use, and withdraw consent. Write to us at the address above. You can also complain to the **Data Protection Ombudsman** in Finland (tietosuoja.fi) or the authority where you live.'),
    section('Cookies and tracking',
      'The app uses **no advertising, no analytics and no tracking cookies**. It uses your browser\'s local storage only to make the app work (your progress, settings and sign-in). Stripe\'s payment form may use its own cookies while you pay, to prevent fraud.'),
    section('Children',
      'The app is made for learners from about 10 years old. Children under 13 need a parent\'s consent to create an account; the app works fully without one. A parent or guardian must buy Pro for anyone under 18.'),
    section('Changes', 'If this policy changes in an important way, we tell you in the app or by email first.'),
  ];
}

function contact() {
  const s = seller();
  return [
    md(`We are glad to help with questions about lessons, your account, Pro or privacy.`),
    h('div.card.stack',
      h('p', h('b', s.name)),
      h('p', `Business ID: ${s.id}`),
      h('p', s.address),
      h('p', 'Email: ', SELLER.email ? h('a', { href: `mailto:${SELLER.email}` }, SELLER.email) : s.email),
      h('p', 'Phone: ', h('a', { href: `tel:${SELLER.phone.replace(/ /g, '')}` }, SELLER.phone))),
    md('**Payments and refunds:** write to the email above with the date of the payment; your Stripe receipt has all the details we need.'),
    md('**Delete your coding data:** Settings > Delete my coding data. **Delete your account:** account settings on haiedutech.com. **Cancel Pro:** Settings > Manage subscription.'),
  ];
}

const PRODUCT = 'Adaptive Programming Lab Pro';

/** Sends the notice to the same function as haiedutech.com/withdraw: it is stored, and both sides get an email. */
async function sendWithdrawal(body) {
  const res = await fetch(`${RESEARCH_DB.url}/functions/v1/withdraw-contract`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: RESEARCH_DB.key, Authorization: `Bearer ${RESEARCH_DB.key}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`withdraw-contract ${res.status}`);
  const data = await res.json();
  if (!data.reference) throw new Error('withdraw-contract: no reference');
  return data;
}

/** The online withdrawal function (EU Directive 2023/2673): fill in, check, confirm. No sign-in needed. */
function withdraw() {
  const box = h('div.card.stack');
  const form = { name: '', email: '', orderRef: '' };
  const rows = (list) => h('dl.withdraw-list', list.map(([k, v]) => [h('dt', k), h('dd', v)]));
  const details = () => [['Name', form.name], ['Email', form.email], ['Contract', PRODUCT], ['Date or order number', form.orderRef || '-']];
  const focusTitle = () => { const t = box.querySelector('h2'); if (t) { t.tabIndex = -1; t.focus(); } };

  const fill = () => {
    const msg = h('p.small.withdraw-msg', { role: 'alert' });
    const input = (key, label, attrs) => h('label.stack.withdraw-field', h('span', label),
      h('input.input', { ...attrs, value: form[key], oninput: (e) => { form[key] = e.target.value; } }));
    box.replaceChildren(h('form.stack', {
      novalidate: true,
      onsubmit: (e) => {
        e.preventDefault();
        for (const k of Object.keys(form)) form[k] = form[k].trim();
        if (form.name.length < 2) { msg.textContent = 'Please enter your name.'; return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email)) { msg.textContent = 'Please enter a valid email.'; return; }
        check();
      },
    },
    input('name', 'Name', { type: 'text', autocomplete: 'name', maxlength: '120' }),
    input('email', 'Email used for the purchase (the confirmation goes there)', { type: 'email', autocomplete: 'email', maxlength: '200' }),
    input('orderRef', 'Date of payment or order number (if you have it)', { type: 'text', maxlength: '200' }),
    msg,
    h('div.row', h('button.btn.btn--primary', { type: 'submit' }, 'Continue'))));
  };

  const check = () => {
    const msg = h('p.small.withdraw-msg', { role: 'alert' });
    const go = h('button.btn.btn--primary', {
      type: 'button',
      onclick: async () => {
        go.disabled = true;
        msg.textContent = '';
        try {
          done(await sendWithdrawal({ ...form, product: PRODUCT, site: APP.host, confirm: true }));
        } catch (e) {
          console.error(e);
          go.disabled = false;
          msg.textContent = `It was not sent. Please try again, or email ${SELLER.email}: a notice by email counts too.`;
        }
      },
    }, 'Confirm withdrawal');
    box.replaceChildren(h('h2', 'Check and confirm'), rows(details()), msg,
      h('div.row', go, h('button.btn.btn--ghost', { type: 'button', onclick: fill }, 'Back')));
    focusTitle();
  };

  const done = (data) => {
    box.replaceChildren(h('h2', 'We received your withdrawal'),
      rows([['Reference', data.reference], ['Received', data.receivedAt], ...details()]),
      h('p.small', data.emailed === false
        ? 'The confirmation email could not be sent, so please save or print this page. We refund you within 14 days, to the same payment method.'
        : 'We have sent you a confirmation by email. We refund you within 14 days, to the same payment method.'));
    focusTitle();
  };

  fill();
  return [
    md('Use this form to withdraw from your purchase of Pro (in Finnish: **Peruuta sopimus**). You have 14 days from the payment and do not need to give a reason. You do not need to sign in.'),
    box,
    md(`You can also send the notice by email to ${SELLER.email} or by post to ${SELLER.name}, ${SELLER.address}. Write your name, the date of the payment and that you withdraw from the contract.`),
  ];
}

const PAGES = {
  terms: { title: 'Terms of service', body: terms },
  privacy: { title: 'Privacy policy', body: privacy },
  contact: { title: 'Contact', body: contact },
  withdraw: { title: 'Withdraw from a contract', body: withdraw },
};

export function legalPage(root, id) {
  const page = PAGES[id] || PAGES.terms;
  const missing = !SELLER.name || !SELLER.businessId || !SELLER.address || !SELLER.email;
  root.replaceChildren(h('article.page.legal.stack-l',
    h('a.small', { href: '#/learn' }, `← ${APP.name}`),
    h('h1', page.title),
    id === 'terms' || id === 'privacy' ? h('p.small.muted', `Last updated ${LEGAL_UPDATED}`) : null,
    missing ? h('div.callout.callout--warn', md('**Draft:** the seller details on this page are not filled in yet.')) : null,
    ...page.body(),
    h('nav.legal-links.small', h('a', { href: '#/terms' }, 'Terms'), ' · ', h('a', { href: '#/privacy' }, 'Privacy'), ' · ', h('a', { href: '#/contact' }, 'Contact'), ' · ', h('a', { href: '#/withdraw' }, 'Withdraw from a contract here'), ' · ', h('a', { href: '#/help' }, 'Help'))));
  document.title = `${page.title} · ${APP.name}`;
  root.scrollTop = 0;
}
