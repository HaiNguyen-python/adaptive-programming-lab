// Memory map and due banner: strength grouping, summary counts, the due list and the calendar file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classify, courseMemory, summaryLine, countTiles, dueChecks, dueTitle, dueByDay,
  icsEscape, icsFold, buildIcs, parseTime, STRONG_AT,
} from '../js/features/memory-core.js';
import { strength, daysLater } from '../js/engine/mastery.js';

const DAY = 86400000;
const T = new Date(2026, 11, 3, 10, 0, 0).getTime(); // 3 Dec 2026, 10:00 local

const concept = (o) => ({ pL: 0.9, stage: 2, best: 2, due: daysLater(T, 5), learned: T - 3 * DAY, last: T - DAY, checks: [], seen: {}, ...o });

const course = {
  id: 'py', title: 'Python',
  units: [
    { id: 'u1', title: 'First steps', lessons: [{ id: 'a', title: 'Print' }, { id: 'b', title: 'Variables' }, { id: 'c', title: 'Strings' }] },
    { id: 'u2', title: 'Choices', lessons: [{ id: 'd', title: 'If, else' }, { id: 'e', title: 'Loops' }] },
    { id: 'u3', title: 'Later', lessons: [{ id: 'f', title: 'Functions' }] },
  ],
};
const lessons = Object.fromEntries(course.units.flatMap((u) => u.lessons).map((l) => [l.id, l]));
const findLesson = (id) => lessons[id] || null;

function sample() {
  return {
    lessons: { a: { done: true }, b: { done: true }, c: { done: true }, d: { done: true }, e: { done: false } },
    concepts: {
      a: concept({ best: 3, stage: 3 }),                                  // strong
      b: concept({ pL: 0.5, stage: 1, last: T - 6 * DAY }),               // fading (and due date in the future)
      c: concept({ due: daysLater(T, -2) }),                             // due, overdue by 2 days
      d: concept({ due: daysLater(T, 0), stage: 1, best: 1 }),           // due today
      e: concept({ due: daysLater(T, -1) }),                             // not finished: never on the map
    },
  };
}

test('classify: due first, then strong or fading by the strength estimate, new without data', () => {
  const s = sample();
  assert.equal(classify(s.concepts.a, T), 'strong');
  assert.ok(strength(s.concepts.a, T) >= STRONG_AT);
  assert.equal(classify(s.concepts.b, T), 'fading');
  assert.ok(strength(s.concepts.b, T) < STRONG_AT);
  assert.equal(classify(s.concepts.c, T), 'due');
  assert.equal(classify(s.concepts.d, T), 'due');
  assert.equal(classify(undefined, T), 'new');
  assert.equal(classify({ pL: 0.3, stage: 0, due: null }, T), 'new');
});

test('courseMemory groups finished lessons by unit with the kept stages and next check', () => {
  const m = courseMemory(sample(), course, T);
  assert.deepEqual(m.units.map((u) => u.tiles.map((t) => t.id)), [['a', 'b', 'c'], ['d'], []]);
  assert.deepEqual(m.units.map((u) => u.total), [3, 2, 1]);
  const [a, b, c] = m.units[0].tiles;
  assert.deepEqual(a.kept, [true, true, true, false]);
  assert.deepEqual(m.units[1].tiles[0].kept, [true, false, false, false]);
  assert.equal(b.dueDays, 5);
  assert.equal(c.dueDays, -2);
  for (const t of m.units.flatMap((u) => u.tiles)) assert.ok(t.strength >= 0 && t.strength <= 1);
  assert.deepEqual(m.counts, { strong: 1, fading: 1, due: 2, new: 0, total: 4 });
});

test('courseMemory copes with a missing course, no history and a lesson without a concept', () => {
  assert.deepEqual(courseMemory({ lessons: {}, concepts: {} }, null, T).counts.total, 0);
  const m = courseMemory({ lessons: { f: { done: true } }, concepts: {} }, course, T);
  assert.equal(m.units[2].tiles[0].status, 'new');
  assert.equal(m.units[2].tiles[0].due, null);
  assert.equal(courseMemory({ lessons: {}, concepts: {} }, course, T).counts.total, 0);
});

test('summaryLine names the counts in words and leaves out empty parts', () => {
  assert.equal(summaryLine({ strong: 12, fading: 3, due: 2, new: 0 }), '12 ideas strong, 3 fading, 2 ready to check');
  assert.equal(summaryLine({ strong: 1, fading: 0, due: 0, new: 0 }), '1 idea strong');
  assert.equal(summaryLine({ strong: 0, fading: 0, due: 1, new: 0 }), '1 idea ready to check');
  assert.equal(summaryLine({ strong: 0, fading: 2, due: 0, new: 1 }), '2 ideas fading, 1 not checked yet');
  assert.equal(summaryLine({ strong: 0, fading: 0, due: 0, new: 0 }), 'No finished lessons yet');
  assert.deepEqual(countTiles([{ status: 'due' }, { status: 'due' }, { status: 'strong' }]), { strong: 1, fading: 0, due: 2, new: 0, total: 3 });
});

test('dueChecks lists due lessons by name, most overdue first, and skips unknown lessons', () => {
  const s = sample();
  s.concepts.zz = concept({ due: daysLater(T, -9) });
  const list = dueChecks(s, ['a', 'b', 'c', 'd', 'e', 'zz'], T, findLesson);
  assert.deepEqual(list.map((x) => x.title), ['Strings', 'Loops', 'If, else']);
  assert.deepEqual(dueChecks({ concepts: {} }, ['a'], T, findLesson), []);
});

