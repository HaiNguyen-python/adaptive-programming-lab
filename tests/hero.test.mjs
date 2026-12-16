import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newState } from '../js/engine/state.js';
import { dayKey } from '../js/engine/mastery.js';
import { greetingWord, friendlyName, courseRing, goalRing, heroModel, daysAway } from '../js/engine/hero.js';

const DAY = 86400000;
const at = (h) => new Date(2026, 5, 10, h, 30).getTime();
const course = { id: 'c', title: 'Python', lessons: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }] };
const mk = () => newState({ id: 'p', name: 'Mia', color: 'sky', code: 'L-AAAAAA', createdAt: 1 });

test('greeting follows the time of day, welcome, and a break', () => {
  assert.equal(greetingWord({ hour: 8 }), 'Good morning');
  assert.equal(greetingWord({ hour: 14 }), 'Good afternoon');
  assert.equal(greetingWord({ hour: 20 }), 'Good evening');
  assert.equal(greetingWord({ hour: 2 }), 'Good evening');
  assert.equal(greetingWord({ hour: 8, away: 3 }), 'Welcome back');
  assert.equal(greetingWord({ hour: 8, away: 2 }), 'Good morning');
  assert.equal(greetingWord({ hour: 8, started: false }), 'Welcome');
  assert.equal(friendlyName('Learner'), '');
  assert.equal(friendlyName('  Mia Lee '), 'Mia');
  // Vietnamese names put the family name first: greet people by their given name.
  assert.equal(friendlyName('Nguyen Tran Thanh Hai'), 'Hai');
  assert.equal(friendlyName('Nguyễn Thị Mai'), 'Mai');
  assert.equal(friendlyName('Tran Thanh Hai Nguyen'), 'Hai');
  assert.equal(friendlyName('Hai Nguyen'), 'Hai');
  assert.equal(friendlyName('Nguyen'), 'Nguyen');
});

test('rings are clamped and goal reached is flagged', () => {
  assert.deepEqual(courseRing(1, 4), { done: 1, total: 4, ratio: 0.25, pct: 25 });
  assert.equal(courseRing(0, 0).ratio, 0);
  assert.equal(goalRing(75, 50).ratio, 1);
  assert.equal(goalRing(75, 50).reached, true);
  assert.equal(goalRing(20, 50).left, 30);
  assert.equal(goalRing(20, 50).pct, 40);
});

test('hero modes: new, continue, goal, break, done, and never nagging', () => {
  const t = at(9);
  const s = mk();
  let m = heroModel({ state: s, course, next: course.lessons[0], now: t });
  assert.equal(m.mode, 'new');
  assert.equal(m.greeting, 'Welcome, Mia');
  assert.equal(m.button, 'Start the first lesson');
  s.lessons.a = { done: t - DAY };
  s.xp = 40;
  s.days[dayKey(t - DAY)] = 40;
  s.days[dayKey(t)] = 20;
  m = heroModel({ state: s, course, next: course.lessons[1], now: t });
  assert.equal(m.mode, 'continue');
  assert.equal(m.greeting, 'Good morning, Mia');
  assert.equal(m.course.pct, 25);
  assert.equal(m.goal.left, 30);
  assert.match(m.line, /30 XP to go/);
  s.days[dayKey(t)] = 60;
  assert.equal(heroModel({ state: s, course, next: course.lessons[1], now: t }).mode, 'goal');
  s.days = { [dayKey(t - 6 * DAY)]: 40 };
  m = heroModel({ state: s, course, next: course.lessons[1], now: t });
  assert.equal(m.mode, 'break');
  assert.match(m.greeting, /^Welcome back/);
  assert.ok(!/miss|lost|streak|behind/i.test(m.line), m.line);
  assert.equal(daysAway(s, t), 6);
  m = heroModel({ state: s, course, next: null, now: t });
  assert.equal(m.mode, 'done');
  assert.equal(m.button, 'See your certificate');
});
