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
security, swe, gamedev. The other nine courses (c, csharp, go, java, kotlin, rust, swift, linux, git) get a
**guided project** instead: see section 7. A course without a project file shows no project card.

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
  `{ done: { stepId: { at, tries, hints } }, code, codeStep, draft: { step, code }, work, history }`, plus
  `guided: { stepId: { solved: [itemId], tries, hints } }` for guided projects (section 7).

## 7. Guided projects (courses without a runner)

C, C#, Go, Java, Kotlin, Rust and Swift are compiled, Linux needs a real Linux and Git needs a real `git`, so none of
them can run the learner's code in the browser. Their lessons use `fill`, `predict`, `spot`, `order`, `mcq` and
`teach` only, and so does their project. A **guided project** is the same idea as a normal project: **one program
that grows** (for Linux one shell workspace, for Git one repository), one step per unit, in unit order, and a step
opens when its unit is finished and the step before is done (the same unlock rule). The difference: the learner does
not write the step. The page shows the **whole program after the step**, with the lines this step adds marked, and
asks **2 to 4 normal items about the new code**. The step is done when every item has been answered right. Retries are
always allowed, wrong answers get the same kind feedback as in lessons, and fill and order items show their two hints
after the first wrong try. No help-policy data is involved (projects are off in a study).

The pilot is `content/projects/c.js` (an aquarium, Bubble Bay, 7 steps, 143 lines at the end). Read it before you
write one; copy its structure.

### 7.1 Format

```js
export default {
  course: 'c',
  guided: true,                  // the whole project is guided (required for these 9 courses, refused for the others)
  title: 'Your own aquarium',    // 40 characters or fewer
  premise: '...',                // 240 or fewer: what the program becomes over the course
  starter: [],                   // optional: the program before step 1 (usually leave it out)
  steps: [                       // exactly one per unit, in unit order
    {
      id: 'c-p1',                // <course prefix>-p<n>, never changed once published (saved progress uses it)
      unitId: 'c-u1',
      title: 'Open Bubble Bay',  // 52 or fewer
      goal: 'One sentence: what the program can do after this step.',          // 120 or fewer
      prompt: 'The story of this step: what it adds and why (400 or fewer).',  // not a task: nobody types code
      program: [ /* the WHOLE program after this step, array of lines */ ],
      output: [ /* what the program prints (native languages and linux; not git) */ ],
      items: [ /* 2 to 4 items in the lesson format of CONTENT_GUIDE section 5 */ ],
    },
  ],
};
```

- Field names are exactly these: `guided` on the project; `program`, `output`, `items` on a step. A guided step has
  **no** `reference`, `hints`, `shows`, `checks`, `expectOutput`, `mustUse` or `mustNotUse` (the verifier refuses
  them). Hints belong to the fill and order items, two each, as in lesson steps.
- `program` builds on the program of the step before exactly as `reference` does in a normal project (keep most of its
  lines; the verifier warns when fewer than 40% stay, and fails when nothing is new). The page marks a line as new when
  the previous program has no unused line with the same text (spaces at the ends ignored), so **do not re-indent or
  reword old lines without a reason**: every changed line shows up as new. Step 1 marks nothing (all of it is new).
- `items`: 2 to 4 items of kind `fill`, `predict`, `spot`, `order`, at most one `mcq`. Same fields, rules and limits
  as lesson items (`explain` on every item, `why` on wrong mcq options, `hints` on fill and order, snippets of at most
  12 to 14 lines and 48 characters wide). Item ids are positional (`c-p1.i0`, `c-p1.i1`, ...): **never reorder or
  delete items of a published step**; add new ones at the end.
- Items are shown and graded by the app's normal item views and grader (`js/ui/items.js`, `js/engine/grade.js`), the
  same as in a lesson, so anything a lesson item of the course can do, a project item can do.

### 7.2 Per language

| Course | What `program` is | How the verifier checks it | How the items are checked |
|---|---|---|---|
| c, csharp, go, java, kotlin, rust, swift | A complete program (with its `#include` / `package main` / `fn main`, as in CONTENT_GUIDE section 7). | Compiled and run with the real compiler (`tools/native-run.mjs`, cached): it must compile and run without an error, a compiler warning is reported, and `output` (required) must equal what it prints. | Exactly as `tools/verify-content.mjs` checks lesson items of that language: predict answers from the real run, every wrong fill combination and order permutation run, spot buggy and fixed versions, compiler warnings reported. |
| linux | Commands, **one complete command per line**, run one after another in one bash as user `ada` in `/home/ada` (`cd` and variables carry over). Lines starting with `#` are comments. Use `;` to keep a loop on one line. | Run on real Ubuntu in Docker (`tools/linuxrun.mjs`): every command must exit with status 0, and `output` (required) must equal what the commands print together. | Exactly as the Linux course: `tools/linuxrun.mjs` `checkItems` (transcripts, both language settings, ambiguity runs). Follow `docs/LINUX_BRIEF.md`. |
| git | Commands, one per line, that build one repository in a fresh folder (`git init` first). No `output` (hashes and dates). | Run with the real git (`tools/gitrun.mjs`, fixed author and date): every command must exit with 0. | Shell items (`shell: true, norun: true`, as in the Git lessons) with `tools/gitrun.mjs` `checkShellItem`; the JavaScript "model" items of the Git course run in Node as in lessons. `predict` items must be JavaScript models (git transcripts cannot be predicted by the checker). |

