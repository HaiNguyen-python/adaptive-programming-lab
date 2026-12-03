# Adaptive Programming Lab

Learn to code. Make it stick.

Adaptive Programming Lab is an adaptive programming-learning app for all ages: short, game-like lessons in
**Python, JavaScript, TypeScript, React, SQL, HTML & CSS, Java, C, Swift, Go, Rust, Kotlin and C#**, plus an **AI
Foundations** course that builds the main ideas of machine learning in small Python programs, with a guide called
Nova. The first unit of every course is free; **Pro** (€5 a month or €29.99 a year, 7-day free trial, sold through
Paddle) opens every unit and Nova, the AI tutor. Real Python (Pyodide), real SQLite (sql.js), sandboxed JavaScript, the real TypeScript compiler and React 18
run the learner's code in the browser, so every output is exactly what the real language produces. Java, C, Swift,
Go, Rust, Kotlin and C# lessons are checked with the real compilers when they are written; in the browser they use
tasks that need no live runtime (predict, complete, order, find the bug).

Optional extras on a Supabase backend (see `docs/SETUP.md`): **accounts** with a cloud copy of progress, **Nova
the chatbot tutor** (Claude on a server function, guidance instead of answers, adapted to the learner's progress),
and automatic collection of **study data** for the researcher. Without an account everything stays on the device.

Its teaching design follows the doctoral research plan **"The Cost of Easy Answers: adaptive help from
LLM tutors for durable learning and accurate self-assessment in programming education"**
(Hai Nguyen, Aalto University, Computing Education Research).

## Run it

Requires Node 18 or later (no other dependencies).

```
node tools/serve.mjs
```

Then open http://localhost:8140. Any static web server works too (for example GitHub Pages): the app
is plain HTML, CSS and JavaScript modules. Python and SQL runtimes and two web fonts are fetched from
public CDNs the first time they are needed (addresses in `js/config.js`).

## How the research shows up in the app

| Research idea | In the app |
|---|---|
| Assisted performance is not unaided learning (Bastani et al., 2025) | Help unlocks only after a real attempt (Check on untouched starter code does not count), and never shows the answer: the checker fails any worked example or hint that holds a task's answer, and AI help is filtered the same way. XP rewards solving alone more than solving with help, counting the extra checks that follow a miss or help (alone 10, missed first 6 + 2, with help 4 + 2). |
| Three types of help (RQ2) | A **hint**, a **hint with a self-explanation prompt** (the learner writes the idea in their own words), or a **worked example of a similar problem** (never the task itself). A walkthrough is a last resort and is logged separately. |
| Proximal outcome | After help, the next item is a **solo check** on the same concept: one try, no help (up to 5 per lesson, a budget separate from the retries of missed items). |
| Delayed outcome (main) | Every finished lesson gets unaided **memory checks the next day and one week later**, then at about 21, 60 and 120 days, stretched or shortened for each learner by how sure and how right they were (never before the one-week check, which is 7 days after the next-day check). Checks never use the learner's own unit-test items. In a study a lesson is not practised, replayed or looked up again until its one-week checks are done. Review and practice sessions mix ideas from different units. Flames on the trail show learned / next day / one week. |
| Calibration | Before every solo check the learner rates confidence (1 to 5). The app shows confidence against results after each check and, across all checks so far, on Me. |
| Help-seeking patterns (RQ1, H1) | Rapid, repeated help requests trigger a gentle "one more look first?" nudge. Every click on help is logged with timing (`help_request`) before any nudge. |
| Adaptive, cost-aware help policy (RQ4) | A contextual bandit (Thompson sampling) chooses the help type from prior knowledge (Bayesian knowledge tracing on unaided attempts only) and recent errors. Reward: unaided success on the solo check after help (weight 1), the next-day check (weight 0.5) and the one-week check (weight 1, the main outcome), minus a cost for more specific help (worked example 2, hints 1, times the cost weight 0.05). A delayed outcome goes only to help given before that check. |
| Micro-randomised trial logging | Every help option keeps a minimum probability (default 0.2), and each decision is logged with the probability of every option, so the data supports causal excursion effects and off-policy evaluation. |
| Expertise reversal (H2b) | Priors favour worked examples at low prior knowledge and hints at high prior knowledge; the bandit then learns per learner. |
| Fairness / not worse than the fixed tutor | A "same order every time" mode is the fixed guardrail tutor (hint, more specific hint, worked example). In adaptive mode every help type stays reachable. |
| LLM tutor (optional) | Nova's **AI tutor** (Claude, on the HaiEduTech server; no key in the browser; for signed-in learners, and in a study only with `ai=1`) writes the hint, the self-explanation question or the worked example the policy chose, for the learner's actual answer. Answers are filtered out before anything is shown, AI worked examples are run for real, the written help is the fallback, and each decision records who wrote it. |
| Error messages explained | Nova gives a plain-language reading of common Python, JavaScript and SQL errors (what it means, what to check). Each one shown is logged (`run` events). |
| Fun without confounds | **Quick fire** (a 60-second "what does this print?" round from finished lessons, with combos and a personal best) and a right-first-time counter in lessons. Quick fire is hidden in a study, since it would add unplanned practice before the delayed checks; the counter gives no XP, so it adds no reason to avoid help. In a study badges are off too (some depend on the help types a condition can give), and so is the placement check (it would show check items before the unit's starting check). |
| Transparency (EU AI Act) | Each help window explains, in plain words, why that kind of help was chosen, in line with the probabilities it shows. Outside a study learners can switch help types on or off. |
| Overall learning (Paper III pre-, post- and delayed tests) | Every unit has a **starting check** before its first lesson, a **unit test** after its last lesson and a **one-week test** a week later: one unaided question per lesson, three different counterbalanced items, confidence rated, no feedback until the end. Me shows before / after / one week per unit. |
| Teacher-set bounds (human in the loop) | Study links can set the help types the policy may use and the minimum probability (`arms=hint,explain&floor=0.25`); they are logged and locked. |
| Durable learning over speed | Fast track skips easier items only after three clean first-try answers; misses bring the idea back as a solo check a few items later. |

Settings has a **testing tool that moves the clock** forward a day or a week, so memory checks can be
tried without waiting.

## Using it as a research tool

Study links (`?study=CODE&pid=P01&cond=random`) enrol a participant with consent, assign the help condition
at random (or as given) and lock the settings that define it. Every help decision logs its probabilities,
posterior beliefs and random draw; every outcome (next solo check, next day, one week) is logged as its own
event. `node tools/merge-exports.mjs <folder>` pools participants' exports into analysis-ready CSV files, a
descriptive report and a **research-questions report**: help-seeking patterns against one-week results (RQ1),
causal contrasts between help types by prior knowledge (RQ2), which short-term signal best predicts the
one-week check (RQ3), doubly robust off-policy values of the fixed tutor and a learned policy with a fairness
check for the lowest tertile (RQ4), learning gains from the unit tests, carry-over and later help requests, and `node tools/simulate.mjs` simulates the help policy for planning. Settings has a
**researcher dashboard** (`#/researcher`, hidden for enrolled participants) that shows data health and help
decisions and pools several participants' exports in the browser. Read `docs/RESEARCH_DATA.md` first: it has
the study workflow, the data dictionary and the known limitations. `docs/PARTICIPANT_GUIDE.md` and
`docs/CONSENT_TEMPLATE.md` are fill-in templates (not approved documents).

## Data

Everything is stored on the learner's device (local storage and IndexedDB). Outside a study nothing is sent
anywhere. **In a study**, after consent, the device also sends its data automatically to the research database
(Supabase, EU), which only the researcher can read; the Researcher dashboard (`#/researcher`) signs in to it,
opens studies, makes participant links and analyses the data. See `docs/RESEARCH_DATA.md`, section 10.
Settings > Research and data can download:

- **JSON**: all events, help decisions with outcomes, mastery records and bandit state.
- **CSV**: three files: events, help decisions (with probabilities, posterior, outcomes and gaps) and unaided
  checks (confidence, result, memory stage), ready for mixed models or off-policy evaluation.

**Backup and restore** (Settings > Backup) saves one learner's name, progress, settings and events to a
JSON file and restores it as a new learner, on this or another device.

**Offline use**: a service worker (`sw.js`) caches the app and, after first use, the Python and SQL runtimes
and fonts, so lessons work without a network (on https or localhost).

Exports identify the learner by a random code (for example `L-7KQ2MD`), not by name. They include the
text learners wrote when explaining hints.

## Content and its accuracy

658 lessons in 170 units across 22 courses, each course ending in a capstone project (see
`docs/SYLLABUS.md`; the Full-Stack Web, Git, Linux Command Line, Data Structures and Algorithms, Data Engineering & AI, Cybersecurity, Software Engineering and Game Development courses are specified in `docs/FULLSTACK_BRIEF.md`, `docs/GIT_BRIEF.md`, `docs/LINUX_BRIEF.md`, `docs/DSA_BRIEF.md`, `docs/DATAENG_BRIEF.md`, `docs/SECURITY_BRIEF.md`, `docs/SWE_BRIEF.md` and `docs/GAMEDEV_BRIEF.md`; every Git command shown is replayed against the real `git` by `tools/gitrun.mjs`, and every Linux command shown is run on real Ubuntu by `tools/linuxrun.mjs`). Learning paths (Web developer, Data and AI, Systems and speed, Apps and games) suggest an order through the courses (`js/paths.js`). Every course has a cheat sheet and glossary built from the finished lessons
(`#/sheet`), teachers can run a class (`#/class`), and streak freezes, a weekly goal and calendar
reminders help learners keep a habit. Learners can also solve a daily challenge, redo missed questions
in a mistake notebook, collect badges, climb opt-in weekly leagues (`#/league`, nickname only, off in
studies) and share verifiable course certificates (`#/verify/CODE`). A learning coach (rule based, with an optional AI-written note) uses on-device analytics: a personal memory model forecasts which ideas will fade, weekly goals reward retrieval and fixing mistakes rather than raw XP, and the Me page shows pace, best time of day and how much help is needed over time. The coach, goals and forecast are off in studies, and nothing leaves the device unless the AI note is requested. Each lesson has teach cards, step-through code
tracing, six kinds of practice (choose, predict the output, fill the gap, put lines in order, find
the bug, write code), a worked example and a pool of ten check items for solo and memory checks.

Content accuracy is enforced by machine, not by eye:

- `node tools/verify-content.mjs` runs **every** code snippet in every lesson with real CPython, Node
  and SQLite, compares every stated output, trace and query result, tries every wrong combination of
  fill-in chips and every wrong line order to make sure no item has two right answers, checks that
  every write task's solution passes and its starter fails, and checks text rules (length, quotes,
  formatting).
- The Linux course is checked on real Ubuntu 24.04 in Docker (`tools/linux/Dockerfile`; the image is built
  on first use). Each check runs in a fresh container as the user `ada`, twice (English language settings with
  umask 022, then C language settings with umask 002, the two common defaults for new files' permissions), so
  output that would look different on a learner's computer is reported. Without Docker the verifier reports an error, so the course
  is never passed unchecked.
  Try commands by hand with `node tools/linuxrun.mjs "mkdir box" "ls"`.
- `#/selftest` (open http://localhost:8140/#/selftest) repeats those checks inside the browser with the
  same runtimes learners use (the Linux course is checked only by the verifier, as browsers cannot run Linux).
- `node --test tests/` runs the unit tests for the adaptive engine and the output formatter.

How to write lessons: `docs/CONTENT_GUIDE.md`.

## Project layout

```
index.html, css/app.css      page and styles
js/engine/                   adaptive engine (no DOM): tutor, mastery, help policy, calibration, rewards, grading
js/run/                      code runners: Pyodide worker, JavaScript worker, sql.js, HTML checker
js/ui/                       screens: learn trail, lesson player, memory, playground, me, settings, welcome
content/                     courses, one file per unit; content/sql/db.js is the practice database
sw.js, js/backup.js          offline cache; backup file format
tools/                       dev server, content verifier and its runners
tests/                       unit tests
docs/                        syllabus and content guide
```

## Licence

MIT. Pyodide (MPL 2.0) and sql.js (MIT) are loaded from their public CDNs.
