# Data Structures and Algorithms course: shared brief

Read `docs/CONTENT_GUIDE.md` first (all of it: step kinds, text rules, hints, worked example, pool, and the Python notes in
section 7). Reference lessons: `content/python/u4-collections.js`, `u8-thinking-like-a-programmer.js` (Python style, tone,
level of detail) and, for a course built from small runnable models, `content/fullstack/` (see `docs/FULLSTACK_BRIEF.md`).
This course is `dsa` (`content/dsa/`, lesson ids start with `dsa-`), language Python.

The course teaches how to THINK about data and cost, with every idea built and run in small Python programs: count steps,
choose the right structure, build it, and see why it is fast or slow. Learners know basic Python (variables, `if`, loops,
lists, dictionaries, functions, strings, simple classes from the Python course).

## 1. Rules that keep the code identical everywhere

The lessons are checked with Python 3.15 on the build machine AND run for learners in Pyodide (Python 3.12) in the browser.
Output must be identical in both:
- Use only features that behave identically in Python 3.10 to 3.15. No `match` statements, no `itertools.batched`, no
  walrus tricks that confuse, no 3.12-only syntax. Standard library only: `collections` (`deque`, `Counter`,
  `defaultdict`), `heapq` ONLY if the syllabus teaches it, `math`, `functools` (`lru_cache` only where the syllabus says).
- Deterministic: no `input()`, no `random`, no clocks or timing (`time`, `timeit`), no `id()`, no memory addresses, no
  `sys.getsizeof` numbers (they vary). To compare algorithms, COUNT operations with a counter instead of timing.
- NEVER print a `set` directly (string hash order changes between runs): print `sorted(s)`. Print dictionaries only when
  insertion order is the point, or use `sorted(d.items())`. Do not print floats with long tails: round them.
- No recursion deeper than about 100 calls. No loops that could run longer than a moment (keep inputs tiny: 3 to 12 items).
- Snippets at most 12 lines (lines 40 characters or fewer where possible; the verifier fails above 64). Design every item
  around ONE idea with a tiny input; repeat small helpers in each snippet that needs them (snippets are self-contained).
- A "trace" step (see the guide) is allowed and welcome where watching values change helps (pointers moving, a stack
  growing): paste real steps from `node tools/verify-content.mjs --unit dsa-uN --emit`.

## 2. Conventions shared by all authors

- Counting cost: a counter variable `steps = 0` incremented inside loops; compare `steps` for different inputs. Big-O is
  taught as "how the number of steps grows when the input grows", with tables printed by the code, never with timing.
- Nodes: `class Node:` with `value` and `next` (linked list) or `left` / `right` (tree), built with a tiny `__init__`.
  Print structures by converting to a list or a string, never `print(node)`.
- Graphs: an adjacency dictionary `{"A": ["B", "C"], "B": ["D"]}` with nodes as short strings; neighbours listed in
  alphabetical order so BFS / DFS output is deterministic.
- Themes for stories: a camp, pet shelter, game scoreboard, music playlist, plant shop, trail map, library. Invented
  names from many cultures; no real people, brands or changeable facts.
- Wording: plain English for second-language readers; no contractions; no em dashes; children-safe. Introduce each term
  once in **bold**. Explain WHY a structure is fast or slow, not only that it is.

## 3. Item guidance

- Every lesson: 9 to 12 steps in learning order starting with a `teach` card (2 to 4 teach cards), at least 5 practice
  items including at least one `predict`, one `fill`, one `order` or `spot`, and one final `write`; two hints on every
  `fill`, `order` and `write`; `explain` on every practice item; a `worked` example of a DIFFERENT problem of the same
  kind as the lesson's write task; a `pool` of 10 unaided check items (mcq, predict, fill, spot; new stories and values;
  at least 4 are fills or typed predicts; the five most representative first).
- `write` tasks: prefer `expectOutput` (what the program prints) or function `checks`; add `mustUse` / `mustNotUse`
  regexes that stop hard-coding but accept every reasonable solution. For algorithm tasks also guard against shortcuts that
  defeat the lesson's point (for example `sorted()` when the task is to write a sort; `in` when the task is binary search):
  use `mustNotUse` for those, with a helpful `msg`. Stress-test checks with two valid alternative solutions and one cheat.
