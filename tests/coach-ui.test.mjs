// The coach screens render with real course data, react to the learner's state and stay out of studies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;

const { store } = await import('../js/store.js');
const catalog = await import('../js/catalog.js');
const { newState } = await import('../js/engine/state.js');
const { newConcept, dayKey } = await import('../js/engine/mastery.js');
const { now } = await import('../js/app.js');
const ui = await import('../js/ui/coach-ui.js');

await catalog.loadAll();
const DAY = 86400000;
const course = catalog.courses().find((c) => c.id === 'python');

function learner() {
  const s = newState({ id: 'p1', name: 'Mia', color: 'sky', code: 'L-ABCDEF', createdAt: Date.now() });
  s.course = 'python';
  const t = now();
  course.lessons.slice(0, 6).forEach((l, i) => {
    s.lessons[l.id] = { done: t - (i + 2) * DAY, runs: 1 };
    const c = newConcept(0.4);
    c.stage = 1; c.best = 1; c.learned = t - 7 * DAY; c.last = t - 6 * DAY; c.lastCheck = c.last; c.due = t + 5 * DAY;
    s.concepts[l.id] = c;
  });
  s.days[dayKey(t - DAY)] = 40; s.days[dayKey(t - 2 * DAY)] = 40; s.days[dayKey(t - 3 * DAY)] = 40;
  return s;
}

test('coach notice shows the most useful card, can be hidden, and stays hidden', () => {
  store.state = learner();
  const el = ui.coachNotice();
  assert.ok(el, 'a card for a learner with fading ideas');
  assert.match(el.className, /notice--coach/);
  assert.ok(el.querySelector('.notice-title').textContent.length > 3);
  const id = el.getAttribute('data-card');
  const host = document.createElement('div');
  host.append(el);
  el.querySelector('.coach-x').click();
  assert.equal(host.children.length, 0, 'the card is removed');
  assert.ok(store.state.coach.dismissed[id], 'and remembered');
  const next = ui.coachNotice();
  assert.ok(!next || next.getAttribute('data-card') !== id, 'it does not come straight back');
});

test('weekly goals card shows three goals with progress and creates them once', () => {
  store.state = learner();
  const card = ui.goalsCard();
  assert.equal(card.querySelectorAll('li.goal').length, 3);
  assert.match(card.textContent, /Goals this week/);
  assert.match(card.textContent, /bonus/);
  const week = store.state.quests.week;
  ui.goalsCard({ compact: true });
  assert.equal(store.state.quests.week, week);
  assert.ok(card.querySelector('.bar'), 'progress bars are drawn');
});

test('the memory section has forecast, fading ideas, pace, goals and the coach', async () => {
  store.state = learner();
  const el = ui.insightsSection();
  document.body.append(el);
  const text = el.textContent;
  assert.match(text, /Your memory/);
  assert.match(text, /remembered now/);
  assert.match(text, /Goals this week/);
  assert.match(text, /Your pace/);
  assert.match(text, /Your coach/);
  const svg = el.querySelector('svg.fc-chart');
  assert.ok(svg, 'forecast chart');
  assert.match(svg.getAttribute('aria-label'), /% now/);
  assert.ok(!/NaN|undefined/.test(el.innerHTML), 'no NaN or undefined anywhere');
  assert.ok(el.querySelector('.fade-list li'), 'ideas that will fade are listed');
  assert.match(text, /Turn on the AI tutor in Settings/, 'no AI note button without a key');
  await new Promise((r) => setTimeout(r, 80));
  assert.match(el.textContent, /After about 20 answers/, 'the time-of-day card fills in once the event log is read');
  assert.match(el.textContent, /Answer about 8 practice questions/, 'and so does the help card');
  assert.ok(!/Loading…/.test(el.textContent));
  el.remove();
});

test('a brand new learner gets friendly empty states, not blanks or errors', () => {
  store.state = newState({ id: 'p2', name: 'New', color: 'sky', code: 'L-ZZZZZZ', createdAt: Date.now() });
  store.state.course = 'python';
  const el = ui.insightsSection();
  assert.match(el.textContent, /Finish a lesson, and Nova starts to forecast/);
  assert.ok(!/NaN|undefined/.test(el.innerHTML));
  assert.equal(ui.coachNotice(), null, 'no coach card before there is anything to say');
});

test('everything is hidden for study participants', () => {
  store.state = learner();
  store.state.study = { id: 'S1', pid: 'P1', cond: 'adaptive' };
  assert.equal(ui.coachOn(store.state), false);
  assert.equal(ui.coachNotice(), null);
  assert.equal(ui.goalsCard(), null);
  assert.equal(ui.insightsSection(), null);
});
