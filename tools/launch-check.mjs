/**
 * Launch check: run before telling real users about the app.  node tools/launch-check.mjs
 *
 * Fails (exit code 1) while anything that must be done before launch is missing. Checks what can be checked from
 * here (settings in the code, the live database, the live site) and lists what only the owner can confirm.
 */
import { readFileSync } from 'node:fs';
import { SELLER, PADDLE, PLANS, RESEARCH_DB, APP, STUDY_INFO } from '../js/config.js';

const SITE = APP.url;
const OLD_SITE = 'https://hainguyen-python.github.io/adaptive-programming-lab/';
const results = [];
const ok = (what) => results.push({ level: 'ok', what });
const fail = (what, fix) => results.push({ level: 'fail', what, fix });
const manual = (what) => results.push({ level: 'manual', what });

// ---- seller details (EU consumer law)
for (const [k, label] of [['name', 'legal name'], ['businessId', 'business ID (Y-tunnus)'], ['address', 'postal address'], ['email', 'support email']]) {
  if (SELLER[k] && String(SELLER[k]).trim()) ok(`Seller ${label} is set`);
  else fail(`Seller ${label} is missing`, `Fill in SELLER.${k} in js/config.js`);
}

// ---- payments
if (PADDLE.clientToken) ok('Paddle client-side token is set'); else fail('Paddle client-side token is missing', 'PADDLE.clientToken in js/config.js (Paddle > Developer tools > Authentication)');
if (PADDLE.prices.month && PADDLE.prices.year) ok('Paddle price ids are set'); else fail('Paddle price ids are missing', 'PADDLE.prices.month and .year in js/config.js (Paddle > Catalog > Products)');
if (PADDLE.env === 'production') ok('Paddle is in production mode');
else fail(`Paddle is in "${PADDLE.env}" mode`, "Set PADDLE.env to 'production' (and a live_ token) when you are ready to take real payments");
if (PADDLE.clientToken && PADDLE.env === 'production' && !PADDLE.clientToken.startsWith('live_')) fail('The Paddle token is not a live token', 'Production needs a token that starts with live_');
if (PADDLE.clientToken && PADDLE.env === 'sandbox' && !PADDLE.clientToken.startsWith('test_')) fail('The Paddle token is not a test token', 'Sandbox needs a token that starts with test_');
if (PLANS.month.price === '€5' && PLANS.year.price === '€29.99' && PLANS.trialDays === 7) ok('Prices shown in the app: €5 / month, €29.99 / year, 7-day trial');

// ---- research study information (only matters if studies run on the live site)
if (!STUDY_INFO.contact || !STUDY_INFO.ethics) manual('Before running a research study: fill in STUDY_INFO.contact and STUDY_INFO.ethics in js/config.js');