test('dueTitle names what is due, with "and N more" after two', () => {
  assert.equal(dueTitle([]), '');
  assert.equal(dueTitle([{ title: 'Loops' }]), 'Due today: Loops');
  assert.equal(dueTitle([{ title: 'Loops' }, { title: 'Lists' }]), 'Due today: Loops and Lists');
  assert.equal(dueTitle([{ title: 'Loops' }, { title: 'Lists' }, { title: 'Sets' }]), 'Due today: Loops, Lists and 1 more');
  assert.equal(dueTitle([], [{ unitTitle: 'Basics' }]), 'Due today: one-week test on Basics');
  assert.equal(dueTitle([{ title: 'Loops' }], [{ unitTitle: 'Basics' }]), 'Due today: Loops and one-week test on Basics');
});

test('dueByDay puts overdue checks on today and groups the next two weeks by day', () => {
  const s = sample();
  s.concepts.f = concept({ due: daysLater(T, 20) }); // beyond 14 days: left out
  const days = dueByDay(s, ['a', 'b', 'c', 'd', 'e', 'f'], T, findLesson, 14);
  assert.deepEqual(days.map((d) => new Date(d.day).getDate()), [3, 8]);
  assert.deepEqual(days[0].titles, ['Strings', 'Loops', 'If, else']); // c (-2d) and e (-1d) are overdue: today, most overdue first
  assert.deepEqual(days[0].titles.slice().sort(), ['If, else', 'Loops', 'Strings']);
  assert.deepEqual(days[1].titles.sort(), ['Print', 'Variables']);
  assert.deepEqual(dueByDay({ concepts: {} }, [], T, findLesson), []);
});

test('icsEscape escapes backslash, semicolon, comma and line breaks', () => {
  assert.equal(icsEscape('a\\b;c,d\ne\r\nf'), 'a\\\\b\\;c\\,d\\ne\\nf');
  assert.equal(icsEscape(null), '');
});

test('icsFold keeps every line at 75 octets or fewer, without splitting a character', () => {
  const long = `DESCRIPTION:${'ä'.repeat(60)}${'x'.repeat(80)}`;
  const folded = icsFold(long);
  const parts = folded.split('\r\n');
  assert.ok(parts.length > 1);
  for (const p of parts) assert.ok(Buffer.byteLength(p, 'utf8') <= 75, p);
  for (const p of parts.slice(1)) assert.equal(p[0], ' ');
  assert.equal(parts.map((p, i) => (i ? p.slice(1) : p)).join(''), long);
  assert.equal(icsFold('SHORT:x'), 'SHORT:x');
});

test('parseTime reads HH:MM and falls back to 18:00', () => {
  assert.deepEqual(parseTime('07:30'), [7, 30]);
  assert.deepEqual(parseTime(''), [18, 0]);
  assert.deepEqual(parseTime('99:00'), [18, 0]);
});

test('buildIcs: valid lines with CRLF, a daily event and one override per day with checks', () => {
  const s = sample();
  const dueDays = dueByDay(s, ['a', 'b', 'c', 'd', 'e'], T, findLesson, 14);
  const text = buildIcs({ time: '07:05', now: T, url: 'https://example.test/app/', appName: 'Test App', host: 'example.test', dueDays });
  assert.ok(text.endsWith('\r\n'));
  assert.ok(!/[^\r]\n/.test(text), 'every line ends with CRLF');
  const lines = text.split('\r\n').slice(0, -1);
  for (const l of lines) assert.ok(Buffer.byteLength(l, 'utf8') <= 75, l);
  // unfold, then every content line is NAME[;params]:value
  const unfolded = text.replace(/\r\n /g, '').split('\r\n').slice(0, -1);
  for (const l of unfolded) assert.match(l, /^[A-Z-]+(;[^:]+)?:/, l);
  assert.equal(unfolded[0], 'BEGIN:VCALENDAR');
  assert.equal(unfolded[unfolded.length - 1], 'END:VCALENDAR');
  const count = (re) => unfolded.filter((l) => re.test(l)).length;
  assert.equal(count(/^BEGIN:VEVENT$/), 3);
  assert.equal(count(/^END:VEVENT$/), 3);
  assert.equal(count(/^BEGIN:VALARM$/), count(/^END:VALARM$/));
  assert.equal(count(/^RRULE:FREQ=DAILY$/), 1);
  assert.equal(count(/^UID:daily-reminder@example\.test$/), 3);
  assert.ok(unfolded.includes('DTSTART:20261203T070500'));
  assert.ok(unfolded.includes('RECURRENCE-ID:20261203T070500'));
  assert.ok(unfolded.includes('RECURRENCE-ID:20261208T070500'));
  assert.ok(unfolded.some((l) => /^DTSTAMP:\d{8}T\d{6}Z$/.test(l)));
  const today = unfolded.find((l) => l.startsWith('DESCRIPTION:Ready for a memory check'));
  assert.ok(today.includes('Strings\\, Loops\\, If\\, else.'), today);
  assert.ok(today.includes('\\n\\nThis list was made on'));
  assert.ok(unfolded.includes('SUMMARY:Memory checks: 3 ideas'));
});

test('buildIcs without due days is the plain daily reminder', () => {
  const text = buildIcs({ time: '18:00', now: T, dueDays: [] });
  assert.equal((text.match(/BEGIN:VEVENT/g) || []).length, 1);
  assert.ok(!text.includes('RECURRENCE-ID'));
  assert.ok(text.includes('DTSTART:20261203T180000'));
  assert.ok(!text.includes('URL:'));
});
