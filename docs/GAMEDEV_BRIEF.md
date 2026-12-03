# Game Development course: shared brief

Read `docs/CONTENT_GUIDE.md` first (all of it: step kinds, text rules, hints, worked example, pool, and the JavaScript
notes in section 7). Reference lessons for JavaScript style, tone and level of detail: `content/javascript/u5-functions.js`
and `content/fullstack/u3-servers-as-functions.js` (a course that builds a real system as small runnable functions).
This course is `gamedev` (`content/gamedev/`, lesson ids start with `gd-`), language JavaScript: every runnable item runs
as plain JavaScript in the practice window (strict mode, no DOM, no canvas, `console.log` output) and is checked by the
verifier with real Node.

## 1. Idea of the course

A game is a program that repeats one loop many times a second: read input, update the world, draw it. The course teaches
the ideas behind every 2D game (the game loop, time steps, coordinates, vectors, velocity and gravity, collisions,
input, scenes, timers, entities and components, seeded randomness, enemy behaviour, pathfinding, easing, animation
frames, cameras, saving) by **simulating them in plain JavaScript**:

- a frame is one call of `update(state, input, dt)`; a game run is a `for` loop over a few frames,
- drawing is turning the state into text: a small grid of characters printed with `console.log` (`.` empty, `#` wall,
  `@` player, `E` enemy, `*` coin), or one summary line per frame,
- input is a plain object or a `Set` of key names given in the code for each frame,
- time is numbers: `dt` in seconds (for example `0.1` or `0.5` so numbers stay readable).

Real engines and browser drawing (`requestAnimationFrame`, `<canvas>`, game engines such as Godot, Unity or Phaser named
in general terms) appear only in `norun: true` teach cards labelled "Real tools". Say honestly in the first lesson that
the practice window has no screen, so the course draws with text, and that the same code ideas drive real games.

Learners know JavaScript basics from the JavaScript course: variables, `if`, loops, arrays, objects, functions, arrow
functions, `map` / `filter` / `find`, template literals, classes, `Map`, `Set`.

## 2. JavaScript rules

- Modern JavaScript: `let` / `const`, `===`, semicolons, double quotes, template literals, 2-space indentation,
  `camelCase`. Strict mode in a worker: no DOM, no `prompt`, no timers that wait (`setTimeout`, `setInterval`), no
  `Date.now()`, no `performance`.
- **Never `Math.random()`.** Randomness uses the seeded generator taught in `gd-seeded-random`; before that lesson, all
  values are fixed. The shared generator (copy exactly when needed):
  `function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }`
  (a whole-number seed from 1 to 2147483646; every product stays exact in JavaScript numbers). Lines may be split over
  4 lines to stay narrow. Check every printed value from it with the verifier; it must be identical every run.
- Floating point: print positions and speeds with `.toFixed(1)` or `Math.round`, or choose values that stay exact
  (`dt = 0.5`, speeds like 4 or 10). Never print a raw float that could show `0.30000000000000004`. Angles in
  radians are printed rounded; degrees convert with `Math.PI / 180`.
- Printing follows Node: print arrays of 6 or fewer simple values, otherwise `.join(", ")`; a grid row is a string.
- Snippets at most 12 lines where possible (64 characters per line is the hard limit, aim for 48). Repeat small helpers
  (`add`, `overlaps`, `draw`) inside each snippet that needs them. Keep loops to at most about 10 frames.
- `trace` steps are allowed and welcome (positions changing frame by frame): paste real steps from `--emit`.

## 3. Shared conventions

- A vector or position: `{ x: 3, y: 2 }`. Screen and grid coordinates: x grows to the right, **y grows downward**
  (say so in `gd-coordinates`; physics in `gd-velocity-gravity` uses the same: gravity adds to `vy`).
- A box (axis-aligned rectangle): `{ x, y, w, h }` with `x, y` the top-left corner. A circle: `{ x, y, r }`.
- An entity: `{ id: "e1", kind: "enemy", pos: { x, y }, vel: { x, y }, hp: 3 }` (keep only the fields an item needs).
- A grid map: an array of equal-length strings, `map[y][x]`, `#` is solid.
- The world state: `const state = { player: {...}, enemies: [...], score: 0, scene: "play", time: 0 }`.
- `update` returns nothing and changes `state` in place for game loops (say so: games usually update in place for
  speed), but helper math functions (`add`, `scale`, `lerp`) return new values.
- Themes: space rescue, a fox in a forest, a robot in a maze, a dragon collecting gems (friendly), a snail race, a bee
  collecting pollen, a penguin on ice. Enemies are slimes, bats, rolling rocks, grumpy clouds; no blood, no weapons
  beyond bubbles, snowballs or water balloons. Invented names from many cultures.

