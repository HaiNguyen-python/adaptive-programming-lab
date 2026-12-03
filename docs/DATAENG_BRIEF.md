# Data Engineering & AI course: shared brief

Read `docs/CONTENT_GUIDE.md` first (all of it: step kinds, text rules, hints, worked example, pool, and the Python notes in
section 7). Then read `docs/DSA_BRIEF.md` section 1 ("Rules that keep the code identical everywhere"): every rule there
applies here too. Reference lessons for Python style, tone and level of detail: `content/dsa/u3-hashing.js` and
`content/ai/u2-working-with-data.js`. This course is `dataeng` (`content/dataeng/`, lesson ids start with `de-`),
language Python (`lang: 'python'` is set by the course; items do not repeat it).

## 1. Idea of the course

Data engineering is the work of getting data from where it is made to where it is used, clean, on time and trustworthy:
for reports, for apps and for AI models. The course teaches the ideas a data engineer uses every day (records and
schemas, cleaning, validation, joins, aggregation, streaming, incremental loads, partitions, orchestration, monitoring)
and then the data side of AI (features, splits and leakage, evaluation, drift, text chunks, embeddings and retrieval).

Every idea is **built as small, runnable Python** with the standard library only: a dataset is a list of dictionaries
(rows), a file is a string read with `io.StringIO`, a database table is a dictionary keyed by id, a partitioned folder is a
dictionary from path strings to lists of rows, a pipeline is a list of functions. Real tools (pandas, SQL warehouses,
Spark, Airflow, dbt, Kafka, Parquet, vector databases) are shown only in `norun: true` teach cards labelled
"Real tools", so the learner sees the real names and knows the idea transfers. Say honestly in the first lesson that the
practice window runs small versions of these ideas.

Learners know basic Python (variables, `if`, loops, lists, dictionaries, functions, strings, f-strings, `try` /
`except`, simple classes). The AI Foundations and DSA courses are helpful but not needed: explain every AI word once.

## 2. Python rules (in addition to DSA_BRIEF section 1)

- Code is checked with Python 3.15 on the build machine and runs for learners in Pyodide (Python 3.12). Allowed modules:
  `csv`, `io`, `json`, `math`, `statistics`, `collections`, `itertools`, `functools`, `re`, `string`, `hashlib`
  (`sha256` and `md5` only), `datetime` (only `date` and `timedelta` built from fixed values, and `fromisoformat`;
  never `today()` or `now()`). Nothing else: no pandas, numpy, sqlite3, random, time, os, pathlib.
- `json.dumps` with `sort_keys=True` whenever a dictionary with several keys is printed as JSON. Print floats rounded
  (`round(x, 2)`), or formatted (`f"{x:.2f}"`). `statistics.mean` of ints may return an int or a float: round it.
- CSV text in code: `code` is an array of lines, so keep the data on one line with escaped newlines:
  `'text = "name,score\\nAda,7\\nLi,9\\n"'` in the JS file (it shows `text = "name,score\nAda,7\nLi,9\n"` to the learner),
  then `csv.DictReader(io.StringIO(text))`. No triple-quoted strings. Check what the learner sees with `--emit`.
  Remember every value read from CSV is a **string**.
- Dates: ISO strings `"2026-03-05"` sort correctly as text; say so, and use `date.fromisoformat` only when the lesson
  needs date arithmetic.
- Keep data tiny: 3 to 8 rows. Snippets at most 12 lines (40 characters per line where possible, 64 is a hard limit).
  Repeat a small helper in each snippet that needs it.

## 3. Shared conventions (every author uses exactly these, so lessons fit together)

- A **row** is a dictionary with string keys in `snake_case`: `{"id": 1, "city": "Oulu", "temp": 3.5}`.
  A **dataset** (a table) is a list of rows: `rows = [...]`. Print a row by printing the dict (insertion order is the
  point) or selected fields with an f-string.
- A **schema** is a dictionary from column name to type: `schema = {"id": int, "city": str, "temp": float}`.
- A **pipeline** is a list of functions, each taking a list of rows and returning a new list (never changing its input):
  `for step in steps: rows = step(rows)`.
- **Extract, transform, load**: `extract()` returns rows (often parsed from a CSV string), `transform(rows)` returns
  rows, `load(rows, table)` writes into a dictionary `table` keyed by `id`.
- Running counts: `stats = {"read": 0, "kept": 0, "rejected": 0}`.
- Story themes: weather stations, a bike-share scheme, a school library, a pet shelter, a snack shop, a sports club,
  a music app, a plant shop, a solar panel farm. Invented names from many cultures, invented cities are fine; no brands,
  no real companies, no real statistics.

## 4. Item guidance