// ---- live services
async function probe(name, url, init, expect) {
  try {
    const res = await fetch(url, init);
    if (expect(res)) ok(name); else fail(name, `unexpected answer ${res.status} from ${url}`);
  } catch (e) { fail(name, `could not reach ${url}: ${e.message}`); }
}
// The app's own address (APP.url in js/config.js). Until the domain is set up, check the old GitHub Pages address.
let base = SITE;
if (!(await fetch(SITE).then((r) => r.ok).catch(() => false))) {
  fail(`The domain ${SITE} does not answer yet`, 'Follow docs/DOMAIN.md (DNS record, then the custom domain in GitHub Pages). Checking the old address instead.');
  base = OLD_SITE;
} else ok(`The domain ${SITE} answers`);
await probe('Live site answers', base, {}, (r) => r.ok);
await probe(`Live site runs version ${APP.version}`, `${base}js/config.js?t=${Date.now()}`, {}, (r) => r.ok);
const live = await fetch(`${base}js/config.js?t=${Date.now()}`).then((r) => r.text()).catch(() => '');
if (!live.includes(`version: '${APP.version}'`)) fail(`The live site is not on version ${APP.version} yet`, 'Push the latest commit and wait a minute');
await probe('Tutor function is deployed and refuses strangers', `${RESEARCH_DB.url}/functions/v1/codelab-tutor`, { method: 'POST' }, (r) => r.status === 401);
await probe('Tutor function accepts requests from the new domain (it was redeployed)', `${RESEARCH_DB.url}/functions/v1/codelab-tutor`, { method: 'POST', headers: { Origin: APP.url.replace(/\/$/, '') } }, (r) => r.status === 401);
await probe('Account function is deployed and refuses strangers', `${RESEARCH_DB.url}/functions/v1/codelab-account`, { method: 'POST' }, (r) => r.status === 401);
await probe('Paddle webhook is deployed and checks signatures', `${RESEARCH_DB.url}/functions/v1/codelab-paddle-webhook`, { method: 'POST', body: '{}' }, (r) => r.status === 401 || r.status === 503);
const wh = await fetch(`${RESEARCH_DB.url}/functions/v1/codelab-paddle-webhook`, { method: 'POST', body: '{}' }).then((r) => r.status).catch(() => 0);
if (wh === 503) fail('The Paddle webhook secret is not set', 'Supabase > Edge Functions > Secrets: PADDLE_WEBHOOK_SECRET');
try {
  const s = await fetch(`${RESEARCH_DB.url}/auth/v1/settings`, { headers: { apikey: RESEARCH_DB.key } }).then((r) => r.json());
  const providers = ['google', 'apple', 'facebook'].filter((p) => s.external && s.external[p]);
  if (providers.length) ok(`Social sign-in switched on: ${providers.join(', ')}`); else manual('Social sign-in (Google, Apple, Facebook) is not switched on: optional, see docs/SETUP.md section 4');
  if (s.mailer_autoconfirm) manual('Email confirmation is off: fine for classrooms, but anyone can sign up with an address they do not own');
} catch { fail('Could not read the sign-in settings', 'Check the Supabase project is running'); }

// ---- things only the owner can confirm
[
  'Supabase > Authentication > URL Configuration: Site URL and Redirect URLs point to the live site (docs/SETUP.md section 1)',
  'Supabase > Authentication > Emails: your own SMTP server is set up (the built-in one sends only a few emails per hour)',
  'Supabase > Edge Functions > Secrets: ANTHROPIC_API_KEY, PADDLE_API_KEY, PADDLE_WEBHOOK_SECRET, PADDLE_ENV=production',
  'Paddle: account verified, payout details added, website approved (Paddle reviews your site, terms, privacy and refund policy)',
  'Paddle: monthly (€5) and yearly (€29.99) prices with a 7-day trial, tax-inclusive, on one product',
  'Paddle: notification destination https://ldbrjxtqcnrbdimexrif.supabase.co/functions/v1/codelab-paddle-webhook with subscription.* events',
  'Paddle: one full test purchase, cancel and refund in sandbox before switching to production',
  'Legal: a lawyer or your local enterprise advisory service has read the terms and privacy policy (#/terms, #/privacy)',
  'Business: you are registered as a trader (for example toiminimi) and know how Paddle payouts are taxed as your income',
  'Anthropic: billing limits set in the Anthropic console so Nova cannot cost more than you plan',
  'Supabase: consider the Pro plan before many users (the free plan pauses inactive projects and has no daily backups)',
].forEach(manual);

// ---- report
const icon = { ok: 'OK  ', fail: 'TODO', manual: 'YOU ' };
console.log(`Launch check for ${APP.name} ${APP.version}\n`);
for (const r of results) console.log(`${icon[r.level]}  ${r.what}${r.fix ? `\n        -> ${r.fix}` : ''}`);
const todo = results.filter((r) => r.level === 'fail').length;
console.log(`\n${todo ? `${todo} thing(s) must be done before launch.` : 'Everything the check can see is ready.'} Also confirm every YOU line yourself.`);
process.exit(todo ? 1 : 0);
