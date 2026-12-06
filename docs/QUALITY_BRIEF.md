# Testing and Code Quality at Scale course: shared brief

Read `docs/CONTENT_GUIDE.md` first (all of it: step kinds, text rules, hints, worked example, pool, and the TypeScript and
JavaScript notes in section 7), then `docs/SWE_BRIEF.md`, because this course builds directly on its units 2 (testing)
and 6 (changing code safely). Read section 2 of `docs/BACKEND_BRIEF.md` too: it lists the runner facts, which are the
same here. Reference lessons for TypeScript style, tone and level of detail: `content/swe/u2-testing.js`,
`content/swe/u6-changing-code-safely.js` and `content/swe/u7-shipping-and-teamwork.js` (lesson `se-async-reliability` is
the model for async items). This course is `quality` (`content/quality/`, lesson ids start with `qa-`), language
TypeScript (`lang: 'typescript'`: strict mode, checked by the real compiler, then run like JavaScript).

Level: **Professional**, in the Software Engineering field (Beginner: JavaScript, TypeScript, Git; Foundations:
Software Engineering `swe`, Full-Stack Web `fullstack`, DSA; Professional: `backend` and this course).

## 0. Why this syllabus

The course is for people who have done the Foundations courses or who work as junior developers, and who want to work
at the level of a **mid-level engineer** on a team that ships often. Such a team expects more than "can write a unit
test". It expects:

| What a team expects of a mid-level engineer | Where it is taught |
|---|---|
| Decides what to test and at which level, and writes tests that survive refactoring | Unit 1 |
| Uses stubs, spies, mocks and fakes on purpose, and avoids brittle over-mocked tests | Unit 2 |
| Finds bugs that example tests miss (properties, types, linters) and can judge how good a suite really is (coverage vs mutation) | Unit 3 |
| Tests parts together and keeps fakes and services honest with contracts | Unit 4 |
| Tests async code and time without flakiness, fixes flaky tests at the root, measures performance honestly | Unit 5 |
| Uses TDD where it helps and changes legacy code safely (characterisation tests, seams, strangler) | Unit 6 |
| Spots design smells, gives useful code review, sets up CI quality gates and argues for paying down debt with data | Unit 7 |
| Rescues a real-looking legacy module end to end | Unit 8 (capstone) |

What the course deliberately leaves out: the full API of any one test framework, UI testing details, security testing
(the Security course), and formal verification. The `swe` course already taught first tests, edge cases, basic TDD,
basic fakes and stubs, refactoring, code smells, debugging, basic code review and a CI pipeline: **do not re-teach
these**; start where they stopped (see the "builds on" column).

## 1. Idea of the course

At scale, quality is not "more tests". It is a **portfolio** of checks (types, linters, unit, integration, contract
and a few end-to-end tests, reviews, CI gates) chosen for their cost and the bugs they catch, plus the skill to change
old code without breaking it. Every lesson shows the idea in small runnable TypeScript: the tests run inside the
snippet with a tiny harness, so the learner sees real PASS and FAIL lines, real false passes, real flaky results under
a different order, and real surviving mutants.

Real tools (Vitest, Jest, fast-check, Playwright, StrykerJS, ESLint with typescript-eslint, Pact, Testcontainers, k6,
GitHub Actions) appear only in `norun: true` teach cards titled "Real tools: ..." (at most one per lesson), showing the
real shape of the same idea. **Never show output of a tool that was not run**: no invented coverage reports, mutation
scores or test-runner output in norun cards. Describe what the tool would report in words.

Learners know (recap in one line when a lesson relies on it): the TypeScript course; from `swe`: `check`, arrange act
assert, edge cases and boundaries, red-green-refactor, fakes and stubs, discriminated unions with a `never` check,
`Result`, dependency injection, SOLID, strategy, refactoring, the smells in `se-code-smells`, debugging, code review
basics, versions, a CI pipeline, `async` / `await` with retries.

## 2. The runner: facts every writer must know

Exactly as in `docs/BACKEND_BRIEF.md` section 2 (checked with `tools/tsrun.mjs`, December 2026). The points that matter
most for a testing course:

1. **No top-level `await`** (CompileError). Async tests run inside `async function main(): Promise<void>` and the
   snippet ends with `main();`.
2. All Promises that can settle do settle before the output is read; output order is real JavaScript order.
3. **No timers**: `setTimeout`, `setInterval`, `queueMicrotask` are not declared (CompileError). Time is always a
   `FakeClock` or `FakeTimers`. This is also the professional rule: tests never sleep.
4. **An unhandled rejection is silent**: no error is reported, printing just stops. This makes the famous
   **false pass** fully demonstrable (verified): a synchronous `test` harness given an `async` function prints `PASS`
   even though the awaited value is wrong, because the rejection happens after the harness has moved on and nobody
   sees it. Use this in `qa-async-tests`. Never use `error: '...'` for errors thrown inside async code.
