# Machine Learning Engineering course: shared brief

Read `docs/CONTENT_GUIDE.md` first (all of it: step kinds, text rules, hints, worked example, pool, and the Python notes in
section 7). Then read `docs/DSA_BRIEF.md` section 1 and `docs/DATAENG_BRIEF.md` (units 6 and 7 there are what the learner
already knows about features, splits, metrics, drift, chunks and retrieval). Read `docs/VERIFY_TOOLS.md` if it exists
(how data-library code is checked). **Read `docs/DATAPRO_BRIEF.md` sections 1 and 2 as well: the runtime facts and the
code rules there (imports one per line, no `pd.set_option`, printing, determinism, warnings, sizes) apply here word for
word.** Reference lessons for tone: `content/ai/u4-learning-from-mistakes.js` and `content/dataeng/u6-data-for-machine-learning.js`.

This course is `mleng` (`content/mleng/`, lesson ids start with `ml-`), title **Machine Learning Engineering**, language
Python (`lang: 'python'` is set by the course; items do not repeat it). It is a **Professional** course in the
**Data & AI** field (Beginner: Python, SQL; Foundations: DSA, AI Foundations, Data Engineering & AI; Professional: Data
Engineering in Practice and this course).

## 0. Why this syllabus (for writers, not shown to learners)

Teams hiring junior to mid ML engineers expect far more engineering than model theory. They ask for: (1) **numpy and
pandas fluency** (vectorised code, shapes, broadcasting); (2) **scikit-learn pipelines** that bundle preprocessing with
the model, so training and serving cannot drift apart; (3) **honest evaluation**: the right split, cross-validation,
no leakage, metrics that fit rare classes and real costs, calibrated probabilities; (4) **model selection and tuning**
without fooling yourself, and explaining which features matter; (5) **error analysis and fairness** by slices, written up
in a model card; (6) **reproducibility, serving and monitoring**: seeds and versions, saving the whole pipeline, an input
contract, drift checks, retraining with a release gate; (7) increasingly, **LLM application engineering**: retrieval,
chunking, evaluation sets, prompt versioning and guardrails. The course spends almost no time on algorithms' maths
(AI Foundations did the intuition) and most of it on these seven skills, with real numpy, pandas, scikit-learn and scipy.

What the learner already has (recap in one sentence at most, never re-teach): Python; from AI Foundations: examples,
features and labels, thresholds, distance and k nearest neighbours, error, a line model learned by small steps, train and
test, neurons and layers, tokens, next-word guessing, bias; from Data Engineering & AI: features by hand (one-hot,
min-max), a fixed train / test split, leakage in words, TP / FP / FN, accuracy, precision, recall, drift by averages and
shares, text chunks, toy embeddings, cosine similarity, top-k retrieval, a RAG prompt, masking personal data.
Data Engineering in Practice is helpful but not required: explain any pandas feature beyond `DataFrame`, column
selection, boolean filters, `groupby` and `merge` when it first appears.

Learners: adults who know Python well. Plain kind English for second-language readers, no contractions, no em dashes,
children-safe. Be modest and honest about AI: models find patterns in data, they can be wrong, numbers come from small
synthetic data, and LLM parts of the course use small stand-ins that are clearly labelled. No claims about jobs, pay or a
company's products.

## 1. What runs (checked facts, December 2026)

Everything in `DATAPRO_BRIEF.md` section 1 holds. In addition, checked in this runtime (scikit-learn 1.4.2, numpy 1.26.4,
pandas 2.2.0, scipy 1.12.0):
- Available and warning-free: `LogisticRegression`, `LinearRegression`, `Ridge`, `DecisionTreeClassifier`,
  `RandomForestClassifier`, `HistGradientBoostingClassifier`, `DummyClassifier` / `DummyRegressor`, `KMeans`
  (`n_init` default is `"auto"` in 1.4, no warning), `Pipeline` / `make_pipeline`, `ColumnTransformer` /
  `make_column_transformer`, `OneHotEncoder(sparse_output=False, handle_unknown="ignore")`, `OrdinalEncoder`,
  `StandardScaler`, `MinMaxScaler`, `SimpleImputer`, `FunctionTransformer`, `SelectKBest`, `train_test_split`, `KFold`,
  `StratifiedKFold`, `GroupKFold`, `TimeSeriesSplit`, `cross_val_score`, `cross_validate`, `validation_curve`,
  `GridSearchCV`, `RandomizedSearchCV` (with `scipy.stats.loguniform`), `permutation_importance`, `calibration_curve`,
  `CalibratedClassifierCV`, the metrics in `sklearn.metrics` including `root_mean_squared_error` (new in 1.4),
  `average_precision_score`, `brier_score_loss`, `TfidfVectorizer`, `CountVectorizer`, `cosine_similarity`,
  `scipy.stats.ks_2samp`, `pickle` and `joblib` round trips to `io.BytesIO`, `make_classification`.
- **Not available in 1.4** (do not mention as runnable): `TunedThresholdClassifierCV`, `FixedThresholdClassifier`
  (both 1.5). Threshold tuning is done by hand with `predict_proba`.
