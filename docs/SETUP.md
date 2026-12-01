# Setting up accounts and the tutor

> **December 2026:** the backend is now HaiEduTech's Lovable Cloud project (shared accounts, `codelab_` tables, functions
> `codelab-tutor`, `codelab-account`, `codelab-paddle-webhook`). Auth settings, secrets and email templates are managed in
> Lovable (HaiEduTech > Cloud), not in a separate Supabase dashboard. See `supabase/README.md`.


The app runs as static files (GitHub Pages). Accounts, cloud progress, study data and the chatbot tutor use the
Supabase project `adaptive-programming-lab` (region eu-north-1, Stockholm, free plan). The settings below live in the
Supabase dashboard and must be made there by the project owner.

## 1. Sign-up emails come back to the app

Supabase sends a confirmation email when someone creates an account. By default its link points to `localhost:3000`.

Dashboard > **Authentication** > **URL Configuration**:
- **Site URL**: `https://coding.haiedutech.com/` (see `docs/DOMAIN.md` for moving from the old GitHub Pages address)
- **Redirect URLs**: add the same address, and `http://localhost:8140/` for testing.

The built-in email service is for testing only: a few emails per hour and, on current Supabase, it may deliver only to
addresses of your own project team, so **public sign-up fails** with it. Set up your own SMTP before launch (see
"Launch configuration" below). Do not switch off **Confirm email** for a public launch: bots could create unlimited
accounts, and every account can use the tutor.

## 2. The chatbot tutor needs an Anthropic API key

The tutor runs on the server function `tutor` (`supabase/functions/tutor/index.ts`). The key is a secret on that
server and never reaches a browser.

Dashboard > **Edge Functions** > **Secrets** > add:
- `ANTHROPIC_API_KEY`: a key from console.anthropic.com. Usage is billed to that Anthropic account.
- `TUTOR_DAILY_LIMIT` (optional): messages per learner per day. Default 40.
- `TUTOR_GLOBAL_DAILY_LIMIT` (optional): messages from all learners together per day (UTC). Default 2000. Needs the SQL
  function `tutor_global_use` from `supabase/README.md`; without it the tutor answers 503 (fail closed). `off` disables
  the cap (not recommended).
- `TUTOR_MODEL` (optional): one of `claude-sonnet-5-5` (default), `claude-haiku-5-5`, `claude-opus-5-5`. Anything else
  is ignored and the default is used. The browser can never choose the model.

Changing a secret needs no redeploy. Changing the function code does: paste `supabase/functions/tutor/index.ts` into the
function in the dashboard, add `supabase/functions/tutor/coaching.ts` next to it (index.ts imports it as `./coaching.ts`), and press Deploy. Until the key is set, learners see
"The tutor is not switched on yet."

Usage per learner and day (messages and tokens) is in the table `public.tutor_usage`.

Nova's coaching levels (Hint, Steps, Full answer) and Nova's notebook need no new secret or SQL. The notebook notes are part of the
learner's saved progress (`state.nova.notes`, at most 12 short notes the learner can see and delete in Settings > Nova); the app
sends them to the tutor with each message only when the learner has the notebook switched on.

**Set a spend cap at Anthropic before launch** (console.anthropic.com > Settings > Limits): a monthly spend limit,
and use a key made only for this app (Settings > API keys), so it can be revoked alone. Add a billing alert at
about 50% of the limit. The in-app limits bound normal use; the spend cap is the last line of defence if an
account-creation bot or a bug gets past them. A rough worst case is `TUTOR_GLOBAL_DAILY_LIMIT` messages a day times the
cost of one message (at most 14,000 characters of input and 700 tokens of output).

## 3. Your researcher account

On the Researcher dashboard (`#/researcher`), create an account, confirm the email, sign in, and enter the
one-time **researcher code** you were given. Student accounts cannot read any research data. To add a colleague
later, add their account id to `public.researchers` (SQL editor).

## 4. Sign in with Google, Apple or Facebook (optional)

The sign-in sheet shows a "Continue with ..." button for each provider that is switched on in Supabase, and no
button for the others. Nothing changes in the app's code when you switch one on.

For every provider, the address the provider sends people back to (the **callback URL**) is:
`https://ldbrjxtqcnrbdimexrif.supabase.co/auth/v1/callback`. Section 1 (Site URL and Redirect URLs) must be done
first, or people land on the wrong page after signing in.

