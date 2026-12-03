# Software Engineering course: shared brief

Read `docs/CONTENT_GUIDE.md` first (all of it: step kinds, text rules, hints, worked example, pool, and the TypeScript and
JavaScript notes in section 7). Reference lessons for TypeScript style, tone and level of detail:
`content/typescript/u4-safer-code.js` and `content/typescript/u7-capstone.js`. This course is `swe` (`content/swe/`,
lesson ids start with `se-`), language TypeScript (strict mode, checked by the real compiler, then run like JavaScript).

## 1. Idea of the course

Programming is writing code; software engineering is building software that keeps working as it grows, changes and is
shared by a team. The course teaches the habits professionals use: turning requirements into examples, small well-named
functions, tests, modelling data with types so wrong states cannot exist, errors as values, clear module boundaries,
dependency injection, a few design patterns, refactoring, debugging, code review, versioning and continuous integration.

Every idea is shown in small, runnable TypeScript. Tests are written with a tiny helper repeated in each snippet that
needs it (no test framework runs in the browser):

```ts
function check(name: string, got: unknown,
  want: unknown): void {
  const mark = got === want ? "PASS" : "FAIL";
  console.log(`${mark} ${name}`);
}
```

It compares with `===`, so tests compare numbers, strings, booleans and `undefined` only (compare `.length` or a
joined string, not arrays or objects). Small variants (a generic `check<T>`) are fine; keep each line within 48 characters.

Real tools (Jest or Vitest, ESLint, Prettier, Git pull requests, GitHub Actions or other CI, npm, semantic-release) are
shown only in `norun: true` teach cards labelled "Real tools".

Learners know TypeScript basics from the TypeScript course: types, functions, arrays, objects, interfaces, type
aliases, unions, narrowing, generics, classes, `unknown`. Recap a feature in one line when a lesson relies on it.

## 2. TypeScript rules

- TypeScript 6 strict mode. Code with a type error does not run; teach and spot items that show one use
  `error: 'CompileError'`; ask "does this compile?" with an `mcq` (run its code yourself with `node tools/tsrun.mjs`).
  Name a type problem in plain words, never quote the compiler's message.
- No `any`, `enum`, namespaces, decorators or `declare`. Prefer union literal types (`type Status = "open" | "done"`).
  Exhaustive `switch` with a `never` check is taught in `se-impossible-states` and may be used after it.
- Promises and `async` / `await` only from `se-async-reliability` on. Never real timers that wait: simulate time with
  numbers or a fake clock object.
- Output only with `console.log`. Printing follows Node (see the JavaScript notes): print arrays of 6 or fewer simple
  values, otherwise `.join(", ")`; prefer printing strings built with template literals over printing objects.
- Snippets at most 12 lines where possible (the `check` helper counts; it may be written on 3 lines as above), lines
  at most 64 characters (aim for 48). Keep each item about ONE idea.
- `write` tasks: the learner's code must type-check and print `expectOutput`. Use `mustUse` to require what the lesson
  is about (for example a test call, a union type, an interface, an injected parameter) and `mustNotUse` against
  hard-coded output. Stress-test with two valid solutions and one cheat.

## 3. Shared conventions

- Story domains: a school library (books, loans, members), a bike-share scheme, a pet clinic booking app, a to-do
  app, a music playlist, a sports club, a snack shop order system. Invented names from many cultures.
- Results: `type Result<T> = { ok: true; value: T } | { ok: false; error: string };` (taught in `se-errors-results`).
- Dependencies passed in as interfaces: `interface Clock { now(): number }`, `interface Store { get(id: string): Book | undefined; save(b: Book): void }`.
- Money in whole cents (`price: 250`), never floats for money (say why once).
- Tests are named in plain words: `check("empty cart costs 0", total([]), 0)`.

## 4. Item guidance

- Every lesson: 9 to 12 steps in learning order starting with a `teach` card (2 to 4 teach cards), at least 5 practice
  items including at least one `predict`, one `fill`, one `order` or `spot`, and one final `write`; two hints on every
  `fill`, `order` and `write`; `explain` on every practice item; a `worked` example of a DIFFERENT problem of the same
  kind as the lesson's write task; a `pool` of 10 unaided check items (mcq, predict, fill, spot; new stories and values;
  at least 4 are fills or typed predicts; the five most representative first). No trace steps in TypeScript.
