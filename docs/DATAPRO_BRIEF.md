# Data Engineering in Practice course: shared brief

Read `docs/CONTENT_GUIDE.md` first (all of it: step kinds, text rules, hints, worked example, pool, and the Python notes in
section 7). Then read `docs/DSA_BRIEF.md` section 1 and `docs/DATAENG_BRIEF.md` (this course builds on it; its section 5 is
what the learner already knows). Read `docs/VERIFY_TOOLS.md` if it exists (how data-library code is checked); until then
the facts in section 2 below are the rules. Reference lessons for tone and level of detail: `content/dataeng/u4-pipelines-that-scale.js`
and `content/sql/u7-advanced-analysis.js`.

This course is `datapro` (`content/datapro/`, lesson ids start with `dp-`), title **Data Engineering in Practice**,
language Python (`lang: 'python'` is set by the course; items do not repeat it). It is a **Professional** course in the
**Data & AI** field: Beginner = Python, SQL; Foundations = DSA, AI Foundations, Data Engineering & AI; Professional = this
course and Machine Learning Engineering (`mleng`, see `docs/MLENG_BRIEF.md`).

## 0. Why this syllabus (for writers, not shown to learners)

Job adverts and team expectations for junior to mid data engineers and analytics engineers are remarkably stable. They
ask for: (1) **SQL fluency beyond SELECT**: window functions, CTEs, deduplication, incremental models, upserts;
(2) **dataframe work in Python** (pandas) that is correct and fast: joins that do not multiply rows, group-bys, reshaping,
time series, sensible types; (3) **data modelling**: grain, facts and dimensions, star schemas, slowly changing dimensions,
metrics that add up; (4) **data quality**: tests, contracts, schema changes, monitoring; (5) **reliable pipelines**:
scheduled runs over data intervals, idempotent tasks, backfills, retries, SLAs; (6) **platform literacy**: batch versus
streaming, delivery guarantees, columnar files, partitioning and cost. Tools change (Airflow, dbt, Spark, Kafka,
Snowflake, BigQuery, Databricks, DuckDB); these ideas do not. So every unit teaches one of these six skills with real
pandas and real SQL (SQLite), and names the real tools in "Real tools" cards.

What the learner already has (do not re-teach, recap in one sentence at most): from Python, the language; from SQL,
SELECT, WHERE, GROUP BY, HAVING, JOIN, LEFT JOIN, CASE, subqueries, UNION, views, keys, a first CTE, ROW_NUMBER / RANK and
running totals; from Data Engineering & AI (standard library only), rows and schemas, CSV and JSON, cleaning, validation
rules and quarantine, joins and group-by by hand, generators and batches, watermarks, upserts into a dict, idempotency,
partition paths, a DAG run order, retries with backoff, row-count monitoring. This course does the same jobs with the
real libraries, at work depth, and adds what those courses left out.

Learners: adults who know Python well and have done the Foundations course or similar work. Still write in plain kind
English for second-language readers, still no contractions or em dashes, still children-safe (children may open any
course). No claims about jobs, pay, hiring or a specific company's products.

## 1. What runs, and how (checked facts, December 2026)

- Learner code runs in **Pyodide 0.26.4** (Python 3.12.1) in the browser. Code that imports `numpy`, `pandas`, `sklearn`
  or `scipy` loads **numpy 1.26.4, pandas 2.2.0, scikit-learn 1.4.2, scipy 1.12.0** on demand (first load about 15 s,
  then instant). The verifier runs such code in the same Pyodide build (`tools/pyodiderun.mjs`), so printed output is
  exactly what the learner sees. Plain Python (no data import) is checked on CPython 3.15 and runs in Pyodide 3.12: for
  those snippets the `DATAENG_BRIEF` section 2 rules apply.
- **sqlite3 works only together with pandas.** Pyodide ships `sqlite3` as a separate package (SQLite **3.39.0**). The app
  loads it only when the same code also imports a data library. Checked in the real app: `import sqlite3` alone fails with
  `ModuleNotFoundError`; `import pandas as pd` then `import sqlite3` works. So **every snippet that uses sqlite3 starts
  with `import pandas as pd` on its own line, then `import sqlite3`**, and uses pandas for something (loading with
  `to_sql` or reading with `pd.read_sql`), so the import is honest. The verifier then also runs it in Pyodide.
- SQLite 3.39.0 supports: CTEs, window functions (`ROW_NUMBER`, `RANK`, `LAG`, `LEAD`, `FIRST_VALUE`, `NTILE`,
  frames `ROWS BETWEEN`), `INSERT ... ON CONFLICT (...) DO UPDATE SET ... = excluded....` (upsert), `RETURNING`,
  aggregate `FILTER (WHERE ...)`, `RIGHT` and `FULL OUTER JOIN`, `json_extract` and the `->>` operator, `date()` /
  `strftime()` on ISO text, `iif()`, `STRICT` tables. It does **not** support `MERGE` or `QUALIFY` (checked: syntax
  error). Teach upserts with `ON CONFLICT` and say "warehouses such as Snowflake, BigQuery and Databricks also have a
  `MERGE` statement for this" (true) without showing MERGE output.
- The app's native SQL items (`lang: 'sql'`) cannot be used in this course: the verifier checks every item with the
  course language, and the SQL database is fixed per course. All SQL here runs through Python `sqlite3`.
- **pyarrow is not available** in Pyodide 0.26.4 (checked: `ModuleNotFoundError`), so `to_parquet` / `read_parquet`
  fail (`ImportError`). Parquet, Arrow, Iceberg, Delta and every other tool listed in section 5 are taught with small
  runnable models plus `norun: true` "Real tools" cards. Never show output of a tool that was not run.