**Google** (free):
1. In Google Cloud Console, create a project, then **APIs & Services > OAuth consent screen**: app name
   "Adaptive Programming Lab", your support email, and the app's address. Publish it.
2. **Credentials > Create credentials > OAuth client ID**, type **Web application**. Authorized JavaScript origin:
   `https://coding.haiedutech.com` (and the old `https://hainguyen-python.github.io` during the move). Authorized redirect URI: the callback URL above.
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
   then a **Services ID** (this is the client ID). Configure it with the domain `ldbrjxtqcnrbdimexrif.supabase.co`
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
   `https://ldbrjxtqcnrbdimexrif.supabase.co/functions/v1/codelab-paddle-webhook` for the events `subscription.created`,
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
a failed payment for a few days). The tutor function checks Pro on the server before Nova answers (a research study is not a way in: the app hides the
chat in studies and the server no longer trusts a study code). Learners in an open research study get the lessons free
and never see prices. If a subscription is replaced by a new one, a late "canceled" event of the old one is ignored.

## Launch configuration (do these in order before the public launch)

Nothing here is checked by the app; if a setting is missing the effect is in the right-hand column.

| # | Where | Setting | If it is missing |
|---|---|---|---|
| 1 | Authentication > URL Configuration | **Site URL** `https://coding.haiedutech.com/`; **Redirect URLs**: the same address, the old `https://hainguyen-python.github.io/adaptive-programming-lab/` for a few weeks, and `http://localhost:8140/` for testing; no wildcards | confirmation, password-reset and sign-in links go to localhost or are refused |
| 2 | Authentication > Emails > SMTP Settings | **Custom SMTP** (Resend, Brevo, Postmark, Amazon SES, or your school's server) with a verified sender domain (SPF, DKIM, DMARC) | the built-in service allows a few emails an hour and, on current Supabase, may send only to your team's addresses: **every public sign-up and password reset fails or is delayed** |
| 3 | Authentication > Emails > Templates | Confirm signup, Reset password, Magic link, Change email: plain words, the app's name, no promises; keep `{{ .ConfirmationURL }}` | default Supabase wording and sender name; links still work |
| 4 | Authentication > Rate Limits | Lower the sign-up / sign-in limit per IP, and the email limit to what your SMTP provider allows (for example 30 emails an hour at first, raise with use). A school sharing one IP needs a higher per-IP limit | defaults let bots send many emails (cost, sender reputation), or block a whole class on one network if set too low |
| 5 | Authentication > Sign In / Providers > Email | **Confirm email ON**. Minimum password length 8 or more, and (Pro plan) leaked-password protection and required character types. Anonymous sign-ins OFF | unconfirmed bot accounts can use the tutor; weak passwords |
| 6 | Authentication > Attack Protection | **CAPTCHA** (Cloudflare Turnstile or hCaptcha) for sign-up, sign-in and password reset. **The app does not show a CAPTCHA yet:** with it switched on in Supabase, sign-up fails until the sign-in screen sends a captcha token (client change, see below). Until then rely on #2, #4, #5 and the global tutor limit | bots can create many accounts; each one has its own daily tutor allowance |
| 7 | Edge Functions > Secrets | `ANTHROPIC_API_KEY`; `TUTOR_DAILY_LIMIT`, `TUTOR_GLOBAL_DAILY_LIMIT`, `TUTOR_MODEL` (section 2) | no key: the tutor says it is not switched on (503); no global-limit SQL: 503 |
| 8 | SQL Editor | Run the SQL in `supabase/README.md` section 1 (`tutor_global_use`, function grants) and every check in section 4 | the tutor answers 503; RLS or grants may be wrong without anyone noticing |
| 9 | Edge Functions | Deploy `tutor`, `account`, `paddle-webhook` from `supabase/functions/`. **Verify JWT ON** for `tutor` and `account`, **OFF** for `paddle-webhook` | old code runs; with Verify JWT on for the webhook, Paddle's calls get 401 and no subscription is ever recorded |
| 10 | Edge Functions > Secrets (Pro only) | `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `PADDLE_ENV` (section 5) | no webhook secret: 503, Paddle retries and Pro never opens; no API key: Manage subscription says "not switched on" and Delete account is refused for a paying user |
| 11 | Anthropic console | Monthly spend limit and a dedicated key (section 2) | an abuse or a bug has no ceiling |
| 12 | Project Settings > API | Exposed schemas: only `public`. Check that the `service_role` / secret key is in no file of the repository (the publishable key in `js/config.js` is meant to be public) | the `private` schema (`free_mode`) could be reachable |
| 13 | Project Settings > Billing, Database > Backups | Free plan: **no backups you can restore**, and the project is **paused after 7 days without activity** (all requests, including sign-in, fail until you press Restore, which can take minutes). For a public launch use the **Pro plan** (no pausing, daily backups, higher email and database limits), or at least dump the database regularly and open the app weekly | a quiet week pauses the app for everyone, including the learners' cloud progress |
| 14 | Authentication > Users, Edge Functions > Logs | After launch, watch for bursts of new unconfirmed users and delete them. The function logs contain no message text | abuse goes unnoticed |

Children: see "Privacy notes" below. The Privacy page (`js/ui/legal.js`) and these settings must agree: the tutor receives the
message, the conversation, a progress summary and, in the Playground, the learner's code and error text.

Client changes made for the launch (version 3.6.0): the chat shows a clear message for the new `busy`, `too_large` and
`origin` answers and no longer sends `study` or `studyId`; the Privacy page says that Playground code and its output or
error are sent when the learner asks Nova about them. Still open: if you switch CAPTCHA on (item 6), the sign-in screen
must send a token first (not built yet), so leave CAPTCHA off until then or use the rate limits in item 4 instead.

### Test sign-up and sign-in before you announce the launch (10 minutes)

Do this on the live site, in a private browser window, with an email address you can read (use a plus address such as
`you+test1@yourdomain` so you can repeat it). Settings > Account in the app has the buttons.

1. **Create account** with a new address. A "Check your email" screen appears with a "Send again in 60 s" button.
2. The email arrives within a few minutes (check spam). If nothing arrives after 5 minutes, item 2 (custom SMTP) is not
   done or the sender domain is not verified: this is the most common reason sign-up "does not work".
3. Click the link. The app opens signed in on the Learn page and shows "Signed in". If the link opens `localhost` or a
   Supabase page instead, item 1 (Site URL) is wrong.
4. Sign out, then **Sign in** with the same address and password: it works. Try a wrong password: "The email or password is
   not right."
5. Sign out, choose **Forgot password?**, enter the address. The email arrives; the link opens the app and asks for a new
   password; save it; sign out and sign in with the new password.
6. Create an account again with the same address: the screen says there is already an account (it does not wait for an
   email that never comes).
7. Settings > Account > **Change password** works while signed in.
8. Delete the test account (Settings > Account > Delete account), then delete any leftover test users in
   Authentication > Users.

## What each table holds

| Table | Who can read it | What it holds |
|---|---|---|
| `progress` | only the learner who owns it | the learner's progress (cloud copy), for using the app on several devices |
| `tutor_usage` | only the learner who owns it | messages and tokens per day, for the daily limit (kept 90 days) |
| `league_players`, `league_weeks` | nobody directly: only through the functions `league_join`, `league_leave`, `league_sync` (signed in) | Weekly leagues: nickname, colour, current league, and each week's group and XP. Leaving deletes both. |
| `certificates` | nobody directly: `issue_certificate` (signed in, Pro) and `verify_certificate` (anyone, shows name, course, lessons, date) | Shareable course certificates. |
| `classes`, `class_members` | the teacher of the class, and its members (their own membership) | Classroom: classes and who joined them. A teacher can also read the `progress` of their own students. |
| `subscriptions` | only the learner who owns it | Pro status from Paddle (written only by the paddle-webhook function) |
| `tutor_global_usage` | nobody (service role only) | messages from all learners per day, for the global tutor limit |
| `events`, `snapshots` | only researchers | study data, from learners enrolled through a study link (see `docs/RESEARCH_DATA.md`) |
| `studies` | only researchers | the studies you opened |

## Privacy notes

- Accounts store an email address and a password (handled by Supabase Auth). The cloud copy of progress includes
  the nickname the learner chose. Nothing else identifies the learner.
- Chat messages go to Anthropic to write Nova's reply, together with a short progress summary and, when the learner asks
  about code in the Playground, that code and its output or error text. The chat is not offered in studies.
- In Finland and much of the EU, children under 13 need a parent's consent for online services like this. Check
  your school's rules before asking young learners to create accounts. The app works fully without an account.
