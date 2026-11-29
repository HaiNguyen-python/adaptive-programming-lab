# Setting up accounts and the tutor

The app runs as static files (GitHub Pages). Accounts, cloud progress, study data and the chatbot tutor use the
Supabase project `adaptive-programming-lab` (region eu-north-1, Stockholm, free plan). The settings below live in the
Supabase dashboard and must be made there by the project owner.

## 1. Sign-up emails come back to the app

Supabase sends a confirmation email when someone creates an account. By default its link points to `localhost:3000`.

Dashboard > **Authentication** > **URL Configuration**:
- **Site URL**: `https://hainguyen-python.github.io/adaptive-programming-lab/`
- **Redirect URLs**: add the same address, and `http://localhost:8140/` for testing.

The free plan's built-in email service sends only a few emails per hour. For a whole class, either add your own
SMTP server (Authentication > Emails > SMTP Settings) or switch off **Confirm email** (Authentication > Sign In /
Providers > Email). Without confirmation, anyone can sign up with an address they do not own, which is usually fine
for a classroom app.

## 2. The chatbot tutor needs an Anthropic API key

The tutor runs on the server function `tutor` (`supabase/functions/tutor/index.ts`). The key is a secret on that
server and never reaches a browser.

Dashboard > **Edge Functions** > **Secrets** > add:
- `ANTHROPIC_API_KEY`: a key from console.anthropic.com. Usage is billed to that Anthropic account.
- `TUTOR_DAILY_LIMIT` (optional): messages per learner per day. Default 40.
- `TUTOR_MODEL` (optional): default `claude-opus-5-5`. For lower cost, `claude-sonnet-5-5` or `claude-haiku-5-5`.

No redeploy is needed: the function reads the secrets on the next message. Until the key is set, learners see
"The tutor is not switched on yet."

Usage per learner and day (messages and tokens) is in the table `public.tutor_usage`.

## 3. Your researcher account

On the Researcher dashboard (`#/researcher`), create an account, confirm the email, sign in, and enter the
one-time **researcher code** you were given. Student accounts cannot read any research data. To add a colleague
later, add their account id to `public.researchers` (SQL editor).

## 4. Sign in with Google, Apple or Facebook (optional)

The sign-in sheet shows a "Continue with ..." button for each provider that is switched on in Supabase, and no
button for the others. Nothing changes in the app's code when you switch one on.

For every provider, the address the provider sends people back to (the **callback URL**) is:
`https://bvnufhwtwhozcbrpdxdf.supabase.co/auth/v1/callback`. Section 1 (Site URL and Redirect URLs) must be done
first, or people land on the wrong page after signing in.

**Google** (free):
1. In Google Cloud Console, create a project, then **APIs & Services > OAuth consent screen**: app name
   "Adaptive Programming Lab", your support email, and the app's address. Publish it.
2. **Credentials > Create credentials > OAuth client ID**, type **Web application**. Authorized JavaScript origin:
   `https://hainguyen-python.github.io`. Authorized redirect URI: the callback URL above.
3. Supabase dashboard > **Authentication > Sign In / Providers > Google**: switch it on and paste the client ID and
   client secret.

**Facebook** (free, needs a Meta developer account):
1. developers.facebook.com > **My Apps > Create app**, use case "Authenticate and request data from users with
   Facebook Login".
2. **Facebook Login > Settings**: add the callback URL above to **Valid OAuth Redirect URIs**. Under
   **App settings > Basic**, add a privacy policy address and switch the app to **Live**.
3. Supabase > **Sign In / Providers > Facebook**: paste the App ID and App Secret.

**Apple** (needs a paid Apple Developer Program membership):
1. developer.apple.com > **Certificates, Identifiers & Profiles**: create an **App ID** with "Sign in with Apple",
   then a **Services ID** (this is the client ID). Configure it with the domain `bvnufhwtwhozcbrpdxdf.supabase.co`
   and the callback URL above.
2. Create a **Key** with "Sign in with Apple" and download the .p8 file. Supabase needs a client secret made from
   this key (its Apple provider page explains how); Apple secrets expire after at most 6 months, so set a reminder.
3. Supabase > **Sign In / Providers > Apple**: switch it on, enter the Services ID and the secret.

Learners who sign in with a provider get the same account features as email accounts. Apple may give the app a
private relay email address instead of the learner's real one; that is fine, the app only shows it.

## 5. Subscriptions with Paddle (Pro: €5 a month or €29.99 a year, 7-day trial)