- **Print a warning** (so never use): `OneHotEncoder(sparse=False)` (removed in 1.4: `TypeError`; use
  `sparse_output=False`), `mean_squared_error(..., squared=False)` (use `root_mean_squared_error`), precision / recall /
  F1 / `classification_report` when a class is never predicted (always pass `zero_division=0`), `KBinsDiscretizer`
  with the default quantile strategy (prefer `pd.cut` inside a `FunctionTransformer`), `LogisticRegression` on unscaled
  wide data that does not converge (scale first or set `max_iter=1000`; check the output).
- Never call `sklearn.set_config(...)` (global, shared by all items). Use `.set_output(transform="pandas")` on one
  estimator when a DataFrame output helps. Leave `n_jobs` unset (Pyodide has no real parallelism).
- Every estimator, splitter and search with randomness gets `random_state=0` (or another fixed int); data generators too
  (`make_classification(..., random_state=0)`, `np.random.default_rng(0)`). Never `np.random.seed` plus global
  `np.random.*` calls in new code (shared state between items); use a `Generator`.
- **No LLM, embedding model or vector database runs here.** LLM lessons use: `TfidfVectorizer` vectors as honest
  stand-ins for embeddings (they match words, not meaning, and the lesson says so), and a clearly named stand-in function
  `fake_llm(prompt)` that is deterministic (for example it returns the first sentence of the first source in the prompt).
  Never print text and claim a real model wrote it.

## 2. Code rules (in addition to DATAPRO_BRIEF section 2)

- Imports one per line and within 48 characters. Long ones wrap with parentheses, always written exactly like this:
  ```
  from sklearn.linear_model import (
      LogisticRegression)
  from sklearn.model_selection import (
      train_test_split, cross_val_score)
  from sklearn.ensemble import (
      RandomForestClassifier)
  from sklearn.feature_extraction.text import (
      TfidfVectorizer)
  from sklearn.metrics.pairwise import (
      cosine_similarity)
  ```
  These fit on one line: `from sklearn.pipeline import make_pipeline`, `from sklearn.preprocessing import StandardScaler`,
  `from sklearn.preprocessing import OneHotEncoder`, `from sklearn.compose import make_column_transformer`,
  `from sklearn.tree import DecisionTreeClassifier`, `from sklearn.metrics import recall_score`.
  Only the first module on a line is detected by the app: `from sklearn.x import (` is fine (it names `sklearn`).
- **Data sizes.** Hand-written DataFrames of 4 to 10 rows for API and pipeline lessons. Evaluation, tuning and
  monitoring lessons use `make_classification(n_samples=200 to 600, n_features=4 to 8, random_state=0)` (add
  `weights=[0.9]` for a rare class) and say in the text that the data is synthetic, shaped like the churn table. Grids of
  at most 6 settings with `cv=3` or `cv=5`; forests of at most 50 trees.
- Print arrays as Python lists: `np.round(a, 2).tolist()`, `float(round(x, 3))`. A 2-D array may be printed with `print`
  (numpy pads with spaces) only in teach cards about shapes. Print `cv_results_` through
  `pd.DataFrame(...)[[cols]].round(3).to_string(index=False)` with two or three columns.
- Feature names: `ColumnTransformer` with names `("cat", ...)`, `("num", ...)` gives `cat__plan_basic`, `num__fee`;
  `make_column_transformer` gives `onehotencoder__plan_basic`, `standardscaler__fee` (checked). Pipeline parameters use
  `step__param` (`logisticregression__C` with `make_pipeline`).
- Probabilities: `model.predict_proba(X)[:, 1]` for the positive class (class `1`). Thresholds are written `p >= t`.
- A `predict` item never depends on a long chain of floating-point maths whose last digit could change: round to 2 or
  3 places and choose data where the rounded value is not near a rounding boundary.
- Plain-Python snippets (prompt templates, guardrail regexes, PSI by hand on lists) are welcome when the idea needs no
  library: they follow the `DATAENG_BRIEF` section 2 rules and may use `trace` steps.

## 3. Shared conventions

- **Main story: Lumora Mobile**, an invented mobile phone plan provider that wants to know which customers may leave
  (**churn**) so it can offer help in time. Churn table columns (fixed names): `cust_id`, `tenure` (months, int),
  `plan` (`"basic"`, `"plus"`, `"max"`), `fee` (monthly, float), `calls` (support calls last month, int), `region`
  (`"north"`, `"south"`, `"east"`, `"west"`), `age_band` (`"18-29"`, `"30-49"`, `"50+"`), `churned` (0 or 1). The
  positive class is always `1` = churned.
- **Other invented workplaces** (pools, worked examples): Ampero Energy (regression: daily `kwh` from `temp`,
  `weekday`, `occupants`), Pellio Rides (trip duration regression or "trip ends in a fault" classification), Quillby
  Books (help-centre articles for the LLM unit: returns, delivery, gift cards, e-books, accounts; and a "will buy again"
  classifier), Sunnook Hotels (booking cancellations), Orbelo Fitness (members who stop visiting). If a name turns out to
  be a real company, change it everywhere and tell the lead.
- Sensitive attributes in fairness lessons are only `age_band` and `region`: never gender, ethnicity, religion, health
  or income.
