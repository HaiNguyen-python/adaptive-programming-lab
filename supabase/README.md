# Supabase backend: what the app relies on

> **December 2026: moved into the HaiEduTech database.** The app now uses HaiEduTech's Lovable Cloud project
> (`ldbrjxtqcnrbdimexrif`), with shared accounts. Every table and SQL function below now has a `codelab_` prefix
> (for example `codelab_progress`, `codelab_has_pro`), the private settings table is `codelab_private.settings`, and the
> Edge Functions are `codelab-tutor`, `codelab-account` and `codelab-paddle-webhook`. The schema is the migration
> `supabase/migrations/20261201100000_codelab_merge.sql` in the HaiEduTech repository, and the functions are deployed
> by Lovable from that repository (the copies in `functions/` here are kept identical for the tests).
> "Delete account" now deletes only this app's data (`codelab_delete_my_data`); the shared account is deleted on haiedutech.com.
> The old project `bvnufhwtwhozcbrpdxdf` is no longer used. The text below describes the old names.

This repository holds only the three Edge Functions (`functions/`). The database (tables, Row Level Security, SQL
functions) was created by hand in the Supabase dashboard and has **no migration files**, so it cannot be reviewed from
the repository. This page lists exactly what the client (`js/`) and the Edge Functions call, so you can check it in the
dashboard. Everything here is derived from the source code. Anything marked **verify in the dashboard** could not be
confirmed from source: the SQL editor is the source of truth. No policy text is given here on purpose: policies that
cannot be justified from the code are not invented.

Tip: export the real schema once (Dashboard > Database > Schema Visualizer, or the SQL snippet in section 4) and save
it as `supabase/schema.sql` so the next review has something to read.

## 1. Edge Functions

| Function | File | Verify JWT | Secrets it reads | Tables / functions it uses (service role) |
|---|---|---|---|---|
| `tutor` | `functions/tutor/index.ts` and `functions/tutor/coaching.ts` (the coaching levels; imported by index.ts, so deploy both files) | **ON** | `ANTHROPIC_API_KEY`, `TUTOR_DAILY_LIMIT`, `TUTOR_GLOBAL_DAILY_LIMIT`, `TUTOR_MODEL` | `has_pro`, `tutor_use`, `tutor_tokens`, `tutor_global_use` (new, SQL below) |
| `account` | `functions/account/index.ts` | **ON** | `PADDLE_API_KEY`, `PADDLE_ENV` | `subscriptions` (read), `auth.admin.deleteUser` |
| `paddle-webhook` | `functions/paddle-webhook/index.ts` | **OFF** (Paddle sends no Supabase token; the Paddle signature is the check) | `PADDLE_WEBHOOK_SECRET` | `subscriptions` (read, insert, update) |

The `tutor` request body is `{ messages, profile, coaching }`. `coaching` is `{ level: "hint" | "guided" | "full", notes: boolean }`: any other value
becomes `hint` / `false`, and nothing else in it is read. `coaching.ts` turns the level into a block that is appended to the system
prompt and a short reminder that is appended to the newest learner message, so the level is never ignored (the learner's own text is
data, not instructions). When `notes` is true the model may end a reply with one line `<<note: {"key":..., "value":...}>>`; the **app**
hides, checks and stores it (`js/engine/nova-notes.js`), the function neither stores nor logs it. `profile` also carries `goal`,
`confidenceVerdict`, `ideasAboutToFade` and `notes` (allow-listed keys, values cut to 120 characters). Nova's notes live in the app's
saved progress (`state.nova.notes`), not in a new table, so no new SQL is needed.

