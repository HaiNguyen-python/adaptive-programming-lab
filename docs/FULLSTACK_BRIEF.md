# Full-Stack Web course: shared brief

Read `docs/CONTENT_GUIDE.md` first (all of it: step kinds, text rules, hints, worked example, pool). This brief adds
what is specific to the course `fullstack` (`content/fullstack/`, lesson ids start with `fs-`). The reference example
for structure, tone and level of detail is `content/javascript/u1-first-steps.js` (and `u5-functions.js` for write tasks).
The course language is JavaScript (`lang: 'javascript'`): every runnable item runs as plain JavaScript in the
practice window (strict mode, no DOM, `console.log` output) and is checked by the verifier with real Node.

## 1. Idea of the course

Full-stack means both sides of a web app. A learner cannot run a real server in the browser, so the course teaches
the stack by **building each layer as plain JavaScript functions** that run in the practice window:

- the **server** is a function from a request object to a response object,
- the **database** is an array of row objects (and SQL is shown as text),
- the **browser side** is functions that turn data into HTML text and handle responses,
- the **network** is a function call (or a Promise for the lessons about waiting).

Real tools (Node, Express, `fetch`, SQL databases, bcrypt, cookies in a browser, CI) are shown in `norun: true`
teach cards labelled "Real tools" so the learner sees the real syntax and knows the idea transfers. Say honestly in the
first lesson that the practice window simulates the pieces. Never claim the simulation is a real server.

The learner is assumed to have finished (or be taking) the JavaScript course: variables, `if`, loops, arrays,
objects, functions, arrow functions, `map` / `filter` / `find` / `reduce`, template literals, destructuring, spread,
`try` / `catch`, classes. Promises and `async` / `await` are taught in `fs-async` (unit 6); do not use them earlier.
`new URL(...)`, `URLSearchParams`, `JSON`, `Map`, `Set` and `Array.prototype` methods are available (taught here when
first needed).

## 2. Shared conventions (every author uses exactly these, so lessons fit together)

**Request** (a plain object; leave out what the lesson does not need):
`{ method: "GET", path: "/users/1", query: { page: "2" }, headers: { "content-type": "application/json" }, body: { name: "Ada" } }`
Header names are lowercase. Query values are strings. `body` is a parsed object unless the lesson is about raw text.

**Response**: `{ status: 200, body: { ... } }`, with an optional `headers: { ... }` (lowercase names) when the lesson is
about headers, cookies, CORS or caching. At handler level `body` is a JS value (object, array or string). Lessons about
the wire format turn it into text with `JSON.stringify(res.body)`.

**Handler**: `function handle(req) { return { status, body }; }`, synchronous, except in the async lessons.
**Helper** (repeat it inside each snippet that needs it; snippets must be self-contained): 
`const json = (status, body) => ({ status, body });`
**Route table**: keys of the form `"GET /users"`; handlers `(req) => response`. Path patterns use `:id`
(`/users/:id`). A matching helper is built in `fs-path-params`; lessons after it may repeat a short version in the
snippet.
**Data**: invented, friendly, no real people, brands or real places. Names from many cultures. Themes: a pet adoption
board, a camp-trip planner, a recipe box, a plant shop, a book club, a game-score board. Keep one theme per lesson.
**Printing**: print objects and arrays with `console.log(JSON.stringify(x))` so the app and Node print identically. Do not
print raw objects, `Map`, `Set` or class instances. Never print timestamps, random numbers or anything machine-dependent
(there is no real clock: pass a fake `now` number in where time matters).
**Status codes and HTTP facts** are standards and are fine to state: 200, 201, 204, 301, 304, 400, 401, 403, 404, 405,
409, 422, 429, 500, 503; methods GET, POST, PUT, PATCH, DELETE. When you teach a choice between two defensible codes
(for example 400 vs 422), say which one this course uses and why, and make the item's answer follow the course rule.

## 3. Hard limits that make this course different

