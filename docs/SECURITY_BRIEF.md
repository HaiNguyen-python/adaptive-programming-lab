# Cybersecurity course: shared brief

Read `docs/CONTENT_GUIDE.md` first (all of it: step kinds, text rules, hints, worked example, pool, and the Python notes in
section 7). Then read `docs/DSA_BRIEF.md` section 1 ("Rules that keep the code identical everywhere"): every rule there
applies here too. Reference lessons for Python style, tone and level of detail: `content/dsa/u3-hashing.js`; for the
security ideas already taught in JavaScript (do not contradict them): `content/fullstack/u7-users-and-security.js`.
This course is `security` (`content/security/`, lesson ids start with `sec-`), language Python.

## 1. Idea of the course

Cybersecurity is protecting people, data and systems. The course is **defensive**: the learner always plays the
defender who builds, checks and repairs. Every idea is built as small, runnable Python: a password store is a dictionary,
a log is a list of strings, a firewall is a list of rules, a web request is a dictionary, a database query is shown as a
string that the code builds. Real tools (bcrypt, Argon2, TLS, AES, password managers, firewalls, SIEMs, vulnerability
scanners) are shown only in `norun: true` teach cards labelled "Real tools".

**Ethics, said in the first lesson and kept everywhere:** only test systems you own or have written permission to test;
learning how attacks work is for defending. Never include working attack steps against real systems, real malware, ways
to hide from detection, ways to break real passwords, or real websites, companies or people. Attacks appear only as the
idea a defender must stop ("someone could type `' OR '1'='1` into the name box, so the query changes meaning"), shown
against our own toy code. Phishing and social engineering are taught as how to spot and report them.

Learners know basic Python (variables, `if`, loops, lists, dictionaries, functions, strings, f-strings, `try` / `except`).

## 2. Python rules (in addition to DSA_BRIEF section 1)

- Checked with Python 3.15 on the build machine and run for learners in Pyodide (Python 3.12). Allowed modules:
  `hashlib` (`sha256` only, with `.hexdigest()`; never `pbkdf2_hmac`, `scrypt`, `md5` for passwords), `hmac`
  (`hmac.new(key, msg, hashlib.sha256)`, `hmac.compare_digest`), `base64`, `html` (`html.escape`), `re`, `string`,
  `ipaddress`, `urllib.parse` (`urlsplit`, `quote`, `unquote`), `posixpath` (`normpath`, `join`), `collections`,
  `math`, `json`. Nothing else: no `secrets`, `random`, `os`, `time`, `socket`, `sqlite3`, `subprocess`.
- Hashes are long: print a short prefix (`h[:12]`) unless the full value is the point; keys and messages as bytes
  (`b"..."` or `.encode()`).
- Salts are fixed strings in the code (say in text that real salts come from a secure random generator, for example
  Python's `secrets` module, named only). Times are integers (seconds) given in the data, never read from a clock.
- IP addresses only from the documentation ranges `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` (and private
  `10.0.0.0/8` or `192.168.0.0/16` for "inside the club network"). Domains only `example.com`, `example.org` or invented
  names ending in `.test` or `.example` (`club-mail.test`, `login.shop.example`). Never a real brand or site.
- Keep data tiny; snippets at most 12 lines (40 characters per line where possible, 64 is a hard limit).

## 3. Shared conventions

- Users: `users = {"mia": {"role": "member", ...}}`; usernames are lowercase invented names from many cultures.
- A stored password record: `{"salt": "k7", "hash": "..."}` built with `hashlib.sha256((salt + password).encode()).hexdigest()`.
- A log line: `"1200 LOGIN_FAIL mia 203.0.113.5"` (time in seconds, event, user, address), split with `.split()`.
- A request: `{"user": "mia", "action": "read", "item": 7}`. Permissions: `perms = {"member": {"read"}, "admin": {"read", "delete"}}`
  (print sets only through `sorted`).
- Every decision function returns `True` / `False` or a short reason string, and **denies by default**.
- Story themes: a school club website, a pet shelter app, a library, a sports team, a music app, a camp sign-up, a
  robot club. Calm tone: security as care and good habits, never fear.

## 4. Item guidance

- Every lesson: 9 to 12 steps in learning order starting with a `teach` card (2 to 4 teach cards), at least 5 practice
  items including at least one `predict`, one `fill`, one `order` or `spot`, and one final `write`; two hints on every
  `fill`, `order` and `write`; `explain` on every practice item; a `worked` example of a DIFFERENT problem of the same kind
  as the lesson's write task; a `pool` of 10 unaided check items (mcq, predict, fill, spot; new stories and values; at
  least 4 are fills or typed predicts; the five most representative first).
