// The four career courses (Data Engineering & AI, Cybersecurity, Software Engineering, Game Development): each is
// registered with its language, colour, logo and a learning path, and its lessons match the syllabus of its brief
// (docs/*_BRIEF.md), so a renamed or missing lesson (which would orphan saved progress) fails here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { COURSES } from '../content/index.js';
import { PATHS } from '../js/paths.js';
import { ACCENT_COLORS } from '../js/ui/share-card.js';

const CAREER = [
  { id: 'dataeng', lang: 'python', prefix: 'de-', brief: 'DATAENG_BRIEF.md' },
  { id: 'security', lang: 'python', prefix: 'sec-', brief: 'SECURITY_BRIEF.md' },
  { id: 'swe', lang: 'typescript', prefix: 'se-', brief: 'SWE_BRIEF.md' },
  { id: 'gamedev', lang: 'javascript', prefix: 'gd-', brief: 'GAMEDEV_BRIEF.md' },
];
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

for (const spec of CAREER) {
  test(`${spec.id}: registered with its language, colour, logo and a learning path`, () => {
    const c = COURSES.find((x) => x.id === spec.id);
    assert.ok(c, 'in the registry');
    assert.equal(c.lang, spec.lang);
    assert.equal(c.accent, spec.id);
    assert.ok(existsSync(new URL(`../assets/img/langs/${spec.id}.svg`, import.meta.url)), 'logo file');
    assert.match(read('../css/app.css'), new RegExp(`--lang-${spec.id}:`));
    assert.match(read('../css/app.css'), new RegExp(`\\[data-theme="night"\\] \\[data-accent="${spec.id}"\\]`));
    assert.match(read('../css/logos.css'), new RegExp(`data-logo="${spec.id}"`));
    assert.ok(ACCENT_COLORS[spec.id], 'share card colour');
    assert.ok(PATHS.some((p) => p.courses.includes(spec.id)), 'on a learning path');
  });

  test(`${spec.id}: lessons match the syllabus in docs/${spec.brief}`, async () => {
    const course = (await COURSES.find((x) => x.id === spec.id).load()).default;
    const brief = read(`../docs/${spec.brief}`);
    const syllabus = [...brief.matchAll(new RegExp(`^\\| \`(${spec.prefix}[a-z0-9-]+)\` \\|`, 'gm'))].map((m) => m[1]);
    const units = [...brief.matchAll(/^### Unit \d+, .*\(`([a-z]+-u\d+)`\)$/gm)].map((m) => m[1]);
    assert.ok(syllabus.length >= 30, 'the brief lists the lessons');
    assert.deepEqual(course.units.map((u) => u.id), units, 'unit ids in order');
    const ids = course.units.flatMap((u) => u.lessons.map((l) => l.id));
    assert.deepEqual(ids, syllabus, 'lesson ids in syllabus order');
    for (const u of course.units) {
      assert.notEqual(u.title, 'TODO');
      assert.notEqual(u.blurb, 'TODO');
      for (const l of u.lessons) {
        assert.equal((l.pool || []).length, 10, `${l.id}: pool of 10`);
        assert.ok(l.worked, `${l.id}: worked example`);
        assert.ok(l.steps.some((s) => s.kind === 'write'), `${l.id}: a write task`);
      }
    }
  });
}
