# Backend Architecture course: shared brief

Read `docs/CONTENT_GUIDE.md` first (all of it: step kinds, text rules, hints, worked example, pool, and the TypeScript and
JavaScript notes in section 7), then `docs/SWE_BRIEF.md` and `docs/FULLSTACK_BRIEF.md`, because this course builds on both.
Reference lessons for TypeScript style, tone and level of detail: `content/swe/u3-designing-with-types.js`,
`content/swe/u7-shipping-and-teamwork.js` (lesson `se-async-reliability` is the model for async items) and
`content/typescript/u7-capstone.js`. This course is `backend` (`content/backend/`, lesson ids start with `be-`), language
TypeScript (`lang: 'typescript'`: strict mode, checked by the real compiler, then run like JavaScript).

Level: **Professional**, in the Software Engineering field (Beginner: JavaScript, TypeScript, Git; Foundations:
Software Engineering `swe`, Full-Stack Web `fullstack`, DSA; Professional: this course and `quality`).

## 0. Why this syllabus

The course is for people who have done the Foundations courses or who work as junior developers, and who want to work
at the level of a **mid-level backend engineer**. Job descriptions and interview loops for that level ask, again and
again, for the same abilities. The syllabus follows them:

| What a team expects of a mid-level backend engineer | Where it is taught |
|---|---|
| Places code in the right layer and keeps the business rules independent of frameworks and databases | Unit 1 |
| Models a business domain so the rules live in one place and cannot be broken by accident | Unit 2 |
| Designs an HTTP API that clients can use, retry and depend on as it evolves | Unit 3 |
| Stores data safely: transactions, concurrent edits, schema changes on a live system | Unit 4 |
| Moves work to background jobs and events without losing or doubling anything | Unit 5 |
| Keeps a service up when its dependencies are slow or down, and makes reads fast without wrong answers | Unit 6 |
| Can operate what they build (logs, metrics, traces), secure it, find bottlenecks, and explain a design choice with its trade-offs | Unit 7 |
| Puts it all together in one service | Unit 8 (capstone) |

What the course deliberately leaves out: framework tutorials (the ideas transfer, the APIs change), cloud vendor
products, Kubernetes and infrastructure as code, and deep distributed systems theory (consensus, CRDTs). Testing is the
subject of the sister course `quality`; this course uses tests (the `check` helper) but does not teach test strategy.

## 1. Idea of the course

Backend architecture is the set of decisions that make a service **correct, changeable and dependable** when real
users, real data and real failures arrive. Every lesson teaches one such decision with a small runnable TypeScript
**model** of the idea: a port is an interface, a database is a `Map`, a message broker is an array with an `ack`, time
is a fake clock, a network failure is a Promise that rejects. The learner runs the model, breaks it, and fixes it.

Say honestly, in the first lesson and wherever it matters, that the practice window runs models, not real servers,
databases or brokers. Real tools (Express, Fastify, NestJS, Prisma, SQL, Redis, BullMQ, RabbitMQ, Kafka, OpenTelemetry,
Docker) appear only in `norun: true` teach cards titled "Real tools: ..." (at most one per lesson), so the learner sees
the real shape and knows the idea transfers. **Never show output of a tool that was not run.** A norun card shows code
and explains it in words; it has no `output`.

Learners know (recap in one line when a lesson relies on it): everything in the TypeScript course (types, unions,
narrowing, generics, classes, `private`, `readonly`, `implements`, `unknown`, utility types); from `swe`: the `check`
helper, test doubles, discriminated unions with an exhaustive `never` check, `Result`, parsing at the boundary,
dependency injection, SOLID, strategy, observer, state machines, `async` / `await` with retries; from `fullstack`:
HTTP requests and responses as objects, status codes, routing, middleware, CRUD, `{ error, fields }` validation errors,
offset paging, SQL read as text, parameterised queries, sessions, 401 vs 403, JSON logs, a TTL cache. **Do not re-teach
these**: the professional lesson starts where the Foundations lesson stopped (see the "builds on" column).

## 2. The runner: facts every writer must know (checked with `tools/tsrun.mjs`, December 2026)

The code is compiled as a **script** (not a module) with TypeScript 6, `strict: true`, target ES2022 and only
`lib.es2022.d.ts` (no DOM types), then run as JavaScript: in the browser inside a Web Worker, in the checker inside a
Node `vm` context. Consequences:

1. **No top-level `await`.** It is a `CompileError`. Put async work in `async function main(): Promise<void>` and end
   the snippet with `main();` (or use `.then(...)` as `se-async-reliability` does).
2. **Every Promise that can settle does settle before the output is read.** Both runners drain all promise jobs
   (microtasks) before they collect the printed lines, so the output order is exactly real JavaScript order: code
   after a call to an async function prints before the code after its first `await`. Use this to teach interleaving.
3. **No timers and no real waiting.** `setTimeout`, `setInterval`, `queueMicrotask`, `AbortController`, `URL`,
   `TextEncoder`, `structuredClone`, `btoa` are not declared, so using them is a `CompileError`. Model time with the
   `FakeClock` and `FakeTimers` below, and timeouts with a Promise you settle by hand (`deferred()`).