- Names in code: `X`, `y` for features and labels; `X_train`, `X_test`, `y_train`, `y_test`; `model` for an estimator,
  `pipe` for a `Pipeline`, `prep` for a `ColumnTransformer`, `p` for predicted probabilities, `pred` for predicted
  labels, `t` for a threshold, `rng = np.random.default_rng(0)`, `docs` for a list of help articles, `chunks` for
  chunk dicts `{"doc": "returns", "n": 0, "text": "..."}`, `fake_llm` for the stand-in model.
- Each lesson's first teach card says what is real and what is a stand-in ("This runs real scikit-learn. MLflow itself
  cannot run here, so you build its core idea: a log of runs.").
- Workplace voice: you are an ML engineer at Lumora; teammates are product managers, data engineers and support
  staff; mistakes are learning moments, never someone's fault.

## 4. Item guidance

- Every lesson: 9 to 12 steps in learning order starting with a `teach` card (2 to 4 teach cards), at least 5 practice
  items including at least one `predict`, one `fill`, one `order` or `spot`, and one final `write`; two hints on every
  `fill`, `order` and `write`; `explain` on every practice item; a `worked` example of a DIFFERENT problem of the same kind
  as the lesson's write task (another workplace); a `pool` of 10 unaided check items (mcq, predict, fill, spot; new
  stories and values; at least 4 are fills or typed predicts; the five most representative first).
- Typed predicts only for one short line (a shape, a rounded number, a short list, a parameter name). Many ML ideas are
  best checked with `mcq` and `spot` (which split, which metric, where is the leak); use them generously in pools.
- Wrong mcq options are real professional misconceptions: "fit the scaler on all data, it is only scaling", "accuracy
  is fine when 5 percent of customers churn", "a higher ROC AUC means the probabilities are calibrated", "the best
  cross-validation score is what the model will get in production", "tuning on the test set is fine if you do it once",
  "a feature with high importance causes the outcome", "removing the age column makes the model fair", "a pickle file is
  just data", "no drift alert means the model is still accurate", "more retrieved chunks always give better answers",
  "a prompt that worked on three examples is tested". Each with a `why` that does not name the right answer.
- `write` tasks: `starter` holds imports and data; the learner writes 1 to 6 lines. Prefer `expectOutput` of rounded
  numbers or short lists. `mustUse` the lesson's tool (`{ re: 'Pipeline|make_pipeline', msg: 'Put the steps in a
  pipeline.' }`, `{ re: 'stratify\\s*=', msg: 'Keep the class balance in both parts.' }`) and `mustNotUse` the leak or
  shortcut the lesson is about (`{ re: 'fit\\(\\s*X\\s*[,)]', msg: 'Fit on the training rows only.' }`). Stress-test with
  two valid alternatives and one cheat.
- "Real tools" cards: `norun: true`, title starting "Real tools:", at most 8 lines of typical code with no output,
  one sentence on what the lesson's runnable model stands for. Tool facts only from section 7.

## 5. Syllabus (ids are fixed; saved progress depends on them)

Each lesson teaches one concept and may only use what earlier lessons of this course (and the courses in section 0)
taught. Capstone lessons introduce nothing new. **Key items** name the items that must exist.

### Unit 1, NumPy for machine learning: `u1-numpy-for-ml.js` (`ml-u1`)
Blurb idea: arrays, shapes and vectorised maths: the language every ML library speaks.