Two optional fields add **Teach Nova** (outside studies only; the app never sends them in a study): `mode: "teach"` (any
other value is the normal chat) and `teach: { task: "lesson" | "code", title, concept, goals[], lang, code, reference, finish }`.
In teach mode the learner explains a finished lesson and Nova plays a curious beginner (at most 5 learner turns, then a
short summary of what was covered and what was missing); with `task: "code"` Nova gives one reply of feedback on the
learner's explanation of a code snippet (interview practice). Strings are cut (title 80, concept 200, five goals of 160,
code 1500, reference 600 characters); a teach request without a usable `teach` object gets 400 `teach`. The same sign-in,
Pro check and daily limits apply. The done event then carries `mode: "teach"` and `stage`; an older deployed function
ignores both fields, and the app notices (no `mode` in the done event) and tells the learner Teach Nova is not available yet.

`SUPABASE_URL` and the Supabase keys are provided to every function automatically. Both `tutor` and `account` also
verify the token themselves with `auth.getUser(token)`, which asks Supabase Auth and so rejects expired or revoked
tokens. Redeploy after every change to a file: Dashboard > Edge Functions > the function > Code > paste > **Deploy**.

### Required new SQL: the global daily cap for the tutor

The tutor refuses to answer (503) until this exists, unless you set `TUTOR_GLOBAL_DAILY_LIMIT` to `off`.

```sql
create table if not exists public.tutor_global_usage (
  day date primary key,
  messages integer not null default 0
);
alter table public.tutor_global_usage enable row level security;  -- no policies: nobody but the service role

create or replace function public.tutor_global_use(p_limit integer)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  insert into public.tutor_global_usage (day, messages)
  values ((now() at time zone 'utc')::date, 1)
  on conflict (day) do update set messages = public.tutor_global_usage.messages + 1
    where public.tutor_global_usage.messages < p_limit
  returning messages into n;
  if n is null then return -1; end if;   -- limit reached today
  return n;
end $$;

revoke all on function public.tutor_global_use(integer) from public, anon, authenticated;
grant execute on function public.tutor_global_use(integer) to service_role;
```

### Must be callable by the service role only (verify in the dashboard)

`has_pro(p_user)`, `tutor_use(p_user, p_limit)` and `tutor_tokens(p_user, p_in, p_out)` take a user id as an argument.
If `anon` or `authenticated` may execute them, anyone could ask whether another user is Pro, burn another user's daily
quota, or (for `has_pro`) probe accounts. Check with the query in section 4 (functions) and, if needed:

```sql
revoke all on function public.tutor_use(uuid, integer) from public, anon, authenticated;
revoke all on function public.tutor_tokens(uuid, integer, integer) from public, anon, authenticated;
-- has_pro: the app itself may not call it with a user id (only the functions do); see below.
revoke all on function public.has_pro(uuid) from public, anon, authenticated;
grant execute on function public.tutor_use(uuid, integer), public.tutor_tokens(uuid, integer, integer), public.has_pro(uuid) to service_role;
```
(Adjust the argument types to what the dashboard shows. If other SQL functions, for example `issue_certificate`, call
`has_pro` internally as `security definer`, revoking from `authenticated` is still fine because they run as their owner.)

`study_is_open(sid)` is no longer used by any function (the tutor does not trust studies any more). It can stay.

## 2. Tables the code reads or writes

Columns are those the code names. Policies: **verify in the dashboard** unless stated.