5. `checks` on `write` items run synchronously before awaited work finishes: async `write` tasks use `expectOutput`
   only.
6. ES2022 library only: no `toSorted`, `findLast`, `Promise.withResolvers`, `structuredClone`, `URL`. Use
   `[...xs].sort(...)` and `deferred()`.
7. `Date.now()` and `Math.random()` run but are forbidden. Randomness in property tests and shuffles comes from the
   seeded generator below, so every run prints the same thing.
8. Runs stop after about 2 seconds in the checker: property tests use 50 to 200 generated cases, not thousands.
   Performance lessons count operations; they never time code.

## 3. TypeScript and code rules

- Strict mode; no `any`, `enum`, namespaces, decorators or `declare`. Annotate parameters and return types.
- A teach or spot item that shows a type error uses `error: 'CompileError'`; name the problem in plain words. Ask
  "does this compile?" only as an `mcq`, after running the code yourself with `runTs` from `tools/tsrun.mjs` (scripts
  in the system temp folder).
- **Length**: lines at most 64 characters, aim for 48. Snippets: aim for 12 lines; this Professional course allows up
  to **16 lines** in `teach`, `worked` and `write` items (a unit under test plus its tests rarely fit in 12), and up to
  **14 lines** in `predict`, `fill`, `spot`. `order` items have 3 to 6 lines. Use the compact helper forms below.
- Determinism: no real time, randomness or I/O; inject `Clock`, `Random`, ids.
- **Every test snippet prints the result of each test** (`PASS name` or `FAIL name`), so predicts can ask "which tests
  fail?" and the answer is a list of lines. Test names are plain sentences about behaviour:
  `"child under 5 travels free"`, not `"test1"` or `"fare works"`.
- `write` tasks: 2 to 8 lines for the learner, into a starter holding the code under test. Typical tasks: write the
  missing test that kills a mutant, write a fake that satisfies a contract, add a seam, write a characterisation test,
  write the gate check. `mustUse` requires the idea (a call to `test(`, an injected clock, `await` inside `testAsync`);
  `mustNotUse` stops printing fixed `PASS` text. Stress-test each with two valid solutions and one cheat.

## 4. Shared conventions (every writer uses exactly these)

**Running domain: Kestrel Journeys**, an invented company that sells train and coach tickets online. Its code has fare
rules (child, senior and group discounts, peak and off-peak, a rail card), seat reservations, refunds, booking
confirmations sent by a notifier, and a **legacy fare engine** from long ago that nobody dares to touch (it becomes the
capstone). Team members who appear in stories: Ingrid (tech lead), Yusuf, Ana, Hiroshi, Nkechi, Mateo, Leila, Pavel,
Ritu, Sione. Customers: invented first names from many cultures. Steps and the write task use Kestrel;
**worked examples and pools use other invented workplaces**: Hoursly (timesheets and payroll), Greenleaf Energy (meter
readings and bills), Brightpath Library (loans and fines), Fernhill Spaces (room booking), Ledgerly (invoices), Peak
Fitness (gym memberships). Keep every story calm and child-safe.

**Money** in integer cents. **Times** in minutes or milliseconds as plain numbers from a fake clock. Dates, when
needed, as strings in the data (`"2026-03-14"`) that are compared, never computed with `Date`.

**Test helpers**, introduced in this order and then used in exactly these forms (repeat in each snippet that needs
them):

```ts
// 1. from swe (units 1 and 2 may still use it)
function check(name: string, got: unknown,
  want: unknown): void {
  const mark = got === want ? "PASS" : "FAIL";
  console.log(`${mark} ${name}`);
}

// 2. introduced in qa-good-tests: a test is a function,
//    a failed assertion throws
function test(name: string, fn: () => void): void {
  try { fn(); console.log(`PASS ${name}`); }
  catch { console.log(`FAIL ${name}`); }
}
function eq(got: unknown, want: unknown): void {
  if (got !== want) throw new Error(`got ${got}`);
}

// 3. introduced in qa-async-tests
async function testAsync(name: string,
  fn: () => Promise<void>): Promise<void> {
  try { await fn(); console.log(`PASS ${name}`); }
  catch { console.log(`FAIL ${name}`); }
}
```

`eq` compares with `===`: compare numbers, strings, booleans, `undefined`, or `.length` and joined strings, never
arrays or objects. A lesson may show the failure reason with a longer `catch (e)` once, but the standard form prints
only `PASS` or `FAIL` and the name. Async tests are awaited one after another inside `main`
(`await testAsync("...", async () => { ... });`).

**Doubles, time and randomness** (exact forms; all verified to compile and run):

