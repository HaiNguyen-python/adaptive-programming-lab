# Web Application Security course: shared brief

Read `docs/CONTENT_GUIDE.md` first (all of it: step kinds, text rules, hints, worked example, pool, the Python notes in
section 7). Then read `docs/SECURITY_BRIEF.md` (the Foundations course this one builds on: its rules in sections 2 to 4
apply here unless this brief says otherwise) and `docs/DSA_BRIEF.md` section 1 (rules that keep code identical
everywhere). Reference lessons: `content/security/u4-safe-input-output.js` (tone, the `PETS` / `RUNQ` shared-constant
pattern, how an attack is shown and then fixed) and `content/fullstack/u7-users-and-security.js` (cookies, CORS and CSRF
as already taught in JavaScript: do not contradict them).

This course is `appsec` (`content/appsec/`, lesson ids start with `as-`, unit ids `as-u1` to `as-u8`), title
"Web Application Security", course language **Python** (`lang: 'python'`). Level: **Professional** (field
Cybersecurity; Beginner = the Python and Linux courses, Foundations = the `security` course).

## 0. Why this syllabus (what employers expect)

Job adverts for junior application security engineers, security-minded developers and security champions ask for the
same core, again and again: know the **OWASP Top 10** and fix each item in real code; **threat model** a feature before
it is built; **review code** and trace untrusted data from where it enters to where it is used; understand
**authentication, sessions and tokens** (cookies, JWT, MFA, reset flows); read and set **security headers** (CSP, HSTS,
cookie attributes); **triage findings** (CVE, CVSS, SBOM, "do we use the vulnerable part?"); know the **OWASP API
Security Top 10**; and write a clear **finding report** with severity and a fix. Industry frameworks used for this
picture: the OWASP Top 10 (2021), the OWASP API Security Top 10 (2023), the OWASP ASVS (verification requirements) and
the NICE Workforce Framework's secure software and vulnerability analysis work roles. The syllabus follows that order of
work: design (threat model) first, then the big bug classes, then identity, then supply chain and triage, then
configuration and review, then a capstone that is a small, complete review engagement.

What the learner already knows (do not re-teach, refer back in one sentence): everything in `security` (CIA, risk,
least privilege, salted and stretched hashes, HMAC, `compare_digest`, allow-lists with `re.fullmatch`, the toy
`run_query`, `html.escape`, `posixpath.normpath` path checks, RBAC, ownership checks, log counting, sliding-window
detection, rate limiting, secrets in settings, version tuples, first-match firewall rules, phishing links) and
`fullstack` u7 (cookie and session basics, same origin, CORS, CSRF token idea). Python level: functions, dicts, lists,
comprehensions, `try` / `except`, bytes vs str, f-strings, simple classes. This course goes **deeper and wider**: real
SQLite, encoding by context, CSP evaluation, SameSite rules, JWT, TOTP, SBOM and CVSS, SSRF, SAST with `ast`.

## 1. Ethics and safety (non-negotiable; say it in `as-landscape` and in every attack lesson)

- **Defensive and educational only.** The learner is the developer or reviewer who finds, fixes and detects. Every
  lesson that shows an attack also shows (a) the fix and (b) how a defender would notice it (a log line, a test, a
  review rule). No attack lesson ends on the attack.
- **Vulnerable code lives only in tiny sandboxed functions and an in-memory SQLite database** that the snippet itself
  creates (`sqlite3.connect(":memory:")`). No real targets, no real URLs, no real products, no real CVEs presented as
  "how to attack X".
- **Never**: working exploit chains against real software, payload lists, filter or WAF bypass catalogues, blind or
  time-based extraction techniques, database fingerprinting, real malware, ways to hide from logs or detection,
  credential cracking, phishing kits, anything that targets a real person or company. One example input per idea is
  enough (the classic `' OR '1'='1`, `<script>` in a comment, `../` in a file name), shown to explain why the fix
  works.
- Say once per attack lesson (one sentence is enough, vary the wording): "Only test systems you own or have written
  permission to test." The `as-landscape` lesson explains **scope and rules of engagement** (written permission, agreed
  scope, stop and report when you find real data) and **responsible disclosure** (report privately to the owner, give
  time to fix; `security.txt` named as how sites say where to report).