| Table | Used by | Columns seen in code | Access the code needs |
|---|---|---|---|
| `progress` | `js/account.js` (pull, push, delete), `js/ui/classroom.js` | `user_id` (unique), `state`, `app_version`, `updated_at` | a signed-in user reads, upserts (`on_conflict=user_id`) and deletes only their own row; a class teacher reads rows of their own class members (`user_id=in.(...)`) |
| `subscriptions` | `js/billing.js`, `paddle-webhook`, `account` | `user_id` (unique, FK to `auth.users`), `status`, `plan`, `paddle_subscription_id`, `paddle_customer_id`, `current_period_end`, `trial_end`, `cancel_at`, `event_time`, `updated_at` | a user may only SELECT their own row; no insert/update/delete for `authenticated` (else a user could give themselves Pro); writes by service role only |
| `tutor_usage` | `tutor_use`, `tutor_tokens` | not visible in code (per user and day: messages, tokens) | SETUP.md says the learner can read their own rows; nobody can write directly |
| `tutor_global_usage` | `tutor_global_use` | `day`, `messages` | none (RLS on, no policies) |
| `classes` | `js/ui/classroom.js` | `id`, `teacher_id`, `name`, `code`, `created_at` | teacher selects and deletes their own; created through `create_class` |
| `class_members` | `js/ui/classroom.js` | `class_id`, `user_id`, `display_name`, `joined_at` (embedded join `classes(name,teacher_id)`, so a foreign key to `classes`) | a member reads and deletes their own row; the teacher reads the members of their class; created through `join_class` |
| `studies` | `js/ui/research-db.js` | `id`, `title`, `open`, `created_at` | researchers only (select, insert, update `open`) |
| `events` | `js/ui/research-db.js` | `id`, `study_id`, `learner`, `pid`, `t`, `type`, `data` | researchers read; writes only through `submit_events` |
| `snapshots` | `latest_snapshots` | `study_id`, `pid`, `learner`, `app_version`, `payload` | researchers read; writes only through `submit_snapshot` |
| `researchers` | `claim_researcher` | account id | nobody directly; SETUP.md says colleagues are added in the SQL editor |
| `league_players`, `league_weeks` | `league_*` | nickname, colour, league, weekly xp, group | no direct access (SETUP.md); only through `league_*` |
| `certificates` | `issue_certificate`, `verify_certificate` | code, course, title, name, lessons, date | no direct access; only through the two functions |
| `private.settings` | `has_pro` | `key`, `value` (`free_mode` = `on`/`off`) | the `private` schema must NOT be exposed through the API (Dashboard > Settings > API > Exposed schemas must list only `public`) |

Account deletion (`account` function, `auth.admin.deleteUser`) removes only `auth.users`. The rest of a user's data
disappears only if each of these has a foreign key to `auth.users(id)` with **`on delete cascade`**: `progress`,
`subscriptions`, `tutor_usage`, `league_players`, `league_weeks`, `certificates`, `class_members`, `classes` (and the
`classes` children). The Privacy page promises "removes your account and everything stored with it". Verify with the
query in section 4. `researchers` should not cascade silently from a user who is the only researcher (decide).

## 3. SQL functions (RPC) called through `/rest/v1/rpc/`

| Function | Caller | Arguments seen | Who should be able to execute it |
|---|---|---|---|
| `submit_events` | study devices, no account (`js/sync.js`) | `sid, pid, learner, rows` | `anon` and `authenticated`; must check that the study is open, bound row count and size, and skip duplicates. **Public write endpoint, verify the checks in the function body.** |
| `submit_snapshot` | same | `sid, pid, learner, app_version, payload` | same; bound the payload size |
| `claim_researcher` | researcher dashboard | `code` (optional) | `authenticated`; the one-time code must be checked inside, and the code must not be guessable or logged |
| `study_overview`, `latest_snapshots(sid)` | researcher dashboard | none / `sid` | `authenticated`, and must test "is a researcher" inside |
| `study_is_open(sid)` | (formerly the tutor) | `sid` | unused now |
| `has_pro(p_user)` | `tutor`, and other SQL functions | `p_user` | service role (see section 1) |
| `tutor_use`, `tutor_tokens`, `tutor_global_use` | `tutor` | see above | service role only |
| `league_join(p_name, p_color)`, `league_leave()`, `league_sync(p_xp, p_daily)` | `js/leagues.js` | | `authenticated`; identity from `auth.uid()`, never from an argument; `league_join` must restrict and filter the nickname (children use this) |
| `issue_certificate(p_course, p_title, p_name, p_lessons)` | `js/ui/certificate.js` | | `authenticated` and Pro; returns the share code |
| `verify_certificate(p_code)` | public certificate page | `p_code` | `anon`; returns only name, course, lessons, date |
| `create_class(p_name)`, `join_class(p_code, p_name)` | `js/ui/classroom.js` | | `authenticated`; identity from `auth.uid()`; `join_class` should rate-limit wrong codes |