- `trace` steps cannot be used with code that imports a data library (the verifier refuses them). Use teach cards with
  output; plain-Python traces are fine (for example a retry loop).
- `joblib`, `pickle`, `hashlib`, `json`, `io`, `datetime` are available. Do not use `fastparquet` or `duckdb` (present
  in Pyodide but not loaded by the app).

## 2. Code rules (in addition to DSA_BRIEF section 1 and the guide)

**Imports.** One module per import line, at the top: `import pandas as pd`, then `import numpy as np` if needed, then
`import sqlite3` / `import io`. Never `import numpy as np, pandas as pd`: the app pre-imports only the first module named
on a line, and pandas imported late prints a long `DeprecationWarning` about pyarrow into the output (checked). Imports
count towards the 12-line limit, so use only what the snippet needs.

**Printing DataFrames (stable and narrow).** Do **not** call `pd.set_option` anywhere: the Python session is shared by
all items in the verifier and by all runs in the learner's browser tab, so a global option set in one item changes the
output of the next. Defaults in this runtime are `display.width` 80, `display.max_columns` 0 (fit to 80 columns, else
`...`), `display.max_rows` 60 (checked identical in Node and the browser). Stability therefore comes from small data:
- Print tables with `print(df.to_string(index=False))` (or `print(df.to_string())` when the index matters). It never
  wraps or hides columns. At most 6 rows and 4 short columns; every printed line 40 characters or fewer where possible,
  48 at most (the 64-character hard limit applies to code, but phones are narrow for output too).
- Short names: column names of 3 to 8 characters (`day`, `shop`, `amt`, `qty`), values short.
- Round before printing: `df.round(2)`, `round(float(x), 2)`. pandas pads a float column to the same number of decimals
  (`2.50`, `1.25`): paste the real output, never type it.
- Prefer one-line results for predict items: `s.tolist()`, `s.to_dict()`, `len(df)`, `df.shape`, a rounded number.
  Convert numpy scalars inside containers to Python values (`.tolist()`, `int(...)`, `float(...)`): numpy 1.26 prints
  `[0.5]`, a future numpy 2 would print `[np.float64(0.5)]`.
- A printed Series ends with `Name: ..., dtype: ...`. Show it once in lesson 1 so learners recognise it; after that
  prefer `.tolist()` / `.to_dict()`.
- If a local option is really needed, use `with pd.option_context("display.precision", 2):` (affects only the block).

**SQL inside Python.** Standard patterns (copy them exactly so lessons look alike):
```
import pandas as pd
import sqlite3
con = sqlite3.connect(":memory:")
df = pd.DataFrame({"day": ["06-01", "06-02"],
                   "amt": [5, 7]})
df.to_sql("sales", con, index=False)
q = "SELECT day, amt FROM sales ORDER BY day"
print(pd.read_sql(q, con).to_string(index=False))
```
For tables that need keys (upserts, SCD), use `con.execute("CREATE TABLE dim (id INTEGER PRIMARY KEY, ...)")` and
`con.executemany("INSERT INTO dim VALUES (?, ?)", rows)`. Longer queries: a triple-quoted string over several code lines
(one clause per line, keywords in capitals, as in the SQL course). Alternative printing for one-column or tuple results:
`for row in con.execute(q): print(*row, sep=" | ")`, which matches the SQL course's ` | ` format. Values always go in
with `?` parameters, never with f-strings (say why once: SQL injection; the Cybersecurity course covers it). Use
`with con:` to make a group of statements one transaction. Every query whose row order matters has `ORDER BY`.

**Determinism.** No `random`, no clocks: never `date.today()`, `datetime.now()`, `pd.Timestamp.now()`, `pd.Timestamp("today")`.
A run date is a fixed string: `run_date = "2026-06-08"`. Any sampling uses `random_state=0` / `np.random.default_rng(0)`.
Sort with a full tie-break (`sort_values(["amt", "id"])`) or `kind="stable"`; `value_counts()` ties are ordered by first
appearance in this version, so avoid ties in shown counts or sort the result. Never print a `set`.

**Warnings are errors.** The verifier fails any item whose output contains a library warning. Checked in this runtime,
these print a warning, so never use them: `resample("M")` (use `"ME"`), `"H"` / `"T"` (use `"h"` / `"min"`),
`groupby(...).apply(f)` without `include_groups=False` (prefer `agg` / `transform`), `applymap` (use `map`),
`fillna(method="ffill")` (use `ffill()`), grouping or `pivot_table` on a **categorical** column without `observed=True`
(this includes columns made by `pd.cut`), chained assignment `df[mask]["col"] = v`, `fillna` on an object column holding
numbers, setting a float into an int column with `.loc`, `pct_change()` on data with missing values (pass
`fill_method=None`). A spot item's buggy code may not print a warning either: choose bugs that raise a clear error or
print a wrong result.

**Error types** shown in `error:` fields (checked): `KeyError` (missing column), `ValueError` (merge on int against
text keys; `pivot` with duplicate pairs; `and` between two Series), `MergeError` (failed `validate=`),
`TypeError` (mean of a text column), `IntegrityError` (duplicate primary key in SQLite), `OperationalError` (SQL syntax
or a window function used in `WHERE`), `ModuleNotFoundError` (only in the honest explanation of sqlite3, never as an
item). Never quote an error message.

**Size and speed.** 3 to 8 rows for most items, up to 30 rows built with `pd.date_range` / `np.arange` for time series.
Every other order of an `order` item and every chip combination of a `fill` item is one Pyodide run: keep data-library
`order` items to 4 or 5 lines and `fill` items to 1 to 3 blanks with 3 to 5 chips.

## 3. Shared conventions (every writer uses exactly these, so lessons fit together)