> **Pro is switched off right now (free mode).** `PRO_ENABLED = false` in `js/config.js` hides every price, PRO badge
> and lock, and opens everything to everyone. On the server, `private.settings` has `free_mode = 'on'`, so
> `has_pro()` is true for every account (Nova and certificate sharing work for all signed-in users). To sell Pro:
> set `PRO_ENABLED = true` and run `update private.settings set value = 'off' where key = 'free_mode';`.

Paddle is the **merchant of record**: it sells Pro in its own name, charges and pays EU VAT for every country,
sends receipts, and handles refunds and chargebacks. You receive payouts.

1. **Sign up** at paddle.com and complete the business verification. Paddle reviews the website: the live site must
   show the terms (#/terms), privacy policy (#/privacy), the refund policy (in the terms) and prices (#/pro).
   Fill in `SELLER` in `js/config.js` first.
2. **Test in the sandbox first** (sandbox-vendors.paddle.com). Everything below exists in both; do it in the sandbox,
   test, then repeat in the live account.
3. **Catalog > Products**: create a product "Adaptive Programming Lab Pro" with two prices:
   - €5.00, billing every 1 month, trial 7 days, tax: *included in price*
   - €29.99, billing every 1 year, trial 7 days, tax: *included in price*

   Copy the two price ids (`pri_...`).
4. **Developer tools > Authentication**: create a **client-side token** (`test_...` in the sandbox, `live_...` live) and
   an **API key** with permission to read and write subscriptions and customer portal sessions.
5. **Developer tools > Notifications**: add a destination
   `https://bvnufhwtwhozcbrpdxdf.supabase.co/functions/v1/paddle-webhook` for the events `subscription.created`,
   `subscription.updated`, `subscription.activated`, `subscription.trialing`, `subscription.past_due`,
   `subscription.paused`, `subscription.resumed` and `subscription.canceled`. Copy its **secret key**.
6. **Checkout > Checkout settings**: set the default payment link to the live site address.
7. In `js/config.js` set `PADDLE.env` (`'sandbox'` or `'production'`), `PADDLE.clientToken` and `PADDLE.prices`.
8. Supabase > **Edge Functions > Secrets**: `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, and `PADDLE_ENV`
   (`sandbox` or `production`).
9. Test: sign in with a test account, open #/pro, start the trial with Paddle's test card `4242 4242 4242 4242`
   (any future date, any CVC). Pro opens within seconds. Settings > Manage subscription opens Paddle's portal; cancel
   there and check that Settings shows the end date. Refund the test payment in Paddle.
10. Run `node tools/launch-check.mjs`. When everything it can check is OK and you have done the YOU items, switch
    `PADDLE.env` to `'production'` with the live token and live price ids, set the live secrets, push, and launch.

How access works: the paddle-webhook function writes each subscription to the table `subscriptions` (only the
learner can read their own row). Pro is open while the status is `trialing`, `active` or `past_due` (Paddle retries
a failed payment for a few days). The tutor function checks Pro on the server before Nova answers. Learners in an
open research study get everything free and never see prices.

## What each table holds

| Table | Who can read it | What it holds |
|---|---|---|
| `progress` | only the learner who owns it | the learner's progress (cloud copy), for using the app on several devices |
| `tutor_usage` | only the learner who owns it | messages and tokens per day, for the daily limit (kept 90 days) |
| `league_players`, `league_weeks` | nobody directly: only through the functions `league_join`, `league_leave`, `league_sync` (signed in) | Weekly leagues: nickname, colour, current league, and each week's group and XP. Leaving deletes both. |
| `certificates` | nobody directly: `issue_certificate` (signed in, Pro) and `verify_certificate` (anyone, shows name, course, lessons, date) | Shareable course certificates. |
| `classes`, `class_members` | the teacher of the class, and its members (their own membership) | Classroom: classes and who joined them. A teacher can also read the `progress` of their own students. |
| `subscriptions` | only the learner who owns it | Pro status from Paddle (written only by the paddle-webhook function) |
| `events`, `snapshots` | only researchers | study data, from learners enrolled through a study link (see `docs/RESEARCH_DATA.md`) |
| `studies` | only researchers | the studies you opened |

## Privacy notes

- Accounts store an email address and a password (handled by Supabase Auth). The cloud copy of progress includes
  the nickname the learner chose. Nothing else identifies the learner.
- Chat messages go to Anthropic to write Nova's reply. In a study they are also logged as events (`tutor_message`,
  `tutor_reply`), which the consent text mentions.
- In Finland and much of the EU, children under 13 need a parent's consent for online services like this. Check
  your school's rules before asking young learners to create accounts. The app works fully without an account.