```ts
interface Clock { now(): number }
class FakeClock implements Clock {
  constructor(private t = 0) {}
  now(): number { return this.t; }
  advance(ms: number): void { this.t += ms; }
}

type Task = { at: number; run: () => void };
class FakeTimers {                     // from qa-fake-time
  now = 0;
  private tasks: Task[] = [];
  after(ms: number, run: () => void): void {
    this.tasks.push({ at: this.now + ms, run });
  }
  advance(ms: number): void {
    this.now += ms;
    const due = this.tasks.filter((t) => t.at <= this.now);
    this.tasks = this.tasks.filter((t) => t.at > this.now);
    due.sort((a, b) => a.at - b.at).forEach((t) => t.run());
  }
}

type Random = () => number;            // 0 <= r < 1
const seq = (xs: number[]): Random => {
  let i = 0;
  return () => xs[i++ % xs.length];
};
// seeded generator (Park and Miller, multiplier 48271):
// exact integer arithmetic, same numbers on every machine
function seeded(seed: number): Random {
  let s = seed;                        // 1 to 2147483646
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}
const int = (r: Random, lo: number, hi: number): number =>
  lo + Math.floor(r() * (hi - lo + 1));

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}
```

Use seeds like `12345` or `2026` (very small seeds give a tiny first number). A spy is written by hand:
`const sent: string[] = []; const notifier = { send: (to: string) => { sent.push(to); } };` and checked with
`eq(sent.length, 1)` or `eq(sent.join(","), "ana")`.

**Kinds of double** use Gerard Meszaros's names (from the book "xUnit Test Patterns") and these definitions, every
time: a **dummy** is passed but never used; a **stub** gives fixed answers to the code under test; a **spy** records
how it was called so the test can check afterwards; a **mock** is set up with expected calls and fails the test itself
when they do not happen; a **fake** is a working, simpler implementation (an in-memory store). Say once that many
people and tools call every double a "mock" (for example `vi.fn()` creates what Vitest calls a mock function, which
works as a stub or a spy).

## 5. Item guidance

- Every lesson: 9 to 12 steps starting with a `teach` card (2 to 4 teach cards), at least 5 practice items including
  at least one `predict`, one `fill`, one `order` or `spot`, and one final `write`; two hints on every `fill`, `order`
  and `write`; `explain` on every practice item; a `worked` example of a DIFFERENT problem of the same kind as the
  write task (other workplace); a `pool` of **10** unaided items (mcq, predict, fill, spot; new stories and values; at
  least 4 are fills or typed predicts; the five most representative first). No trace steps.
- The signature item of this course is the **test-run predict**: code under test plus 2 to 4 tests; "Which lines does
  this print?" The answer is PASS and FAIL lines. Wrong options are what a misconception predicts (for example all
  PASS, because the learner did not notice the boundary).
- Judgement `mcq`s (which double, which test level, which review comment, which gate) must have exactly one defensibly
  best answer for the situation in the prompt: give the constraints (suite time, how often the code changes, who owns
  the dependency). Wrong options carry real misconceptions (section 7).
- `spot` items: a test that cannot fail (asserts nothing, compares a value with itself, misses `await`), a test that
  depends on another test's leftovers, a fake that disagrees with the real implementation, or a bug in the code under
  test revealed by a FAIL line.
- Teach text stays plain: short sentences, one new **bold** term at a time, defined in simple words, even though the
  learner is an adult.

## 6. Syllabus (ids are fixed once published; saved progress depends on them)

29 lessons. Columns: **builds on** names the Foundations lesson the learner knows; **runnable** is what the snippets
show; **key items** names the items that carry the lesson.

### Unit 1, Test strategy: `u1-test-strategy.js` (`qa-u1`)

| id | title | concept | builds on | runnable | key items |
|---|---|---|---|---|---|
| `qa-why-test` | What tests are for | the value and cost of tests | `se-first-tests` | value: confidence to change, fast feedback, examples as documentation, pressure toward simpler design; cost: writing, run time, upkeep, false alarms; tests show bugs, they cannot prove there are none; test **behaviour** through the public interface: a test that reads a private detail breaks on a harmless refactor (FAIL), one that checks the result stays green (PASS) | test-run predict before and after a refactor; mcq: which test is worth keeping; write: rewrite a test to check the result instead of a detail |
| `qa-test-portfolio` | The test portfolio | choosing test levels | `se-ci-delivery` | unit, integration, end-to-end compared on speed, realism, isolation and how easy a failure is to diagnose; a **unit** is a unit of behaviour, not one class; pyramid, trophy (more integration, plus static checks) and honeycomb as rules of thumb for different systems, not laws; "the cheapest test that would catch this bug"; suite time computed from counts and average durations | predict suite time; mcq x2 with stated bugs: which level catches it most cheaply; order: levels by feedback speed; write: total time for a portfolio |
| `qa-good-tests` | Tests that stay useful | qualities of a good test | `se-first-tests` | introduce `test` and `eq`; **fast**, **deterministic**, **isolated**, one behaviour per test, one reason to fail, names that read as a specification, given / when / then; assert on outcomes, not on the steps taken | test-run predict with the new harness; spot: a test that can never fail (`eq(x, x)`); fill a test name and assertion; write: two tests for a fare rule |
| `qa-test-design` | Designing test cases | systematic case selection | `se-edge-cases` | **equivalence partitions** (one test per group that behaves the same), boundary values on both sides of every limit, a **decision table** for combined rules (age group × peak × rail card), **table-driven tests** (an array of cases and one loop that names each case), state-transition tests for a booking; **pairwise** testing named in one sentence | predict which table rows FAIL; fill a missing boundary row; mcq: smallest set of cases that covers the partitions; write: a table-driven test of 4 cases |