- **Snippets are short**: at most 12 lines, lines of 40 characters or fewer where possible (verifier fails above 64).
  A server, a store and a handler rarely fit in 12 lines, so design every item around ONE idea and pass the other
  pieces in as small literals (a 3-row array, a 2-entry route table). Use compact one-line helpers. This is the main
  craft of the course: small, complete, runnable.
- Every snippet must run on its own and be deterministic. No `fetch`, no timers, no `Date.now()`, no `Math.random()`,
  no `process`, no `require`, no `import`. `async` code only in `fs-async` and the lessons after it, and only with
  `Promise.resolve(...)` style simulated calls; every awaited value must resolve without real waiting.
- Real-tool code (Express, `fetch`, SQL text, `bcrypt`, `res.cookie`, `process.env`) goes only in `norun: true` teach
  cards (at most one or two per lesson) or as plain strings. Never state a library's error message text. Avoid claims
  about versions. Do not invent API names: if you are not sure a real API exists exactly as written, leave it out.
- SQL is shown as text (in a `norun` card or inside a string). The JS equivalent (`filter`, `find`, `sort`) is what runs.
- **Security lessons are defensive.** Show why `escapeHtml`, parameterised queries, hashing, CSRF tokens and CORS
  allow-lists exist, using strings and tiny functions. Do not write working attack tools or step-by-step exploitation.
  Example attack input such as `"x' OR '1'='1"` or `"<b>hi</b>"` as a harmless string is fine.
- Toy code must be labelled. A toy hash function (for example summing character codes) is allowed only to show the
  idea of "same input, same output, cannot be reversed easily"; say clearly in the card that it is NOT secure and that
  real apps use a slow password hash from a trusted library.

## 4. Syllabus (ids are fixed; saved progress depends on them)

Each lesson teaches one concept and may only use what earlier lessons of this course (and the JavaScript course)
taught. "Build" lessons introduce nothing new: they build one small program from what the unit taught and end with a
`write` item that puts it together.

### Unit 1, How the web works: `u1-how-the-web-works.js` (`fs-u1`)
| id | title | concept | scope |
|---|---|---|---|
| `fs-client-server` | Clients and servers | a client asks and a server answers | request and response as objects; a server as a function `server(request)`; the same request gives the same answer; the practice window simulates the pieces |
| `fs-urls` | Anatomy of a URL | the parts of a URL | `new URL()`: `protocol`, `hostname`, `port`, `pathname`, `search`, `hash`; `searchParams.get()`; origin = protocol + host + port |
| `fs-http-messages` | Requests and responses | the parts of an HTTP message | method, path, headers, body; status code and text; lowercase header names; reading `content-type`; a raw request as text and the object it becomes |
| `fs-status-codes` | Status codes | what the number in a response means | families 2xx, 3xx, 4xx, 5xx; 200, 201, 204, 301, 400, 401, 403, 404, 500; choosing a code for a situation; 4xx = the client's fault, 5xx = the server's |

### Unit 2, Data on the wire: `u2-data-on-the-wire.js` (`fs-u2`)
| id | title | concept | scope |
|---|---|---|---|
| `fs-json` | JSON: data as text | turning data into text and back | `JSON.stringify`, `JSON.parse`; double quotes; what JSON cannot hold (`undefined`, functions); a round trip; `JSON.parse` throws on bad text (`SyntaxError`, never its message) |
| `fs-json-shapes` | Checking the shape of data | validating data that arrives | `typeof`, `Array.isArray`, required fields, a function returning a list of problems; never trust input |
| `fs-query-forms` | Query strings and forms | data in the URL and in forms | `URLSearchParams` build and read; encoding of spaces and `&`; a form body is `a=1&b=2` text; query values are always strings |
| `fs-build-parser` | Build: a request parser | combining parsing steps | Build lesson: split a raw request text into `{ method, path, query, headers, body }` using `split`, `URL`/`URLSearchParams` and `JSON.parse` |