- `spot` items are a natural fit: "find the line that makes this unsafe" (plain-text password, `==` on secrets,
  missing check, deny-list instead of allow-list). The buggy version must print something different.
- `write` tasks: prefer `expectOutput`; add `mustUse` / `mustNotUse` regexes against hard-coding.
- Wrong mcq options are real misconceptions ("base64 hides the password", "hashing is encryption", "a long password
  with only lowercase letters is weak", "checking for `<script>` is enough", "a firewall that allows by default is
  safer"), each with a `why` that does not name the right answer.
- Facts must be true and modest: say "makes it much harder", not "makes it impossible". SHA-256 alone is too fast for
  passwords (say so); real systems use slow hashes such as bcrypt or Argon2. HTTPS protects data on the way, not on the
  server. Multi-factor makes a stolen password much less useful.

## 5. Syllabus (ids are fixed; saved progress depends on them)

### Unit 1, Thinking like a defender: `u1-thinking-like-a-defender.js` (`sec-u1`)
| id | title | concept | scope |
|---|---|---|---|
| `sec-cia` | Confidentiality, integrity, availability | the three goals of security | the **CIA triad** with everyday examples; classify incidents; the ethics rule; code: a tiny function that says which goal an event breaks |
| `sec-threats-risk` | Threats, weaknesses and risk | risk | **threat**, **vulnerability**, **risk** = likelihood times impact on a 1 to 5 scale, a risk table as a list of dicts, sort risks to fix the biggest first |
| `sec-least-privilege` | Least privilege | giving only what is needed | each user or program gets only the permissions it needs; remove unused ones; compare permission sets (printed sorted); the **attack surface** as the list of ways in |
| `sec-defense-in-depth` | Layers of defence | defence in depth and failing safely | several independent checks in a row; one failing check stops the action; **fail closed** (deny on error) vs fail open, with `try` / `except` returning `False` |

### Unit 2, Passwords and logging in: `u2-passwords.js` (`sec-u2`)
| id | title | concept | scope |
|---|---|---|---|
| `sec-password-strength` | Strong passwords | password strength | length matters most; character kinds counted; a small list of common passwords to refuse; rough **entropy** = length times log2(pool size), rounded; passphrases of several words; password managers named |
| `sec-hashing` | Hashing: a one-way fingerprint | hash functions | `hashlib.sha256(...).hexdigest()`, same input same hash, one small change changes the whole hash, you cannot turn a hash back into the password; store hashes, never passwords; compare hashes to log in |
| `sec-salting` | Salts and slow hashes | salting and stretching | why equal passwords give equal hashes and how a **salt** fixes it; salt stored next to the hash; **key stretching** shown as hashing many times in a loop (a small number like 1000); real systems use bcrypt or Argon2 (norun card) |
| `sec-login-protection` | Protecting the login | lockouts, MFA and sessions | count failed attempts and lock after 5; the same message for "wrong user" and "wrong password"; **multi-factor authentication** (something you know, have, are); a session that expires after a set number of seconds (integer times) |

### Unit 3, Codes and keys: `u3-codes-and-keys.js` (`sec-u3`)
| id | title | concept | scope |
|---|---|---|---|
| `sec-encoding` | Encoding is not encryption | encoding | `base64.b64encode` / `b64decode`, hex with `.hex()` / `bytes.fromhex`, anyone can decode: no key, no secrecy |
| `sec-caesar` | Old ciphers and why they fail | keys and key space | a Caesar shift cipher in code, decrypt with the key, why only 25 keys means trying them all is easy (a defender's lesson: the number of keys must be huge) |
| `sec-symmetric-public` | Shared keys and public keys | modern encryption ideas | a toy XOR cipher with a repeating key (encrypt and decrypt with the same key, shown as hex), why toy ciphers are unsafe, **symmetric** (one shared key, like AES) and **public-key** (public and private key, like in HTTPS) explained in words and a norun card; never write your own crypto for real use |
| `sec-integrity-hmac` | Has the message changed? | message authentication | `hmac.new(key, msg, hashlib.sha256).hexdigest()`; a changed message or wrong key gives a different code; check with `hmac.compare_digest`, not `==` (the reason in plain words) |

### Unit 4, Safe input and output: `u4-safe-input-output.js` (`sec-u4`)
| id | title | concept | scope |
|---|---|---|---|
| `sec-validate-input` | Checking input | input validation | never trust input; **allow-list** with `re.fullmatch` and length limits, type checks, why deny-lists miss cases; return a clear reason |
| `sec-injection` | Injection: when data becomes a command | injection and parameters | a query built by pasting text into a string changes meaning when the text contains a quote (shown as printed strings only); a toy `run_query(template, params)` that keeps data separate; real code uses parameters (norun card with `?` placeholders) |
| `sec-escaping-output` | Escaping output | cross-site scripting defence | `html.escape` before putting user text in a page; the page as a string; escape at output time; filtering out `<script>` is not enough |
| `sec-safe-paths` | Safe file paths | path traversal defence | `posixpath.normpath(posixpath.join(base, name))`, check the result still starts with `base + "/"`, reject `..` tricks, allow-list file names |

### Unit 5, Who may do what: `u5-access-control.js` (`sec-u5`)
| id | title | concept | scope |
|---|---|---|---|
| `sec-authn-authz` | Who are you, what may you do? | authentication vs authorisation | logging in proves who you are; permissions decide what you may do; a function that checks both, in that order |
| `sec-roles` | Roles and permissions | role-based access control | roles to permission sets, `can(user, action)`, **deny by default** for unknown users, roles and actions |
| `sec-ownership` | Only your own things | object-level access | a member may read and change only their own records; check the owner on EVERY request, not only in the menu; admins as a separate rule |
| `sec-build-access` | Build: a club access checker | combine roles and ownership | a robot club app: roles, owners, a list of requests, print allowed or denied with a reason for each |

### Unit 6, Spotting trouble: `u6-spotting-trouble.js` (`sec-u6`)
| id | title | concept | scope |
|---|---|---|---|
| `sec-logs` | Reading logs | security logs | parse log lines with `split`, count failed logins per user and per address with a dictionary, print sorted counts; what to log and what never to log (passwords) |
| `sec-detection-rules` | Detection rules | alerts | a rule such as "5 failures for one user within 60 seconds" with a sliding window over integer times; alert once; false alarms vs missed attacks in words |
| `sec-rate-limiting` | Rate limiting | slowing down repeated requests | a fixed-window limiter (at most N requests per user per 60 seconds), then a token bucket with integer refills; print allowed and blocked |
| `sec-incident-response` | When something goes wrong | incident response | the steps (prepare, detect, contain, remove the cause, recover, learn) as an `order` item; build a sorted incident timeline from events; tell the right person early |

### Unit 7, Safer systems: `u7-safer-systems.js` (`sec-u7`)
| id | title | concept | scope |
|---|---|---|---|
| `sec-secrets` | Keeping secrets out of code | secret handling | never put keys or passwords in code or logs; settings come from the environment (shown with a `settings` dict that stands for it, real `os.environ` in a norun card); mask secrets in printed text (show the first 4 characters of an invented key, then `****`) |
| `sec-updates` | Updates and dependencies | patching | versions as tuples (`(2, 4, 1)`), compare to the first fixed version, find outdated packages in a list (invented package names), why updates matter |
| `sec-network-rules` | Networks and firewalls | firewall rules | `ipaddress.ip_address` and `ip_network`, `in` a network; rules checked top to bottom, first match wins, **default deny**; ports named (443 for HTTPS) |
| `sec-phishing` | Spotting phishing links | social engineering defence | `urllib.parse.urlsplit(url).hostname`, the real site is the part just before the domain ending, look-alike tricks (`club.test.login-help.example`), `endswith` with a dot; urgency and odd requests as warning signs; report, do not click |

### Unit 8, Capstone: a defender's toolkit: `u8-capstone.js` (`sec-u8`)
Three build lessons; they introduce nothing new; each combines earlier ideas in slices that each run alone.
| id | title | concept | scope |
|---|---|---|---|
| `sec-capstone-1` | Capstone 1: a safe sign-up | validation and salted hashes | check a username and password, refuse common passwords, store a salted, stretched hash, log in by comparing with `hmac.compare_digest` |
| `sec-capstone-2` | Capstone 2: a login watcher | logs, rules and lockouts | parse a login log, count failures per user and address, raise alerts with a time window, lock accounts |
| `sec-capstone-3` | Capstone 3: a security review | finding and fixing weaknesses | spot and fix weaknesses in small snippets (plain passwords, missing owner check, unescaped output, open-by-default rule); end with an encouraging teach card on what to learn next (the Linux and Full-Stack courses here, legal practice platforms and capture-the-flag events in general terms, always with permission) with no claims about jobs or pay |

## 6. Quality checklist before you report

1. `node tools/verify-content.mjs --unit sec-uN` ends with **0 errors and 0 warnings** for each of your units.
2. Every printed value is deterministic and identical on Python 3.12 and 3.15. Only the allowed modules are used.
3. Defensive only: no working attack against anything real; ethics stated where attacks are explained; facts modest.
4. Every answer is unambiguous; every explanation says WHY; hints stop short of the answer; pools use new stories.
5. Style: no contractions, no em dashes, children-safe. Do not edit files outside your units. Do not change ids. Do not
   run git commands. Do not run the whole-repo verifier.
