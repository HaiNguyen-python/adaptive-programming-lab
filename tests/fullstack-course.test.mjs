import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSES } from '../content/index.js';
import course from '../content/fullstack/index.js';

/** The fixed syllabus: saved progress and research data depend on these ids (docs/FULLSTACK_BRIEF.md). */
const SYLLABUS = {
  'fs-u1': ['fs-client-server', 'fs-urls', 'fs-http-messages', 'fs-status-codes'],
  'fs-u2': ['fs-json', 'fs-json-shapes', 'fs-query-forms', 'fs-build-parser'],
  'fs-u3': ['fs-handler', 'fs-routing', 'fs-path-params', 'fs-middleware'],
  'fs-u4': ['fs-resources', 'fs-crud-api', 'fs-validation-errors', 'fs-pagination'],
  'fs-u5': ['fs-tables', 'fs-sql-queries', 'fs-injection', 'fs-relations'],
  'fs-u6': ['fs-render-html', 'fs-escape', 'fs-async', 'fs-fetch-states'],
  'fs-u7': ['fs-passwords', 'fs-sessions', 'fs-auth', 'fs-web-security'],
  'fs-u8': ['fs-testing', 'fs-config-logging', 'fs-caching', 'fs-deploy'],
  'fs-u9': ['fs-capstone-1', 'fs-capstone-2', 'fs-capstone-3'],
};

test('the Full-Stack course is registered as a JavaScript course with its own accent', () => {
  const meta = COURSES.find((c) => c.id === 'fullstack');
  assert.ok(meta);
  assert.equal(meta.lang, 'javascript');
  assert.equal(meta.accent, 'fullstack');
  assert.ok(meta.title && meta.tagline && meta.glyph);
});

test('unit and lesson ids match the fixed syllabus, in order', () => {
  assert.deepEqual(course.units.map((u) => u.id), Object.keys(SYLLABUS));
  for (const u of course.units) assert.deepEqual(u.lessons.map((l) => l.id), SYLLABUS[u.id], u.id);
});

test('every lesson has the full structure the platform expects', () => {
  for (const u of course.units) {
    for (const l of u.lessons) {
      const at = `${l.id}`;
      assert.ok(l.title && l.title.length <= 52, `${at}: title up to 52 characters`);
      assert.ok(l.concept, `${at}: concept`);
      assert.ok(l.goals && l.goals.length >= 1 && l.goals.length <= 3, `${at}: 1 to 3 goals`);
      assert.ok(l.steps.length >= 9 && l.steps.length <= 14, `${at}: ${l.steps.length} steps`);
      assert.equal(l.steps[0].kind, 'teach', `${at}: starts with a teach card`);
      assert.equal(l.steps[l.steps.length - 1].kind === 'write' || l.steps.some((s) => s.kind === 'write'), true, `${at}: has a write task`);
      assert.equal(l.pool.length, 10, `${at}: pool of 10`);
      assert.ok(l.worked && l.worked.title && l.worked.steps.length >= 3, `${at}: worked example`);
      for (const s of l.steps) {
        if (['fill', 'order', 'write'].includes(s.kind)) assert.equal((s.hints || []).length, 2, `${at}: two hints on ${s.kind}`);
        if (!['teach', 'trace'].includes(s.kind)) assert.ok(s.explain, `${at}: explain on ${s.kind}`);
      }
      for (const s of l.pool) assert.ok(['mcq', 'predict', 'fill', 'spot'].includes(s.kind), `${at}: pool kind ${s.kind}`);
    }
  }
});

test('step ids inside a lesson are unique and real-tool cards never run', () => {
  for (const u of course.units) {
    for (const l of u.lessons) {
      const ids = l.steps.filter((s) => s.id).map((s) => s.id);
      assert.equal(new Set(ids).size, ids.length, `${l.id}: duplicate step ids`);
      for (const s of l.steps) {
        if (s.kind === 'teach' && /\b(app\.(get|post|use|listen)\(|process\.env|bcrypt)/.test([].concat(s.code || []).join('\n'))) {
          assert.equal(s.norun, true, `${l.id}: a real-tool card must be norun`);
        }
      }
    }
  }
});

test('no snippet uses things the practice window cannot do', () => {
  const banned = /\b(require\(|import\s|Date\.now|new Date\(|Math\.random|setTimeout|setInterval|process\.|fetch\(|XMLHttpRequest|document\.|window\.)/;
  for (const u of course.units) {
    for (const l of u.lessons) {
      for (const s of [...l.steps, ...l.pool]) {
        if (s.norun) continue;
        const code = [].concat(s.code || []).join('\n') + '\n' + [].concat(s.solution || []).join('\n') + '\n' + [].concat(s.starter || []).join('\n');
        const m = banned.exec(code);
        assert.equal(m, null, `${l.id} ${s.id || s.kind}: runnable code uses ${m && m[0]}`);
      }
    }
  }
});