### Unit 3, A server is a function: `u3-servers-as-functions.js` (`fs-u3`)
| id | title | concept | scope |
|---|---|---|---|
| `fs-handler` | A handler turns a request into a response | the handler function | `handle(req)` returns `{ status, body }`; reading `req.query` and `req.body`; the `json()` helper; real tools card: the same handler written for Express (`app.get`) |
| `fs-routing` | Routing | picking a handler by method and path | route table keyed `"GET /users"`; lookup; 404 for no route; 405 when the path exists but not the method |
| `fs-path-params` | Path parameters | reading values from the path | pattern `/users/:id`; split on `/`; build `params`; `Number()` and checking `Number.isInteger`; 404 or 400 for a bad id |
| `fs-middleware` | Middleware | steps before the handler | a function `(req, next)`; logging; stopping early (401); order matters; a chain built with `reduceRight` or a loop; real tools card: `app.use` |

### Unit 4, REST APIs: `u4-rest-apis.js` (`fs-u4`)
| id | title | concept | scope |
|---|---|---|---|
| `fs-resources` | Resources and CRUD | naming things and mapping actions | nouns in URLs (`/pets`, `/pets/3`), plural names; CRUD to POST / GET / PUT or PATCH / DELETE; safe and idempotent methods in plain words |
| `fs-crud-api` | Build: a CRUD API | create, read, update, delete over an array | list 200, get 200 or 404, create 201 with the new item, update 200, delete 204; ids from a counter |
| `fs-validation-errors` | Validation and error responses | telling the client what went wrong | status 400 for bad input (this course uses 400, with a `{ error, fields }` body); the same error shape everywhere; a 500 never leaks internal details; `try` / `catch` around the handler |
| `fs-pagination` | Filtering, sorting and paging | big lists | `?limit=` and `?page=`; `slice`; `sort` with a key from the query; `filter` from a query value; the response envelope `{ items, total, page }`; clamp silly values |

### Unit 5, Storing data: `u5-storing-data.js` (`fs-u5`)
| id | title | concept | scope |
|---|---|---|---|
| `fs-tables` | Tables, rows and keys | how data is stored | a table as an array of row objects; a primary key; an id counter; find by id; why ids must not repeat; SQL `SELECT ... WHERE id = 1` shown as text next to the JS |
| `fs-sql-queries` | Reading and writing with SQL | SQL as text and its JS twin | `SELECT`, `WHERE`, `ORDER BY`, `INSERT`, `UPDATE`, `DELETE` read as text; predict what a query returns for a small table; the same thing with `filter` / `sort` / `push`. The learner reads SQL here, they do not run it (the SQL course teaches running it) |
| `fs-injection` | Never build queries from user text | parameterised queries | gluing user text into a query changes the query (show the resulting string for the input `x' OR '1'='1`); placeholders `?` plus a separate values array; a `buildQuery(sql, values)` that returns `{ text, values }` and never edits the text |
| `fs-relations` | Linking tables | foreign keys and joins | `owner_id` points to another table's `id`; look up the owner; list the children of a parent; 404 when the parent is missing; join as `map` + `find`; what a delete of a parent should do to its children |

### Unit 6, The browser side: `u6-browser-side.js` (`fs-u6`)
| id | title | concept | scope |
|---|---|---|---|
| `fs-render-html` | Turning data into HTML | rendering | functions that return HTML text from data; template literals; `map(...).join("")`; an empty-list message; real tools card: the same list in React |
| `fs-escape` | Escaping: text is not code | `escapeHtml` | the five characters `& < > " '`; `replaceAll`; why user text must be escaped before it goes into HTML; double escaping; escape on output |
| `fs-async` | Waiting for the server | promises and async / await | a function that returns a Promise; `await`; `try` / `catch`; output order when something is awaited; `Promise.all` of two simulated calls (resolved values only, no timers); real tools card: `fetch` |
| `fs-fetch-states` | Loading, success and error | handling every outcome | a response object `{ ok, status, json }`; check `ok` before using data; a state object `{ status: "loading" | "ready" | "error", ... }`; show a message for each state |