Pool guidance: test-run predicts, "which case is missing" mcqs, fills of boundary values; Hoursly overtime and Peak
Fitness memberships work well.

### Unit 2, Test doubles in depth: `u2-test-doubles.js` (`qa-u2`)

| id | title | concept | builds on | runnable | key items |
|---|---|---|---|---|---|
| `qa-doubles` | Five kinds of test double | dummies, stubs, spies, mocks and fakes | `se-test-doubles` | each kind written by hand against one interface (`Notifier`, `PriceSource`, `BookingStore`) with the definitions in section 4; a hand-written mock that records expected calls and reports FAIL itself when they are missing | mcq x2: which kind is this; predict what a spy recorded; fill a stub; write: a spy that records recipients. Real tools: `vi.fn()`, `mockReturnValue`, `toHaveBeenCalledWith` |
| `qa-state-vs-interaction` | Checking state or interactions | what a test should verify | `se-refactoring` | **state verification** (check the result or the stored data) vs **interaction verification** (check the calls made); a refactor that saves two seats in one call instead of two keeps a fake-based test green and turns an over-specified mock test red (predict it); rule of thumb: stub queries, verify commands that leave the system (an email sent, a card charged); **command-query separation** in one sentence | test-run predict before and after the refactor; spot: a test that checks call order nobody cares about; mcq: which assertion to keep; write: replace an interaction check with a state check |
| `qa-boundaries` | Doubles at the boundaries | what to replace and what not | `se-dependency-injection` | "**do not mock what you do not own**": wrap an outside client (a payment provider, an email service) in your own small port and double the port; do not double values, pure functions, or the code under test itself; deep chains of doubles are a design smell (law of Demeter in one sentence); the fake must behave like the real thing (contract tests in unit 4) | mcq: which dependency to replace in a stated test; spot: a test that stubs the function it is testing; fill a port interface; write: a fake for a small port |

Pool guidance: "which double" and "which assertion" mcqs, spy predicts, interface fills; Greenleaf Energy and Ledgerly.

### Unit 3, Beyond examples: `u3-beyond-examples.js` (`qa-u3`)

| id | title | concept | builds on | runnable | key items |
|---|---|---|---|---|---|
| `qa-properties` | Property-based testing | testing rules over many inputs | `se-edge-cases` | a **property** is a rule true for every input: round trip (`parse(format(x))` gives `x`), invariant (a fare is never negative; sorting keeps the length), oracle (compare with a simple slow version), idempotence (normalising twice equals once), metamorphic (adding a passenger never lowers the total); inputs from `seeded(...)` and `int(...)` so runs repeat; print the first failing input; **shrinking** shown with a tiny loop that halves the failing number while it still fails | predict the first failing input for a fixed seed (run it); fill the property; mcq: which property fits this function; write: a round-trip property over 100 seeded cases that prints `PASS` or the failing input. Real tools: fast-check `fc.assert(fc.property(fc.integer(), (n) => ...))`. Properties add to example tests, they do not replace them |
| `qa-static-analysis` | Types and linters as tests | catching bugs before running | `se-impossible-states`, `ts-unknown-guards` | strict null checks, a union instead of two booleans, exhaustive `never` (recap in one line each, as the cheapest tests there are); branded ids stop swapped arguments (`CompileError`); `satisfies` checks a config object against a type while keeping its exact values; linters find what types miss (a floating promise, an unused result, an always-true comparison); neither finds a wrong business rule, so tests are still needed | spot `CompileError` for swapped ids; mcq: which tool catches this bug first (types, linter, unit test, review); predict output of code the compiler accepted but is wrong; write: add a brand so the bad call fails to compile, while the good call prints. Real tools: ESLint flat config with `"@typescript-eslint/no-floating-promises": "error"` |
| `qa-coverage-mutation` | Coverage and mutation testing | how good a test suite is | `se-edge-cases` | **branch coverage** measured with a tiny hand-instrumented function (`hit.add("child")`), so the learner sees covered and missed branches; 100 percent coverage with tests that assert nothing; **mutation testing**: small deliberate bugs (`>` to `>=`, `+` to `-`, a removed line) as alternative functions run against the same tests: **killed** (a test fails) or **survived**; a surviving boundary mutant points at a missing boundary test; **mutation score**; it is slow, so teams run it on changed code | predict which mutants survive; fill the mutant; mcq: coverage 100 percent but a mutant survives, what does that mean; write: the one test that kills the surviving mutant. Real tools: StrykerJS described in words (no invented report) |