4. **A Promise that never settles just stops.** No error, no output after it. Fine for teaching "this would wait
   forever"; say so in the text.
5. **An unhandled rejection is silent.** If an async function throws and nobody catches it, the run reports **no
   error**: printing simply stops (verified: `async function main() { console.log("start"); throw new Error("x"); }
   main();` prints `start` and nothing else, with no error type). Therefore:
   - never use `error: '...'` on a teach or spot item for an error thrown inside async code; spot items about async
     bugs must be about **wrong or missing output**;
   - every snippet whose async code can reject catches it (`try` / `catch` inside `main`, or
     `main().catch((e: unknown) => ...)`), and the course teaches this as a real rule: in Node an unhandled rejection
     ends the process by default, so a service must always handle it.
6. **`checks` on `write` items run synchronously, before any awaited work finishes** (verified: a variable set after
   `await` is still at its old value when checks run). Async `write` tasks use `expectOutput` only, never `checks`.
7. **ES2022 library only.** `Array.prototype.at`, `Object.hasOwn`, `Error` with `{ cause }`, private `#fields`,
   `Promise.allSettled`, `Promise.race`, `Promise.any`, async generators and `for await` work. `toSorted`,
   `toReversed`, `findLast`, `Promise.withResolvers` and `Object.groupBy` do not (CompileError): use `[...xs].sort(...)`
   and the `deferred()` helper.
8. `satisfies`, `as const`, branded types (`string & { readonly brand: "Sku" }`), `readonly` arrays and definite
   assignment (`let resolve!: ...`) all compile. `Date.now()` and `Math.random()` exist but are **forbidden** (not
   deterministic).
9. Runs are stopped after about 2 seconds in the checker (4 in the browser). Do not loop millions of times; count work
   instead of timing it.
10. Printing: `console.log` with Node formatting. Print strings built with template literals, or
    `JSON.stringify(x)` for objects (same rule as Full-Stack). Do not print class instances, `Map` or `Set` directly.

Run every snippet you are unsure of with a small script that imports `runTs` from `tools/tsrun.mjs` (put the script in
the system temp folder), and run mcq code that way too, because the checker does not run mcq code.

## 3. TypeScript and code rules

- Strict mode; no `any`, `enum`, namespaces, decorators or `declare`. Union literal types for states and kinds.
  `unknown` for anything from outside. Annotate parameters and return types of functions and methods; let local
  variables be inferred.
- A teach or spot item that shows a type error uses `error: 'CompileError'`. Describe the problem in plain words; never
  quote the compiler. Ask "does this compile?" only as an `mcq`, after running the code yourself.
- **Length**: lines at most 64 characters, aim for 48 (the verifier warns above 48 and fails above 64). Snippets: aim
  for 12 lines; this Professional course allows up to **16 lines** in `teach`, `worked` and `write` items when a model
  and its use must both be shown, and up to **14 lines** in `predict`, `fill`, `spot` items. `order` items have 3 to 6
  lines. Long helpers count; keep them on the compact forms given below.
- Determinism: no `Date.now()`, `Math.random()`, real timers or I/O. Inject `Clock`, `Random` and ids. Ids come from a
  counter or are written in the data (`"o-1"`, `"o-2"`).
- Money is integer cents with a currency where it matters (`{ cents: 1250, currency: "EUR" }`); never floats for money.
- `fill` items in this course often have chips that are whole tokens of design (`409`, `"OrderPlaced"`, `await`,
  `version`, `ack`). Remember the verifier tries every chip combination: make sure a wrong combination cannot print
  the same output.
- `write` tasks: 2 to 8 lines for the learner to type into a starter that already holds the model. Use `mustUse` to
  require the idea of the lesson (an interface implemented, an `If-Match` check, a version compare, an `ack` after
  the work) and `mustNotUse` against printing fixed text. Stress-test each with two valid solutions and one cheat.

## 4. Shared conventions (every writer uses exactly these)

**Running domain: Larkspur Market**, an invented company that runs an online grocery and household goods delivery
service. Its backend has orders, a product catalogue (SKUs like `"sku-oat-milk"`), stock in warehouses, payments
through an outside payment provider (always an injected `PaymentGateway` port, never a real company), couriers and
notifications. Team members who appear in stories: Amara (backend lead), Tomasz, Priya, Kenji, Lucía, Oluwaseun, Mei,
Farid, Sanna, Diego. Customers: invented first names from many cultures. Steps and the write task use Larkspur;
**worked examples and pools use other invented workplaces** so they test transfer: Fernhill Spaces (meeting room and
desk booking), Brightpath Library (loans), Quayside Tickets (community theatre seats), Northwind Lockers (parcel
lockers), Ledgerly (invoicing for small firms), Cedar Bikes (bike share). Keep every story calm and child-safe: no
fraud stories, no attackers as characters, no outages that hurt people.

**Canonical helpers** (copy the exact form so lessons fit together; repeat inside each snippet that needs it):

