# Growth features: shared brief

Adaptive Programming Lab is a research instrument first (doctoral study "The Cost of Easy Answers", see README.md)
and a learning app for children and adults second. These features make learning more motivating and more effective
**without dark patterns**: no loot boxes, no guilt messages, no fake urgency, no endless feeds, no pay-to-win. Every
reason to come back must be true (a memory check really is due, a project really has a next step).

Read README.md ("How the research shows up in the app"), then this brief, then the code you touch.

## 1. Architecture (fixed; do not change)

- Each feature is a module in `js/features/<name>.js` (stub files exist). `js/features/index.js` imports them all;
  `js/main.js` imports that once at start-up. A module **registers hooks** from `js/features/registry.js` at import
  time and lazy-imports heavy code (`import('./x-heavy.js')`) inside pages and actions.
- Hooks (read the comment at the top of `js/features/registry.js`): `notices`, `sideCards`, `todayItems`,
  `unitExtras`, `lessonActions`, `meCards`, `registerPage(id, page, { open })`, `registerNav` (ONLY the practice
  feature may add a nav entry: the phone tab bar has no room), `registerDrillSummary(kind, fn)`, and the event
  `on('itemChecked', fn)`.
- **Off in a study.** `featuresOn(state)` is false when `state.study` is set; the registry then calls no hooks and
  sends no events, and feature pages are not routed (except pages registered `open: true`, which must show only
  public, shared data). Do not add any other way into a feature.
- Practice sessions: `startDrill({ kind, title, entries, now, log, meta })` in `js/engine/tutor.js` builds a session
  of questions (`{ item, lessonId }`, any item kind from the content, graded by the normal player) and cards to read
  (`{ teach: { title, text, code? } }`). Open it with `openPlayer({ session, course })` from `js/ui/player.js`, after
  `save()`. Drill items get no help from the help policy (its data stays clean) and count for XP and mastery like the
  mistake notebook. Do not call recordItem yourself.
- Saved data: `store.state.fx.<feature>` (create it when first needed: `state.fx = state.fx || {}`), then `save()`
  from `js/store.js`. Keep it small (local storage); cap lists (for example the last 50 entries).
- Logging: `log('fx_<feature>_<what>', { ... })` from `js/app.js` for meaningful actions (opened, started,
  finished). Never log personal text other than what the learner typed as an answer, and never in a study (it is
  off there anyway). List your events in your report so they can be added to docs/RESEARCH_DATA.md.
- Styles: only in your own file `css/fx-<name>.css` (already linked in index.html): `projects`, `practice`,
  `memory`, `nova`, `story`, `missions`, `class`. Use the existing CSS variables (`--accent`, `--surface`, `--text`,
  `--muted`, `--line`, `--ember`, radius and spacing as in css/app.css); check the night and day themes and a phone
  width (390 px). Reuse existing classes (`card`, `side-card`, `btn`, `btn--primary`, `btn--ghost`, `btn--sm`, `tag`,
  `notice` rows like `noticeRow` in js/ui/learn.js, `insight-grid`, `page`, `page--wide`, `stack`, `stack-l`, `row`).
- Shared helpers: `h`, `md`, `plural`, `relDay`, `formatDate`, `esc` (js/lib/dom.js); `openSheet`, `confirmSheet`,
  `toast`, `codeBlock`, `bar`, `segmented`, `switchEl` (js/ui/common.js); `iconSvg(name)` (js/lib/icons.js: trail
  memory code user users settings flame bolt star lock check x bulb book pencil play reset down up right left arrowUp
  arrowDown trophy clock target chart download trash volume moon sun info plus eye skip shield scale wrench paths
  bounce solo calendar printer award table layout steps heart spark tent lantern campfire streak); `nova(mood, color)`
  (js/lib/art.js); `now`, `log` (js/app.js); `store`, `save` (js/store.js); the catalog (`courses()`, `getCourse(id)`,
  `findLesson(id)`, `courseOf(lessonId)`, `allLessonIds()` in js/catalog.js); mastery (`strength`, `isDue`, `flames`
  in js/engine/mastery.js); `isDone`, `lessonStatus`, `courseProgress` (js/engine/tutor.js); code runners
  (`run(lang, code, opts)` in js/run/runners.js); `itemView` and the grader (js/ui/items.js, js/engine/grade.js).