## 4. Item guidance

- Every lesson: 9 to 12 steps in learning order starting with a `teach` card (2 to 4 teach cards), at least 5 practice
  items including at least one `predict`, one `fill`, one `order` or `spot`, and one final `write`; two hints on every
  `fill`, `order` and `write`; `explain` on every practice item; a `worked` example of a DIFFERENT problem of the same kind
  as the lesson's write task; a `pool` of 10 unaided check items (mcq, predict, fill, spot; new stories and values; at
  least 4 are fills or typed predicts; the five most representative first).
- `write` tasks: prefer `expectOutput` (what the simulation prints); add `mustUse` / `mustNotUse` regexes against
  hard-coded output and for the idea of the lesson (for example `mustUse: [{ re: "dt", msg: "Use dt in the update." }]`).
  Stress-test with two valid solutions and one cheat.
- Wrong mcq options are real misconceptions ("moving 5 pixels per frame is the same on every computer", "two boxes touch
  only when their corners overlap", "Math.random gives the same level every time", "the camera moves the world
  objects"), each with a `why` that does not name the right answer.

## 5. Syllabus (ids are fixed; saved progress depends on them)

### Unit 1, How games work: `u1-how-games-work.js` (`gd-u1`)
| id | title | concept | scope |
|---|---|---|---|
| `gd-game-loop` | The game loop | input, update, draw | every game repeats read input, update, draw many times a second (frames); simulate 3 to 5 frames with a `for` loop printing one line per frame; the practice window draws with text; `requestAnimationFrame` in a norun card |
| `gd-game-state` | Game state | one object holds the world | a `state` object; `update(state)` changes it; `draw(state)` only reads it and returns a string; why keeping them apart helps |
| `gd-text-screen` | Drawing a frame with text | rendering a grid | build rows of `.` with `"."`.repeat, put `@` at `x, y` (rows as arrays of characters, then `join("")`), print the rows; one frame drawn after an update |
| `gd-delta-time` | Time between frames | delta time | `dt` in seconds; `x += speed * dt`; the same distance after 1 second at 10 frames or at 2 frames per second; frame-rate independence; a fixed time step named |

### Unit 2, Movement and math: `u2-movement-and-math.js` (`gd-u2`)
| id | title | concept | scope |
|---|---|---|---|
| `gd-coordinates` | Coordinates on a screen | screen coordinates | x right, y down; moving up means y gets smaller; keep inside the screen with a `clamp` helper; grid cells vs positions (`Math.floor`) |
| `gd-vectors` | Vectors | vectors for position and movement | `{ x, y }`, `add`, `sub`, `scale`, length with `Math.hypot`, normalise to length 1 (printed with `toFixed`), diagonal movement is too fast without normalising |
| `gd-velocity-gravity` | Velocity, gravity and jumps | simple physics | velocity changes position, acceleration changes velocity; gravity adds to `vy` each frame; a jump sets `vy` negative; landing on the floor stops the fall; friction multiplies speed by a number below 1 |
| `gd-angles` | Angles and aiming | direction from angles | degrees and radians, `Math.cos` / `Math.sin` to move in a direction, `Math.atan2(dy, dx)` to face a target, rounded output |

### Unit 3, Collisions: `u3-collisions.js` (`gd-u3`)
| id | title | concept | scope |
|---|---|---|---|
| `gd-box-collisions` | When boxes touch | axis-aligned box overlap | the four-comparison overlap test, touching edges counted or not (choose and say so), checking a player against a list of coins |
| `gd-circle-collisions` | Circles and distance | circle overlap | distance between centres vs the sum of radii, compare squared distances to skip the square root, point in circle |
| `gd-tile-collisions` | Walls on a grid | tile collisions | a grid map of strings, `isSolid(x, y)`, try the move and cancel it when the target tile is solid, moving x and y separately so you can slide along a wall |
| `gd-collision-response` | What happens after a hit | collision response | stop, bounce (flip the velocity), push out of the wall, collect and remove an item, take damage once with a short invincible time |

### Unit 4, Input and scenes: `u4-input-and-scenes.js` (`gd-u4`)
| id | title | concept | scope |
|---|---|---|---|
| `gd-input` | Reading input | input as state | the keys held this frame as a `Set`; turn keys into a direction; held vs just pressed (compare with last frame); input given per frame in an array |
| `gd-scenes` | Menus, play and game over | scenes as a state machine | `scene` is `"menu"`, `"play"`, `"paused"` or `"over"`; allowed changes in one function; each scene updates and draws differently |
| `gd-timers` | Timers and cooldowns | time-based events | count down with `dt`; a cooldown so an action happens at most once per second; spawn something every 2 seconds; carry the leftover time |
| `gd-build-platformer-frame` | Build: one platformer frame | combine input, gravity and tiles | read input, apply gravity, move with tile collisions, print the player position each frame for a few frames |

### Unit 5, Entities and game structure: `u5-entities.js` (`gd-u5`)
| id | title | concept | scope |
|---|---|---|---|
| `gd-entities` | Many things at once | entities | all moving things in one array, update every entity in a loop, remove finished ones with `filter` (not while looping with `splice`), count kinds |
| `gd-components` | Components and systems | composition for game objects | entities as bags of components (`pos`, `vel`, `hp`); a **system** is a function that updates every entity that has certain components; add a new behaviour without a class tree |
| `gd-spawning` | Spawning and waves | creating entities over time | a wave table (time, kind, count), spawn when the clock passes a time, unique ids with a counter, a limit on how many exist; reusing objects from a pool named |
| `gd-events` | Game events | an event queue | collisions and pickups push events; one place handles them (score, sound name, particles name); why events keep systems apart |

### Unit 6, Randomness and game AI: `u6-randomness-and-ai.js` (`gd-u6`)
| id | title | concept | scope |
|---|---|---|---|
| `gd-seeded-random` | Randomness you can repeat | seeded random numbers | the shared `rng(seed)` generator, same seed same sequence (good for testing and shared levels), dice from a number in 0 to 1 with `Math.floor`, a weighted loot table |
| `gd-chase-flee` | Chase and run away | steering | move toward a target by a normalised direction times speed; flee is the opposite; stop when close enough; a slower chaser lets the player escape |
| `gd-enemy-states` | Enemy behaviour with states | finite state machines for AI | patrol, chase when the player is near, return when far; states and transitions printed per frame |
| `gd-pathfinding` | Finding a path on a grid | breadth-first search | neighbours up, down, left, right in a fixed order, a queue, visited cells, the number of steps to the goal, rebuild the path from a `cameFrom` map; walls block |

### Unit 7, Feel and polish: `u7-feel-and-polish.js` (`gd-u7`)
| id | title | concept | scope |
|---|---|---|---|
| `gd-easing` | Smooth movement with easing | interpolation | `lerp(a, b, t)`, `t` from 0 to 1 over time, ease in and ease out curves (`t * t`, `1 - (1 - t) * (1 - t)`), rounded values |
| `gd-animation-frames` | Animation frames | sprite animation | a list of frame names, frame index from time (`Math.floor(time * fps) % frames.length`), different animations per state (idle, run, jump) |
| `gd-camera` | Cameras and scrolling | world and screen space | world position minus camera position gives screen position; the camera follows the player and stops at the edges of the level; only draw what is on screen |
| `gd-save-and-balance` | Saving and balancing | save data and tuning | save the state with `JSON.stringify`, load with `JSON.parse`, a `version` field for old saves, a difficulty curve as a table of numbers per level |

### Unit 8, Capstone: three small games: `u8-capstone.js` (`gd-u8`)
Three build lessons; they introduce nothing new; each slice runs alone.
| id | title | concept | scope |
|---|---|---|---|
| `gd-capstone-1` | Capstone 1: a meteor dodger | loop, spawning, collisions and score | seeded meteors fall, the player moves by input per frame, collisions end the run, the score counts frames survived |
| `gd-capstone-2` | Capstone 2: a maze with a slime | grid, pathfinding and enemy states | a text maze, the slime chases with BFS when near, the robot collects gems, draw the grid each turn |
| `gd-capstone-3` | Capstone 3: a platformer level | input, gravity, tiles, camera, save | a short level run with jumps and coins, a camera window, save the best result as JSON; end with an encouraging teach card on what to learn next (drawing on a real canvas, a game engine of your choice, game jams; the JavaScript and DSA courses here) with no claims about jobs or pay |

## 6. Quality checklist before you report

1. `node tools/verify-content.mjs --unit gd-uN` ends with **0 errors and 0 warnings** for each of your units.
2. Every printed value is deterministic (no `Math.random`, no clocks), and floats are rounded or exact.
3. Every answer is unambiguous; every explanation says WHY; hints stop short of the answer; pools use new stories.
4. No idea is used before the syllabus teaches it. Style: no contractions, no em dashes, children-safe.
5. Do not edit files outside your units. Do not change ids. Do not run git commands. Do not run the whole-repo verifier.