```ts
// tests (from swe; compares with ===)
function check(name: string, got: unknown,
  want: unknown): void {
  const mark = got === want ? "PASS" : "FAIL";
  console.log(`${mark} ${name}`);
}

// results with typed errors (swe used Result<T> with a string error;
// this course generalises it, say so once in be-value-objects)
type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };
const ok = <T>(value: T) => ({ ok: true as const, value });
const err = <E>(error: E) => ({ ok: false as const, error });

// time
interface Clock { now(): number }      // milliseconds
class FakeClock implements Clock {
  constructor(private t = 0) {}
  now(): number { return this.t; }
  advance(ms: number): void { this.t += ms; }
}

// randomness, injected (jitter); in tests a fixed list
type Random = () => number;            // 0 <= r < 1
const seq = (xs: number[]): Random => {
  let i = 0;
  return () => xs[i++ % xs.length];
};

// a Promise you settle by hand (timeouts, ordering)
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

// structured log line
type Fields = Record<string, string | number>;
function log(level: "info" | "warn" | "error",
  msg: string, fields: Fields = {}): void {
  console.log(JSON.stringify({ level, msg, ...fields }));
}
```

`FakeTimers` (introduced in `be-timeouts-retries`, used after it): a list of `{ at, run }` tasks, `after(ms, run)`
schedules, `advance(ms)` moves time and runs every due task in time order. Write it in at most 12 lines (a version that
runs is in the quality brief, section 4; both courses use the same shape).

