# Course projects: brief for authors

Every course whose code runs in the browser gets **one project**: a program the learner owns and grows one step
per unit. Unit 1 adds the first feature, unit 2 the next, and the capstone unit polishes it. A step opens when the
learner has finished all lessons of its unit (and the step before). It starts from the learner's **own code** of
the step before and asks for one new feature, checked like a `write` item. Owning the program is the motivation;
using each unit's ideas inside a bigger program is the transfer practice.

Read `docs/CONTENT_GUIDE.md` first (text rules, section 4; the `write` item, section 5; language notes, section 7),
and the course brief if there is one (for example `docs/GAMEDEV_BRIEF.md`). The two finished examples are
`content/projects/python.js` (a snack stand) and `content/projects/gamedev.js` (a meadow arcade game).

Courses with a browser runtime: python, javascript, typescript, sql, web, react, ai, dsa, fullstack, dataeng,
security, swe, gamedev. Other courses get no project (no card appears).

## 1. Files

- `content/projects/<courseId>.js`: one file per course, plain data, a default export (format below).
- `content/projects/index.js`: add one line, `<courseId>: () => import('./<courseId>.js'),`.
- Nothing else. The app (`js/features/projects.js`) and the verifier find the project from these two files.

## 2. Format

```js
export default {
  course: 'python',                       // the course id, same as the file name
  title: 'Your own snack stand',          // 40 characters or fewer
  premise: 'One or two sentences on what the learner builds over the whole course.',
  starter: ['# My snack stand', ''],      // the code the first step starts from (often just a comment)
  steps: [                                 // exactly one per unit, in unit order
    {
      id: 'py-p1',                         // <course prefix>-p<n>, never changed once published (saved progress uses it)
      unitId: 'py-u1',                     // the unit whose lessons open this step
      title: 'Open your stand',            // 52 characters or fewer
      goal: 'One sentence: what the program can do after this step.',          // 120 or fewer
      prompt: 'The task (700 characters or fewer). State exactly what to add and what must be printed.',
      hints: ['General: which idea from the unit applies.', 'More specific: where to look, a first step.'],
      reference: [ /* the FULL program after this step, as an array of lines */ ],
      // What is checked (at least one of shows, checks, expectOutput):
      shows: ['40 cups at 3 coins each', { re: '^Welcome to .+!$', msg: 'Print a welcome line.' }],
      checks: [{ call: 'price', equals: '3' }],
      mustUse: [{ re: '\\bfor\\b', msg: 'Use a `for` loop.' }],
      mustNotUse: [{ re: '(print\\([^\\n]*|=\\s*)\\b120\\b', msg: 'Let Python work out the 120.' }],
      // expectOutput: '...',              // exact whole output; rarely right for a project (see section 3)
      // React steps may add actions and show, SQL steps verify and ordered, exactly as write items do.
    },
  ],
};
```

- `shows`: lines the output must contain. A string must match one whole output line (trailing spaces ignored). An
  object `{ re, msg }` is a regular expression on the whole output (flag `m` by default, so `^` and `$` are line
  starts and ends) with the message shown when it is missing. An optional `flags` replaces `m`: with `flags: 'u'` or
  `'y'`, `^` is the start of the whole output, so `{ re: '^(?![\\s\\S]*(^|\\n)FAIL)', flags: 'u' }` means "no line
  starts with FAIL" (used for "this line is gone" checks). `shows` works for Python, JavaScript, TypeScript and
  React. SQL and HTML steps are checked like their `write` items (the result of the reference, or `checks` with
  selectors), without `shows`.
- `checks`, `mustUse`, `mustNotUse`, `expectOutput`: exactly as in a `write` item (CONTENT_GUIDE section 5). The
  grader is the same (`gradeWriteRun` in `js/engine/grade.js`, wrapped by `gradeStep` in
  `js/features/projects-core.js`).
- `reference` is the full program after the step, and it **builds on the reference of the step before** (keep
  most of its lines; the verifier warns when fewer than 40% stay). It is never shown as help for its own step. When
  a learner presses "Start from the example", the editor gets the reference of the step **before**, never the one
  of the current step.

## 3. Keep a step checkable when the learner's code differs