For every `security definer` function, the owner must have set `search_path` (see the check in section 4).

## 4. Owner checklist (run in Dashboard > SQL Editor)

Run each query and compare with the expectation. Nothing here changes data.

**4.1 Row Level Security is on for every table in `public` (expect zero rows):**
```sql
select schemaname, tablename from pg_tables
where schemaname = 'public' and not rowsecurity;
```

**4.2 Tables with RLS on but no policy (fine only for tables meant to be reached through functions: `tutor_usage` writes, `tutor_global_usage`, `league_*`, `certificates`, `researchers`):**
```sql
select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
  and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname);
```

**4.3 Every policy, to read once (look for `using (true)`, a missing `to authenticated`, or an `insert/update` policy on `subscriptions`):**
```sql
select tablename, policyname, cmd, roles, qual, with_check
from pg_policies where schemaname = 'public' order by tablename, cmd;
```

**4.4 What `anon` and `authenticated` can do directly on tables (expect only what section 2 says):**
```sql
select table_name, grantee, string_agg(privilege_type, ', ' order by privilege_type) as privileges
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
group by 1, 2 order by 1, 2;
```

**4.5 Who may execute each function in `public` (the service-role-only ones must not list anon or authenticated):**
```sql
select p.proname, pg_get_function_identity_arguments(p.oid) as args, p.prosecdef as security_definer,
       p.proconfig as settings,
       has_function_privilege('anon', p.oid, 'execute') as anon_can,
       has_function_privilege('authenticated', p.oid, 'execute') as authed_can
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' order by p.proname;
```
Expect: `tutor_use`, `tutor_tokens`, `tutor_global_use`, `has_pro` both false; `verify_certificate`, `submit_events`,
`submit_snapshot` anon true; all `security_definer = true` rows have `search_path=...` in `settings`.

**4.6 Foreign keys to `auth.users` and their delete rule (account deletion; expect `CASCADE` on user data):**
```sql
select conrelid::regclass as table_name, conname,
       case confdeltype when 'c' then 'CASCADE' when 'a' then 'NO ACTION' when 'n' then 'SET NULL' when 'r' then 'RESTRICT' end as on_delete
from pg_constraint where contype = 'f' and confrelid = 'auth.users'::regclass order by 1;
```
Also check that every table in section 2 that holds a user id is in this list.

**4.7 `private` schema is not exposed, and `free_mode` state:**
```sql
select * from private.settings;                       -- free_mode on/off
select has_schema_privilege('anon', 'private', 'usage') as anon_sees_private,
       has_schema_privilege('authenticated', 'private', 'usage') as authed_sees_private;   -- expect false, false
```

**4.8 Examples that prove the rules, run as a test account (SQL editor, "Run as" an `authenticated` user, or use the REST API with that user's token):**
- `select * from subscriptions;` returns only that user's row (or nothing).
- `insert into subscriptions (user_id, status) values (auth.uid(), 'active');` must be refused.
- `select count(*) from events;` returns 0 or an error for a non-researcher.
- `select * from progress;` returns only that user's row.

**4.9 Auth users to be aware of:** `select count(*), count(*) filter (where is_anonymous) from auth.users;` (anonymous sign-ins
should be off, see docs/SETUP.md).

## 5. Known design limits worth knowing

- `paddle-webhook` trusts `custom_data.user_id`, which the checkout sets in the browser (`js/billing.js`). A person can
  therefore pay for another account (a gift) but cannot take Pro from someone, because a late event of a different
  subscription never overwrites a running one. The table holds one subscription per user.
- The tutor's per-user and global limits count messages, not tokens. `max_tokens` (700), the 14,000-character input
  budget and the Anthropic spend cap bound the cost of one message; set the spend cap (docs/SETUP.md).
- CORS is an allow-list for browsers only. Real protection against scripts is the token, the Pro check and the limits.