Pool guidance: survived-or-killed predicts, coverage predicts, "which tool catches it" mcqs; Brightpath Library fines
and Hoursly pay rules.

### Unit 4, Integration and contracts: `u4-integration.js` (`qa-u4`)

| id | title | concept | builds on | runnable | key items |
|---|---|---|---|---|---|
| `qa-integration` | Integration tests with in-memory parts | testing parts together | `fs-testing`, `se-dependency-injection` | a `makeApp(deps)` **composition root** that wires a request handler, a use case, an in-memory store and a fake clock; tests send a request object and check the response and the stored data; a fresh app per test; what in-memory parts cannot catch (SQL, transactions, serialisation, network), so a few tests run against real infrastructure in CI | test-run predict through the handler; spot: two tests sharing one app; write: an integration test of a booking request. Real tools: Testcontainers starting a real database in a container for tests (described in words) |
| `qa-contract-tests` | Contract tests | keeping fakes and services honest | `qa-doubles` | one shared suite `storeContract(label, make)` run against two implementations (the fake and a "real-like" one that copies data on save); a fake that drifts (returns the stored object, not a copy) fails the contract; **consumer-driven contracts**: the consumer writes down the requests it sends and the fields it reads, the provider runs those examples against itself; a provider change that removes a field the consumer reads fails, adding a field passes | predict which implementation fails the contract; fill a contract case; mcq: who runs a consumer contract; write: a contract case both implementations must pass. Real tools: Pact described in words |
| `qa-e2e` | End-to-end tests in small doses | testing whole journeys | `qa-test-portfolio` | a few critical journeys only (book, pay, get a confirmation); why they are slow and flaky (many parts, timing, shared data); the **page object** idea modelled as an object with `fill`, `click`, `text` over a fake screen; wait for a condition, never a fixed sleep; each test makes its own data | order: steps of a journey test; mcq: which journeys deserve an end-to-end test; spot: a test that depends on data from a previous test; write: a journey through a page object. Real tools: Playwright `await page.getByRole("button", { name: "Book" }).click();` and `await expect(page.getByText("Booked")).toBeVisible();` |
| `qa-test-data` | Test data and isolation | fixtures that do not fight | `qa-good-tests` | shared mutable fixtures make tests depend on order (run order A then B passes, B then A fails: predict it); a **test data builder** with defaults, `aBooking({ seats: 3 })`, so each test states only what matters; an **object mother** (named ready-made objects) and its risk; unique ids from a counter; the **mystery guest** smell (data defined far from the test) | predict results in two orders; fill the builder override; spot: a fixture changed by a test; write: a builder with two defaults |

Pool guidance: order-dependence predicts, contract mcqs, builder fills; Fernhill Spaces and Peak Fitness.

### Unit 5, Async code, time and flaky tests: `u5-async-time-flaky.js` (`qa-u5`)

| id | title | concept | builds on | runnable | key items |
|---|---|---|---|---|---|
| `qa-async-tests` | Testing async code | awaiting what you check | `se-async-reliability` | the **false pass**: the synchronous `test` harness given an async function prints `PASS` for a wrong value (verified; explain why: the check fails later and nobody is listening); introduce `testAsync`, awaited one test after another; testing a rejection (the test passes only if the call fails); controlling the order of events with `deferred()` to test "loading, then ready"; linters can flag a floating promise | predict the false pass; spot: a missing `await`; fill `await`/`async` chips; write: a test that expects a rejection. Real tools: `await expect(p).rejects.toThrow()` |
| `qa-fake-time` | Controlling time in tests | fake clocks and timers | `se-test-doubles` | inject a `Clock`; introduce `FakeTimers`; test a time-to-live cache at 299 and 300 ms, a reminder that fires once, retry delays with backoff (check the computed delays, never wait); no test ever sleeps | predict output after `advance` calls; fill the advance amount; spot: a test that uses the real clock (shown as a model with a changing value); write: a test of an expiry at the boundary. Real tools: `vi.useFakeTimers()`, `vi.advanceTimersByTime(300)`, `vi.useRealTimers()` (Jest has the same with `jest.`) |
| `qa-flaky-tests` | Flaky tests | finding and fixing nondeterminism | `qa-test-data` | a **flaky** test passes and fails without a code change; causes: shared state and test order, real time, unseeded randomness, sleeping instead of waiting for a condition, races between async steps, outside services, results whose order is not guaranteed (a database query without `ORDER BY`); detect by running many times and in shuffled order (a seeded shuffle of the test list); fix the cause; **quarantine** with an owner and a deadline is a stopgap; automatic retries hide the problem | predict results under two seeded orders; mcq: cause of a described flake; order: steps to handle a flaky test; write: remove shared state so both orders pass |
| `qa-performance-tests` | Performance testing basics | measuring speed honestly | `se-performance` | **load**, **stress**, **soak** and **spike** tests defined; latency **percentiles** by nearest rank from a list of samples; throughput; a **performance budget** checked in CI (p95 at most 200 ms); in unit tests, count operations (calls, comparisons) instead of timing; benchmark pitfalls in words: warm-up, noisy machines, unrealistic data | predict p95 and the budget result; fill the percentile index; mcq: which test type finds a slow memory leak; write: a budget check. Real tools: a k6 script with `export const options = { vus: 10, duration: "30s", thresholds: { http_req_duration: ["p(95)<200"] } };` |