- **Main story: Mossgrove Market**, an invented online grocery shop. Its tables, with fixed column names:
  - `orders`: `order_id` (int), `cust_id` (int), `day` (ISO text `"2026-06-01"`), `status` (`"placed"`, `"shipped"`,
    `"cancelled"`, `"returned"`), `amt` (float, two decimals).
  - `lines` (order lines): `order_id`, `line_no`, `prod_id`, `qty`, `price`.
  - `customers`: `cust_id`, `name`, `city`, `segment` (`"home"`, `"business"`), `updated` (ISO date).
  - `products`: `prod_id`, `name`, `category` (`"fruit"`, `"bakery"`, `"dairy"`, `"drinks"`, `"home"`).
  - `events` (app clicks): `event_id`, `user_id`, `ts` (`"2026-06-01 10:07"`), `event` (`"view"`, `"cart"`, `"buy"`).
  Use subsets of these columns; keep names identical when a column appears. Money has no currency sign in code.
- **Other invented workplaces** for pools, worked examples and variety (one per item, never mixed): Pellio Rides (scooter
  trips: `trip_id`, `rider_id`, `start`, `mins`, `zone`), Ampero Energy (meter readings: `meter_id`, `ts`, `kwh`),
  Quillby Books (online bookshop: `book_id`, `title`, `genre`, `sold`), Sunnook Hotels (bookings: `booking_id`,
  `guest_id`, `check_in`, `nights`, `room`), Orbelo Fitness (gym app: `member_id`, `visit_day`, `mins`, `class`),
  Tarnby Freight (deliveries: `ship_id`, `depot`, `kg`, `delivered`). If a name turns out to be a real company, change it
  everywhere and tell the lead.
- People: invented names from many cultures (Aino, Kofi, Linh, Mateo, Priya, Yusuf, Elena, Tomas, Amara, Ken). Cities:
  town names from many countries used only as labels (Oulu, Porto, Accra, Lima, Osaka, Pune, Tartu), no facts about them.
- Dates are in June 2026; the **run date** is `"2026-06-08"` unless a lesson needs another fixed date. Full ISO dates
  (`"2026-06-01"`) by default; short `"06-01"` labels only in SQL snippets where nothing but the sort order matters and
  the line would otherwise be too long. A daily
  partition key is called `ds` (Airflow's name for "the day being processed"); partition paths look like
  `"orders/ds=2026-06-01"`.
- Variable names: `df` for the main DataFrame, `orders`, `customers`, `lines` for named tables, `con` for a SQLite
  connection, `q` for a query string, `store` for a dict that stands in for a warehouse table or a folder of files,
  `log` for a run log list, `stats` for count dicts (as in dataeng).
- Each lesson's first teach card says, once, what is real and what is modelled ("This runs real pandas and SQLite. Airflow
  itself cannot run here, so you build its core idea in a few lines.").
- Workplace voice: you are a data engineer at Mossgrove; a colleague (an analyst, a product manager) asks for something;
  you deliver correct data. Friendly, inclusive, no blame culture: incidents are learning moments, never someone's fault.

## 4. Item guidance

- Every lesson: 9 to 12 steps in learning order starting with a `teach` card (2 to 4 teach cards), at least 5 practice
  items including at least one `predict`, one `fill`, one `order` or `spot`, and one final `write`; two hints on every
  `fill`, `order` and `write`; `explain` on every practice item; a `worked` example of a DIFFERENT problem of the same kind
  as the lesson's write task (another workplace from section 3); a `pool` of 10 unaided check items (mcq, predict, fill,
  spot; new stories and values; at least 4 are fills or typed predicts; the five most representative first).
- Typed predicts (no `options`) only when the answer is one short line (`[3, 5]`, `(4, 2)`, `12.5`, `True`). A predict
  whose answer is a printed table must have `options`, and the wrong options must differ in values, not in spacing.
- Professional depth means the misconceptions are professional ones. Wrong mcq options to use: "a left join never adds
  rows", "`count()` and `size()` give the same number", "running the load twice is harmless because the data is the
  same", "the average of daily conversion rates is the weekly conversion rate", "an `int` id column is safe for codes like
  `007`", "the pipeline should process data up to `now()`", "a retry fixes bad data", "exactly-once means the message is
  delivered once over the network", "Parquet is faster because it is compressed", "a missing day in `resample().sum()`
  shows as missing". Each with a `why` that does not name the right answer.