- Engineering judgement questions fit `mcq` well (which test is missing, which name is clearer, which change is a
  refactor, what to say in a review). Make sure exactly one option is defensibly best and say why in `explain`;
  wrong options are real misconceptions ("more comments always help", "tests prove there are no bugs", "inheritance is
  always the best way to reuse code", "a refactor may change behaviour").
- `spot` items: a failing test reveals the bug; or a design flaw that prints something different (for example a
  mutated input).
- Keep claims modest and widely agreed. SOLID, patterns and TDD are useful tools, not laws.

## 5. Syllabus (ids are fixed; saved progress depends on them)

### Unit 1, From idea to code: `u1-from-idea-to-code.js` (`se-u1`)
| id | title | concept | scope |
|---|---|---|---|
| `se-what-is-se` | What software engineers do | the software life cycle | requirements, design, build, test, release, maintain; why most work is changing existing code; teams and readers of code; a tiny function built from a one-line requirement |
| `se-requirements` | Requirements as examples | turning needs into examples | a **user story** and **acceptance criteria**, written as input and expected output pairs; find the missing or unclear case; code that prints each example's result |
| `se-decomposition` | Breaking a problem down | decomposition | split a task into small functions that each do one job, name the steps first, compose them; a long function vs three short ones |
| `se-readable-code` | Code people can read | readability | clear names, named constants instead of magic numbers, small functions, comments that say why (not what), consistent style; formatters named |

### Unit 2, Testing: `u2-testing.js` (`se-u2`)
| id | title | concept | scope |
|---|---|---|---|
| `se-first-tests` | Your first tests | automated tests | the `check` helper, **arrange, act, assert**, a test names one behaviour, PASS and FAIL lines; tests run in seconds every time you change code; Jest / Vitest in a norun card |
| `se-edge-cases` | Edge cases and boundaries | choosing test cases | empty, one, many; zero and negative; the boundary values of a range (just below, at, just above); a bug only an edge case finds |
| `se-tdd` | Test-driven development | red, green, refactor | write a failing test first, the simplest code that passes, then clean up; grow a function test by test (shown as three small snapshots) |
| `se-test-doubles` | Fakes for testing | test doubles | code that reads the clock or a store is hard to test; pass a **fake** in (a fake clock returning a fixed number, an in-memory store); a **stub** that returns a fixed answer |

### Unit 3, Designing with types: `u3-designing-with-types.js` (`se-u3`)
| id | title | concept | scope |
|---|---|---|---|
| `se-domain-model` | Modelling the domain | domain types | interfaces for the main things (Book, Member, Loan), ids as strings, union literal types for statuses, use the words of the users |
| `se-impossible-states` | Make wrong states impossible | discriminated unions | two booleans that can contradict vs one union with a `kind` tag, narrowing with `switch`, the exhaustive `never` check catches a forgotten case |
| `se-errors-results` | Errors as values | Result types | throwing vs returning `Result<T>`, the caller must check `ok`, chaining two steps that can fail, when throwing is still right (bugs) |
| `se-parse-dont-validate` | Check input at the edges | parsing at the boundary | input arrives as `unknown`; parse it once into a typed value or an error; inner code trusts its types; no repeated checks deep inside |

### Unit 4, Structuring code: `u4-structuring-code.js` (`se-u4`)
| id | title | concept | scope |
|---|---|---|---|
| `se-cohesion-coupling` | Cohesion and coupling | good boundaries | things that change together live together; a module exposes a small interface and hides details (an object with a few functions over private data); changing the inside does not break callers |
| `se-dependency-injection` | Passing dependencies in | dependency injection | a function or class receives what it needs (`Clock`, `Store`, `Notifier`) instead of creating it; swap the real one for a fake in tests |
| `se-solid` | SOLID in plain words | design principles | single responsibility and open for extension shown in code; Liskov, interface segregation and dependency inversion in one sentence each; principles are guides, not laws |
| `se-composition` | Composition over inheritance | reuse | a deep class tree that breaks when needs change vs small objects combined; when inheritance still fits |

### Unit 5, Design patterns: `u5-design-patterns.js` (`se-u5`)
| id | title | concept | scope |
|---|---|---|---|
| `se-strategy` | Strategy: swap the algorithm | the strategy pattern | a pricing or sorting rule passed in as a function or object with one method; add a rule without changing the caller |
| `se-observer` | Observer: tell whoever listens | the observer pattern | subscribe, unsubscribe, emit; listeners called in order; loose coupling between parts |
| `se-factory` | Factory: one place to create | the factory pattern | a function that builds the right object from a description; hides construction details; validates once |
| `se-state-machine` | State machines | explicit states and transitions | an order or loan moving through allowed states; a transition table; an invalid move returns an error instead of corrupting data |

### Unit 6, Changing code safely: `u6-changing-code-safely.js` (`se-u6`)
| id | title | concept | scope |
|---|---|---|---|
| `se-refactoring` | Refactoring | changing structure, not behaviour | extract function, rename, inline; tests stay green before and after (show the same PASS lines); small steps |
| `se-code-smells` | Code smells | warning signs | duplication, long parameter lists (use an object), deep nesting (guard clauses), mutating inputs, boolean flags that switch behaviour |
| `se-debugging` | Debugging step by step | a method for bugs | reproduce, read the error, form a guess, test it with one change or one log, shrink the input, fix, add a test so it stays fixed |
| `se-code-review` | Code review | reviewing and being reviewed | what reviewers look for (correctness, tests, names, edge cases), kind and specific comments, small pull requests; spot the bug in a short change |

### Unit 7, Shipping and teamwork: `u7-shipping-and-teamwork.js` (`se-u7`)
| id | title | concept | scope |
|---|---|---|---|
| `se-versioning` | Versions and changelogs | semantic versioning | MAJOR.MINOR.PATCH, which part to bump for a fix, a new feature, a breaking change; compare versions in code (split and compare numbers, not text) |
| `se-performance` | Fast enough | performance in practice | measure before optimising (count work), find the slow part, cache a repeated result in a `Map`, readable first then fast where it matters |
| `se-async-reliability` | Waiting and failing well | async code and reliability | `async` / `await` with Promises that resolve at once, `try` / `catch` around awaited work, retry a flaky call a fixed number of times (a fake that fails twice), timeouts named in words |
| `se-ci-delivery` | Continuous integration | automatic checks | a pipeline of steps (install, lint, type-check, test, build, deploy) as an `order` item; a tiny runner that stops at the first failing step; main stays green; CI config in a norun card |

### Unit 8, Capstone: a library service: `u8-capstone.js` (`se-u8`)
Three build lessons; they introduce nothing new; each slice runs alone.
| id | title | concept | scope |
|---|---|---|---|
| `se-capstone-1` | Capstone 1: loans with types and tests | domain types, Result and tests | a library loan function with a discriminated union for loan states, returning `Result`, with tests for the edge cases |
| `se-capstone-2` | Capstone 2: refactor with a safety net | refactoring and tests | a messy fee calculator: write tests first, then refactor into small functions with a strategy for member types; tests stay green |
| `se-capstone-3` | Capstone 3: notifications and a fake clock | dependency injection, observer, state machine | due-date reminders using an injected clock and observers; end with an encouraging teach card on what to learn next (the Git, Full-Stack and DSA courses here, real testing and CI tools by name) with no claims about jobs or pay |

## 6. Quality checklist before you report

1. `node tools/verify-content.mjs --unit se-uN` ends with **0 errors and 0 warnings** for each of your units.
2. Every mcq judgement has one defensibly best answer; every explanation says WHY; hints stop short of the answer;
   pools use new stories and values.
3. No idea is used before the syllabus teaches it. Style: no contractions, no em dashes, children-safe.
4. Do not edit files outside your units. Do not change ids. Do not run git commands. Do not run the whole-repo verifier.