- Every lesson: 9 to 12 steps in learning order starting with a `teach` card (2 to 4 teach cards), at least 5 practice
  items including at least one `predict`, one `fill`, one `order` or `spot`, and one final `write`; two hints on every
  `fill`, `order` and `write`; `explain` on every practice item; a `worked` example of a DIFFERENT problem of the same kind
  as the lesson's write task; a `pool` of 10 unaided check items (mcq, predict, fill, spot; new stories and values; at
  least 4 are fills or typed predicts; the five most representative first). `trace` steps are welcome where values
  change step by step (paste real steps from `--emit`).
- `write` tasks: prefer `expectOutput`; add `mustUse` / `mustNotUse` regexes that stop hard-coding the printed answer
  but accept every reasonable solution (for example `mustUse: [{ re: 'for ', msg: 'Loop over the rows.' }]`).
  Stress-test checks with two valid alternative solutions and one cheat before you finish.
- Wrong mcq options are real misconceptions ("CSV keeps numbers as numbers", "running a load twice is always safe",
  "accuracy is enough when one class is rare", "a model can be tested on the rows it learned from"), each with a `why`
  that does not name the right answer.
- Be honest and modest about AI: models find patterns in data; they can be wrong; data quality and fairness matter.
  No claims about jobs, pay or a specific company's tools.

## 5. Syllabus (ids are fixed; saved progress depends on them)

Each lesson teaches one concept and may only use what earlier lessons of this course (and the Python course) taught.
"Build" lessons introduce nothing new.

### Unit 1, Data and pipelines: `u1-data-and-pipelines.js` (`de-u1`)
| id | title | concept | scope |
|---|---|---|---|
| `de-what-is-de` | What data engineers do | moving data from sources to users | sources, a pipeline, storage, users (reports, apps, AI); extract, transform, load as three small functions on a list of rows; the practice window runs small versions of the real tools |
| `de-rows-schemas` | Rows, tables and schemas | data as rows with a schema | a row as a dict, a table as a list of rows, columns, a schema dict, select some columns, keep rows that match, count rows; never change the input list |
| `de-csv` | Reading and writing CSV | the CSV format | `csv.DictReader(io.StringIO(text))`, header row, every value is a string, convert with `int` / `float`; `csv.writer` to `io.StringIO` and print `getvalue()`; why commas inside values need quotes |
| `de-json` | JSON and nested data | the JSON format | `json.loads`, `json.dumps(..., sort_keys=True)`, nested objects and lists, read a nested field, flatten a nested record into one level, JSON Lines (one JSON object per line) |

### Unit 2, Cleaning and validating: `u2-cleaning-and-validating.js` (`de-u2`)
| id | title | concept | scope |
|---|---|---|---|
| `de-convert-types` | Turning text into the right type | type conversion | `int`, `float`, `strip`, a safe converter with `try` / `except ValueError` returning `None`; ISO date strings; counting values that failed |
| `de-missing` | Missing values | handling gaps | `None` and `""` as missing, count missing per column, drop the row or fill with a default, why the choice changes results (an average with and without) |
| `de-duplicates` | Duplicates and keys | unique rows | a **key** (id), normalise text before comparing (`strip().lower()`), keep the first or the latest copy with a dictionary, count duplicates removed |
| `de-validation` | Data quality rules | checking rows against rules | rules as small functions (required, type, range, allowed values), collect error messages per row, split into good rows and a **quarantine** list instead of crashing |

### Unit 3, Transforming data: `u3-transforming-data.js` (`de-u3`)
| id | title | concept | scope |
|---|---|---|---|
| `de-group-aggregate` | Group and summarise | aggregation | count, sum, average and max per key with a dictionary; rounding; sorted output (`sorted(d.items())`) |
| `de-joins` | Joining two tables | joins | a lookup dict from one table, **inner join** (only matches), **left join** (keep all left rows, `None` when missing), one-to-many, why a join on a non-unique key multiplies rows |
| `de-reshape` | Reshaping and new columns | derived columns and pivots | add a computed column (without changing the input), long to wide (pivot) with a dict of dicts, wide to long (unpivot) |
| `de-build-report` | Build: a daily sales summary | combine clean, join and group | snack-shop sales CSV string, clean, join product names, total per product per day, print a sorted report |

### Unit 4, Pipelines that scale: `u4-pipelines-that-scale.js` (`de-u4`)
| id | title | concept | scope |
|---|---|---|---|
| `de-generators` | Streaming rows with generators | processing one row at a time | `yield`, a generator reads lazily, chain stages (`read` then `clean` then `keep`), memory idea in words, `itertools.islice` to take the first rows, a generator can be used only once |
| `de-batches` | Working in batches | batching | split rows into batches of `n`, the last batch may be smaller, count batches, why databases and APIs like batches |
| `de-incremental` | Incremental and idempotent loads | loading only new data safely | a **watermark** (largest id or date already loaded), load only newer rows, **upsert** into a dict keyed by id, **idempotent**: running the same load twice gives the same table; appending twice duplicates |
| `de-partitioning` | Partitioning data | splitting data by a key | group rows into paths like `"sales/day=2026-03-05"` in a dict; reading one partition reads fewer rows (count them); choose a key that queries filter on |