Pool guidance: false-pass and timing predicts are the core; cause-of-flake mcqs; percentile fills; Greenleaf Energy
readings and Hoursly shifts.

### Unit 6, TDD and legacy code: `u6-tdd-legacy.js` (`qa-u6`)

| id | title | concept | builds on | runnable | key items |
|---|---|---|---|---|---|
| `qa-tdd-practice` | TDD in practice | test-first at work | `se-tdd` | a **test list** written first; three ways to make a test pass: fake it (return a constant), **triangulate** (a second example forces the general rule), obvious implementation; **outside-in** (start at the use case with doubles for parts not built yet) vs **inside-out**; when test-first fits less (a spike to learn something, then delete it and test-drive the real code) | test-run predicts at three snapshots; order: the test list; mcq: next test to write; write: the triangulating test and the code that passes both |
| `qa-characterisation` | Characterisation tests | pinning down legacy behaviour | `se-refactoring` | **legacy code** as code without tests (Michael Feathers's definition); a **characterisation test** records what the code does now, even when it looks wrong, and a suspicious result becomes a separate question for the team; a **golden master** (approval test): run many inputs, join the outputs into one string, compare with the approved string | predict the output to write into the test; spot: a "fix" made while characterising; mcq: what to do with an odd result; write: a characterisation test for three inputs |
| `qa-seams` | Seams: making old code testable | breaking dependencies | `se-dependency-injection` | a **seam** is a place where behaviour can change without editing that place; parameterise a function or constructor with a default (`clock: Clock = systemClock`; in snippets `systemClock` is a named stand-in object such as `{ now: () => 1000 }`, never real time, and the text says so); extract an interface; **sprout** (new code in a new tested function, called from the old code); **wrap** (a new function that calls the old one plus the new behaviour); keep edits before tests tiny and let the compiler check them | predict output with the default and with a fake; fill the parameter with a default; order: steps to add a seam; write: a sprouted, tested function |
| `qa-strangler` | Replacing legacy code step by step | strangler fig and parallel change | `qa-characterisation` | the **strangler fig** pattern: a router sends some calls (by feature or customer group) to the new code and the rest to the old; **branch by abstraction**: an interface in front of the old code, then a second implementation; a **parallel run**: call both, serve the old result, count differences; retire the old path when differences stay at zero | predict the difference count; fill the routing rule; mcq: which result to serve during a parallel run; write: a router with a toggle |

Pool guidance: characterisation predicts (what to record), seam fills, strategy mcqs; Ledgerly invoices and
Brightpath Library fines.

### Unit 7, Quality in a team: `u7-quality-in-teams.js` (`qa-u7`)

| id | title | concept | builds on | runnable | key items |
|---|---|---|---|---|---|
| `qa-design-smells` | Smells and principles with judgment | design quality | `se-code-smells`, `se-solid` | smells beyond the swe list: **feature envy**, **shotgun surgery**, **divergent change**, **primitive obsession**, **data clumps**, **speculative generality**; each matched with a refactoring (move function, introduce parameter object, replace conditional with polymorphism); SOLID used as questions ("what would change together?") not rules; extra indirection has a cost, so add it when change is real (**YAGNI**) | test-run predict: same PASS lines before and after a refactoring; mcq x2: which smell, which refactoring; spot: an abstraction with one use that hides a bug; write: introduce a parameter object, tests stay green |
| `qa-code-review` | Code review at scale | reviewing for risk | `se-code-review` | what to look at first: correctness and edge cases, security and data, design, tests, then readability; style belongs to formatters and linters; review depth follows risk (payments vs a typo); small pull requests; comment labels (blocking, suggestion, question, nit); kind, specific comments that say why and propose a way; the author's part (a clear description, a self-review, tests); reviews also spread knowledge | spot: the bug in a short diff (a FAIL line proves it); mcq x2: best review comment, what to review first; order: an author's steps before asking for review; write: the missing test the reviewer asks for |
| `qa-ci-gates` | Quality gates in CI | automatic standards | `se-ci-delivery` | cheap checks first, fail fast (type check, lint, unit, integration, then slower ones); gates as data: each gate a name and a check over a build report object; a coverage **ratchet** (never lower than the main branch) instead of a fixed high target; mutation testing and performance budgets on changed code; required checks on the main branch; a quarantined flaky test still has an owner | predict which gates fail for a report; fill the ratchet comparison; order: stages by cost; write: `failedGates(report)`. Real tools: a GitHub Actions job with `on: pull_request`, `runs-on: ubuntu-latest`, `actions/checkout@v4`, `npm ci`, `npm test` |
| `qa-tech-debt` | Managing technical debt | paying down debt with data | `se-code-smells` | **technical debt** as a choice that makes later change cost more; the **interest** is the extra cost on every change; Martin Fowler's debt quadrant (deliberate or inadvertent, prudent or reckless); **hotspots**: rank files by changes × complexity from given data, not by how ugly they look; code that never changes may not be worth paying down; leave code a little better each time; make the case in terms of time and risk | predict the top hotspot; fill the score formula; mcq: which debt to pay first for stated data; write: rank items and print the top two |

Pool guidance: review-comment and gate mcqs, hotspot and gate predicts, smell recognition; Fernhill Spaces and Peak
Fitness code.

### Unit 8, Capstone: rescuing the Kestrel fare engine: `u8-capstone.js` (`qa-u8`)

Three build lessons; they introduce nothing new; each slice runs alone (16-line limit) and ends with a `write`. The
legacy `fare()` function is given once in `qa-capstone-1` and reused in the same shape later: one function of about 10
lines with nested `if`s, a hidden read of a global "today" value, and one odd behaviour (a group of exactly 10 gets no
group discount).

| id | title | concept | slice |
|---|---|---|---|
| `qa-capstone-1` | Capstone 1: pin down the fare engine | characterisation and properties | characterisation tests that record current fares (including the odd group of 10, recorded, not fixed), a golden master over a seeded set of inputs, and a property (a fare is never negative) |
| `qa-capstone-2` | Capstone 2: seams and a safe refactor | seams, doubles, refactoring, mutation | a seam for "today" (an injected `Clock`), a fake price source, a refactor of the nested `if`s into a rule table with every test green, and one extra test that kills a surviving boundary mutant |
| `qa-capstone-3` | Capstone 3: ship it with confidence | async tests, fake time, gates, review | an async refund notifier tested with `testAsync` and `FakeTimers` (retry with backoff), a flaky test fixed by removing shared state, a gate check over a build report, and a review comment chosen in an mcq; end with an encouraging teach card on what to learn next (the `backend` course; real tools by name; reading about legacy code and test design) with no claims about jobs or pay |

## 7. Accuracy checklist (common misconceptions to avoid, and to use as wrong options)

- "100 percent coverage means the code is well tested." Coverage shows what ran, not what was checked.
- "Tests can prove the code has no bugs." They show the presence of bugs for the cases tried.
- "A unit test tests one class or one function." It tests one unit of behaviour; several small objects may take part.
- "The test pyramid is a law." Pyramid, trophy and honeycomb are rules of thumb for different kinds of systems.
- "More mocks make better, more isolated tests." Over-specified interaction tests break on harmless refactors.
- "Mock and stub mean the same thing." Use the definitions in section 4 consistently; say that tools blur the names.
- "Property-based tests replace example tests." They complement them; examples document and pin known cases.
- "Static types remove the need for tests." Types cannot check a business rule.
- "A 100 percent mutation score is the goal." Some mutants are equivalent (they change nothing observable); the score
  guides, it does not grade.
- "A flaky test should be retried until it passes." Retries hide the cause and the real bug it may point to.
- "`sleep` fixes timing problems in tests." It makes tests slow and still flaky; wait for a condition or control time.
- "TDD means no design up front" or "TDD guarantees good design." It gives fast feedback on design; judgment remains.
- "Characterisation tests check the correct behaviour." They record current behaviour, right or wrong.
- "Refactoring may change behaviour a little." By definition it does not; behaviour changes are separate commits.
- "SOLID must always be applied." Principles are questions about change; extra abstraction has a cost.
- "Code review is mainly for finding bugs." It finds some, and it also spreads knowledge and keeps design consistent.
  Do not quote study numbers.
- "All technical debt is bad" or "all messy code is debt." Prudent, deliberate debt can be a good trade; unchanged
  code costs little.
- "End-to-end tests give the most confidence, so write mostly those." They are slow, flaky and hard to diagnose.
- "Average latency is enough." Use percentiles; say the method (nearest rank).
- Real-tool cards: only APIs named in this brief or ones you are certain of (Vitest and Jest: `describe`, `it`, `test`,
  `expect(x).toBe(y)`, `toEqual`, `toHaveBeenCalledWith`, `vi.fn()`, `jest.fn()`, fake timers as in `qa-fake-time`);
  no invented reports, no version claims, no error text.

## 8. How the work is split between two writers

- **Writer A: units 1 to 4** (`qa-u1` to `qa-u4`, 14 lessons). Writer A introduces `test` and `eq`
  (`qa-good-tests`), the definitions of the five doubles (`qa-doubles`), `seeded` and `int` (`qa-properties`), the
  hand-made mutant style (`qa-coverage-mutation`), `makeApp` and `storeContract` (unit 4) and the builder style
  `aBooking({...})` (`qa-test-data`).
- **Writer B: units 5 to 8** (`qa-u5` to `qa-u8`, 15 lessons, including the capstone). Writer B introduces
  `testAsync`, `FakeTimers` and the seeded shuffle of tests, and the legacy `fare()` function. Writer B reads
  `qa-good-tests`, `qa-doubles`, `qa-properties`, `qa-coverage-mutation` and `qa-test-data` before writing unit 8, and
  reuses their helper names and shapes exactly.
- Both keep consistent: the helpers in section 4 character for character (Writer A uses `check` only in unit 1 before
  `qa-good-tests`); test names as plain sentences; PASS and FAIL lines as the output of every test snippet; Kestrel
  Journeys as the step domain and the list of other workplaces for worked examples and pools; the double definitions;
  the lengths in section 3. A writer who needs a new shared helper reports it instead of inventing a second version.
- Neither uses an idea before the lesson that teaches it: async tests only from `qa-async-tests`; `FakeTimers` from
  `qa-fake-time`; `seeded` from `qa-properties` (the flaky-tests shuffle reuses it).

## 9. Course metadata proposal (for `content/index.js`; the coordinator adds it)

```js
{
  id: 'quality',
  title: 'Testing and Code Quality at Scale',
  lang: 'typescript',
  glyph: 'QA',
  accent: 'quality',
  tagline: 'Test strategy, safe refactoring and quality gates for teams that ship.',
  load: () => import('./quality/index.js'),
}
```

Accent: a new `quality` accent, teal `#2dd4bf`, `--accent-ink: #0b0e1a`, day text `#0f766e`, night text `#99f6e4`
(close to the SQL mint; if the two sit side by side in one field view, pick another). The course `index.js` `about`
text: "At scale, quality is a portfolio of checks and the skill to change old code safely. You learn test strategy,
test doubles used on purpose, property-based tests, types and linters as tests, coverage and mutation testing,
integration and contract tests, testing async code and time, fixing flaky tests, performance budgets, TDD in
practice, characterisation tests, seams and the strangler fig, design smells, code review, CI quality gates and
technical debt, all in TypeScript. The Software Engineering course first helps."

The course must be registered in `content/index.js` and `content/quality/index.js` must list the units before
`node tools/verify-content.mjs --unit qa-uN` can check a unit.

## 10. Quality checklist before you report

1. `node tools/verify-content.mjs --unit qa-uN` ends with **0 errors and 0 warnings** for each of your units.
2. Every test-run predict was run; every mcq judgement has one defensibly best answer for the situation in its prompt;
   every explanation says WHY; hints stop short of the answer; pools use new workplaces and values.
3. Every claim about testing practice and tools is modest and widely agreed; no invented tool output.
4. No idea is used before the syllabus teaches it. Style: no contractions, no em dashes, children-safe, no brands in
   stories (tool names are fine in Real tools cards).
5. Do not edit files outside your units. Do not change ids. Do not run git commands. Do not run the whole-repo verifier.

## Coordinator decisions (binding for writers)

- Snippet length for this Professional course: up to 16 lines in teach, worked and write items, 14 in predict, fill and
  spot (instead of 12). Lines stay within 48 characters where possible, 64 is the hard limit.
- The coordinator registers the course (content/index.js, the course's index.js, accent colours in css/app.css) before
  writing starts, so `node tools/verify-content.mjs --unit <unitId>` works from the first lesson.
- `backend` and `quality` can be taken in either order: refer only to the Foundations courses (`swe`, `fullstack`),
  never to the other Professional course.
- Invented workplaces for adults are right for Professional courses; everything stays child-safe (no fraud, attackers
  or crime as characters; incidents are outages and bugs).
- 10 pool items per lesson. 422 for a reused idempotency key is taught as the IETF draft's choice, named as a draft.