## 2. Files you may and may not edit

- Yours: the files named in your task, your `css/fx-*.css`, your own new modules under `js/features/` (prefix them
  with your feature name), your own content folder, your own tests `tests/fx-<name>*.test.mjs`, your own doc section
  if your task asks for one.
- Never edit: `js/ui/learn.js`, `js/ui/me.js`, `js/main.js`, `js/ui/player.js`, `js/engine/tutor.js`,
  `js/features/registry.js`, `js/features/index.js`, `index.html`, `css/app.css`, `sw.js`, `content/index.js`, any
  lesson content under `content/<course>/`, `docs/RESEARCH_DATA.md`, README.md. If you truly need a new hook, do
  without it and say so in your report.
- Several agents work at the same time. Do not run git. Do not reformat files. Keep temporary files outside the repo.

## 3. Quality bar

- Plain, kind English for children and adults: short sentences, no contractions, no em dashes, no idioms, no jokes at
  anyone's expense, no claims about jobs or pay. UI text that a learner reads follows docs/CONTENT_GUIDE.md section 4.
- Accessible: real `button`s with `type: 'button'`, labels for icon-only buttons, focus visible, works with the
  keyboard, respects reduced motion (`state.settings.reduceMotion`, the `prefers-reduced-motion` media query).
- Works offline after first use (no new network calls unless your task says so), fast (no work on every render that
  scans all 658 lessons more than once; cache per course).
- Robust: a missing course, an unloaded course (catalog loads courses lazily; `getCourse` returns null until then),
  an old saved state without `state.fx`, and an empty history must all work.
- Tests: add `tests/fx-<name>.test.mjs` for your pure logic (node:test, like the other tests; jsdom is available for
  UI tests, see tests/nova-chat.test.mjs). Run `node --check` on every file you touch and `node --test tests/` before
  you report (all tests must pass; if a failure is clearly from another agent's unfinished work, say so).

## 4. Fixed content formats

**Stories** `content/stories/<courseId>.js` (one file per course, plain data, default export):
```js
export default {
  course: 'python',
  title: 'The Lighthouse Robot',            // the story's name, 40 characters or fewer
  premise: 'One or two sentences that set the scene for the whole course.',
  chapters: {                                // one per unit id of the course, in order
    'py-u1': { title: 'Chapter title', intro: '60 to 110 words shown before the unit.', outro: '30 to 70 words after the unit is done.' },
  },
};
```
Text rules as above; `**bold**` and `` `code` `` allowed. The story must never contradict what the unit teaches and
must not add new technical content. Friendly, many cultures, invented names, no violence, no romance, no brands.

**Missions** `content/missions/<courseId>.js` (career courses: dataeng, security, swe, gamedev):
```js
export default {
  course: 'dataeng',
  missions: [
    { id: 'de-m1', unitId: 'de-u1', title: 'The missing station', from: 'Priya, team lead',
      brief: 'A short workplace message (40 to 90 words) that sets a realistic task.',
      steps: [ { lessonId: 'de-csv', pool: 3 }, { lessonId: 'de-json', step: 5 } ],   // existing, verified items
      debrief: 'What the learner just did, in workplace terms (30 to 60 words).' },
  ],
};
```
`pool: n` is the index into the lesson's `pool`, `step: n` the index into its `steps` (practice items only, not
teach cards). Items are reused as they are (already verified); the brief must not contradict them.

**Projects**: the format is designed by the projects author and documented in docs/PROJECTS_BRIEF.md.