- Wrong mcq options must be real misconceptions (for example "a dictionary lookup checks every key", "recursion needs a
  loop", "BFS and DFS visit nodes in the same order"), each with a `why` that does not name the right answer.
- Complexity claims must be true: say "about", name the case (worst case unless stated), and do not claim O(1) for
  `list.insert(0, x)` or `x in list`. `dict` / `set` average O(1) lookup; Python `sorted` is O(n log n); `list.append` is
  amortised O(1); `deque` popleft O(1); `list.pop(0)` O(n).

## 4. Syllabus (ids are fixed; saved progress depends on them)

Each lesson teaches one concept and may only use what earlier lessons of this course (and the Python course) taught.
"Build" lessons introduce nothing new.

### Unit 1, Thinking about cost: `u1-thinking-about-cost.js` (`dsa-u1`)
| id | title | concept | scope |
|---|---|---|---|
| `dsa-counting-steps` | Counting steps | cost as a number of steps | a counter in a loop; steps for one loop, two loops, nested loops; steps depend on the input size n |
| `dsa-big-o` | Big-O in plain words | how steps grow | O(1), O(n), O(n squared), O(log n) (halving) as growth; tables printed by code; ignore constants |
| `dsa-compare-algorithms` | Comparing with counters | measuring without a clock | count comparisons for two ways to solve the same task (for example find a value: scan vs stop early); best and worst case |
| `dsa-time-space` | Time and space | the trade | extra memory (a second list, a dictionary) can save steps; count items stored; "trade space for time" |

### Unit 2, Lists and strings in depth: `u2-lists-and-strings.js` (`dsa-u2`)
| id | title | concept | scope |
|---|---|---|---|
| `dsa-list-costs` | What a list does cheaply | cost of list operations | index O(1), append (amortised O(1)), insert or delete at the front O(n) (count the shifts), `in` O(n), slicing copies |
| `dsa-two-pointers` | Two pointers | moving from both ends | left and right indexes; reverse in place; check a palindrome; pair that meets a target in a SORTED list |
| `dsa-sliding-window` | Sliding window | a moving range | fixed-size window sum with add-one drop-one; longest run; compare with recomputing every window |
| `dsa-string-algorithms` | Counting and comparing text | strings as data | count letters with a dictionary, anagram check, first repeated character; strings are immutable (building with join) |

### Unit 3, Hashing: dictionaries and sets: `u3-hashing.js` (`dsa-u3`)
| id | title | concept | scope |
|---|---|---|---|
| `dsa-hash-idea` | How a hash map finds things | the idea of hashing | a tiny hand-made table: a hash function (sum of letter positions modulo the number of buckets), buckets, a collision, why lookup is about 1 step on average; real Python hashing is similar in idea |
| `dsa-counting-grouping` | Counting and grouping | dictionary patterns | count with `get`, group items into lists by a key, `defaultdict` OR `setdefault` (pick one and teach it), most common item |
| `dsa-sets` | Sets: seen before? | membership and uniqueness | `set`, `add`, `in`, remove duplicates keeping order, union and intersection printed with `sorted` |
| `dsa-build-two-sum` | Build: pairs that add up | combine hashing and loops | find two numbers adding to a target using a dictionary of seen values; compare steps with the double loop |

### Unit 4, Stacks, queues and linked lists: `u4-stacks-queues-lists.js` (`dsa-u4`)
| id | title | concept | scope |
|---|---|---|---|
| `dsa-stack` | Stacks: last in, first out | the stack | a list as a stack (`append`, `pop`); undo; balanced brackets check |
| `dsa-queue` | Queues: first in, first out | the queue | `collections.deque` (`append`, `popleft`); why `list.pop(0)` is slow; a print queue |
| `dsa-linked-list` | Linked lists | nodes that point to nodes | `Node` with `value` and `next`; build by hand; walk with a loop; insert at the head; compare with a list |
| `dsa-build-list-tools` | Build: reverse and find the middle | pointer work on a linked list | reverse a linked list; slow and fast pointer for the middle; convert to a Python list for printing |

### Unit 5, Recursion and trees: `u5-recursion-and-trees.js` (`dsa-u5`)
| id | title | concept | scope |
|---|---|---|---|
| `dsa-recursion` | Recursion: a function that calls itself | base case and smaller step | factorial, sum of a list, countdown; the base case; the call stack as a stack of pending work (trace it); a missing base case is a bug (explain, never run an endless one) |
| `dsa-binary-trees` | Binary trees | nodes with two children | `Node` with `left` and `right`; height, size; visit order preorder, inorder, postorder by recursion |
| `dsa-search-trees` | Binary search trees | ordered trees | insert and search by comparing; why a balanced tree gives about log n steps and a lopsided one n; inorder gives sorted order |
| `dsa-build-tree-tools` | Build: height, count and smallest | recursion on trees | write `height`, `count_nodes`, `smallest` for a small tree |

### Unit 6, Searching and sorting: `u6-searching-and-sorting.js` (`dsa-u6`)
| id | title | concept | scope |
|---|---|---|---|
| `dsa-binary-search` | Binary search | halving a sorted list | low / high / middle; count steps vs linear search; why the list must be sorted; off-by-one care |
| `dsa-simple-sorts` | Bubble and selection sort | two simple sorts | bubble sort and selection sort by hand and in code; passes traced; both are O(n squared) |
| `dsa-merge-sort` | Merge sort | divide and conquer | split, sort halves by recursion, merge two sorted lists; about n log n steps |
| `dsa-sort-choices` | Choosing and using sorts | sorting in practice | Python `sorted` and `list.sort` (about n log n), `key=`, `reverse=`, stable sorting (equal items keep their order), sorting records |

### Unit 7, Graphs and planning ahead: `u7-graphs-and-planning.js` (`dsa-u7`)
| id | title | concept | scope |
|---|---|---|---|
| `dsa-graphs` | Graphs: nodes and edges | modelling connections | adjacency dictionary; neighbours; degree; directed vs undirected; building from edge lists |
| `dsa-bfs-dfs` | Walking a graph | breadth-first and depth-first | BFS with a `deque`, DFS with a stack or recursion, a visited set, order of visiting; shortest path in steps with BFS |
| `dsa-memoization` | Remember to save time | memoization | slow recursive Fibonacci counted with a call counter; add a dictionary cache; count calls before and after (no `lru_cache` unless you teach it in one card) |
| `dsa-dp-tables` | Building answers in a table | dynamic programming idea | bottom-up table: climbing stairs, coin ways or smallest number of coins for tiny inputs; table traced by hand |

### Unit 8, Capstone: three small systems: `u8-capstone.js` (`dsa-u8`)
Three build lessons; they introduce nothing new; each combines earlier structures (snippets still obey the 12-line limit, so
each lesson builds one slice that stands on its own).
| id | title | concept | scope |
|---|---|---|---|
| `dsa-capstone-1` | Capstone 1: a game leaderboard | dictionaries and sorting | scores per player in a dictionary, top three with `sorted` and `key`, ties broken by name |
| `dsa-capstone-2` | Capstone 2: the shortest trail | graphs and queues | a small trail map as an adjacency dictionary; shortest path between two camps with BFS, returning the path list |
| `dsa-capstone-3` | Capstone 3: a task line | queues, stacks and counting | a task queue with `deque`, an undo stack, and a summary with counts; end with an encouraging teach card on what to learn next (practice problems, other languages, the Full-Stack and Git courses here) with no claims about jobs or pay |

## 5. Quality checklist before you report

1. `node tools/verify-content.mjs --unit dsa-uN` ends with **0 errors and 0 warnings** for each of your units.
2. Every complexity statement is true and carefully worded (worst case vs typical, "about"). Every printed value is
   deterministic and identical on Python 3.12 and 3.15.
3. Every answer is unambiguous; every explanation says WHY; hints stop short of the answer; wrong-option `why` text
   addresses a real misconception without naming the right answer; pools use new stories and values.
4. No idea is used before the syllabus teaches it. Style: no contractions, no em dashes, children-safe.
5. Do not edit files outside your units. Do not change ids. Do not run git commands. Do not run the whole-repo verifier.