### Unit 7, Users and security: `u7-users-and-security.js` (`fs-u7`)
| id | title | concept | scope |
|---|---|---|---|
| `fs-passwords` | Storing passwords safely | hashing | never store a password; same input gives the same hash; salt in plain words; compare hashes, never show them; a labelled TOY hash only; real tools card: a slow password hash from a trusted library |
| `fs-sessions` | Cookies and sessions | staying logged in | the `set-cookie` and `cookie` headers as text; parse `a=1; b=2`; a session store (`Map` of random-looking id to user) built with a counter, not a random number; login creates, logout deletes |
| `fs-auth` | Who are you, and what may you do? | authentication vs authorization | 401 vs 403; `requireLogin` and `requireRole` middleware; ownership check (a user edits only their own rows); deny by default |
| `fs-web-security` | Same origin, CORS, CSRF and secrets | the other main dangers | same-origin test with `new URL().origin`; an allow-list for CORS and the `access-control-allow-origin` header; a CSRF token compared with the one in the session; secrets and settings in configuration, never in code or in logs; `escapeHtml` recalled |

### Unit 8, Shipping it: `u8-shipping-it.js` (`fs-u8`)
| id | title | concept | scope |
|---|---|---|---|
| `fs-testing` | Testing your code | automatic checks | a tiny `check(name, actual, expected)` helper that prints PASS or FAIL; test a handler by calling it with a request; arrange, act, assert; one behaviour per test; edge cases (empty, missing, wrong type) |
| `fs-config-logging` | Configuration and logging | settings and logs | a `config` object with defaults and required values; environments (development, test, production) as data; one JSON log line per event with a level; never log passwords or tokens |
| `fs-caching` | Caching and speed | remembering answers | memoise with a `Map`; a time-to-live with a fake `now`; `cache-control` and `etag` explained and compared; when a cache is wrong (stale data) and how invalidation fixes it |
| `fs-deploy` | From laptop to the internet | releasing | build, test, deploy in order; environments; a health endpoint handler (`/health` returns 200 and `{ ok: true }`); versions and rollback in plain words; a checklist function; real tools card: what a CI pipeline file looks like (as text only) |

### Unit 9, Capstone: `u9-capstone.js` (`fs-u9`)
Three build lessons for ONE app, a "camp notes" service. They introduce nothing new; they combine units 1 to 8. Every
snippet still obeys the 12-line limit, so each lesson builds one slice that stands on its own.
| id | title | concept | scope |
|---|---|---|---|
| `fs-capstone-1` | Capstone 1: the notes API | routing, validation, CRUD | `POST /notes` validates and returns 201 or 400; `GET /notes/:id` returns 200 or 404; `GET /notes` lists with `?limit=` |
| `fs-capstone-2` | Capstone 2: users and pages | login check and rendering | a `requireLogin` step with a session lookup (401); an ownership check (403); render the user's notes as escaped HTML |
| `fs-capstone-3` | Capstone 3: tests and release | testing and health | `check()` tests for the API; a `/health` route; a release checklist that returns the failing steps |

## 5. Quality checklist before you report

1. `node tools/verify-content.mjs --unit fs-uN` ends with **0 errors and 0 warnings** for each of your units.
2. Re-read every lesson as a learner: Is each answer unambiguous? Is every explanation true for real HTTP/web
   practice (not only for our simulation)? Does each hint stop short of the answer? Does the pool use new stories and
   values? Does a wrong option's `why` address a real misconception without naming the right answer?
3. No lesson uses an idea that a later lesson teaches. Check the syllabus order above.
4. Real-tool cards: only syntax you are certain exists; marked `norun: true`; no error message text; no version claims.
5. Style: no contractions, no em dashes, text length limits, children-safe, no brands in stories (library and protocol
   names are fine when teaching the real tool).
6. Do not edit files outside your units. Do not change ids. Do not run git commands. Do not run the whole-repo verifier.