- `write` tasks: the `starter` holds imports and data (the learner types 1 to 6 lines). Prefer `expectOutput`.
  `mustUse` the lesson's tool (`{ re: '\\.merge\\(|pd\\.merge\\(', msg: 'Join with merge.' }`, `{ re: 'OVER\\s*\\(',
  msg: 'Use a window function.' }`); in vectorising lessons `mustNotUse` loops (`{ re: '\\bfor\\b|iterrows|\\.apply\\(',
  msg: 'Work on whole columns instead of looping.' }`). Stress-test with two valid alternatives (for example `merge`
  vs `join`, `agg` with named aggregation vs `sum()`) and one cheat that prints the answer.
- "Real tools" cards (`norun: true`, title starting with "Real tools:"): name the tools, show at most 8 lines of their
  typical code or config **with no output**, and say in one sentence what the runnable model in the lesson stands for.
  Only write tool facts you are sure of (see section 7).

## 5. Syllabus (ids are fixed; saved progress depends on them)

Each lesson teaches one concept and may only use what earlier lessons of this course (and the courses in section 0)
taught. "Build" and capstone lessons introduce nothing new. In each table, **scope** lists what is taught and run; the
**Key items** line names the items that must exist (writers add the rest).

### Unit 1, DataFrames at work: `u1-dataframes-at-work.js` (`dp-u1`)
Blurb idea: pandas the way working teams use it: select, filter, align, vectorise, and choose types.

| id | title | concept | scope |
|---|---|---|---|
| `dp-dataframes` | DataFrames: tables in pandas | the DataFrame and Series | what the course is and what runs (first load about 15 s; real tools in cards); `pd.read_csv(io.StringIO(text))`; `shape`, `dtypes`, `df["col"]` (a Series) vs `df[["a", "b"]]` (a DataFrame); boolean filters; combine conditions with `&`, `\|`, `~` and parentheses (not `and`); `.loc[mask, cols]`; `sort_values` with a tie-break; the printing conventions of section 2 |
| `dp-index-alignment` | The index and label alignment | the index | `set_index`, `reset_index`, `.loc` (labels) vs `.iloc` (positions), and why they differ after sorting; arithmetic between Series **aligns on labels** (missing label gives `NaN`), `add(other, fill_value=0)`; assign with `.loc[mask, "col"] = value`; take `.copy()` when a filtered frame becomes a new table (explain chained assignment in words only: it prints a warning) |
| `dp-vectorise` | Vectorise instead of looping | whole-column operations | column arithmetic, `np.where`, `Series.map(dict)` (unmapped keys become `NaN`), `.str.strip().str.lower()`, `.dt.day_name()`, `.clip`; `apply(axis=1)` calls a Python function once per row: count the calls with a counter (never time anything) and compare with one vectorised expression |
| `dp-dtypes-memory` | Types, missing values and memory | choosing dtypes | dtypes after `read_csv`; an int column with a gap becomes `float64`; nullable `"Int64"`, `"string"`, `"category"`; `pd.to_numeric(errors="coerce")` and counting failures with `isna().sum()`; `pd.to_datetime(format="%Y-%m-%d")`; `read_csv(dtype={"code": str})` keeps leading zeros; `NaN == NaN` is `False`, use `isna()`; `memory_usage(deep=True)` object vs category compared as a ratio (byte counts depend on the platform: never state a per-value byte size) |

Key items:
- `dp-dataframes`: predict `df.shape` typed (`(4, 3)`); spot `df[(df.amt > 5) and (df.city == "Oulu")]` raising
  `ValueError`, fix with `&`; fill `.loc[___, ["order_id", "amt"]]`; write: orders over 20 in Porto, print the
  `order_id` list.
- `dp-index-alignment`: predict `(s1 + s2).tolist()` with one shared label (`[nan, 12.0, nan]` style); mcq `loc` vs
  `iloc` after `sort_values`; fill `fill_value=___`; write: targets vs actual sales per shop (two Series with different
  shops), print the difference dict with `fill_value=0`.
- `dp-vectorise`: predict `np.where(...).tolist()`; spot `map` leaving `NaN` for an unknown category (fix adds
  `.fillna("other")`); order 4 lines building two derived columns; write: `net = price * qty * (1 - disc)` and a
  `band` column with `np.where`, `mustNotUse` loops.
- `dp-dtypes-memory`: predict `pd.Series([1, None]).dtype` typed (`float64`); mcq why `category` saves memory (few
  distinct values stored once); spot leading zeros lost (`"007"` read as `7`), fix with `dtype={"code": str}`;
  fill `errors="___"`; write: clean a CSV column with bad numbers, print the failure count and the rounded mean.

### Unit 2, Joining and reshaping: `u2-joining-and-reshaping.js` (`dp-u2`)
Blurb idea: joins that do not surprise you, group-bys that answer the question, and time series.

| id | title | concept | scope |
|---|---|---|---|
| `dp-merge` | Joins in pandas and their traps | merge | `pd.merge` / `df.merge` with `how="inner"`, `"left"`, `"outer"`; `on`, `left_on` / `right_on`; `indicator=True` and counting `_merge`; **fan-out**: a non-unique key on the right multiplies rows, so totals grow; `validate="m:1"` stops it (`MergeError`); key dtype mismatch (`ValueError`); suffixes `_x` / `_y`; a left join turns an int column without a match into `float64`; check row counts before and after every join |
| `dp-groupby` | Group, aggregate, transform | group-by at work | named aggregation `agg(total=("amt", "sum"), n=("order_id", "count"))`; `as_index=False`; several keys; `size()` counts rows, `count()` counts non-missing values; `nunique`; rows with a missing key are dropped unless `dropna=False`; `transform("sum")` puts a group total on every row (share of total) |
| `dp-reshape` | Pivot, melt and tidy data | long and wide tables | tidy (long) data: one row per observation; `pivot_table(index, columns, values, aggfunc="sum", fill_value=0)`; `pivot` raises `ValueError` on duplicate pairs; `melt(id_vars, var_name, value_name)`; `pd.crosstab` for counts; when a report wants wide and a pipeline wants long |
| `dp-time-series` | Time series: resample, roll, shift | time-indexed data | `pd.to_datetime`, `set_index("day")`; `resample("D").sum()` turns a missing day into **0** while `asfreq("D")` gives `NaN`: decide which is true for the business; `"W"` weeks end on Sunday; `"ME"` for month end; `rolling(3)` (first values `NaN`, `min_periods`), `rolling("7D")`; `shift(1)` for day-over-day change; `merge_asof` for "the price that was valid at that time" (sorted keys) |

Key items:
- `dp-merge`: predict the row count after joining 3 orders to a price table with one duplicated product (typed);
  mcq "the revenue doubled after the join, why?"; spot a join that needs `validate="m:1"` (buggy code prints a too-large
  total; fix adds the de-duplication or the right key); fill `how="___"`, `indicator=___`; write: left join orders to
  customers and print how many orders have no customer (`_merge == "left_only"`).
- `dp-groupby`: predict `size()` vs `count()` on a column with a missing value (options); spot a missing `dropna=False`
  that hides orders without a city; fill a named aggregation; write: revenue per city and each order's share of its
  city total (rounded `tolist()`).
- `dp-reshape`: predict a 2 by 2 `pivot_table` (options); spot `pivot` with duplicates (`ValueError`), fix with
  `pivot_table(..., aggfunc="sum")`; order the lines of a `melt` then `groupby`; write: melt a wide month table and
  print the total per month.
- `dp-time-series`: predict `resample("D").sum().tolist()` with a gap (typed, shows the 0); mcq 0 vs `NaN` for a meter
  that sent no reading; fill `rolling(___)`; write: daily orders to a 3-day rolling mean, rounded `tolist()`.

### Unit 3, SQL for analytics engineering: `u3-sql-for-analytics.js` (`dp-u3`)
Blurb idea: the SQL that analytics engineers write every day, run on SQLite from Python.

| id | title | concept | scope |
|---|---|---|---|
| `dp-sql-layers` | SQL from Python, in layers | models as layers of SELECTs | the section 2 SQLite pattern (`to_sql`, `pd.read_sql`), `?` parameters (never f-strings: SQL injection); SQLite specifics that bite (`7 / 2` is `3`, dates are ISO text); **layers**: staging (rename, cast, filter bad rows), intermediate, mart, written as a chain of CTEs; each layer is one SELECT you can test; Real tools: dbt models are SELECT files in layers, warehouses (Snowflake, BigQuery, Redshift, Databricks, DuckDB, PostgreSQL) |
| `dp-window-functions` | Window functions at work | windows with partitions | recap ROW_NUMBER / running totals in one sentence; `PARTITION BY` with `LAG` / `LEAD` (change since the customer's previous order); **latest row per key** with `ROW_NUMBER() OVER (PARTITION BY id ORDER BY updated DESC)` filtered in an outer query (SQLite has no `QUALIFY`; a window in `WHERE` is an `OperationalError`); frames `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW`; the default frame with `ORDER BY` includes ties (same `day` rows get the same running total: checked) |
| `dp-incremental-sql` | Incremental models and upserts | loading only what changed, safely | a target with `PRIMARY KEY`; select source rows with `updated >= (SELECT MAX(updated) FROM target)` and a **lookback** for late updates; `INSERT ... ON CONFLICT(id) DO UPDATE SET amt = excluded.amt` (SQLite's upsert; warehouses use `MERGE`); run the load twice and compare counts (idempotent); delete-then-insert of one day inside `with con:`; plain `INSERT` of an existing key raises `IntegrityError` |
| `dp-sql-tests` | Data tests in SQL | tests as queries | a test is a query that returns the failing rows (0 rows = pass): unique (`GROUP BY ... HAVING COUNT(*) > 1`), not null, accepted values (`NOT IN`), relationships (`LEFT JOIN ... WHERE parent.id IS NULL`), freshness (`MAX(day) < ?` with the run date), source vs target row counts; a Python dict of name to query and a loop printing `PASS` / `FAIL (n)`; Real tools: dbt tests and dbt-expectations |

Key items:
- `dp-sql-layers`: predict `SELECT 7 / 2, 7 / 2.0` printed with `sep=" | "` (typed `3 | 3.5`); spot an f-string inserting a value (wrong
  output when the name contains a quote: choose a case that runs but returns the wrong rows, not an error message), fix
  with `?`; order the CTE layers; write: a staging CTE that casts and filters, then a mart query with totals per day.
- `dp-window-functions`: predict a running total with tied days (options, the tie trap); spot `WHERE ROW_NUMBER() ...`
  (`OperationalError`), fix by moving it into a CTE; fill `PARTITION BY ___`, `LAG(___)`; write: the latest status per
  order from a change log.
- `dp-incremental-sql`: predict row counts after an append run twice vs an upsert run twice; spot a missing
  `ON CONFLICT` (`IntegrityError`); fill `excluded.___`; write: upsert a batch with one new and one changed order, print
  the table.
- `dp-sql-tests`: predict how many rows a relationships test returns; mcq "a test that returns zero rows means...";
  fill `HAVING COUNT(*) ___ 1`; write: add an accepted-values test for `status` and print its result.

### Unit 4, Data modelling: `u4-data-modelling.js` (`dp-u4`)
Blurb idea: model data so that every number in a report is counted once and means one thing.

| id | title | concept | scope |
|---|---|---|---|
| `dp-grain` | Grain, facts and dimensions | the grain of a table | the **grain** sentence ("one row per order line"); facts (measures and keys) vs dimensions (descriptions); mixing grains double counts: an order-level delivery fee repeated on every line makes `SUM` too big; fix by aggregating at the right grain (drop duplicates to order grain, or allocate) |
| `dp-star-schema` | Star schemas | facts joined to dimensions | `fact_sales` with `dim_product`, `dim_customer` and a **date dimension** built with `pd.date_range` (`day`, `weekday`, `month`, `is_weekend`) and loaded with `to_sql`; surrogate keys vs natural keys; an **unknown member** (key `-1`) so an inner join does not silently drop facts; queries that join the fact to dimensions and group |
| `dp-scd` | Slowly changing dimensions | keeping history of attributes | type 1 (overwrite: history lost) vs type 2 (new row with `valid_from`, `valid_to`, `is_current`; open end `"9999-12-31"`); apply a change in one transaction (close the current row with `UPDATE`, `INSERT` the new one); **point-in-time join**: `f.day >= d.valid_from AND f.day < d.valid_to` (half-open interval, no double match on the change day) |
| `dp-metrics` | Metrics that add up | additive and non-additive measures | additive (revenue), semi-additive (stock level, account balance: sum across products, never across days; take the last value), non-additive (ratios and distinct counts): weekly conversion is `SUM(buys) / SUM(visits)`, not the average of daily rates; distinct customers per week is not the sum of daily distinct counts; define each metric once (a dict of name to SQL expression: the idea of a semantic layer; Real tools: dbt metrics / semantic layers, named without version claims) |

Key items:
- `dp-grain`: predict the inflated fee total (typed number); mcq "what is the grain of this table?"; spot `SUM(fee)` over
  lines, fix with a subquery at order grain; write: correct fee total and line revenue in one report.
- `dp-star-schema`: predict the number of facts kept by an inner join when one product is unknown; spot a fact with a
  missing product dropped (fix: map to `-1`); fill the join keys; write: revenue by category and weekday from the star.
- `dp-scd`: predict which city an old order gets after a type 1 update vs a type 2 history (options); order the steps
  of an SCD2 change (close, insert) with `strict: true`; fill the half-open condition; write: apply one change to a
  customer and print the current rows.
- `dp-metrics`: predict average of ratios vs ratio of sums (typed, rounded); mcq semi-additive stock; fill
  `SUM(___) * 1.0 / SUM(___)`; write: weekly conversion done right from daily rows.

### Unit 5, Data quality and contracts: `u5-quality-and-contracts.js` (`dp-u5`)
Blurb idea: catch bad data before anyone sees it, and agree on what good data is.

| id | title | concept | scope |
|---|---|---|---|
| `dp-expectations` | Expectations on a DataFrame | declarative checks | an expectation is a small function returning `(name, ok, n_bad)`: column exists, not null, unique, between, in a set, matches a pattern (`str.fullmatch`); severity `"error"` (stop) vs `"warn"` (report); run a list of checks and print a report table; Real tools: Great Expectations, Soda, pandera, dbt tests |
| `dp-contracts` | Data contracts | an agreement between producer and consumer | a contract dict: version, owner, columns with type (`"int"`, `"float"`, `"str"`, `"date"`), `nullable`, allowed values; validate a batch: missing and extra columns, wrong dtypes (`pd.api.types.is_integer_dtype` and friends), nulls, allowed values; row masks to split good rows from **quarantine**; who fixes what (the producer owns the contract; changes go through review) |
| `dp-schema-evolution` | When the schema changes | safe and breaking changes | additive (new nullable column: safe), rename (breaks readers: keep both names for a while, map old to new), type change (int ids to text codes), removed column (breaking); `pd.concat` of an old and a new batch gives `NaN` in the new column; `reindex(columns=...)` to a target schema with defaults; versioned readers (`v1` / `v2` functions); backward vs forward compatible in plain words |
| `dp-anomaly-checks` | Volume, freshness and drift checks | checks on the whole dataset | row count vs the median of the previous 7 days (`rolling(7).median().shift(1)`), share of nulls compared with last week, share of each category, freshness in days against the run date; thresholds, warn vs page, avoiding alert fatigue (recap dataeng's simple half-drop rule in one sentence and improve it) |

Key items:
- `dp-expectations`: predict the report for a frame with one duplicate id (options); spot a uniqueness check that uses
  `nunique() == len(df)` on a column with a missing value (wrong result: `nunique` skips `NaN`); fill `str.fullmatch(___)`;
  write: add a `between` expectation and print the report.
- `dp-contracts`: predict which columns are missing / extra (typed list, sorted); mcq who owns a contract change;
  fill the mask `df[___]` for quarantine; write: validate a batch, print good and quarantined counts.
- `dp-schema-evolution`: predict the columns after `concat` (typed list); spot a reader that breaks after a rename
  (`KeyError`), fix with a rename map; order the harmonise steps; write: harmonise a `v1` and a `v2` batch into one table.
- `dp-anomaly-checks`: predict which day is flagged (typed); mcq why a median baseline beats yesterday's count; fill
  `.shift(___)`; write: flag days below half of the trailing 7-day median.

### Unit 6, Orchestration and reliability: `u6-orchestration.js` (`dp-u6`)
Blurb idea: pipelines that run on schedule, can be rerun safely, and tell you when they are late.

| id | title | concept | scope |
|---|---|---|---|
| `dp-scheduling` | Schedules and data intervals | runs that process an interval | a scheduled run processes a **data interval**; the daily run that starts just after midnight on 06-02 processes `ds = "2026-06-01"`; tasks are functions of `ds`, never of "now"; paths and queries built from `ds`; a DAG as a dict of task to upstream tasks (recap dataeng's run order in one sentence); Real tools: Airflow (logical date, data interval, `@daily`), Dagster partitions, Prefect (names and concepts only) |
| `dp-idempotent-tasks` | Idempotent tasks | overwrite, do not append | partition overwrite (`store[ds] = result`), delete-then-insert of one day in a transaction, write to a temporary key then swap (atomic publish), deterministic output (sorted, no clock), side effects such as notifications sent only once (a sent-flag); compare append vs overwrite after a rerun |
| `dp-backfills` | Backfills and reruns | running past intervals | `pd.date_range(start, end, freq="D")` to `ds` strings, run oldest first, skip or wait when an upstream partition is missing (the idea of a **sensor**), backfill only the partitions a logic change affects, count partitions rewritten (cost), downstream tasks must rerun too |
| `dp-slas` | Retries, SLAs and on-call | reliable operations | retry only **transient** errors (`ConnectionError`, `TimeoutError`) and fail fast on data errors (`ValueError`): retrying bad data does not fix it; exponential backoff with a cap, delays printed never slept; an **SLA** ("orders mart ready by 06:00") checked from a run log DataFrame of finish times in minutes after midnight; warn vs page; a short runbook as text |

Key items:
- `dp-scheduling`: predict the `ds` for a run that starts at 00:10 on 06-02 (typed); mcq why a task must not use
  "now"; spot a task filtering by the run date instead of `ds` (wrong day's rows), fix; write: a task function
  `orders_for(ds, df)` printing the day's total for two `ds` values.
- `dp-idempotent-tasks`: predict row counts after two runs, append vs overwrite (options); spot an append; fill the
  delete-then-insert parameters; write: an idempotent daily load run twice, print the table size each time.
- `dp-backfills`: predict the list of `ds` strings from a range (typed); order the backfill loop lines; fill
  `freq="___"`; write: a backfill that prints `ran` or `waiting` per day based on which upstream partitions exist.
- `dp-slas`: predict which errors are retried (typed list); spot a retry on `ValueError` (plain Python, may use a
  trace step); fill the capped backoff `min(cap, base * 2 ** ___)`; write: mark each run `on time` / `late` from a log
  frame and print the late days.

### Unit 7, Streaming, storage and cost: `u7-streaming-and-storage.js` (`dp-u7`)
Blurb idea: events in motion, delivery guarantees, and how files and partitions decide speed and cost.

| id | title | concept | scope |
|---|---|---|---|
| `dp-stream-windows` | Event time, windows and late data | windowed aggregation | **event time** vs processing time; tumbling windows with `dt.floor("10min")` and `groupby`; a **watermark** = largest event time seen minus the allowed lateness; events older than the watermark are late: dropped or sent to a side list; the result changes when lateness is allowed (show both); Real tools: Kafka, Flink, Spark Structured Streaming, Beam (concepts only) |
| `dp-delivery` | At-least-once and exactly-once | delivery guarantees | a topic as a list with offsets; a consumer that commits its offset after processing; a crash between processing and commit means the batch is read again (**at-least-once**) and duplicates appear; an idempotent sink keyed by `event_id` gives **effectively-once** results; "exactly-once" in real systems means the end result counts each event once (transactions, checkpoints), not that the network delivers once; at-most-once loses data (commit first); can be plain Python or pandas |
| `dp-files-and-cost` | Files, partitions and cost | storage layout | row layout (list of rows) vs **columnar** layout (dict of column lists): count values read for a query that uses 2 of 6 columns; repeated values compress well (count runs as a stand-in); hive-style paths `year=2026/month=06/day=01` and **partition pruning** (count files read for a date filter); the small-files problem (many tiny files, much overhead); cost of a warehouse query modelled as values scanned; Real tools: Parquet, ORC, Avro, Arrow, Iceberg and Delta tables, clustering / sort keys (no speed or price numbers) |

Key items:
- `dp-stream-windows`: predict the counts per 10-minute window (typed list); mcq event vs processing time; spot
  grouping by arrival time instead of event time; fill the watermark expression; write: counts per window with late
  events removed, plus the number dropped.
- `dp-delivery`: predict the total after a replayed batch without and with dedup (options); mcq what exactly-once
  promises; order the consume-process-commit lines (`strict: true`); fill the dedup key; write: an idempotent sink that
  ignores replayed `event_id`s and prints the final sum.
- `dp-files-and-cost`: predict values read row vs column layout (typed); mcq "Parquet is fast because..." (the right
  answer is reading only needed columns and skipping by statistics, not only compression); fill the partition path
  f-string; write: count files read with and without pruning for a 2-day query.

### Unit 8, Capstone: one pipeline, three slices: `u8-capstone.js` (`dp-u8`)
Three build lessons; they introduce nothing new; each slice runs on its own within the 12-line limit (re-create the small
data in each snippet). All three use Mossgrove Market.

| id | title | concept | scope |
|---|---|---|---|
| `dp-capstone-1` | Capstone 1: raw orders to staging | types, contract, dedup, quarantine | read a CSV string with `dtype=`, parse dates, contract check, quarantine bad rows, keep the latest version of each order (`sort_values` + `drop_duplicates(keep="last")` or a window), print counts read / kept / quarantined |
| `dp-capstone-2` | Capstone 2: a star schema, loaded incrementally | upsert, SCD2, point-in-time | SQLite dims and fact, upsert a new batch of orders, apply a type 2 change to one customer's city, revenue by city with the point-in-time join, run the load twice to prove idempotency |
| `dp-capstone-3` | Capstone 3: a daily mart you can trust | windows, tests, backfill | daily revenue mart with a 7-day rolling average, SQL tests (unique, not null, relationships), an idempotent backfill of 3 days, a final status table; end with an encouraging teach card: what next (the Machine Learning Engineering course here; try the real tools named in this course on a public open dataset; read the dbt and Airflow docs), with no claims about jobs or pay |

## 6. Two writers: split and consistency

- **Writer A: units 1 to 4** (pandas and SQL foundations, modelling). **Writer B: units 5 to 8** (quality,
  orchestration, streaming and storage, capstone). B may use everything A teaches; A must not use anything from B.
- Terms each writer introduces in **bold** (the other writer does not bold them again, may recap in one clause):
  A: DataFrame, Series, index, vectorised, dtype, nullable, fan-out, named aggregation, tidy data, resample, rolling
  window, layer (staging / mart), window function, frame, lookback, upsert, data test, grain, fact, dimension, star
  schema, surrogate key, unknown member, slowly changing dimension, point-in-time join, additive / semi-additive /
  non-additive. B: expectation, severity, data contract, quarantine (recap: dataeng bolded it first), schema evolution,
  breaking change, baseline, freshness, data interval, `ds`, idempotent (recap), atomic publish, backfill, sensor,
  transient error, SLA, runbook, event time, watermark, late data, at-least-once, effectively-once, columnar, partition
  pruning, small files.
- Keep identical: the section 2 patterns (imports, SQLite setup, printing), the Mossgrove column names, the run date,
  `ds` naming, the Real tools card format, the error types list. When B's capstone needs a pattern from A (for example
  the SCD2 point-in-time condition), copy A's exact form; agree on it before writing by reading A's finished unit 4.
- Order of work: A writes unit 1 first and shares it (it fixes the printing style); B starts with unit 6 (least
  dependent), then 5, 7, and 8 last after A's units 3 and 4 are done.
- Each writer runs only their own units: `node tools/verify-content.mjs --unit dp-uN` (add `--emit` to see real
  output). For a quick try: `node tools/pyodiderun.mjs -c "..."` or a file in the system temp folder.

## 7. Accuracy checklist (field-specific; check every claim against it)

pandas 2.2.0 in this runtime (all checked):
1. Copy-on-Write is **off** by default in 2.2 (`mode.copy_on_write` is `False`). Teach the behaviour of this runtime;
   you may add one sentence: "pandas 3 changes some of this (copy-on-write and a text dtype become the default)", no
   dates or details.
2. Text columns are `object` dtype by default (not `string`); `convert_dtypes()` gives `Int64` and `string`.
3. `groupby` sorts keys by default and drops missing keys unless `dropna=False`. `count()` skips missing values,
   `size()` does not. `sum()` of only missing values is `0.0`; `mean()` of only missing values is `NaN`.
4. `resample("D").sum()` fills empty periods with 0; `asfreq` gives `NaN`. `"W"` is week ending Sunday. Use `"ME"`,
   `"h"`, `"min"` (old aliases warn).
5. `merge` on int vs text keys raises `ValueError`; `validate` raises `MergeError`; outer and left joins can change int
   columns to float.
6. pandas / numpy rounding is not Python's `round`: `pd.Series([2.675]).round(2)` gives `2.68` while `round(2.675, 2)`
   gives `2.67` (binary floats). Avoid values that end in 5 at the rounding digit.
7. `memory_usage(deep=True)` numbers come from a 32-bit WebAssembly build: compare ratios only.
8. `pd.to_datetime` on mixed formats raises `ValueError`: always pass `format=`.
9. `df.mean()` on a frame with text columns raises `TypeError` (2.x); use `numeric_only=True` or select columns.
10. `value_counts()` sorts by count, ties in first-appearance order (checked here, not a documented guarantee).

SQL / SQLite 3.39:
11. No `MERGE`, no `QUALIFY`. `ON CONFLICT` needs a `PRIMARY KEY` or `UNIQUE` constraint on the conflict columns.
12. Integer division truncates (`7 / 2` is `3`). Multiply by `1.0` for ratios.
13. With `ORDER BY` and no frame, a window aggregate uses `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`: tied rows
    share the value. Use `ROWS` when each row should count alone.
14. `NULL` is not equal to anything; `NOT IN` with a `NULL` in the list returns no rows: test values lists without NULLs.
15. Window functions cannot appear in `WHERE` (`OperationalError`): filter in an outer query or CTE.

Concepts (common misconceptions to avoid stating):
16. Airflow: a run for a daily interval starts **after** the interval ends; the "logical date" is the start of the
    interval. Do not mention deprecated names (`execution_date`) or version numbers.
17. Exactly-once: describe it as "each event affects the result once", achieved with idempotent or transactional sinks;
    never as "the network delivers each message once".
18. Parquet: columnar, compressed, with column statistics that let readers skip data. Not "a database"; not "always
    faster" (small or row-by-row workloads may not benefit). No benchmark or cost numbers.
19. Partitioning helps only queries that filter on the partition column; too many partitions makes many small files.
20. SCD type 2 intervals: use half-open `[valid_from, valid_to)` consistently.
21. Data contracts are an agreement plus automated checks; no single standard is universal. Do not claim a tool
    "enforces" contracts by itself.
22. Real tool names only (Airflow, Dagster, Prefect, dbt, Spark, Kafka, Flink, Beam, Snowflake, BigQuery, Redshift,
    Databricks, DuckDB, PostgreSQL, Parquet, ORC, Avro, Arrow, Iceberg, Delta Lake, Great Expectations, Soda, pandera).
    No versions, prices, market share or "industry standard" claims.

## 8. Quality checklist before you report

1. `node tools/verify-content.mjs --unit dp-uN` ends with **0 errors and 0 warnings** for each of your units (no
   library warnings in any output).
2. Every printed value comes from a real run (paste from `--emit` or `tools/pyodiderun.mjs`); every printed line is 48
   characters or fewer; no `pd.set_option`; imports one per line; sqlite3 always with pandas.
3. Every answer is unambiguous; every explanation says WHY; hints stop short of the answer; wrong-option `why` text
   addresses a real misconception without naming the right answer; pools use new stories and values.
4. No idea is used before the syllabus teaches it. Style: no contractions, no em dashes, children-safe, no job or pay
   claims, no output invented for tools that were not run.
5. Do not edit files outside your units. Do not change ids. Do not run git commands. Do not run the whole-repo verifier.

## 9. Course metadata (proposal for `content/index.js`, created by the lead before writing starts)

```js
{
  id: 'datapro',
  title: 'Data Engineering in Practice',
  lang: 'python',
  glyph: 'DE+',
  accent: 'datapro',
  tagline: 'pandas, warehouse SQL, data models, tests and pipelines you can trust.',
  load: () => import('./datapro/index.js'),
}
```
Accent: the same amber family as `dataeng` (Foundations) but deeper, so the field reads as one family:
`--lang-datapro: #ff8f1f`; day `--accent-text: #8a4300`; night `--accent-text: #ffc078`; `--accent-ink: #0b0e1a`.
Course `about` text (for `content/datapro/index.js`): "Data engineering as teams do it at work: pandas that is correct
and fast, warehouse SQL with window functions and upserts, data models that count everything once, tests and contracts,
pipelines that can be rerun and backfilled, and the ideas behind streaming, file formats and cost. Real pandas and
SQLite run in the practice window. Best after Python, SQL and Data Engineering & AI."