- **Mixed-age audience.** Professional courses are written for adults but children may open them, so all content-guide
  rules stay: calm tone, no fear, no "hacker" glamour, no violence words (no "kill", "weapon", "victim"; say "the
  user", "the person affected"). The other side is "an attacker" or "someone"; never "evil" or "bad guy". Stories are
  workplace-friendly and invented (club booking app, library API, school sports league, pet shelter portal).

## 2. Python rules (in addition to SECURITY_BRIEF section 2 and DSA_BRIEF section 1)

Lessons are checked with CPython 3.15 by `node tools/verify-content.mjs` and run for learners in **Pyodide 0.26.4
(Python 3.12.1)**. What really works in the learner's browser was probed (see section 9). Allowed modules:

| module | use for | notes |
|---|---|---|
| `hashlib` | `sha256`, `sha384` (SRI), `sha1` (only inside HOTP / TOTP, which RFC 4226 / 6238 define with SHA-1) | **No `pbkdf2_hmac` and no `scrypt`**: they do not exist in Pyodide (AttributeError). Slow password hashes appear only in norun "Real tools" cards. Never `md5` except one mcq-free teach card that says it must not be used. |
| `hmac` | `hmac.new(key, msg, hashlib.sha256)`, `compare_digest` | |
| `base64` | `urlsafe_b64encode` / `decode` (JWT), `b32decode` (TOTP secrets), `b64encode` (SRI) | JWT strips `=` padding; show the helper that adds it back |
| `json` | always `json.dumps(x, sort_keys=True)` or with explicit `separators=(",", ":")` when bytes must be exact (JWT) | |
| `re`, `string`, `collections`, `math`, `struct` | | `struct` only for TOTP dynamic truncation (`">I"`) |
| `html` | `html.escape(s)` (quote=True is the default: escapes `& < > " '`, `'` becomes `&#x27;`) | |
| `urllib.parse` | `urlsplit`, `urlunsplit`, `quote`, `unquote`, `parse_qsl`, `urlencode` | edge cases must be checked in Pyodide too (section 2.1) |
| `posixpath` | `normpath`, `join`, `commonpath` | |
| `ipaddress` | `ip_address`, `ip_network`, `in` | **never print `.is_private`, `.is_global`, `.is_reserved`**: their results changed in 3.12.4 and 3.13, so Pyodide 3.12.1 and CPython 3.15 disagree for some addresses. Use explicit networks (`ip_network("10.0.0.0/8")`) instead. |
| `shlex` | `quote`, `split`, `shlex(s, punctuation_chars=True)` | |
| `ast` | `parse`, `walk`, `isinstance(node, ast.Call)`, `.lineno` | never print `ast.dump` (changes between versions) |
| `sqlite3` | in-memory databases only | **Conditional, see section 2.2.** |
| `secrets` | named in text; in code only where the output does not depend on the value (`len(secrets.token_urlsafe(16))`) | |
| `random` | only in `as-crypto-failures`, with `random.seed(...)`, to show that a seeded generator is predictable | |

Banned: `os`, `sys`, `subprocess`, `socket`, `time`, `datetime.now()` / `today()`, `pickle`, `marshal`, `shelve`,
`http.cookies` (its `Set-Cookie` output changed in 3.14), `urllib.request`, `ssl`, `xml` (no XXE demos; XXE is named in
text only), `eval` / `exec` (they appear only in a spot item as the line that must go, and the buggy version must not run
anything harmful: it prints a toy message).

### 2.1 Edge-case parsing must match Pyodide

`urllib.parse` and `ipaddress` got security fixes between 3.12.1 and 3.15. The verifier runs only 3.15, so any item that
depends on an **edge case** (userinfo `user@host`, backslashes, percent-encoded dots, IPv6 brackets, odd ports, leading
spaces or control characters, decimal or octal IP spellings) must also be run in Pyodide before you commit it:

```
node tools/browser-check.mjs --page index.html --eval "import('/js/run/runners.js').then(m=>m.run('python', CODE)).then(r=>{window.__r=JSON.stringify(r)})" --wait "!!window.__r" --read "window.__r"
```

(`CODE` is the snippet as a JSON string; build it with `node -e` and `JSON.stringify`). If the two disagree, drop the
case. Prefer cases that every version agrees on: `http://example.com@203.0.113.9/` has hostname `203.0.113.9`;
`urlsplit("HTTP://Shop.EXAMPLE:8080/a").hostname` is `shop.example`.

### 2.2 SQLite (decision needed before unit 2 is written)

The app's Pyodide does **not** load `sqlite3` today (`import sqlite3` gives `ModuleNotFoundError` in the browser; CPython
has it, so the verifier would pass and learners would fail). Pyodide ships `sqlite3` as a separate package: a direct test
with `pyodide.loadPackage('sqlite3')` on the same Pyodide 0.26.4 works (SQLite 3.39.0, parameters and `fetchall`
behave as in CPython). Enabling it should be a one-line change (add `sqlite3: 'sqlite3'` to `DATA_MODULES` in
`js/run/runners.js`, so it is loaded like numpy the first time code imports it; the "data libraries" error text there
would then also cover it). **Writer A: do not write `import sqlite3` until the lead confirms this
change is in.** If it is not made, unit 2 uses the Foundations-style toy `run_query` for runnable items and shows real
`sqlite3` only in norun cards (and the brief's "real SQLite" promise becomes an open item).

When enabled, every SQLite snippet starts with exactly this shared constant (define it at the top of the unit file as
`const DB = [...]` and spread it: `code: [...DB, ...]`):

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE m(id, name, role, note)")
db.executemany("INSERT INTO m VALUES (?,?,?,?)", [
    (1, "mia", "member", "likes chess"),
    (2, "leo", "member", "plays drums"),
    (3, "ana", "admin", "door code 4417")])
```

(7 lines, so 5 are left for the item; a second table `b(id, owner, room)` may be added in a lesson that needs it, with
the same pattern.) Rules: print `fetchall()` results or `[r[0] for r in rows]`; add `ORDER BY id` whenever more than one
row can come back; only portable SQL (no `RETURNING`, no JSON functions, no window functions: the SQLite version in the
browser is older than CPython's); errors as type only (`sqlite3.OperationalError`, `sqlite3.ProgrammingError`), never
the message. Note: Python's `execute` runs one statement only, so "stacked queries" do not work here. Do **not** teach
that as protection: other drivers allow them, and one statement is enough to leak data.

### 2.3 Code shape

- Snippets at most 12 lines (the verifier hard limit is 14), lines at most 40 characters where possible, 48 warns,
  64 fails. Shared constants (`DB`, `USERS`, `BOOKINGS`, helpers like `b64url`) go at the top of the unit file and
  are spread into `code`, as `PETS` / `RUNQ` are in `content/security/u4-safe-input-output.js`. Every spread helper
  is visible to the learner, so keep helpers short and named clearly.
- Deterministic: no clock, no randomness (except the seeded `random` demo), times are integers in the data
  (`now = 1000`), tokens and keys are fixed invented strings (`KEY = b"demo-key-not-real"`).
- Print sets and dict keys only through `sorted`; print dicts with `json.dumps(..., sort_keys=True)` when order matters.
- Addresses and names as SECURITY_BRIEF section 2: documentation ranges `192.0.2.0/24`, `198.51.100.0/24`,
  `203.0.113.0/24`, private ranges, plus `127.0.0.1` and `169.254.169.254` (named as "the cloud metadata address" in
  the SSRF lesson only). Domains: `example.com`, `example.org`, names ending `.example` or `.test`
  (`clubhub.example`, `api.clubhub.example`, `games.test`). Never a real brand, product, site or person.
- CVE-style ids are **invented and clearly so**: `CVE-2099-0101`, `CVE-2099-0102` ... (year 2099), and package names
  end in `-demo` (`parsekit-demo`, `calendar-demo`). Say once in `as-components` that these are invented.

### 2.4 Shell transcripts

This course needs almost none. The only planned one is `sha256sum` in `as-integrity` (coreutils exist in the Linux
course image, so it can be checked today with `tools/linuxrun.mjs`). Anything that cannot be run (`curl -I`,
`openssl`, a scanner) is shown as a norun card with **commands only, no output lines**, and `lang: 'shell'` for
highlighting. Do not set `shell: true` (in a non-shell course that sends the item to the Git checker). When
`docs/VERIFY_TOOLS.md` exists, follow it for verified transcripts instead.

## 3. Shared conventions (both writers use exactly these)

- **The app.** "ClubHub", a booking site for school clubs at `https://clubhub.example`, with an API at
  `https://api.clubhub.example`. A second, unrelated site used as "another site" is `https://games.test`.
- **Users**: `USERS = {"mia": {"id": 1, "role": "member"}, "leo": {"id": 2, "role": "member"}, "ana": {"id": 3, "role": "admin"}}`
  (wrap across lines). Other invented names from many cultures may appear in single items.
- **Bookings**: `BOOKINGS = {7: {"owner": "mia", "room": "art"}, 8: {"owner": "leo", "room": "music"}}`.
- **A request** is a dict: `{"method": "GET", "path": "/bookings/7", "user": "mia", "headers": {...}, "query": {...}, "body": {...}}`.
  Header names inside these dicts are **lowercase** (as in the fullstack course), for example `"cookie"`, `"origin"`.
  In prose and in real-header teach cards, use the standard spelling (`Content-Security-Policy`).
- **A response** is `{"status": 200, "headers": {...}, "body": "..."}`. Status codes: 400 bad input, 401 not logged in,
  403 logged in but not allowed, 404 not found (and also used on purpose to avoid saying a record exists), 429 too many
  requests.
- **Decision functions deny by default** and return `(True, "ok")` or `(False, "reason")` from unit 4 on (units 1 to 3
  may return `True` / `False`). The reason strings are short lowercase phrases: `"not owner"`, `"bad token"`.
- **OWASP references** are always written with the year: `A03:2021 Injection`, `API1:2023 Broken Object Level
  Authorization`. CWE ids in the form `CWE-89`.
- Terms bolded on first use in the lesson that owns them (glossary owner in brackets in the syllabus). Use them
  consistently afterwards: **source** (where untrusted data enters), **sink** (where it is used in a dangerous way),
  **trust boundary**, **encoding by context**, **allow-list**, **parameterised query**, **finding**.

## 4. Item guidance

- Lesson shape exactly as SECURITY_BRIEF section 4 / CONTENT_GUIDE: 9 to 12 steps, starting with `teach` (2 to 4 teach
  cards), at least 5 practice items with at least one `predict`, one `fill`, one `order` or `spot`, and a final
  `write`; two hints on every `fill`, `order` and `write`; `explain` on every practice item; one `worked` example of a
  different problem of the same kind as the `write`; a pool of **10** (mcq, predict, fill, spot; new stories and
  values; at least 4 fills or typed predicts; the 5 most representative first).
- **The attack-fix-detect pattern** for every vulnerability lesson: teach the vulnerable sink with one input that
  changes its meaning (printed, against the toy code) -> predict what it does -> teach the fix -> fill or spot the fix
  -> a short note or item on detection (a log line, a test case, a review rule) -> write the safe version.
- `spot` items are the heart of a professional course: "tap the line a reviewer would flag". The buggy version must
  print something different from the fixed one and must never do anything outside the snippet.
- `write` tasks: `expectOutput` plus `mustUse` / `mustNotUse` (for example `mustNotUse: [{ re: 'f"SELECT', msg: 'Do not build the query with an f-string.' }]`).
  Test them with two valid solutions and one cheat.
- Wrong mcq options are real professional misconceptions, each with a `why` (examples per lesson below).
- Facts modest and true: "makes it much harder", "is one layer". Never "unhackable", "100 percent safe".
- "Real tools" norun cards name, neutrally and without claims: parameterised queries in common drivers, ORMs, template
  engines with auto-escaping, Argon2id / bcrypt / scrypt / PBKDF2, OWASP ZAP and Burp Suite (as tools professionals use
  **with permission** on their own test environments), Semgrep and CodeQL (SAST), Dependabot-style dependency bots and
  OSV (dependency advisories), CycloneDX and SPDX (SBOM formats), Sigstore (signing). No version numbers, no prices.

## 5. Accuracy checklist (check every claim against this)

**OWASP Top 10 2021** (use these exact numbers and names): A01 Broken Access Control, A02 Cryptographic Failures,
A03 Injection (includes XSS since 2021), A04 Insecure Design, A05 Security Misconfiguration, A06 Vulnerable and Outdated
Components, A07 Identification and Authentication Failures, A08 Software and Data Integrity Failures, A09 Security
Logging and Monitoring Failures, A10 Server-Side Request Forgery. OWASP has since published a 2025 edition with a
different order and some new categories: say that it exists in one sentence in `as-landscape`, never mix numbers from two
editions, and always write the year.

**OWASP API Security Top 10 2023**: API1 Broken Object Level Authorization, API2 Broken Authentication, API3 Broken
Object Property Level Authorization (covers excessive data exposure and mass assignment), API4 Unrestricted Resource
Consumption, API5 Broken Function Level Authorization, API6 Unrestricted Access to Sensitive Business Flows, API7 Server
Side Request Forgery, API8 Security Misconfiguration, API9 Improper Inventory Management, API10 Unsafe Consumption of
APIs.

**STRIDE**: Spoofing (breaks authentication), Tampering (integrity), Repudiation (non-repudiation: proving who did
what), Information disclosure (confidentiality), Denial of service (availability), Elevation of privilege
(authorisation).

**Headers and cookies** (exact spelling):
- `Content-Security-Policy` (and `Content-Security-Policy-Report-Only`, which only reports). Directives:
  `default-src`, `script-src`, `style-src`, `img-src`, `connect-src`, `object-src`, `base-uri`, `form-action`,
  `frame-ancestors`. Keywords are quoted: `'self'`, `'none'`, `'unsafe-inline'`, `'nonce-...'`, `'strict-dynamic'`.
  `script-src` falls back to `default-src` when missing; `frame-ancestors`, `base-uri` and `form-action` do **not**
  fall back. CSP is a second layer: it never replaces output encoding. `'unsafe-inline'` lets injected inline scripts
  run, so it undoes most of the XSS protection (a nonce or hash is the fix).
- `Strict-Transport-Security: max-age=31536000; includeSubDomains` (`preload` optional, only after reading the preload
  rules). Browsers ignore it when it arrives over plain HTTP. It does not protect the very first visit unless preloaded.
- `X-Content-Type-Options: nosniff`; `X-Frame-Options: DENY` (older; CSP `frame-ancestors 'none'` is the modern
  control); `Referrer-Policy: strict-origin-when-cross-origin` (the default in current browsers); `Permissions-Policy`.
  `X-XSS-Protection` is obsolete: do not recommend turning it on.
- `Set-Cookie` attributes: `Secure`, `HttpOnly`, `SameSite=Strict|Lax|None`, `Path`, `Domain`, `Max-Age`, `Expires`.
  `SameSite=None` requires `Secure`. Prefix `__Host-` requires `Secure`, `Path=/` and no `Domain`; prefix `__Secure-`
  requires `Secure`. `HttpOnly` stops page scripts from reading the cookie; it does **not** stop XSS from acting as the
  user. Several browsers treat a cookie without `SameSite` as `Lax`, but not all: always set it.
- `SameSite=Lax` still sends the cookie on a top-level navigation with a safe method (a GET link from another site), so
  state-changing actions must never use GET. A "site" is the scheme plus the registrable domain (real browsers use the
  Public Suffix List; the course model uses the last two labels and says so). Same site is not the same as same origin.
- CORS relaxes the same-origin policy for reading responses; it is **not** a CSRF defence and does not block requests
  from being sent. `Access-Control-Allow-Origin: *` cannot be combined with credentials.

**Tokens and authentication**:
- A JWT is three base64url parts `header.payload.signature`; the payload is **signed, not encrypted**: anyone can read
  it. Verify in this order: the `alg` is the one you expect (allow-list, never trust the header to choose, never accept
  `none`), the signature with `hmac.compare_digest`, then `exp`, `nbf`, `iss`, `aud`. "Algorithm confusion" (a public
  key used as an HMAC secret) is explained in words only. Revoking a JWT before `exp` needs extra server state.
- Session ids: long and random (from a secure generator), new id after login (otherwise **session fixation**), server
  side expiry: an idle timeout and an absolute timeout, logout deletes the session on the server.
- HOTP is RFC 4226, TOTP is RFC 6238 with 30-second steps; RFC 4226 test vectors with the secret
  `b"12345678901234567890"`: counter 0 gives `755224`, counter 1 gives `287082`. TOTP at time 59 gives counter 1.
  Allow one step of clock drift at most; a used code must not be accepted twice. SMS codes are weaker than app codes
  and passkeys (phishing-resistant) are stronger: say it modestly.
- Password reset: a single-use random token, stored **hashed**, short expiry, the same reply whether or not the email
  exists, all sessions ended after the reset, never put the new password in an email.
- Password storage: SHA-256 alone is too fast; use Argon2id, scrypt, bcrypt or PBKDF2 with settings from current OWASP
  guidance (no numbers in lessons; they change).

**Crypto and integrity**: encoding is not encryption; hashing is not encryption; MD5 and SHA-1 must not be used for
signatures or passwords; ECB mode leaks patterns (words only); never invent your own crypto; `random` is predictable,
`secrets` is for security. HMAC proves integrity and authenticity only to holders of the shared key; a **digital
signature** (public key) lets anyone verify. Subresource Integrity values are `sha384-` + base64 of the SHA-384 digest.

**Components and scoring**: CVE ids look like `CVE-YYYY-NNNN` with 4 or more digits. CVSS is written with its version:
`CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H` scores **9.8**; with `S:C` it scores **10.0**;
`CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N` scores **6.1**. Severity bands (3.1): None 0.0, Low 0.1 to 3.9, Medium
4.0 to 6.9, High 7.0 to 8.9, Critical 9.0 to 10.0. CVSS measures severity, not risk: priority also depends on whether it
is exploited in the wild (the CISA KEV catalogue), how likely exploitation is (EPSS, from FIRST), and whether your app
reaches the vulnerable code. CVSS 4.0 (2023) exists and is computed differently: name it, do not compute it. The CVSS
3.1 formula (for `as-cvss`) must be copied from the FIRST specification, including its `Roundup` function; check the
three vectors above give 9.8, 10.0 and 6.1 in your code.

**SSRF**: validate the destination after parsing, by allow-list of hostnames where possible; if addresses must be
checked, check the **resolved address** against blocked networks (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`,
`192.168.0.0/16`, `169.254.0.0/16`, `::1`), refuse redirects or re-check each one, and remember DNS can change between
check and use (named "DNS rebinding", words only). A deny-list of strings like `"localhost"` is not enough.

**Misconceptions to use as wrong options (and never state as facts)**: "HTTPS stops SQL injection", "a WAF fixes the
bug", "hidden form fields cannot be changed", "a UUID in the URL is access control", "client-side validation is
enough", "`HttpOnly` stops XSS", "JWTs are encrypted", "escaping once with `html.escape` is right in every context",
"CORS protects against CSRF", "a long session is more user-friendly so it is fine", "removing the version banner fixes
an outdated server", "a CVSS 9.8 must always be fixed before a 7.5", "logging the whole request helps debugging".

## 6. Syllabus (ids are fixed once published; saved progress depends on them)

Glossary owner = the lesson that introduces and bolds the term. Runnable = what the items run.

### Unit 1, Secure design and threat modelling: `u1-secure-design.js` (`as-u1`) (A04:2021)
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `as-landscape` | The application security map | the OWASP Top 10 as a map | what AppSec is; the OWASP Top 10 2021 as data (`TOP10 = {"A01": "Broken Access Control", ...}`), map findings to categories, CWE ids; ethics, scope, rules of engagement, responsible disclosure, `security.txt` (glossary: **finding**, **scope**) | mcq: which category is a missing owner check; predict: lookup and sorted category list; write: count findings per category from a list of dicts, print sorted |
| `as-dataflow` | Data-flow diagrams and trust boundaries | modelling a system | a DFD as data: `elements` (external entity, process, data store) and `flows` (from, to, data); a **trust boundary** as a set of elements; find every flow that crosses a boundary (glossary: **trust boundary**, **source**, **sink**) | order: build the flows list; spot: a flow wrongly marked internal; write: print the flows that cross the boundary |
| `as-stride` | STRIDE: six questions per element | threat enumeration | STRIDE letters and the property each breaks; which letters apply to which element type (STRIDE per element, simplified table given in the card); generate threat rows `(element, letter)` for a DFD (glossary: **threat model**) | mcq on the property each letter breaks; fill the mapping dict; write: list threats for the boundary-crossing flows |
| `as-abuse-cases` | Abuse cases and security requirements | turning threats into requirements | user story vs **abuse case**; rate each threat with the risk score from `sec-threats-risk` (likelihood x impact) and turn the top ones into testable requirements (`"REQ-3: deny booking edits by non-owners"`); requirements as data with a test per requirement; ASVS named | order: triage steps; spot: a requirement that is not testable; write: sort threats by score and print the top 3 as requirements |

Pool guidance: new systems (library API, sports league site, shelter portal); classify flows, name the STRIDE letter
for a described threat, pick the testable requirement.

### Unit 2, Injection: `u2-injection.js` (`as-u2`) (A03:2021)
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `as-sqli` | SQL injection in a real database | how injection changes a query | `DB` seed; an f-string query returns one row for `mia` and every row for `x' OR '1'='1`; a second input that reads the `note` of another user shows the impact (confidentiality); the same query with `?` returns `[]`; detection: log and alert on database errors and unusual row counts (glossary: **injection**, **parameterised query**) | predict rows for normal and odd input; spot: the f-string line; write: the safe lookup with `?` (mustNotUse f-string or `+` in `execute`) |
| `as-sqli-defences` | Beyond placeholders | the full SQL defence | identifiers (table and column names, `ORDER BY`) cannot be parameters, so map them through an allow-list dict; `LIKE` wildcards in data; least-privilege database accounts (words); **second-order injection** (stored data used later in a query); ORMs still allow raw queries (norun card) | fill: allow-listed sort column; predict: what a bad sort key does (falls back to `id`); write: a search with `?` and an allow-listed `ORDER BY` |
| `as-command-injection` | Command injection | data reaching a shell | a command built as one string with `+` vs an argument list; `list(shlex.shlex(cmd, punctuation_chars=True))` shows `;` as its own token, the start of a second command (printed tokens only, nothing is run; note `shlex.split` has no such option and leaves `203.0.113.5;` as one word); the fix: no shell, a list of arguments, validate with `ipaddress.ip_address`; `shlex.quote` as a second layer; `subprocess.run([...])` without `shell=True` in a norun card | predict the tokens; spot the `shell=True`-style string build; write: a validator that accepts only an IP address and builds the argument list |
| `as-template-injection` | Template and format-string injection | user text used as a template | `str.format` with a user-chosen template reads attributes and keys: `"{cfg[api_key]}".format(cfg=settings)` prints a secret (toy dict); the fix: users choose values, never templates; `string.Template.safe_substitute` with an allow-listed dict; server-side template engines named in words | predict the leak; spot the line that formats a user template; write: render with `Template` and only allowed names |
| `as-file-paths` | File names, uploads and paths | path traversal beyond the basics | builds on `sec-safe-paths`: decode exactly once then check (`unquote` twice turns `%252e` into `.`), `posixpath.commonpath([base, full]) == base`, archive entries with `../` (**zip slip**, modelled as a list of names), uploads: allow-listed extensions, size limits, store under a generated name; symbolic links in words | predict the decoded path; fill the `commonpath` check; write: filter archive member names, print kept and refused |

Pool guidance: other tables (`b` bookings), other sinks (a log filter command, an email template), other encodings.

### Unit 3, Cross-site scripting and the browser: `u3-browser-side.js` (`as-u3`) (A03:2021, A05:2021)
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `as-xss-types` | Reflected, stored and DOM XSS | the three kinds of XSS | where the text comes from (query, database, page script) and where it lands; a toy page as a string; the impact in calm words (acting as the user in their session); detection: CSP reports (named), review rules (glossary: **XSS**, reflected, stored, DOM-based) | mcq: classify scenarios; predict the page string; spot the unescaped insertion |
| `as-encoding-contexts` | Encoding for each context | output encoding by context | HTML body and quoted attributes: `html.escape`; JavaScript string inside a page: `json.dumps(s)` **plus** replacing `<` with `<` (so `</script>` cannot end the block); URL parameter: `quote(s, safe="")`; URL in `href`: allow-list the scheme (`https`, `mailto`) after `urlsplit`, so `javascript:` is refused; unquoted attributes are never safe (glossary: **encoding by context**) | predict each encoder's output; fill the right encoder per context; write: a link renderer that checks the scheme and escapes the text |
| `as-csp` | Content Security Policy | a second layer against XSS | parse a CSP header into `{directive: [sources]}`; `script_allowed(csp, kind, value)` with fallback to `default-src`, `'self'`, `'none'`, nonces and `'unsafe-inline'`; why `'unsafe-inline'` weakens it; Report-Only for rollout; `frame-ancestors` does not fall back | predict allowed or blocked; spot the policy line with `'unsafe-inline'`; write: the evaluator for a nonce |
| `as-csrf-samesite` | CSRF and SameSite cookies | cross-site requests | a toy `site_of(url)` (last two labels of the host, stated as a simplification of the Public Suffix List); `cookie_sent(samesite, from_url, to_url, method, top_level)` for `Strict`, `Lax`, `None`; why GET must not change state; CSRF tokens checked with `compare_digest`; checking the `origin` header; CORS is not a CSRF defence (glossary: **same site**) | predict cookie sent or not for 4 cases; fill the Lax rule; write: a request check that requires a matching token and an allowed origin |

Pool guidance: new pages (shelter adoption form, library review box), new contexts, new policies.

### Unit 4, Access control and API security: `u4-access-control.js` (`as-u4`) (A01:2021, OWASP API 2023)
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `as-idor` | Object-level access (IDOR and BOLA) | checking every object | builds on `sec-ownership`: a handler `get_booking(user, booking_id)` that forgets the owner check; changing `7` to `8` in the path; guessable vs random ids (a random id is not access control); 404 vs 403 to avoid revealing existence; detection: log 403s per user and alert on many different ids (API1:2023) (glossary: **IDOR**, **BOLA**) | predict the leak; spot the missing check; write: the handler that returns `(False, "not owner")` |
| `as-function-level` | Function-level access | checking every action | admin-only endpoints reachable by members (API5:2023); a route table `{(method, path): required_role}` checked centrally, deny by default for unknown routes; hidden buttons are not protection; HTTP method matters (`DELETE` vs `GET`) | fill the route table; spot the route missing from the table that is allowed by default; write: the central checker |
| `as-mass-assignment` | Mass assignment and data exposure | object property level | updating a record from the whole request body lets a member set `"role": "admin"`; fix: an allow-list of writable fields per role; excessive data exposure: return only allow-listed fields (API3:2023) (glossary: **mass assignment**) | predict the changed record; fill the allow-list; write: `safe_update(record, body, allowed)` |
| `as-api-limits` | Resource limits and business flows | unrestricted consumption | page size caps (`min(limit, 50)`), per-key rate limits (reuse the token bucket from `sec-rate-limiting` in one line of text, then a quota per API key per day), request size limits, sensitive business flows (bulk booking of all rooms) need per-user limits (API4:2023, API6:2023); inventory of endpoints and old versions (API9:2023) | predict capped results; spot the uncapped `limit`; write: a quota checker that returns 429 |

Pool guidance: library loans API, sports results API; new resources and roles.

### Unit 5, Authentication and sessions: `u5-authentication.js` (`as-u5`) (A07:2021, API2:2023)
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `as-sessions` | Session management | the life of a session | session store dict; **session fixation** and the fix (new id after login); idle timeout and absolute timeout with integer times; server-side logout; detection: one session used from two far-apart addresses (words) | predict which sessions are valid at `now`; spot the login that keeps the old id; write: `is_valid(session, now)` with both timeouts |
| `as-cookies` | Cookie attributes | setting cookies safely | build `Set-Cookie` strings by hand (`"; ".join(...)`); audit a header for `Secure`, `HttpOnly`, `SameSite`; the `__Host-` prefix rules; what each attribute does and does not stop | predict the audit list; fill the attributes; write: `audit_cookie(header)` printing missing attributes sorted |
| `as-jwt` | JSON Web Tokens done right | signed tokens | build an HS256 token with `b64url`, `json.dumps(..., separators=(",", ":"))` and HMAC; decode the payload without a key (it is readable); verify in the right order: `alg` allow-list, signature with `compare_digest`, then `exp` and `aud`; a token with `"alg": "none"` is refused; algorithm confusion in words; keys from settings (glossary: **JWT**, **claim**) | predict the decoded payload; spot the verifier that trusts `alg`; write: `verify(token, key, now)` returning `(True, claims)` or `(False, reason)` |
| `as-mfa-reset` | MFA and password reset flows | second factors and recovery | HOTP and TOTP in about 10 lines (`hmac` SHA-1, dynamic truncation with `struct`, `% 10**6`), the RFC test vector; accept the current step and at most one step back; refuse a reused code; reset tokens: stored hashed, single use, expiry, same reply for unknown emails; passkeys and SMS named modestly | predict the RFC 4226 value for counter 1; fill the truncation offset; write: a reset-token check (hash, expiry, single use) |

Pool guidance: new keys and claims, new cookie headers, new session times; the TOTP item uses another counter from the
RFC table only.

### Unit 6, Crypto, integrity and components: `u6-crypto-and-supply-chain.js` (`as-u6`) (A02, A06, A08:2021)
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `as-crypto-failures` | Cryptographic failures | choosing and using crypto | classify data (public, internal, secret); in transit (TLS) and at rest; weak choices (MD5 or SHA-1 for passwords, ECB in words, hard-coded keys, own crypto); `random.seed(7)` gives the same "token" every time while `secrets` is unpredictable (only its length is printed); a crypto review checklist as data | predict two equal seeded tokens; mcq misconceptions; write: flag weak settings in a config dict |
| `as-integrity` | Signatures and integrity checks | trusting what you run | pin a SHA-256 digest of a downloaded file and compare; an update manifest protected with HMAC (toy) vs a public-key signature (real, Sigstore named); Subresource Integrity: `"sha384-" + base64(sha384(file))`; CI/CD pipeline integrity in words; one verified `sha256sum` transcript | predict the SRI value prefix; spot the check done after use; write: verify a manifest, refuse a changed file |
| `as-deserialisation` | Unsafe deserialisation | data that chooses code | a toy loader that picks a function by a name from the data (`HANDLERS.get(...)` with an allow-list vs looking the name up in all globals, which calls a toy `wipe_demo()` that only prints); never unpickle untrusted data (`pickle` named in text only); prefer JSON plus validation of every field | predict which handler runs; spot the global lookup; write: `load(obj)` that validates type and fields |
| `as-components` | Components and the SBOM | knowing what you ship | an SBOM as a small CycloneDX-shaped dict (`components` with `name`, `version`, `purl` like `pkg:pypi/parsekit-demo@1.4.2`); advisories with affected ranges as version tuples; match them; direct vs transitive dependencies; lockfiles; invented ids `CVE-2099-0101`; OSV and dependency bots named | predict matches; fill the range check; write: list affected components with their advisory ids, sorted |
| `as-cvss` | CVSS and triage | rating and prioritising | parse a CVSS 3.1 vector into a dict; a given `base_score(m)` function (FIRST formula, written by the lesson author, shown once in a teach card and spread as a shared constant); severity band; triage = severity plus KEV plus reachability; CVSS 4.0 named | predict the band; fill the parser; write: sort findings by (in KEV, score) and print the order |

### Unit 7, Configuration, SSRF, logging and code review: `u7-config-and-review.js` (`as-u7`) (A05, A09, A10:2021)
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `as-headers-config` | Security headers and safe defaults | security misconfiguration | audit a response `headers` dict (lowercase keys) for CSP, HSTS, `nosniff`, `frame-ancestors` or `X-Frame-Options`, `Referrer-Policy`; parse `max-age` from HSTS; misconfigurations: debug mode on, default accounts, directory listing, detailed error pages, version banners (removing a banner hides, it does not fix); errors fail closed with a generic message and a log id | predict the audit; spot the HSTS with `max-age=0`; write: `audit(headers)` printing missing headers sorted |
| `as-ssrf` | Server-side request forgery | URLs the server fetches | an "import a picture from a URL" feature; `urlsplit` pitfalls (`user@host`, ports, case); allow-list of hosts first; when addresses are checked, check the resolved address (a given `RESOLVE` dict stands for DNS) against blocked networks with `ipaddress`; the metadata address; redirects and DNS rebinding in words; egress firewall as a second layer (glossary: **SSRF**) | predict the hostname; spot the string `startswith` check; write: `allowed(url)` with scheme, host allow-list and resolved-address check |
| `as-security-logging` | Logging and monitoring for apps | logs that help defenders | what to log (logins, failures, access denials, validation failures, admin actions) and never log (passwords, tokens, full card numbers); structured JSON lines with `sort_keys=True`; **log injection**: a username with `\n` forges a line, fix by encoding (`json.dumps` or replacing `\r` and `\n`); masking; an alert rule on denials per user | predict the forged log lines; fill the mask; write: `log_event(...)` that writes one safe JSON line |
| `as-code-review` | Secure code review and SAST | tracing sources to sinks | review as reading: list sources, sinks and checks; a tiny SAST rule with `ast`: walk a code string and report the line of every `.execute(...)` whose first argument is an f-string (`ast.JoinedStr`) or `+` (`ast.BinOp`); false positives and false negatives of rules; Semgrep and CodeQL named (glossary: **SAST**, **taint**) | predict the reported line numbers; spot the rule that misses `+`; write: extend the rule to `.format(` calls |

### Unit 8, Capstone: a security review of ClubHub: `u8-capstone.js` (`as-u8`)
Three build lessons; they introduce nothing new; each combines earlier ideas in slices that each run alone.
| id | title | concept | scope and runnable | key items |
|---|---|---|---|---|
| `as-capstone-1` | Capstone 1: model and find | threat model plus review | a small ClubHub feature (book a room, share a link) as a DFD; list boundary-crossing flows and STRIDE threats; review four short handlers and record findings as dicts (`id`, `category` like `A01:2021`, `line`, `severity`) | spot items per handler; write: print findings grouped by category |
| `as-capstone-2` | Capstone 2: fix and prove | fixes plus regression tests | fix each finding (owner check, parameterised query, escaping, cookie attributes) and write **regression checks** as `assert`-free test functions that print `PASS` / `FAIL` for the attack input and a normal input | fill the fixes; write: a test table run over the fixed handler |
| `as-capstone-3` | Capstone 3: the finding report | communicating risk | a finding as structured data (title, OWASP category, CVSS 3.1 vector and score, evidence, impact, fix, detection); print a short report sorted by priority; how to write for developers (kind, precise, reproducible within scope); end with an encouraging teach card on what to learn next (the Network and Cloud Security course, the OWASP ASVS and cheat sheets, legal practice labs and capture-the-flag events in general terms, always with permission) with no claims about jobs, pay or certificates | order the report sections; write: the sorted report |

## 7. Two writers: split and what must stay consistent

- **Writer A: units 1 to 4.** **Writer B: units 5 to 8.** Each writes only their own unit files.
- Writer A owns and defines first (B copies the exact text): `USERS`, `BOOKINGS`, the request and response dict
  shapes, `DB` (if SQLite is enabled), the reason strings, the terms **source**, **sink**, **trust boundary**,
  **finding**, **encoding by context**, **same site**, and the `site_of` simplification.
- Writer B owns and defines first: `b64url` / `b64url_decode` helpers, `KEY = b"demo-key-not-real"`, `base_score`
  (CVSS 3.1), the finding dict shape `{"id", "title", "category", "cvss", "severity", "line"}` used in the capstone.
  Writer A's `as-landscape` already counts findings with keys `"category"` and `"title"`: B extends, never renames.
- Before starting, both read each other's syllabus rows; cross-references point backwards only (B may say "as in
  `as-csrf-samesite`", A never refers forward except "later in the course").
- Both use the attack-fix-detect pattern, the ethics sentence, OWASP references with the year, and the same story
  world. Neither re-teaches a Foundations lesson; one sentence and the lesson title are enough.
- Each writer runs `node tools/verify-content.mjs --unit as-uN` for their units only and checks edge-case parsing in
  Pyodide (section 2.1). Neither edits `content/index.js`, the course `index.js`, `js/`, or the other writer's files.

## 8. Course metadata proposal (for `content/index.js`; the lead adds it)

```js
{
  id: 'appsec',
  title: 'Web Application Security',
  lang: 'python',
  glyph: 'ASec',
  accent: 'appsec',
  tagline: 'Find, fix and prevent web app flaws: OWASP Top 10, auth and code review.',
  load: () => import('./appsec/index.js'),
}
```

Accent: rose `--lang-appsec: #f43f5e` (distinct from `security` #ff6b6b by being cooler and deeper); day
`--accent-text: #9f1239`, night `--accent-text: #fecdd3`, `--accent-ink: #0b0e1a`. Check contrast in both themes. A logo
`assets/img/langs/appsec.svg` is needed (a shield with angle brackets). `about` for `content/appsec/index.js`: "Web
Application Security is for people who build or review web apps. You threat-model a feature, find and fix the OWASP Top
10 in small Python programs and a real in-memory SQLite database, encode output for every context, set CSP and cookie
attributes, verify JWTs and one-time codes, triage dependencies with an SBOM and CVSS, stop SSRF, log safely and review
code like a professional. Finish the Cybersecurity Foundations course first, or bring work experience."

## 9. Runtime facts this brief relies on (probed December 2026)

- Pyodide 0.26.4 (Python 3.12.1) in the app: `hashlib` (blake2, md5, sha1, sha2, sha3; **no** `pbkdf2_hmac`, **no**
  `scrypt`), `hmac`, `secrets`, `struct`, `ipaddress`, `base64`, `json`, `re`, `html`, `urllib.parse`, `posixpath`,
  `shlex`, `ast`, `string`, `collections` all import. **`sqlite3` and `ssl` do not** (`ModuleNotFoundError`);
`sqlite3` loads when requested with `loadPackage('sqlite3')` (SQLite 3.39.0), see section 2.2.
- Verifier: CPython 3.15 (has `sqlite3`, `pbkdf2_hmac`, `ssl`), so it cannot catch the differences above: the rules in
  section 2 exist for that reason.
- The Linux checker image (Ubuntu 24.04) has coreutils (`sha256sum`) but no `openssl`, `curl`, `python3` or `sqlite3`.

## 10. Quality checklist before you report

1. `node tools/verify-content.mjs --unit as-uN` ends with **0 errors and 0 warnings** for each of your units.
2. Every printed value is deterministic and identical on Python 3.12.1 (Pyodide) and 3.15; edge cases checked in
   Pyodide; only the allowed modules are used.
3. Every vulnerability lesson shows the attack against toy code only, the fix, and detection; the ethics sentence is
   there; nothing works against anything real.
4. Every fact matches section 5; OWASP and CVSS references carry their year or version.
5. Every answer is unambiguous; every explanation says WHY; hints stop short of the answer; pools use new stories.
6. Style: no contractions, no em dashes, children-safe wording. Do not edit files outside your units. Do not change
   ids. Do not run git. Do not run the whole-repo verifier.

## Coordinator decisions (binding for writers)

- `import sqlite3` now works for learners (Pyodide's sqlite3 package, SQLite 3.39.0, loaded on demand like the data
  libraries). Use the real in-memory database for injection lessons. Python items that import sqlite3 are verified in
  Pyodide itself (docs/VERIFY_TOOLS.md), so outputs match what learners see.
- OWASP Top 10: the **2025 edition is the primary list** (this course is written in December 2026), with the 2021
  numbering mapped alongside where it helps (many job ads and tools still cite 2021). Before writing any OWASP number or
  category name, check it on owasp.org (WebFetch) and cite the edition in the lesson. Teach by vulnerability topic; the
  list is a map, not the syllabus. Same rule for the OWASP API Security Top 10 (2023), ASVS, CVSS (name the version you
  teach; mention CVSS 4.0 exists if you teach 3.1), MITRE ATT&CK ids, NIST SP 800-61 and 800-207 and CA/B Forum
  certificate lifetimes: verify each against its source before writing it, and keep such facts few and stable.
- Brand and product names (cloud providers, Burp, ZAP, Suricata, Zeek, Splunk and similar) are allowed in norun
  "Real tools" cards and in teach text, never in runnable code or story characters.
- 33 lessons is fine. Snippet length: up to 16 lines in teach, worked and write items, 14 in predict, fill and spot.
- The coordinator registers the course (content/index.js, index.js, accent and logo) before writing starts.
- Verified shell transcripts (openssl, nft/iptables, dig, curl to a local container) only in the environment documented
  in docs/VERIFY_TOOLS.md; until an environment exists there, commands appear only as norun cards with no output.
