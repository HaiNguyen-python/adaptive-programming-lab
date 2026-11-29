# Setting up accounts and the tutor

The app runs as static files (GitHub Pages). Accounts, cloud progress, study data and the chatbot tutor use the
Supabase project `adaptive-programming-lab` (region eu-north-1, Stockholm, free plan). Three settings live in the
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

## What each table holds

| Table | Who can read it | What it holds |
|---|---|---|
| `progress` | only the learner who owns it | the learner's progress (cloud copy), for using the app on several devices |
| `tutor_usage` | only the learner who owns it | messages and tokens per day, for the daily limit |
| `events`, `snapshots` | only researchers | study data, from learners enrolled through a study link (see `docs/RESEARCH_DATA.md`) |
| `studies` | only researchers | the studies you opened |

## Privacy notes

- Accounts store an email address and a password (handled by Supabase Auth). The cloud copy of progress includes
  the nickname the learner chose. Nothing else identifies the learner.
- Chat messages go to Anthropic to write Nova's reply. In a study they are also logged as events (`tutor_message`,
  `tutor_reply`), which the consent text mentions.
- In Finland and much of the EU, children under 13 need a parent's consent for online services like this. Check
  your school's rules before asking young learners to create accounts. The app works fully without an account.