### Unit 5, Orchestration and reliability: `u5-orchestration-and-reliability.js` (`de-u5`)
| id | title | concept | scope |
|---|---|---|---|
| `de-dag` | Tasks and dependencies | a DAG of tasks | tasks with `needs` lists in a dict, a valid run order (repeatedly pick tasks whose needs are done, alphabetical among ready ones so the order is fixed), a cycle means no valid order (detect it: nothing ready but tasks left) |
| `de-retries` | Failures and retries | handling failures | a task that fails the first 2 times (a counter, never randomness), retry up to a limit, backoff wait times computed and printed (1, 2, 4 seconds) never slept, give up and record the failure |
| `de-monitoring` | Monitoring a pipeline | checking that data is healthy | counts per stage, a row-count check against yesterday (a drop of more than half raises an alert), freshness (newest date vs expected), alerts as printed messages |
| `de-build-runner` | Build: a tiny pipeline runner | combine DAG order, retries and logs | run tasks in dependency order with retries, keep a run log list, print a final status table |

### Unit 6, Data for machine learning: `u6-data-for-machine-learning.js` (`de-u6`)
| id | title | concept | scope |
|---|---|---|---|
| `de-features` | Turning data into features | feature engineering | a **feature** is a number a model can use; numbers from raw fields, **one-hot** encoding of a category (sorted category list), min-max scaling rounded to 2 places |
| `de-splits-leakage` | Train, test and leakage | fair evaluation data | why a model is tested on rows it did not learn from; a fixed split by id (for example `id % 5 == 0` goes to test, so it is the same every run); **leakage**: a feature that would not be known at prediction time, or scaling computed with the test rows |
| `de-metrics` | Measuring a model | evaluation metrics | true and false positives and negatives counted from two lists, **accuracy**, **precision**, **recall**, why accuracy misleads when one class is rare |
| `de-drift` | Watching a model in use | data drift | compare the average of a feature and the share of each category between training data and new data, a threshold for an alert, why a model trained on old data can get worse |

### Unit 7, Data for AI assistants: `u7-data-for-ai-assistants.js` (`de-u7`)
| id | title | concept | scope |
|---|---|---|---|
| `de-text-chunks` | Preparing text in chunks | chunking documents | clean text (`split`, `join`), cut into chunks of n words with an overlap, keep metadata (source, chunk number) with each chunk |
| `de-embeddings` | Text as vectors | embeddings and similarity | a toy **embedding**: count words from a small fixed vocabulary into a list of numbers; **cosine similarity** with `math.sqrt`, rounded; similar texts score higher; real embeddings come from a model and have hundreds of numbers |
| `de-retrieval` | Finding the right chunks | retrieval for AI answers | score every chunk against a question, sort, take the top k, build a prompt string that lists the sources; this is the idea of **retrieval-augmented generation** (RAG); real tools in a `norun` card (vector database) |
| `de-responsible-data` | Responsible data for AI | privacy and quality for AI data | mask emails and phone numbers with `re.sub` before text goes to an AI, drop duplicates, keep a small hand-checked test set, consent and licences in words |

### Unit 8, Capstone: three small pipelines: `u8-capstone.js` (`de-u8`)
Three build lessons; they introduce nothing new; each combines earlier ideas in slices that each run alone.
| id | title | concept | scope |
|---|---|---|---|
| `de-capstone-1` | Capstone 1: weather station ETL | extract, clean, validate, load | CSV readings from three stations, convert and validate, quarantine bad rows, upsert into a table, daily averages |
| `de-capstone-2` | Capstone 2: features for a shelter model | features, split and metrics | pet shelter records to features (one-hot, scaled), a fixed train / test split, score a given simple rule with precision and recall |
| `de-capstone-3` | Capstone 3: a help desk search | chunks, vectors and retrieval | help articles chunked, toy embeddings, top-2 chunks for a question, a prompt with sources; end with an encouraging teach card on what to learn next (the SQL and AI Foundations courses here, then real tools by name) with no claims about jobs or pay |

## 6. Quality checklist before you report

1. `node tools/verify-content.mjs --unit de-uN` ends with **0 errors and 0 warnings** for each of your units.
2. Every printed value is deterministic and identical on Python 3.12 and 3.15. Only the allowed modules are used.
3. Every answer is unambiguous; every explanation says WHY; hints stop short of the answer; wrong-option `why` text
   addresses a real misconception without naming the right answer; pools use new stories and values.
4. No idea is used before the syllabus teaches it. Style: no contractions, no em dashes, children-safe.
5. Do not edit files outside your units. Do not change ids. Do not run git commands. Do not run the whole-repo verifier.
