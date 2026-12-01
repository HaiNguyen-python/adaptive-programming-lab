# Moving the app to coding.haiedutech.com

The app's public address is one setting: `APP.url` in `js/config.js` (`https://coding.haiedutech.com/`). Everything that
needs the address (share cards, the Terms page, link previews, the launch check) reads it from there or from
`index.html`. The app itself works on any address because every link inside it is relative, so the move needs
only the steps below, **in this order**. Doing step 2 before step 1 takes the site offline until DNS is ready.

## 1. DNS (at the company that manages haiedutech.com)

Add one record:

| Type | Name / Host | Value / Target | TTL |
|---|---|---|---|
| `CNAME` | `coding` | `hainguyen-python.github.io` | 1 hour (or the default) |

Use a CNAME for a subdomain, not an A record. Wait until it resolves (a few minutes to a few hours). Check with
`nslookup coding.haiedutech.com`: it should answer with `hainguyen-python.github.io` (then GitHub's addresses).

## 2. GitHub Pages

Repository > **Settings > Pages > Custom domain**: enter `coding.haiedutech.com`, Save. GitHub checks the DNS record.
When the check is green, tick **Enforce HTTPS** (the certificate can take up to an hour). GitHub adds a file called `CNAME`
to the repository: run `git pull` before your next push. After this, the old address
`hainguyen-python.github.io/adaptive-programming-lab/` redirects to the new one.

## 3. Supabase (Authentication > URL Configuration)

- **Site URL**: `https://coding.haiedutech.com/`
- **Redirect URLs**: add `https://coding.haiedutech.com/` and keep the old `https://hainguyen-python.github.io/adaptive-programming-lab/`
  for a few weeks (confirmation and reset links already sent still point to it). No wildcards.
- If Google, Apple or Facebook sign-in is on: add `https://coding.haiedutech.com` to each provider's authorized
  JavaScript origins (the Supabase callback address does not change).

Without this, the links in sign-up and password-reset emails open the wrong address or an error page.

## 4. Edge Functions

The `tutor` and `account` functions only answer requests from allowed origins. `supabase/functions/tutor/index.ts` and
`account/index.ts` now list `https://coding.haiedutech.com` (and still the old address and the local test address).
**Redeploy both** (paste each `index.ts` into the dashboard function and Deploy). Until you do, Nova and
"Delete account" fail with "origin" on the new domain.

## 5. Other places that know the address

- **Paddle** (when Pro is on sale): add `coding.haiedutech.com` as the approved website; the webhook address
  (the Supabase function URL) does not change.
- **Email sender / templates** (Authentication > Emails): use the new name in the text. The SMTP sender domain should be
  `haiedutech.com` with SPF, DKIM and DMARC set up (see "Launch configuration" in `docs/SETUP.md`).
- **Research study links** you already sent keep working through the redirect, but give participants the new address.

## 6. People who already used the old address

Browsers keep progress per address. Progress that lives only in a browser at the old address is **not** visible at the
new one, and after the redirect it can no longer be reached. So before step 2:
- ask testers to **sign in** (their progress is then in the cloud and comes back at the new address), or to use
  Settings > Back up my progress to save a file and restore it at the new address;
- people who installed the app to their home screen need to open the new address and install it again.

## 7. Check it

`node tools/launch-check.mjs` reports whether the domain answers, which version it runs, and whether the `tutor` function
accepts the new origin (that means step 4 is done). Then run the 8-step sign-up test in `docs/SETUP.md`
("Test sign-up and sign-in before you announce the launch") on the new address.