**HTTP model** (extends Full-Stack's objects with types):

```ts
type HttpRequest = { method: string; path: string;
  headers: Record<string, string>; body: unknown };
type HttpResponse = { status: number; body: unknown;
  headers?: Record<string, string> };
```

Header names lowercase (`"idempotency-key"`, `"if-match"`, `"retry-after"`). Leave out fields a snippet does not need
(then use a smaller local type). Errors in responses use **problem details** from `be-errors-problem-details` on:
`{ type, title, status, detail }`, with `type` a short stable string such as `"/problems/out-of-stock"`.

**Names**: domain words from the business (`placeOrder`, `reserveStock`, `OrderPlaced`), ports named for what the core
needs (`OrderRepository`, `PaymentGateway`, `Clock`, `EventPublisher`), adapters named for how (`InMemoryOrderRepository`,
`FakePaymentGateway`). Events in the past tense, commands in the imperative. Domain error unions use a `kind` tag:
`{ kind: "OutOfStock"; sku: string }`.

**Status-code rule of this course** (consistent with Full-Stack): 400 for a request that fails validation (body
`{ type, title, status, detail, fields }`), 401 not authenticated, 403 authenticated but not allowed, 404 not found
(also for a resource the caller may not even know exists), 409 a conflict with the current state (cancel a shipped
order, idempotency key still in progress), 412 a failed `if-match` precondition, 422 only for an idempotency key reused
with a different body (as the IETF Idempotency-Key draft proposes), 429 too many requests with `retry-after`, 503
overloaded or dependency down with `retry-after`, 500 for bugs (never with internal details). 201 for creation (with a
`location` header when the lesson is about headers), 202 for "accepted, will happen in the background", 204 for no
body. Say once that many teams use 422 for validation and that consistency matters more than the choice.

## 5. Item guidance

- Every lesson: 9 to 12 steps starting with a `teach` card (2 to 4 teach cards), at least 5 practice items including
  at least one `predict`, one `fill`, one `order` or `spot`, and one final `write`; two hints on every `fill`, `order`
  and `write`; `explain` on every practice item; a `worked` example of a DIFFERENT problem of the same kind as the
  write task (other workplace); a `pool` of **10** unaided items (mcq, predict, fill, spot; new stories and values; at
  least 4 are fills or typed predicts; the five most representative first). No trace steps.
- Professional judgement fits `mcq` well: which layer owns this line, which status code, which failure mode does this
  design have, which trade-off matters for these numbers. Exactly one option must be defensibly best **for the stated
  situation**: put the numbers and constraints in the prompt (team size, requests per second, how stale data may be),
  because "it depends" is the honest answer otherwise. Wrong options carry real misconceptions (see section 7).
- Predicts are the strongest item here: what does this interleaving print, how many orders exist after the retry, what
  does the breaker return at time 3000, which messages does the consumer process twice.
- `spot` items: a design flaw that changes the output (a lost update, a duplicate charge, an event published before the
  save, a cache never invalidated), or a type-level boundary violation shown as `CompileError`.
- Teach text stays plain: short sentences, one new **bold** term at a time, defined in words a 12-year-old could follow,
  even though the learner is an adult. Precise terms are welcome; jargon without a definition is not.

## 6. Syllabus (ids are fixed once published; saved progress depends on them)

31 lessons. Columns: **builds on** names the Foundations lesson the learner already knows; **runnable** is what the
snippets model; **key items** names the items that carry the lesson (the rest is up to the writer).

### Unit 1, Architecture that lasts: `u1-architecture.js` (`be-u1`)

| id | title | concept | builds on | runnable | key items |
|---|---|---|---|---|---|
| `be-what-architecture` | What backend architecture is for | architecture as costly-to-change decisions | `se-cohesion-coupling` | a 10-line order handler that parses, applies rules, stores and sends an email; the same split into `parse`, `decide`, `store`, `notify`; a weighted score of two designs against **quality attributes** (maintainability, reliability, performance, security, operability) | mcq: which part changes for a different reason; predict the weighted score; write: split a do-everything function so the same lines print. Say clearly that the practice window runs models |
| `be-layers` | Layers and the dependency rule | layered architecture | `fs-handler`, `fs-routing` | controller (HTTP in, HTTP out), application service (use case), domain, infrastructure (repository); dependencies point toward the domain; a controller that maps a use case `Result` to `{ status, body }` | fill: which layer each line belongs to; spot: a domain function that returns an HTTP status (wrong output once the rule changes); write: the controller mapping |
| `be-hexagonal` | Ports and adapters | hexagonal architecture | `se-dependency-injection` | the core owns **ports** (interfaces it needs: `OrderRepository`, `PaymentGateway`); **adapters** implement them (in-memory, logging); **driving** adapters (HTTP handler, a test) call the core, **driven** adapters are called by it; the same use case driven by two adapters | predict output after swapping an adapter; mcq: a core function that does `new SqlOrderRepository()` (dependency on a concrete adapter); write: an in-memory adapter for a given port. Real tools: an Express route that only parses, calls the use case and maps the result |
| `be-modules` | Modules, monoliths and services | service boundaries | `se-cohesion-coupling` | a **modular monolith**: `ordering` and `inventory` modules as objects with a small public facade over private data; ordering calls inventory only through the facade; the same call across a network modelled as a `Promise<Result>` that can fail or time out | mcq (numbers in the prompt): a team of 5 with one product picks a first architecture; order: steps to extract a module into a service; spot: a module that reads another module's private map. State costs of services (network failures, latency, data split, operations) and when they pay off (independent deploys, scaling, team ownership). **Conway's law** in one sentence |

Pool guidance: layer and port placement judgements (mcq), predicts of adapter swaps, fills of interface members; new
workplaces (Fernhill Spaces, Brightpath Library).

### Unit 2, Modelling the domain: `u2-domain-model.js` (`be-u2`)

| id | title | concept | builds on | runnable | key items |
|---|---|---|---|---|---|
| `be-value-objects` | Value objects | values defined by their attributes | `se-domain-model`, `se-parse-dont-validate` | `Money` with `cents` and `currency`, `readonly`, `add` returns a new value, `equals` compares fields; a smart constructor `parseEmail(s): Result<Email, ...>`; a **branded type** `type Sku = string & { readonly brand: "Sku" }` so a raw string or an `OrderId` cannot go where a `Sku` is expected; **primitive obsession** named | teach with `CompileError` (swapped ids); predict `equals` vs `===` on two objects; spot: a mutating `add`; write: `Money.add` refusing different currencies with a `Result`. Introduce `Result<T, E>`, `ok`, `err` here |
| `be-aggregates` | Entities, aggregates and invariants | consistency boundaries | `se-impossible-states`, `se-state-machine` | an **entity** has an identity that survives change; an **aggregate** is a cluster changed only through its **root** (`Order` with lines); **invariants** (at most 20 lines, quantity 1 to 99, no change after `placed`, total at least the minimum) enforced inside methods returning `Result<..., OrderError>`; private state, no setters; other aggregates referenced by id (`customerId`) | predict which calls succeed; fill the guard in `addLine`; spot: a `lines` array exposed and pushed to from outside (invariant broken, wrong total printed); write: `place()` with two invariants. Rules of thumb: keep aggregates small; change one aggregate per transaction |
| `be-domain-events` | Domain events | recording what happened | `se-observer` | events as a discriminated union (`OrderPlaced`, `OrderCancelled`) with the data handlers need; the aggregate records events, the use case `pullEvents()` after saving and hands them to handlers in order; **commands** (may be refused) vs **events** (already happened) | predict handler output order; mcq: command or event name; order: save, pull events, publish; write: record an `OrderCancelled` event. Say that publishing them reliably is unit 5 (outbox) |

Pool guidance: value equality predicts, invariant fills, event vs command mcqs; Quayside Tickets seats and Ledgerly
invoices work well (an invoice total invariant, a seat that cannot be sold twice).

### Unit 3, Designing APIs: `u3-api-design.js` (`be-u3`)

| id | title | concept | builds on | runnable | key items |
|---|---|---|---|---|---|
| `be-resources` | Resources and representations | modelling an HTTP API | `fs-resources`, `fs-crud-api` | sub-resources (`/orders/o-7/lines`); a state change as its own resource (`POST /orders/o-7/cancellation`) vs `PATCH` of a status, and when each fits; a **DTO** (data transfer object) built by `toOrderDto(order)` so internal fields (cost price, internal notes) never leave; consistent JSON names | predict the JSON of a DTO; spot: a handler that returns the domain object and leaks `costCents`; write: `toDto`. Real tools: an OpenAPI path entry (YAML text) as the contract written first |
| `be-boundary-validation` | Validate at the boundary | parsing requests into commands | `se-parse-dont-validate`, `fs-validation-errors` | `parsePlaceOrder(body: unknown)` returns a typed command or **all** field errors (not only the first); trimming and lowercasing; limits (max length, max items); unknown fields rejected (**mass assignment**: a client sending `"status": "paid"`); validation (shape and format at the edge) vs invariants (business rules in the domain), both needed | predict the list of field errors; fill a narrowing check; spot: spreading `body` into the command; write: collect two field errors. Real tools: a zod schema with `safeParse` |
| `be-errors-problem-details` | Errors as data | mapping failures to responses | `se-errors-results`, `fs-status-codes` | a domain error union mapped to status and **problem details** with an exhaustive `switch` and a `never` check; `content-type: application/problem+json`; the course status rule (section 4); a 500 that logs an error id and tells the client only the id | fill status codes (400, 404, 409, 412); spot: an error returned with status 200; mcq 401 vs 403 vs 404 for another customer's order (404 hides that it exists; 403 is also defensible: state the course rule and ask for it); write: map one new error kind |
| `be-pagination-versioning` | Paging and evolving an API | cursor paging and compatibility | `fs-pagination` | offset paging skips or repeats rows when a row is inserted between page loads (predict it); **keyset** paging with a cursor `after` the last id on a sorted list, `nextCursor: null` at the end, limit clamped; compatibility: adding an optional field is safe, removing, renaming or changing a type breaks clients; **tolerant reader**; versions (`/v2/...` or a header) and a deprecation period | predict the repeated row with offsets; fill the cursor filter; mcq: which change is breaking; write: `page(items, after, limit)`. Cursors are opaque to clients: in snippets a simple string like `"o-12"` is fine; say real APIs often encode it |
| `be-idempotency` | Idempotency keys | safe retries of unsafe requests | `fs-resources` (safe and idempotent methods), `se-async-reliability` | a timeout leaves the outcome unknown, the client retries a `POST`, two orders appear (predict it); an `idempotency-key` header; a store from key to `{ fingerprint, response }`: same key and same body replays the stored response, same key with another body gives 422, a key still in progress gives 409; keys expire after a window (fake clock); `PUT` of a full representation is naturally idempotent | predict number of orders with and without keys; fill the replay branch; order: steps of the handler; write: replay a stored response. The header is a widely used convention described in an IETF draft; do not call it a finished standard |

Pool guidance: status-code mcqs with a situation (each answer following the course rule), predicts of paging and
replays, DTO fills; Northwind Lockers and Fernhill Spaces APIs.

### Unit 4, Persistence: `u4-persistence.js` (`be-u4`)

| id | title | concept | builds on | runnable | key items |
|---|---|---|---|---|---|
| `be-repositories` | Repositories and mappers | keeping storage out of the domain | `fs-tables`, `se-test-doubles` | a **repository** per aggregate (`get(id)`, `save(order)`, intent-named queries like `findOpenByCustomer`), not per table; an in-memory adapter over a `Map`; a **data mapper** between rows (`snake_case`, cents as integers) and domain objects; returning copies, because handing out the stored object lets callers change it without `save` (predict the surprise) | spot: the aliasing bug; fill the mapper; write: `findOpenByCustomer`. Real tools: Prisma `prisma.order.findUnique({ where: { id } })` and the same as SQL text |
| `be-transactions` | Transactions and unit of work | all or nothing | `fs-relations` | a use case that writes an order and lowers stock fails halfway and leaves bad data (predict it); a **transaction** in plain words (**ACID**: all or nothing, rules kept, others do not see half-done work, kept once committed); a **unit of work** model that stages changes and commits all or none; keep transactions short and never wait on a network call inside one | predict state after a failure with and without the unit of work; order: begin, write, write, commit; write: roll back on a failed step. Real tools: `prisma.$transaction(async (tx) => ...)` and `BEGIN; ... COMMIT;`; isolation levels named (read committed, repeatable read, serializable) with one sentence each, no deeper |
| `be-optimistic-locking` | Optimistic concurrency | preventing lost updates | `se-async-reliability` | the **lost update**: two async requests read stock 5, each subtracts, the last write wins and stock shows 4 instead of 2 (this exact snippet is verified, see below); a `version` number; `save(order, expectedVersion)` returns a `Conflict` when the stored version moved on; the SQL shape `UPDATE ... WHERE id = ? AND version = ?` (0 rows means conflict) as text; HTTP `etag` and `if-match` give 412; on conflict reload and retry the command, or ask the user; **pessimistic locking** named with its cost | predict the lost update; fill the version compare; spot: version checked but not increased; write: a save that returns `Conflict` |
| `be-migrations` | Schema migrations | changing a live database safely | `fs-tables` | migrations as ordered, numbered steps; a runner that applies only those not yet applied (run it twice, nothing changes the second time); never edit an applied migration, add a new one; during a deploy old and new app versions run together, so a rename is done by **expand and contract** (add the new column, write both, backfill in batches, read the new one, stop writing the old, drop it) | order: expand and contract steps; predict which migrations run; mcq: why not rename in one step; write: the "skip applied" check |

The lost-update model (verified output `stock: 4`):

```ts
const db = { stock: 5 };
const read = async () => db.stock;
const write = async (n: number) => { db.stock = n; };
async function buy(qty: number): Promise<void> {
  const s = await read();
  await write(s - qty);
}
async function main(): Promise<void> {
  await Promise.all([buy(2), buy(1)]);
  console.log(`stock: ${db.stock}`);
}
main();
```

Pool guidance: predicts of state after failures and races, fills of version checks and mapper fields, ordering of
migration steps; Brightpath Library loans and Cedar Bikes docks.

### Unit 5, Async work and messaging: `u5-async-messaging.js` (`be-u5`)

| id | title | concept | builds on | runnable | key items |
|---|---|---|---|---|---|
| `be-concurrency` | Concurrency on one server | interleaving and race conditions | `se-async-reliability`, `be-optimistic-locking` | JavaScript runs one piece of code at a time, but between `await`s other requests run; a **check-then-act** race (two bookings of the last delivery slot via `Promise.all`); fixes: no `await` between check and act, a conditional update in the store, or serialise work per key with a promise chain; sequential vs `Promise.all` vs a limit of N in flight (count the maximum); `Promise.allSettled` when some calls may fail | predict interleaved output order; spot: an `await` between check and act; fill a per-key chain; write: a limit of 2 in flight that prints the maximum seen |
| `be-queues` | Queues and background jobs | moving work out of the request | `fs-async` | why (slow work, spikes, retries later); 202 Accepted; a `Queue` model with `send`, `receive`, `ack`, `nack`; ack after the work gives **at-least-once**, ack before gives **at-most-once**; an attempt counter and a **dead-letter queue** after 3 failures; a **poison message** | predict what is delivered twice; order: receive, work, ack; mcq: which guarantee for sending a receipt email vs charging a card; write: move a message to the dead-letter list. Real tools: BullMQ `queue.add("receipt", { orderId })` and a `Worker`; RabbitMQ, Kafka and cloud queues named in one sentence each, without claims about their internals beyond that |
| `be-outbox` | The outbox pattern | publishing events reliably | `be-domain-events`, `be-transactions` | the **dual write** problem: save then publish (a crash between loses the event) or publish then save (an event for an order that does not exist); an injected `crashAfter` step makes the crash deterministic; the **outbox**: event rows written in the same transaction as the order; a **relay** reads unsent rows in order, publishes, marks them sent; a crash after publish and before marking sends the event again, so delivery is at-least-once | predict what consumers see for each crash point; order: the relay loop; spot: marking sent before publishing; write: the relay step |
| `be-idempotent-consumers` | Idempotent consumers | handling duplicates safely | `be-queues`, `be-outbox` | duplicates are normal with at-least-once; record each processed message id **together with the effect** (same unit of work) and skip seen ids; naturally idempotent effects (`status = "paid"`) vs not (`balance += 500`); messages out of order: keep a sequence or version per entity and ignore older ones; **exactly-once delivery** is not available in general, **effectively-once processing** is at-least-once plus idempotency | predict balances with duplicate delivery; fill the seen-id check; mcq: which operation is safe to repeat; write: an idempotent handler |

Pool guidance: predicts of delivery and duplicates are the core; one mcq on delivery guarantees per pool; Ledgerly
invoice events and Northwind Lockers notifications.

### Unit 6, Resilience and caching: `u6-resilience-caching.js` (`be-u6`)

| id | title | concept | builds on | runnable | key items |
|---|---|---|---|---|---|
| `be-timeouts-retries` | Timeouts, retries and backoff | failing fast and retrying safely | `se-async-reliability` | every remote call gets a **timeout**: `Promise.race` between the call and a `deferred()` timer that the fake timers fire; introduce `FakeTimers`; retry only **transient** failures (timeout, 503, 429) and only idempotent operations (or with an idempotency key); **exponential backoff** with a cap, and **full jitter** `delay = random() * min(cap, base * 2 ** attempt)` with an injected `Random`; compute the delays, do not wait; **retry amplification**: 3 layers that each try 3 times make 27 calls | predict the list of delays for a fixed random list; predict the call count across layers; fill the cap; write: `delays(attempts, base, cap, random)` |
| `be-circuit-breaker` | Circuit breakers and bulkheads | stopping failure from spreading | `se-state-machine` | a breaker as a state machine: **closed** counts failures, **open** after N fails fast until a cooldown on the fake clock, **half-open** lets one trial call decide; a **fallback** (last known value, a degraded answer); a **bulkhead**: a separate limit of in-flight calls per dependency so one slow dependency cannot take every slot; cascading failure told as a story | predict breaker state and result at given times; fill the transition; spot: cooldown compared the wrong way; write: the half-open step |
| `be-rate-limiting` | Rate limiting and load shedding | protecting capacity | `fs-middleware` | a **token bucket** (capacity, refill per second, fake clock) per client key; 429 with `retry-after` in seconds; a fixed window lets twice the limit through around a window edge (predict it); **load shedding**: 503 when the queue of waiting work is longer than a limit, cheap health checks kept | predict allowed/denied sequence; fill refill arithmetic; mcq: per IP, per user or per API key for a stated case; write: `allow(key, now)` |
| `be-caching` | Caching and consistency | fast reads without wrong answers | `fs-caching` | **cache-aside** with a TTL on the fake clock; on write, delete the key (invalidate) and why that beats updating it from two writers; the stale window; a **cache stampede** when a hot key expires and many requests miss at once; **request coalescing**: share one in-flight Promise per key (count backend calls: 5 without, 1 with); never cache per-user data under a shared key; **eventual consistency** and **read-your-writes** in plain words | predict backend call counts; spot: a missing invalidation that prints an old price; mcq: what may be cached for how long; write: coalescing with a `Map<string, Promise<...>>`. Real tools: Redis `set(key, value, "EX", 60)` and `get(key)` |

Pool guidance: time-based predicts on the fake clock (at `t = 2999` vs `t = 3000`), arithmetic fills, judgement mcqs;
Cedar Bikes availability, Quayside Tickets seat maps.

### Unit 7, Running in production: `u7-production.js` (`be-u7`)

| id | title | concept | builds on | runnable | key items |
|---|---|---|---|---|---|
| `be-observability` | Logs, metrics and traces | observability | `fs-config-logging` | structured JSON log lines with a **correlation id** passed from the edge through every call; no secrets or personal data in logs; **metrics**: a counter, a histogram of durations, the **95th percentile** by the nearest-rank method on sorted samples vs the average that hides slow requests; **traces**: spans with `traceId`, `spanId`, `parentId`, start and end from the fake clock, find the slowest child; the `traceparent` header (W3C Trace Context) shown as text; **SLI**, **SLO** and the **error budget** (99.9 percent of 1,000,000 requests allows 1,000 failures) | predict p95 vs average; fill the propagated id; write: error budget left. Real tools: OpenTelemetry `tracer.startActiveSpan("placeOrder", (span) => { ... span.end(); })` |
| `be-security` | Security in the backend | authentication and authorization in services | `fs-auth`, `fs-web-security` | **authentication** once at the edge: an injected `TokenVerifier` port returns a typed `Principal` or an error (expired, wrong audience); no real crypto; **authorization** in the use case: a policy function, deny by default; **object-level authorization** (customer `c-1` must not read order of `c-2`), listed first in the OWASP API Security Top 10 (2023) as broken object level authorization; mass assignment recalled; secrets come from injected config, never from code, logs or error bodies; **least privilege** for database users and service accounts | spot: a use case that checks login but not ownership (prints another customer's order); predict policy decisions; mcq: where the ownership check belongs; write: `canView(principal, order)`. Defensive only, no attack steps. A signed token (JWT) is readable by anyone who has it: say signed is not encrypted |
| `be-performance` | Performance and scaling | finding and removing bottlenecks | `se-performance`, `fs-relations` | measure first; the **N+1 query** problem shown with a counting fake repository (1 + 20 queries) and fixed with `getMany(ids)` (2 queries); an index explained as "find without scanning every row", shown by counting comparisons; a **connection pool** as a fixed number of slots; **stateless** servers scale horizontally (sessions in a shared store); **Little's law**: requests in the system = arrival rate × average time in the system (computed) | predict query counts; fill the batch call; mcq: which change helps for a stated bottleneck; write: replace a loop of `get` with `getMany`. Big-O is the DSA course's subject: refer to it in one sentence |
| `be-system-design` | System design trade-offs | reasoning about a design | the whole course | the steps: requirements (functional, and non-functional with numbers), **back-of-the-envelope estimates** computed in code (orders per day to requests per second at peak, storage per year), API, data, bottlenecks, then options with trade-offs; an **architecture decision record** (context, decision, consequences) as an object printed line by line | predict the estimate; order: the design steps; mcq x2: choose between options for stated numbers (sync call vs queue, cache vs no cache); write: estimate peak requests per second. Message: there is no best design, only a design that fits these needs |

Pool guidance: percentiles and budgets (typed predicts), policy decisions, estimates with round numbers, design
judgement mcqs with numbers in the prompt; Ledgerly and Fernhill Spaces.

### Unit 8, Capstone: the Larkspur order service: `u8-capstone.js` (`be-u8`)

Three build lessons; they introduce nothing new; each slice runs alone (16-line limit). Each ends with a `write` that
puts the slice together, and each has `check` tests in at least two items.

| id | title | concept | slice |
|---|---|---|---|
| `be-capstone-1` | Capstone 1: the order core | domain model and ports | `Money`, the `Order` aggregate with two invariants and an `OrderPlaced` event, a `placeOrder` use case with injected `OrderRepository` and `Clock`, tests with `check` |
| `be-capstone-2` | Capstone 2: the API edge | validation, errors and idempotency | `POST /orders`: parse the body into a command, call the use case, map errors to problem details with the course status rule, replay by `idempotency-key` |
| `be-capstone-3` | Capstone 3: reliable and observable | outbox, consumers, retries, logs | an outbox relay, an idempotent stock consumer, a payment call with timeout and backoff on fake timers, JSON log lines with a correlation id; end with an encouraging teach card on what to learn next (the `quality` course; real frameworks, databases and brokers by name; reading about domain-driven design and distributed systems) with no claims about jobs or pay |

## 7. Accuracy checklist (common misconceptions to avoid, and to use as wrong options)

- "Microservices scale better, so start with them." They trade code complexity for operational and distributed-data
  complexity; a modular monolith is the common, defensible start for one team. Avoid "never" and "always".
- "Hexagonal architecture means many folders or layers." It is about **which way dependencies point**: the core owns
  the ports.
- "One repository per table." One per aggregate; tables are a storage detail.
- "Validation at the edge means the domain needs no checks." Format at the edge, invariants in the domain.
- "Idempotent means safe." GET is safe and idempotent; PUT and DELETE are idempotent, not safe; POST is neither;
  PATCH is not idempotent in general. Idempotency is a promise the server must keep, not a property of the verb alone.
- "POST can never be retried safely." With an idempotency key it can.
- "Exactly-once delivery." Not available end to end in general; use at-least-once plus idempotent consumers.
- "Retries make a system more reliable." Unbounded or unjittered retries can make an outage worse (amplification,
  synchronised retries). Retry only transient failures, with backoff, jitter, a cap and a budget.
- "JavaScript is single-threaded, so there are no race conditions." Awaits interleave.
- "A transaction prevents every concurrency problem." It depends on the isolation level; lost updates still need
  versions or locks at common default levels. Keep isolation details to one sentence each and do not claim which
  level a particular database uses by default unless you are sure.
- "Optimistic locking locks the row." It does not lock; it checks the version when writing.
- "A TTL keeps the cache correct." It bounds staleness; it does not remove it.
- CAP: do not teach "pick two of three". If mentioned at all: during a network partition a system must choose between
  answering (maybe with stale data) and refusing to answer.
- "The average response time tells you how users feel." Percentiles do; and percentiles cannot be averaged across
  servers. Say which percentile method you use (nearest rank).
- "401 means not allowed." 401 means not authenticated, 403 authenticated but not allowed.
- "A JWT is encrypted." Usually it is only signed: anyone holding it can read its contents.
- "Little's law needs a special distribution." It holds for long-run averages of a stable system, whatever the
  distribution; do not over-claim beyond that.
- Do not state numbers from the industry (latency of a disk, cost of downtime, company anecdotes). Use invented
  numbers inside the story and say they are an example.
- Real-tool cards: only APIs listed in this brief or ones you are certain of; no version claims; no error text.

## 8. How the work is split between two writers

- **Writer A: units 1 to 4** (`be-u1` to `be-u4`, 16 lessons). Writer A introduces `Result<T, E>`, `ok`, `err`,
  `Money`, the `Order` aggregate shape, problem details, the status-code rule and the idempotency key store. Before
  starting, Writer A writes the exact final forms of these into the first lesson that uses each and does not change
  them later.
- **Writer B: units 5 to 8** (`be-u5` to `be-u8`, 15 lessons, including the capstone). Writer B introduces
  `FakeTimers`, `deferred()` use for timeouts, the `Queue` model, the outbox and the breaker. Writer B reads Writer A's
  units 2 and 3 before writing the capstone and reuses their names and shapes exactly.
- Both keep consistent: the helpers in section 4 character for character; Larkspur as the step domain and the list of
  other workplaces for worked examples and pools; the status-code rule; header names in lowercase; names of ports and
  events; the "builds on" recaps (one line, not a re-teach); the lengths in section 3. If a writer needs a new shared
  helper, they write it to the other writer's lead in their report instead of inventing a second version.
- Neither uses an idea before the lesson that teaches it: `async` code before `be-concurrency` only in the form taught
  in `se-async-reliability`; `FakeTimers` from `be-timeouts-retries`; problem details from `be-errors-problem-details`.

## 9. Course metadata proposal (for `content/index.js`; the coordinator adds it)

```js
{
  id: 'backend',
  title: 'Backend Architecture',
  lang: 'typescript',
  glyph: 'BE',
  accent: 'backend',
  tagline: 'Design services that stay correct under load, failure and change.',
  load: () => import('./backend/index.js'),
}
```

Accent: a new `backend` accent, steel blue-grey `#94a3b8` (it stands apart from the many saturated colours already
used), `--accent-ink: #0b0e1a`, day text `#475569`, night text `#cbd5e1`. The course `index.js` `about` text:
"Backend architecture is how a service stays correct, changeable and dependable when real users, data and failures
arrive. You learn layers and ports, domain models with invariants, API design with errors as data and idempotency
keys, transactions and optimistic locking, queues, the outbox pattern and idempotent consumers, timeouts, retries,
circuit breakers, rate limits, caching, observability, security and design trade-offs, with runnable TypeScript
models. The Software Engineering and Full-Stack Web courses first help."

The course must be registered in `content/index.js` and `content/backend/index.js` must list the units before
`node tools/verify-content.mjs --unit be-uN` can check a unit.

## 10. Quality checklist before you report

1. `node tools/verify-content.mjs --unit be-uN` ends with **0 errors and 0 warnings** for each of your units.
2. Every mcq judgement has one defensibly best answer for the situation in its prompt; every explanation says WHY;
   hints stop short of the answer; pools use new workplaces and values.
3. Every claim about HTTP, databases, messaging and tools is true in real practice, not only in the model. Each model
   is called a model.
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