If a tool is missing the verifier fails with a `setup` error that names it (for example "the Kotlin compiler is not
installed"), and if Docker is not running it says so; it never reports success for checks it could not make.

### 7.3 Worked example (C, step 2 of the pilot, shortened)

```js
{
  id: 'c-p2', unitId: 'c-u2', title: 'Check the water',
  goal: 'The program checks the water temperature and tells you if there is room for more fish.',
  prompt: 'Fish like water between `22` and `28` degrees. Now the program reads the temperature and chooses ...',
  program: [
    '#include <stdio.h>',
    '#include <stdbool.h>',                 // new
    '',
    'int main(void) {',
    '    ...every line of step 1 stays...',
    '    double temp = 24.5;',              // new from here
    '    if (temp < 22.0) {',
    '        printf("Too cold! Turn on the heater.\\n");',
    '    } else if (temp > 28.0) {',
    '    ...',
    '    bool crowded = fish > 10 || litres / fish < 10;',
    '    ...',
  ],
  output: ['Welcome to Bubble Bay!', '...', 'The water is just right.', 'There is room for more fish.'],
  items: [
    { kind: 'predict', prompt: 'The water is exactly `28` degrees. What does this code print?',
      code: ['double temp = 28.0;', 'if (temp < 22.0) {', '    printf("Too cold\\n");', '} else if (temp > 28.0) {',
             '    printf("Too warm\\n");', '} else {', '    printf("Just right\\n");', '}'],
      answer: 'Just right', options: ['Too warm', ['Too warm', 'Just right']],
      explain: '`28.0 > 28.0` is false, because a value is not greater than itself. ...' },
    { kind: 'fill', prompt: 'A big tank has `12` fish and `200` litres. ... Complete the code so it prints `Crowded`.',
      code: ['int fish = 12;', 'int litres = 200;', 'bool crowded = fish > 10 ___ litres < 100;', 'if (___crowded) {',
             '    printf("Room for more\\n");', '} else {', '    printf("Crowded\\n");', '}'],
      blanks: ['||', '!'], bank: ['||', '!', '&&', 'not'], output: 'Crowded',
      hints: ['One of the two reasons is enough ...', 'The first block prints `Room for more`, so ...'],
      explain: '...' },
    { kind: 'spot', prompt: '... With `temp` at `30.0` it prints `All good`. Tap the line with the bug.',
      code: ['double temp = 30.0;', 'if (temp < 22.0 && temp > 28.0) {', '    printf("Check the water\\n");',
             '} else {', '    printf("All good\\n");', '}'],
      bugLine: 2, fix: 'if (temp < 22.0 || temp > 28.0) {', expect: 'Check the water', explain: '...' },
  ],
}
```

Each item is about a new part of the step (the `else if` chain, the `||` and `!` in `crowded`), uses the step's
names and story, but changes a value (`28.0`, `30.0`, `12` fish and `< 100` litres) so the answer cannot be copied
from the program on the screen.

### 7.4 Quality bar

- **Every item is about the new code of its step.** Fill the blanks of a new line, predict what the new part prints,
  spot a bug in a changed line, order the new lines. The verifier warns when no item of a step uses any name the
  step adds to the program.
- **The answer is never a copy of the program.** The program is on the screen next to the items. Change a value, a
  name or a condition in the item so the learner has to think (the verifier warns when every completed line of a fill
  item, or every line of an order item, is a line of the program).
- **Wrong options are plausible.** Distractor chips, wrong predict outputs and wrong mcq options come from real
  misconceptions (`int` division, `%d` for a `char`, a missing `;`, counting the `'\0'`, a copy instead of a pointer).
  Every wrong mcq option has a `why`.
- **Predict answers and outputs come from the real run.** Never write them from your head: run the verifier and copy
  the real output it prints in the error message.
- **Only what has been taught.** A step's program and items use only the units up to and including its unit. The
  capstone step adds nothing new. Never rely on undefined behaviour (C), machine-dependent output, randomness or time.
- Text rules of section 4 (no contractions, no em dashes, plain words, invented friendly names, no brands). Program
  lines of 56 characters or fewer, at most 240 lines at the end.

### 7.5 Check your work

```
node tools/verify-projects.mjs --course c      # one guided project (real gcc; cached in tools/.native-cache)
node tools/verify-projects.mjs --course linux  # needs Docker running
node tools/verify-projects.mjs                 # every project
node --test tests/fx-projects-guided.test.mjs  # format, grading of every right answer, saved progress
```

A guided project is ready at **0 errors and 0 warnings**. Then open it in the app: register it in
`content/projects/index.js`, finish the first unit of the course (or seed the saved state, see
`tools/browser-check.mjs`), and open `#/project/<courseId>`. Answer every item of one step once, on a phone width too.

### 7.6 How it is built (for reference)

- `js/features/projects-core.js`: `GUIDED_COURSES` (course id to language), `normalizeProject` (items normalized with
  `normalizeStep` like lesson steps; `reference` mirrors `program`), `newLines`, `guidedWork`, `recordGuidedAnswer`,
  `noteGuidedHint`. A step is done (`done[stepId]`, counted in the portfolio) when every current item id is solved.
- `js/features/projects-page.js`: `guidedPanel` (the program with marked new lines, then one card per item with
  Check and Hint), `guidedDonePanel` (the program, what it prints, the answered items).
- `tools/verify-projects.mjs`: `verifyGuidedStep`; item checks are imported from `tools/verify-content.mjs`
  (`verifyItem`), which runs its own check only when it is started as a program.
