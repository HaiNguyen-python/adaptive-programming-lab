/**
 * A small personal memory model that runs on the learner's own device.
 *
 * It answers one question: "how likely is this learner to answer a question on this idea right now, without help?"
 * It starts from the forgetting estimate in mastery.js (a half-life that grows with each passed memory check) and
 * learns, from every memory check the learner takes, whether that learner forgets faster or slower than the
 * average: a logistic regression trained one check at a time (stochastic gradient descent) with a pull back
 * towards the starting weights, so a few odd answers cannot throw it off.
 *
 * The model is used to forecast and to suggest ("these ideas will fade in the next three days"). It never
 * changes when memory checks are due: the next-day and one-week checks stay as the research designs them.
 * Nothing leaves the device.
 */
import { strength, clamp } from './mastery.js';

const DAY = 86400000;

export const FEATURES = ['bias', 'baseline', 'gap', 'stage', 'mastery', 'misses', 'helped'];
/** Start: trust the half-life estimate completely. */
const PRIOR = [0, 1, 0, 0, 0, 0, 0];
/** Step size: big while the model knows nothing about the learner, smaller and steadier as checks pile up. */
const lrAt = (n) => Math.max(0.015, 0.1 / (1 + n / 25));
const PULL = 0.02;
const W_LIMIT = 4;
export const MAX_HISTORY = 60;

const sigmoid = (z) => 1 / (1 + Math.exp(-z));
const logit = (p) => Math.log(p / (1 - p));
const round4 = (x) => Math.round(x * 10000) / 10000;

export const newModel = () => ({ v: 1, w: [...PRIOR], n: 0, hist: [] });

/** The learner's model, created or repaired when missing or damaged. */
export function getModel(state) {
  const m = state.model;
  const ok = m && Array.isArray(m.w) && m.w.length === PRIOR.length && m.w.every(Number.isFinite) && Array.isArray(m.hist);
  if (!ok) state.model = newModel();
  return state.model;
}

/** Numbers that describe one idea at time `now`. Everything is known before the learner answers. */
export function featuresOf(concept, now) {
  const baseline = clamp(strength(concept, now), 0.02, 0.98);
  const last = concept.last || now;
  const checks = (concept.checks || []).slice(-6);
  const share = (fn) => (checks.length ? checks.filter(fn).length / checks.length : 0);
  return [
    1,
    logit(baseline),
    Math.log1p(Math.max(0, (now - last) / DAY)),
    Math.min(5, concept.stage || 0) / 5,
    (Number.isFinite(concept.pL) ? concept.pL : 0.15) - 0.5,
    share((c) => !c.ok),
    share((c) => c.afterHelp),
  ];
}

const dot = (w, x) => w.reduce((s, wi, i) => s + wi * x[i], 0);

/** Probability of a right unaided answer for features x. */
export const predictFeatures = (model, x) => clamp(sigmoid(dot(model.w, x)), 0.02, 0.98);

/** Probability that the idea is remembered at time t (now or in the future). */
export const predictRecall = (model, concept, t) => predictFeatures(model, featuresOf(concept, t));

/** Learn from one memory check. x must be the features from BEFORE the answer was used to update anything. */
export function learnFromCheck(model, x, ok, now) {
  const p = predictFeatures(model, x);
  const y = ok ? 1 : 0;
  model.w = model.w.map((wi, i) => clamp(wi + lrAt(model.n) * (y - p) * x[i] - PULL * (wi - PRIOR[i]), -W_LIMIT, W_LIMIT));
  model.n += 1;
  model.hist.push({ t: now, p: round4(p), b: round4(clamp(sigmoid(x[1]), 0.02, 0.98)), ok: y });
  if (model.hist.length > MAX_HISTORY) model.hist.splice(0, model.hist.length - MAX_HISTORY);
  return p;
}

/** How good the forecasts have been: Brier score of the personal model and of the plain half-life estimate (lower is better). */
export function modelQuality(model) {
  const h = model.hist || [];
  if (h.length < 10) return { n: h.length, brier: null, baselineBrier: null, better: null };
  const mean = (f) => h.reduce((s, r) => s + f(r), 0) / h.length;
  const brier = mean((r) => (r.p - r.ok) ** 2);
  const baselineBrier = mean((r) => (r.b - r.ok) ** 2);
  return { n: h.length, brier: round4(brier), baselineBrier: round4(baselineBrier), better: brier <= baselineBrier };
}