| id | title | concept | scope |
|---|---|---|---|
| `ml-arrays` | Arrays, shapes and axes | the ndarray | what runs (first load about 15 s); `np.array`, `shape`, `ndim`, `dtype`; rows are examples, columns are features; `X[:, 0]`, `X[1]`, `X[mask]`; `sum` / `mean` / `max` with `axis=0` (per column) and `axis=1` (per row); `reshape`; why vectorised: one call over all values instead of a Python loop (count loop iterations, never time) |
| `ml-broadcasting` | Broadcasting | operations between shapes | shape `(4, 2)` with `(2,)` works, `(4, 2)` with `(4,)` raises `ValueError`; `[:, None]` / `keepdims=True`; standardise columns `(X - mu) / sd` with `mu` and `sd` computed **from training rows** and reused for new rows (first hint of leakage); distances from one point to all rows |
| `ml-matrix-math` | Predictions as matrix products | linear algebra for models | `X @ w + b` predicts every row at once; shapes must line up; sigmoid `1 / (1 + np.exp(-z))` turns scores into probabilities; cosine similarity of all rows with one query vector via norms; `np.argsort(-scores)[:k]` for top-k (stable tie handling: avoid ties) |
| `ml-gradient-descent` | Gradient descent, vectorised | training by many small steps | mean squared error; gradient `2 / n * X.T @ (X @ w - y)`; 100 to 300 steps with a learning rate; compare with `LinearRegression().fit(X, y).coef_` (rounded, both close); a too-large learning rate makes the loss grow (print a few losses); scaling features helps (recap AI Foundations' scalar loop in one sentence) |

Key items:
- `ml-arrays`: predict `X.sum(axis=0).tolist()` (typed); spot `axis=1` used for a per-feature mean (wrong output);
  fill `axis=___`, `X[___, 1]`; write: per-feature mean and max of a 4 by 3 usage matrix, rounded lists.
- `ml-broadcasting`: predict the result shape `(4, 2)` (typed); spot a `(4,)` vector against `(4, 2)` (`ValueError`),
  fix with `[:, None]`; order the standardise lines; write: standardise two new rows with training mean and std.
- `ml-matrix-math`: predict `(X @ w).tolist()` for a 3 by 2 matrix (typed); mcq which shapes can be multiplied; fill
  the sigmoid; write: the top-2 most similar plans to a query vector by cosine similarity, print their indexes.
- `ml-gradient-descent`: predict the loss after one step on 3 rows (typed, rounded); spot `w = w + lr * grad`
  (loss grows), fix the sign; fill the gradient expression; write: complete the update loop, print weights rounded to 2.

### Unit 2, Feature pipelines: `u2-feature-pipelines.js` (`ml-u2`)
Blurb idea: turn raw tables into model inputs with scikit-learn, the same way at training and at serving.

| id | title | concept | scope |
|---|---|---|---|
| `ml-estimator-api` | The scikit-learn estimator API | fit, predict, transform | hyperparameters in the constructor vs learned attributes ending in `_` (`coef_`, `mean_`); `fit` on training rows only; `fit_transform` on train, `transform` on test; a **baseline** first (`DummyClassifier(strategy="most_frequent")`, `DummyRegressor()`); regression metrics MAE, RMSE (`root_mean_squared_error`), R squared, compared with the baseline |
| `ml-encoding-scaling` | Encoding, scaling and missing values | preprocessing transformers | `OneHotEncoder(sparse_output=False, handle_unknown="ignore")` (an unseen category becomes all zeros), `OrdinalEncoder(categories=[[...]])` for ordered values, `StandardScaler`, `SimpleImputer(strategy="median", add_indicator=True)`; tree models do not need scaling, linear models and distances do |
| `ml-pipelines` | ColumnTransformer and Pipeline | one object from raw rows to predictions | `ColumnTransformer` with named parts per column list; `remainder="drop"` is the default (columns not listed silently disappear) vs `"passthrough"`; `Pipeline` / `make_pipeline` of preprocessing and model; `get_feature_names_out()`; one `fit`, one `predict` on raw rows; why this prevents **training-serving skew** |
| `ml-custom-features` | Custom features without leakage | your own transformers | `FunctionTransformer` for stateless features (ratio `fee / tenure`, `np.log1p`, `pd.cut` bands); a stateful feature (a per-plan average) must be learned in `fit` from training rows: a small class with `fit` / `transform` deriving from `BaseEstimator, TransformerMixin`; features built from the whole dataset before the split leak |

Key items:
- `ml-estimator-api`: predict `scaler.mean_.tolist()` after fitting on training rows only (typed); mcq why a baseline
  comes first; spot `scaler.fit(X_test)` (wrong output), fix; write: MAE of `DummyRegressor` and `LinearRegression` on
  Ampero data, rounded.
- `ml-encoding-scaling`: predict the one-hot row for an unseen plan (typed `[0.0, 0.0, 0.0]`); spot
  `OneHotEncoder(sparse=False)` (`TypeError`), fix; fill `strategy="___"`; write: impute and scale one numeric column,
  print rounded values.
- `ml-pipelines`: predict `get_feature_names_out()` (options); spot a column lost through `remainder="drop"`;
  order the pipeline construction (4 or 5 lines); write: a pipeline on 8 churn rows predicting 2 new raw rows.
- `ml-custom-features`: predict a `FunctionTransformer` output (typed); mcq which feature leaks; fill `fit` / `transform`
  method parts; write: add a ratio feature with `FunctionTransformer` into a pipeline and print predictions.

### Unit 3, Evaluation done right: `u3-evaluation.js` (`ml-u3`)
Blurb idea: numbers you can believe: splits, cross-validation, leakage, metrics and calibrated probabilities.

| id | title | concept | scope |
|---|---|---|---|
| `ml-splits-cv` | Splits and cross-validation | estimating performance | train / validation / test roles (the test set is used once, at the end); `train_test_split(..., stratify=y, random_state=0)`; `KFold`, `StratifiedKFold(shuffle=True, random_state=0)`; `cross_val_score` mean and spread; `GroupKFold` when one customer has many rows; `TimeSeriesSplit` when the future must not train the past (fold sizes printed) |
| `ml-leakage` | Leakage: too good to be true | information that should not be there | the classic demo (checked): 40 rows of pure noise with 500 features, `SelectKBest` fitted on all rows then cross-validated scores about 0.9; the same selection inside a pipeline scores about 0.5 (chance); target leakage (a column known only after churn, like `cancel_fee_paid`); duplicates across train and test; random splits on time-ordered data |
| `ml-classification-metrics` | Metrics for rare classes | choosing a metric | confusion matrix layout `[[tn, fp], [fn, tp]]` for labels 0 and 1; precision, recall, F1 with `zero_division=0`; ROC AUC vs average precision (area under the precision-recall curve) when positives are rare; thresholds: `pred = (p >= t)`; choose `t` by expected cost (for example a missed churner costs 5, an unneeded offer costs 1) |
| `ml-calibration` | Probabilities you can trust | calibration | a probability of 0.8 should be right about 8 times in 10; `calibration_curve(y, p, n_bins=4)` as a small table; Brier score; ranking quality (AUC) and calibration are different things; `CalibratedClassifierCV(model, method="sigmoid", cv=3)` learns the correction on data the model did not train on; expected-cost thresholds need calibrated probabilities |

Key items:
- `ml-splits-cv`: predict fold sizes of `KFold(3)` on 10 rows (typed `[4, 3, 3]`); mcq which splitter for repeated
  customers / for time; fill `stratify=___`; write: stratified 5-fold recall mean, rounded.
- `ml-leakage`: predict which score is higher (options; leaky vs pipeline); spot a scaler or selector fitted before
  the split; order a leak-free pipeline evaluation; write: move the selection into the pipeline, print the honest score.
- `ml-classification-metrics`: predict `confusion_matrix(...).tolist()` (typed); mcq accuracy with 5 percent churners;
  fill `zero_division=___`, `p >= ___`; write: pick the threshold from a short list with the lowest total cost.
- `ml-calibration`: predict a Brier score for 4 hand-given probabilities (typed); mcq AUC vs calibration; spot
  calibrating on the training rows; write: compare Brier scores before and after `CalibratedClassifierCV`.

### Unit 4, Choosing and tuning models: `u4-choosing-and-tuning.js` (`ml-u4`)
Blurb idea: compare model families fairly, control overfitting, tune honestly and explain what matters.

| id | title | concept | scope |
|---|---|---|---|
| `ml-model-families` | Linear models, trees and ensembles | model families for tables | `LogisticRegression`, `DecisionTreeClassifier`, `RandomForestClassifier`, `HistGradientBoostingClassifier` compared with the same splitter and the baseline; what each assumes (straight boundaries vs splits); on tabular data gradient-boosted trees are often strong, linear models are simple to explain and fast; no single family always wins: measure |
| `ml-overfitting` | Overfitting and regularisation | model complexity | training vs validation score as `max_depth` grows (`validation_curve`): the gap is overfitting; smaller `C` in `LogisticRegression` and larger `alpha` in `Ridge` mean stronger regularisation; simpler models when data is small |
| `ml-tuning` | Tuning without fooling yourself | hyperparameter search | `GridSearchCV` and `RandomizedSearchCV(n_iter, random_state=0)` over a `Pipeline` with `step__param` names; `best_params_`, `best_score_`, `cv_results_` (mean and rank); refit then test once; the best CV score is optimistic (it was selected); nested cross-validation as the honest estimate (idea, one small run or a teach card) |
| `ml-feature-importance` | Which features matter? | model explanation | `permutation_importance` on validation rows (`n_repeats`, `random_state`); impurity importance of trees favours features with many distinct values; coefficients compare only after scaling; correlated features share importance; importance is about the model, not about cause and effect; Real tools: SHAP (named, no output) |

Key items:
- `ml-model-families`: predict which model beats the baseline (options from a printed table); mcq "which family needs
  scaled features"; fill the model in a `make_pipeline`; write: cross-validate two families and print both means.
- `ml-overfitting`: predict at which depth the validation score is highest from a printed curve (typed); mcq what a
  large train-validation gap means; fill `C=___` for stronger regularisation; write: print train and validation means
  for three depths.
- `ml-tuning`: predict the parameter name for `C` in a `make_pipeline` (typed `logisticregression__C`); spot tuning
  on the test set; order search, fit, best params, final test; write: a grid over `C` and print `best_params_`.
- `ml-feature-importance`: predict which feature has importance near 0 (a pure-noise column; typed name); mcq
  importance vs cause; spot permutation importance computed on training rows; write: permutation importance on
  validation rows, print features sorted by importance.

### Unit 5, Error analysis and fairness: `u5-errors-and-fairness.js` (`ml-u5`)
Blurb idea: find where the model fails, for whom, and write it down honestly.

| id | title | concept | scope |
|---|---|---|---|
| `ml-imbalanced-data` | Imbalanced classes | learning when positives are rare | `weights=[0.9]` data; `class_weight="balanced"`; threshold moving; resampling only inside training folds (Real tools: imbalanced-learn, named only); report recall at a fixed precision and average precision, not accuracy |
| `ml-error-analysis` | Error analysis by slices | where the model fails | a results frame `y`, `p`, `pred` plus features; recall and error rate per slice with `groupby` (`agg` on boolean columns: `fn = (y == 1) & (pred == 0)`); look at the most confident mistakes; small slices are noisy (print the counts); fix data or features, not only the model |
| `ml-fairness` | Fairness checks and model cards | fairness by group | selection rate, true positive rate and false positive rate per `age_band`; gaps and ratios; different fairness definitions can conflict when base rates differ, so teams choose and document; dropping the sensitive column does not remove proxies (region correlated with age band in the toy data); a **model card** as a printed dict: intended use, data, metrics overall and by slice, limits; Real tools: Fairlearn (named only) |

Key items:
- `ml-imbalanced-data`: predict the class counts `np.bincount(y).tolist()` (typed); mcq why accuracy misleads; fill
  `class_weight="___"`; spot oversampling before the split; write: compare recall with and without class weights.
- `ml-error-analysis`: predict a per-region recall dict (typed, rounded); spot a slice metric computed on all rows
  instead of the slice; fill the false-negative mask; write: print the slice with the lowest recall and its size.
- `ml-fairness`: predict selection rates per group (typed); mcq "removing the age column makes the model fair";
  order the lines that build the model card; write: true positive rate per age band and the largest gap.

### Unit 6, Shipping and monitoring: `u6-shipping-and-monitoring.js` (`ml-u6`)
Blurb idea: from notebook to service: reproducible runs, a safe saved model, drift checks and careful retraining.

| id | title | concept | scope |
|---|---|---|---|
| `ml-reproducibility` | Reproducible experiments | same inputs, same result | fixed `random_state` everywhere; `np.random.default_rng(0)`; record versions (`sklearn.__version__`, `np.__version__`); a data fingerprint: first 12 hex characters of `hashlib.sha256(df.to_csv(index=False).encode()).hexdigest()`; a config dict; an experiment log as a DataFrame of runs (params, data hash, score); Real tools: MLflow tracking, DVC, Weights & Biases (named only) |
| `ml-serving` | Saving and serving a model | the model as a service | save the **whole pipeline** (not only the model) with `pickle` / `joblib` to `io.BytesIO`, load it, check predictions are identical; loading a pickle can run code: load only files you made; versions at load must match training (record them); a `predict_one(request)` function: validate the request against the training columns and types, build a one-row DataFrame in training column order, return `{"churn_prob": ..., "model": "v3"}`; batch vs online prediction; Real tools: FastAPI, BentoML, ONNX, a model registry (named only) |
| `ml-drift` | Detecting drift | when inputs change | **population stability index** with numpy: bins from training quantiles, shares per bin, `sum((a - e) * log(a / e))` with a small floor for empty bins; rules of thumb 0.1 and 0.25 presented as team conventions, not laws; `scipy.stats.ks_2samp` p-values (with many rows, tiny shifts look "significant"); prediction drift; labels arrive late, so drift is an early warning, not a measure of accuracy |
| `ml-retraining` | Retraining and safe releases | keeping models healthy | performance monitoring once labels arrive (weekly recall from a log frame); triggers: schedule, drift, performance drop; **champion vs challenger** on the same recent holdout; a release gate: overall metric not worse by more than a tolerance and no slice worse than a limit; shadow mode and canary release as ideas; rollback = keep the previous pipeline file |

Key items:
- `ml-reproducibility`: predict whether two runs with the same seed give the same score (typed `True`); mcq what
  must be recorded; fill `random_state=___`; spot a run without a seed whose score changes (show the fix only; the buggy
  code must still be deterministic in the checker: use a different fixed seed to show "different result"); write: log
  two runs with their data hash and print the log.
- `ml-serving`: predict `(loaded.predict(X) == pipe.predict(X)).all()` (typed `True`); mcq "a pickle file is just
  data"; spot a request with columns in the wrong order or a missing field; write: `predict_one` that validates and
  returns a rounded probability.
- `ml-drift`: predict the PSI for two hand-given share lists (typed, rounded); mcq "no drift alert means accurate";
  fill the floor `np.clip(..., ___, None)`; write: PSI of a shifted `fee` column against training bins.
- `ml-retraining`: predict the gate decision for given metrics (typed); order the release steps (`strict: true`);
  spot a challenger evaluated on its own training data; write: compare champion and challenger on the holdout and print
  `"release"` or `"keep champion"`.

### Unit 7, LLM application engineering: `u7-llm-applications.js` (`ml-u7`)
Blurb idea: retrieval, chunking, evaluation and guardrails, built and tested with small honest stand-ins.

| id | title | concept | scope |
|---|---|---|---|
| `ml-vector-search` | Vectors for search | similarity search | `TfidfVectorizer` turns texts into vectors (word-based: the card says so); `cosine_similarity` of a question with every article; top-k with `argsort`; the limit: "money back" does not match "refund" (show it), which is why learned **embedding** models exist; hybrid search (keyword plus vector) in words; Real tools: sentence embedding models, vector databases and approximate nearest neighbour indexes (named only) |
| `ml-chunking-rag` | Chunking and retrieval-augmented generation | preparing context | chunk by sentences with a word limit and overlap; keep metadata (`doc`, `n`) and prepend the article title to each chunk; measure chunk size choices with a tiny eval set (hit rate for two sizes); build the prompt: instructions, numbered sources, the question; a context budget counted in words as a stand-in for tokens (real tokenizers count differently) |
| `ml-llm-evaluation` | Evaluating LLM applications | test sets for AI features | a **golden set** of questions with the expected article; retrieval metrics hit@k and mean reciprocal rank; answer checks that are rules (mentions the expected fact, cites a retrieved source, no personal data) run on `fake_llm` output; compare two versions (chunk size or prompt) in one table; LLM-as-judge described honestly (useful, biased, must itself be checked against human labels) in a card; regressions: a new version must not fail cases the old one passed |
| `ml-guardrails` | Prompts, versions and guardrails | operating an LLM feature | prompt templates in a dict with version ids and a short sha256 hash logged with every answer; input checks: mask emails and phone numbers (recap), length limit, flag known injection phrases (honest: easy to bypass, so also limit what the model can do); output checks: `json.loads` inside `try`, required keys, allowed labels, citations only from retrieved ids; a fallback answer ("I am not sure, here is how to contact support") |

Key items:
- `ml-vector-search`: predict the sorted vocabulary of a fitted `TfidfVectorizer` (typed list; note the default
  pattern ignores one-letter words); mcq why "money back" scores 0; fill `argsort(___)`; write: top-2 articles for a
  question, print their titles.
- `ml-chunking-rag`: predict the number of chunks for a given text, size and overlap (typed); spot overlap larger than
  the chunk size (endless or wrong chunks: make the buggy version terminate and print wrong output); order the prompt
  assembly; write: chunk two articles and print chunk ids for the best-matching chunk.
- `ml-llm-evaluation`: predict hit@1 and MRR for 3 questions (typed); mcq "a prompt that worked on three examples is
  tested"; fill the reciprocal rank `1 / ___`; write: evaluate two chunk sizes on a 4-question golden set and print both
  hit rates.
- `ml-guardrails`: predict the masked text (typed); spot `json.loads` without `try` crashing on non-JSON
  (`JSONDecodeError`), fix with a guarded parse; fill the allowed-labels check; write: validate three model outputs and
  print `ok` / `fallback` for each.

### Unit 8, Capstone: one model, one assistant: `u8-capstone.js` (`ml-u8`)
Three build lessons; they introduce nothing new; each slice runs on its own within the 12-line limit (re-create small
data or `make_classification` in each snippet).

| id | title | concept | scope |
|---|---|---|---|
| `ml-capstone-1` | Capstone 1: a churn pipeline | pipeline, CV, baseline | Lumora churn rows (hand data for the pipeline slice, synthetic for the CV slice): `ColumnTransformer` + model in one pipeline, stratified CV vs the baseline, a small grid search, test once |
| `ml-capstone-2` | Capstone 2: thresholds, slices and a model card | cost threshold, fairness, serving | cost-based threshold, recall per region and per age band, a model card dict, save and reload the pipeline, `predict_one` for a new customer |
| `ml-capstone-3` | Capstone 3: a help-centre assistant you can test | retrieval, eval, guardrails | Quillby Books articles: chunks, TF-IDF retrieval, prompt with numbered sources, golden-set hit@2, output guardrail with fallback; end with an encouraging teach card: what next (Data Engineering in Practice here if not done; try the named real tools on public open data; read model cards and evaluation guides), with no claims about jobs or pay |

## 6. Two writers: split and consistency

- **Writer A: units 1 to 4** (numpy, pipelines, evaluation, selection). **Writer B: units 5 to 8** (errors and
  fairness, shipping and monitoring, LLM applications, capstone). B may use everything A teaches; A must not use
  anything from B.
- Terms each writer introduces in **bold** (the other recaps without bold): A: array, shape, axis, broadcasting,
  vectorised, gradient, learning rate, estimator, hyperparameter, baseline, transformer, one-hot (recap), imputer,
  pipeline, training-serving skew, stateless / stateful feature, validation set, cross-validation, fold, stratified,
  leakage (recap from dataeng, deepened), confusion matrix, average precision, threshold, expected cost, calibration,
  Brier score, regularisation, overfitting, hyperparameter search, nested cross-validation, permutation importance.
  B: class weight, slice, error analysis, selection rate, true / false positive rate, proxy, model card, data
  fingerprint, experiment log, serialisation, input contract, batch / online prediction, population stability index,
  drift (recap), label delay, champion, challenger, release gate, shadow mode, canary, embedding (recap), hybrid search,
  chunk overlap, retrieval-augmented generation (recap), context budget, golden set, hit@k, mean reciprocal rank,
  LLM-as-judge, prompt version, guardrail, prompt injection, fallback.
- Keep identical: the Lumora column names and class meaning, `random_state=0` habit, the import wrapping style, the
  printing rules, `fake_llm` (B defines it in `ml-chunking-rag` or `ml-llm-evaluation`; the same two-line body
  everywhere), the Real tools card format. When B's capstone uses A's pipeline, copy A's exact pipeline form from
  `ml-pipelines` (agree on it once A's unit 2 is done).
- Order of work: A writes unit 1 first and shares it (fixes printing style). B starts with unit 7 (least dependent),
  then 6, 5, and 8 last.
- Each writer runs only their own units: `node tools/verify-content.mjs --unit ml-uN` (`--emit` to see real output);
  quick tries with `node tools/pyodiderun.mjs -c "..."` or a file in the system temp folder.

## 7. Accuracy checklist (field-specific)

scikit-learn 1.4.2 / numpy 1.26.4 (checked in this runtime):
1. `OneHotEncoder(sparse_output=False)`; `sparse=` is gone (`TypeError`). With `handle_unknown="ignore"` an unseen
   category encodes as all zeros.
2. `ColumnTransformer` drops unlisted columns by default (`remainder="drop"`).
3. `root_mean_squared_error` exists (1.4); `squared=False` warns. No `TunedThresholdClassifierCV` (1.5).
4. `confusion_matrix(y, pred)` rows are true labels, columns predicted, sorted labels: `[[tn, fp], [fn, tp]]` for 0 / 1.
5. `predict` of a binary classifier uses threshold 0.5 on `predict_proba` for most models; say "for this model" and do
   not generalise to every estimator.
6. `train_test_split` shuffles by default; with time-ordered data use `shuffle=False` or `TimeSeriesSplit`.
7. `cross_val_score` uses stratified folds for classifiers when `cv` is an int (without shuffling).
8. `GridSearchCV.best_score_` is the mean CV score of the best setting: optimistic, never the test score.
9. Permutation importance depends on the data it is computed on and on `n_repeats`; impurity importance is computed on
   training data and favours high-cardinality features.
10. numpy 1.26 prints scalars as `0.5`; numpy 2 would print `np.float64(0.5)` inside containers: always `.tolist()` or
    `float()`.
11. `np.round` and pandas rounding use binary floats: avoid values ending in 5 at the rounding digit.

Concepts (do not get these wrong):
12. Leakage: anything fitted (scalers, imputers, encoders, selectors, target statistics) must be fitted inside the
    training fold. The noise demo numbers (about 0.9 vs 0.5) are from a real run; re-run before quoting.
13. ROC AUC can look high while precision is poor on rare positives; average precision reflects the rare class better.
    Neither is a calibration measure.
14. Calibration: isotonic needs more data than sigmoid; calibrate on data not used to fit the model.
15. Fairness: no single definition; equalising one rate can worsen another when base rates differ; removing a sensitive
    attribute does not remove proxies. Do not cite laws or legal thresholds as rules for the learner's country; the
    "80 percent" ratio may be mentioned only as "a rule of thumb some teams use".
16. PSI thresholds 0.1 / 0.25 and p-value 0.05 are conventions. Drift does not imply worse accuracy, and no drift does not
    imply good accuracy.
17. Pickle: loading runs code; never load untrusted files; versions should match (scikit-learn warns on mismatch).
18. TF-IDF is not an embedding model: it matches words, not meaning. Real embedding vectors have hundreds or thousands of
    numbers (say "hundreds or more", no model names with sizes).
19. Tokens are not words: real tokenizers split text into pieces; a word count is only a rough stand-in.
20. LLMs: never show output claimed to come from a real model; `fake_llm` is named as a stand-in every time it appears.
    Guardrails reduce risk but do not make a system safe on their own; prompt-injection filters are bypassable.
21. LLM-as-judge: useful at scale, but has biases (for example favouring longer answers or its own style) and must be
    checked against human judgements. No vendor names, model names, prices or benchmark numbers.
22. Real tool names only: scikit-learn, XGBoost, LightGBM, PyTorch, MLflow, DVC, Weights & Biases, FastAPI, BentoML,
    ONNX, SHAP, Fairlearn, imbalanced-learn, Evidently, vector databases in general (no product claims). No versions.

## 8. Quality checklist before you report

1. `node tools/verify-content.mjs --unit ml-uN` ends with **0 errors and 0 warnings** for each of your units (no
   library warnings in any output).
2. Every printed number comes from a real run; every estimator and generator has a fixed `random_state` / seed; printed
   lines are 48 characters or fewer; imports one per line, wrapped as in section 2; no global settings.
3. Every answer is unambiguous; every explanation says WHY; hints stop short of the answer; wrong-option `why` text
   addresses a real misconception without naming the right answer; pools use new stories and values.
4. No idea is used before the syllabus teaches it. Style: no contractions, no em dashes, children-safe, honest and
   modest about AI, no job or pay claims, no invented tool or model output.
5. Do not edit files outside your units. Do not change ids. Do not run git commands. Do not run the whole-repo verifier.

## 9. Course metadata (proposal for `content/index.js`, created by the lead before writing starts)

```js
{
  id: 'mleng',
  title: 'Machine Learning Engineering',
  lang: 'python',
  glyph: 'MLE',
  accent: 'mleng',
  tagline: 'Build, test, ship and watch ML models and LLM features in Python.',
  load: () => import('./mleng/index.js'),
}
```
Accent: the lime-green family of `ai` (AI Foundations) but deeper, so the field reads as one family:
`--lang-mleng: #6cc417`; day `--accent-text: #3f6212`; night `--accent-text: #c5f27a`; `--accent-ink: #0b0e1a`.
Course `about` text (for `content/mleng/index.js`): "Machine learning as engineers do it at work: numpy and
scikit-learn pipelines, honest evaluation without leakage, metrics for rare events and calibrated probabilities,
tuning, error analysis and fairness checks, reproducible runs, saved models, drift and safe retraining, then LLM
features: retrieval, chunking, evaluation sets, prompt versions and guardrails. Real numpy, pandas and scikit-learn run
in the practice window. Best after Python and AI Foundations or Data Engineering & AI."