The learner's program is their own: names of things, extra prints, a different order of lines. A step must pass
for every reasonable program that does what the prompt asks, and fail for the program of the step before.

1. **Check behaviour, not text of the code.** Prefer `checks` that call functions with new values
   (`order_cost(["cocoa", "cocoa"])`, `cloudMode({ pos: { x: 0, y: 0 } }, { x: 3, y: 0 })`) and `shows` lines for
   what must be printed. Before functions are taught, check variables (`{ call: 'total', equals: '30' }`).
2. **Do not use `expectOutput` for the whole program.** It fails as soon as the learner prints one extra line.
   Use `shows` for the lines this step adds.
3. **Fix the data in the prompt.** Give the exact values the checks rely on (`price = 3`, the inputs per frame, the
   seed). Let the learner choose free things only where no check depends on them, and check those with a pattern
   (`{ re: '^Welcome to .+!$' }`) or a type check (`type(stand).__name__`).
4. **Name what later steps call.** If step 5 checks `today_drink(...)`, the prompt of step 5 names it, and later
   steps may rely on it. Do not rename things between steps.
5. **Checks with fresh data.** For JavaScript games, build a small state inside the check so it does not depend on
   the learner's main loop: `(() => { const s = { ... }; update(s, new Set(["right"]), 0.5); return s.bee.x; })()`.
   Return numbers, short arrays or joined strings; avoid printing long objects (Node may wrap them).
6. **Floats.** Round in the check (`.toFixed(2)`) when two correct formulas could differ in the last digit.
7. **Stop cheats lightly.** A `mustNotUse` such as `(print\([^\n]*|=\s*)\b120\b` stops printing or storing the
   answer in a `print` line or an assignment, but does not fire on `stand = "Stand 120"`. A plain `\b120\b` would.
   Keep rules loose (CONTENT_GUIDE).
8. **Only what has been taught.** A step may use only the ideas of its unit and the units before it. The capstone
   step introduces nothing new.
9. **Deterministic and offline.** No `input()`, no `Math.random()` (use the course's seeded generator), no dates,
   no network. Python targets 3.10 to 3.15.

## 4. Text and code rules

- Text: CONTENT_GUIDE section 4 (plain words, no contractions, no em dashes, `inline code` and `**bold**` only,
  single newlines are line breaks inside a paragraph). Speak to the learner as "you"; the project is theirs.
- Hints: two per step, the first general, the second more specific. A hint must not hold a new line of the
  reference (the verifier fails it).
- Code: spaces only, straight quotes, lines of 56 characters or fewer (64 is the hard limit), at most 240 lines for
  the final program. The style rules of the course language apply (CONTENT_GUIDE section 7).

## 5. Check your work

```
npm run verify:projects                         # every project
node tools/verify-projects.mjs --course python  # one project
```

The verifier runs every reference with the same runners as the content verifier (CPython, Node, the TypeScript
compiler, React in jsdom, SQLite) and the app's own grader. It fails when a reference does not pass its own step,
when the reference of the step before (or the starter, for step 1) already passes it, on format errors and broken
patterns, and on hints that hold the answer. It warns on long text, contractions, em dashes and wide lines.
HTML steps are not run by the verifier yet; check them in the app. A project is ready at **0 errors and
0 warnings**. Also run `node --test tests/fx-projects.test.mjs`, which checks the format of every project file.

Stress-test a few steps by hand: one other correct program (different names, extra prints) must pass, and a
program that prints the expected lines without doing the work must fail.

## 6. How it shows up in the app (for reference)

- Course map: a card under each unit (locked, ready or done). Learn side column: the project's progress. Today's
  plan: "Grow your project" when a step is open.
- Project page `#/project/<courseId>/<stepId>`: the task, the learner's code in an editor (saved as they type),
  Run, Check, two hints that open after the first real check, "Start from the example" (the reference of the step
  before), and the list of steps.
- Me: "Your portfolio" lists finished steps and completed courses, and can make a read-only share link
  (`#/portfolio/<code>`) that holds only a chosen name and counts, never code.
- Off in a study, like every growth feature. Saved in `state.fx.projects[courseId]`:
  `{ done: { stepId: { at, tries, hints } }, code, codeStep, draft: { step, code }, work, history }`.
