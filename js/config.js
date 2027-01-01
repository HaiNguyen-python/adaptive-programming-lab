/** App-wide settings. Change the name here and it changes everywhere. */
export const APP = {
  name: 'Adaptive Programming Lab',
  short: 'Adaptive',
  rest: 'Programming Lab',
  version: '3.15.2',
  tagline: 'Learn to code. Make it stick.',
  mascot: 'Nova',
  /** The public address of the app (one place to change it). The old GitHub Pages address keeps working through a redirect. */
  url: 'https://coding.haiedutech.com/',
  host: 'coding.haiedutech.com',
};

/**
 * Where the code runtimes come from. They are open-source projects loaded on demand:
 * Pyodide runs real Python in the browser, sql.js runs real SQLite.
 * To host them yourself, copy the files next to the app and change these addresses.
 */
export const RUNTIME = {
  pyodide: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/',
  sqljs: 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/',
  // Anthropic's official JavaScript SDK, loaded only when the optional AI tutor is switched on.
  runTimeoutMs: 6000,
  loadTimeoutMs: 60000,
};

/**
 * Shown to participants who open a study link (see js/study.js). Fill in your own details and make sure the
 * wording matches your ethics approval. If `contact` is empty that line is left out.
 */
/**
 * The database: HaiEduTech's Lovable Cloud (Supabase) project, shared with haiedutech.com since December 2026.
 * Accounts are HaiEduTech accounts; this app's tables and functions all start with `codelab_`.
 * The key is the public (anon) key: with it a participant's device can only call the two "submit" functions,
 * which add rows to a study the researcher has opened. It cannot read anything. Reading needs a researcher
 * account (see docs/RESEARCH_DATA.md, section 10).
 */
export const RESEARCH_DB = {
  url: 'https://ldbrjxtqcnrbdimexrif.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxkYnJqeHRxY25yYmRpbWV4cmlmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQxMDY1MjcsImV4cCI6MjA4OTY4MjUyN30.kdxoULo81AFuXO7d0CcWp_83hmDMmJXlAchOIKSeddI',
};

/**
 * Social sign-in buttons this app may show (only those also switched on in the database are shown).
 * Empty: email and password only. Google on the shared database is managed by Lovable for haiedutech.com, so test
 * that it returns to coding.haiedutech.com before adding 'google' here.
 */
export const SIGN_IN_PROVIDERS = [];

export const STUDY_INFO = {
  version: 2,  // 2: data is sent to the research database automatically (1: kept on the device only)
  title: 'Taking part in a research study',
  contact: '',   // for example: 'Name, email address'
  ethics: '',    // for example: 'Approved by the university research ethics committee, statement number'
};

export const RESEARCH = {
  title: 'The Cost of Easy Answers',
  subtitle: 'Adaptive help from large language model tutors for durable learning and accurate self-assessment in programming education',
  author: 'Hai Nguyen',
  place: 'Aalto University, Computing Education Research',
};

/**
 * Pro switch. false: Pro is hidden and everything is open to everyone (no prices, no PRO badges, no locks), except
 * in the payment test mode (open the app once with ?stripe=sandbox). Turn the server side off too when you switch
 * Pro on: update codelab_private.settings set value = 'off' where key = 'free_mode'. true: the free first unit and Pro.
 */
export const PRO_ENABLED = true;

/**
 * Pro is sold with HaiEduTech's Stripe account, in Stripe's embedded checkout inside this app (the learner stays on
 * coding.haiedutech.com). The server side is the HaiEduTech Edge Function "codelab-billing". The keys below are
 * Stripe's publishable keys (public by design, the same as on haiedutech.com); the secret keys stay on the server.
 *   env: 'live' for real payments. ?stripe=sandbox (once, in this tab) switches to Stripe's test mode for testing.
 */
export const STRIPE = {
  env: 'live',
  keys: {
    live: 'pk_live_51UJbPXRROLBw1k6aCN5akzddYfymuvrGwbOnLEslSQJrCpakwzVhAmJAepKifrxcngwrTPAfIs4S3Wg8bMcJOO1i004yvdtdiI',
    sandbox: 'pk_test_51UE5NjIrYGbkk9X7Y8cjb6c7bT3nLg3jTvy1IVR1p3uFYaJE2Yb1QLkryMUnkWY9yTdO3J2gpzPDWgU3IpDTpLki006pBsgHXU',
  },
};

/** What Pro costs, as shown in the app. The server (codelab-billing) checks the same amounts in Stripe. VAT included. */
export const PLANS = {
  half: { price: '€19.99', per: '6 months', title: '6 months', note: 'Billed every 6 months, about €3.33 a month' },
  year: { price: '€29.99', per: 'year', title: '1 year', note: 'Billed once a year, about €2.50 a month' },
  trialDays: 7,
};

/**
 * The seller details shown on the terms, privacy and contact pages. EU consumer law requires them.
 * FILL IN BEFORE LAUNCH: tools/launch-check.mjs refuses to pass while any of these is empty.
 */
export const SELLER = {
  // The same details as on haiedutech.com (src/lib/businessInfo.ts there). Source: YTJ, business ID 3203572-6
  // (a private trader, toiminimi; "HaiEduTech" is the brand name).
  name: 'Nguyen Tran Thanh Hai (HaiEduTech)',   // legal name of the private trader, with the brand
  businessId: '3203572-6',                      // Finnish Y-tunnus
  address: 'Konalantie 14B, 00370 Helsinki, Finland',
  email: 'contact@haiedutech.com',              // support and privacy contact address
  phone: '+358 40 817 5366',
  country: 'Finland',
};
