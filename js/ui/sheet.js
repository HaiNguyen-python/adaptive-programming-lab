/**
 * Cheat sheet and glossary (#/sheet): a searchable reference for the current course, built from the lessons
 * themselves (so it is always correct and checked). Each finished lesson shows its goals and its code examples;
 * the glossary collects every term a lesson introduces in bold, with the sentence that explains it.
 *
 * It follows the same rules as lesson notes: a lesson whose memory check (or the unit's one-week test) is due stays
 * closed until the check is done, and lessons not finished yet show only their title. Opening the sheet, searching
 * and opening an entry are logged (`sheet_opened`, `sheet_search`, `sheet_entry`), like `notes_opened`.
 */
import { h, md } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { store } from '../store.js';
import { log } from '../app.js';
import { codeBlock } from './common.js';
import { currentCourse, lockedFor, coursePicker } from './learn.js';
import { isDone } from '../engine/tutor.js';

const plain = (s) => String(s || '').replace(/\*\*|`/g, '');

/** Every term a lesson introduces in **bold**, with the sentence around it. */
export function glossary(course) {
  const seen = new Map();
  for (const lesson of course.lessons) {
    for (const st of lesson.steps) {
      if (st.kind !== 'teach' || !st.text) continue;
      const sentences = st.text.replace(/\n+/g, ' ').split(/(?<=[.!?])\s+/);
      for (const sentence of sentences) {
        for (const m of sentence.matchAll(/\*\*([^*]{2,40})\*\*/g)) {
          const term = m[1].trim();
          const key = term.toLowerCase();
          if (seen.has(key) || /[.!?:]$/.test(term) || term.split(' ').length > 5) continue;
          seen.set(key, { term, text: sentence.trim(), lesson });
        }
      }
    }
  }
  return [...seen.values()].sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' }));
}

function entryText(lesson) {
  return [lesson.title, lesson.concept, ...lesson.goals, ...lesson.steps.filter((s) => s.kind === 'teach').flatMap((s) => [s.title, s.text, s.code])].map(plain).join(' ').toLowerCase();
}

export function sheetPage(root) {
  const state = store.state;
  const course = currentCourse();
  if (!course) { root.replaceChildren(h('div.page', h('p', 'No course is loaded yet.'))); return; }
  log('sheet_opened', { course: course.id });
  let tab = 'sheet';
  let query = '';
  const search = h('input.input.sheet-search', { type: 'search', placeholder: 'Search a word or a function', 'aria-label': 'Search the cheat sheet' });
  const tabs = h('div.seg', { role: 'tablist', 'aria-label': 'Cheat sheet or glossary' });
  const list = h('div.stack-l', { 'aria-live': 'polite' });
  let searchLogged = '';
  let timer = null;
  search.addEventListener('input', () => {
    query = search.value.trim().toLowerCase();
    paint();
    clearTimeout(timer);
    timer = setTimeout(() => { if (query && query !== searchLogged) { searchLogged = query; log('sheet_search', { course: course.id, query: query.slice(0, 60) }); } }, 1200);
  });

  function lessonEntry(lesson) {
    const done = isDone(state, lesson.id);
    const lock = done ? lockedFor(state, lesson) : null;
    const head = h('div.cs-head', h('b', lesson.title), h('span.small.muted', lesson.concept));
    if (!done) return h('div.sheet-entry.is-todo', head, h('p.small.muted', 'Not learned yet. Finish the lesson to see its cheat sheet.'));
    if (lock) return h('div.sheet-entry.is-locked', head, h('p.small', { html: iconSvg('lock') }, lock === 'memory' ? ' A memory check for this lesson is ready. Take it first, from memory; this entry opens again right after.' : lock === 'study' ? ' In this study, this entry opens again after its one-week checks.' : ' The one-week test for this unit is ready. Take it first; this entry opens again right after.'));
    const examples = lesson.steps.filter((s) => s.kind === 'teach' && s.code !== undefined && !s.error);
    const details = h('details.sheet-entry', h('summary.cs-head', h('b', lesson.title), h('span.small.muted', lesson.concept)),
      h('ul.recap-list', lesson.goals.map((g) => h('li', { html: iconSvg('check') }, md(g)))),
      ...examples.map((s) => h('div.sheet-example', s.title ? h('h4', s.title) : null, codeBlock(s.code, course.lang === 'web' ? 'web' : course.lang, s.output !== undefined ? { output: s.output, outLabel: course.lang === 'react' ? 'The page shows' : 'Output' } : {}))));
    details.addEventListener('toggle', () => { if (details.open) log('sheet_entry', { course: course.id, lessonId: lesson.id }); });
    return details;
  }

  function paint() {
    tabs.replaceChildren(...[['sheet', 'Cheat sheet'], ['glossary', 'Glossary']].map(([id, label]) =>
      h(`button${tab === id ? '.is-on' : ''}`, { type: 'button', role: 'tab', 'aria-selected': String(tab === id), onclick: () => { tab = id; paint(); } }, label)));
    if (tab === 'sheet') {
      const units = course.units.map((u) => {
        const lessons = u.lessons.filter((l) => !query || entryText(l).includes(query));
        if (!lessons.length) return null;
        // Finished lessons get their entry; the others are listed in one quiet line, so the sheet stays short.
        const open = lessons.filter((l) => isDone(state, l.id));
        const later = lessons.filter((l) => !isDone(state, l.id));
        return h('section.stack', h('h2.h3', u.title), ...open.map(lessonEntry),
          later.length ? h('p.small.muted.sheet-later', `Not learned yet: ${later.map((l) => l.title).join(' · ')}`) : null);
      }).filter(Boolean);
      list.replaceChildren(...(units.length ? units : [h('p.muted', `Nothing in ${course.title} matches "${query}".`)]));
    } else {
      // The glossary shows terms from finished lessons that are not locked, so it never answers a due check.
      const terms = glossary(course).filter((t) => isDone(state, t.lesson.id) && !lockedFor(state, t.lesson))
        .filter((t) => !query || `${t.term} ${plain(t.text)}`.toLowerCase().includes(query));
      list.replaceChildren(terms.length
        ? h('dl.glossary', ...terms.flatMap((t) => [h('dt', t.term), h('dd', md(t.text), h('span.tiny.muted', `From: ${t.lesson.title}`))]))
        : h('p.muted', query ? `No term matches "${query}".` : 'Terms from the lessons you finish appear here.'));
    }
  }

  root.replaceChildren(h('div.page.page--wide.stack-l.sheet-page', { 'data-accent': course.accent },
    h('div.row-wrap',
      h('h1.grow', `${course.title} cheat sheet`),
      h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: coursePicker, html: iconSvg('down') }, 'Change course')),
    md('Everything from the lessons you have finished, in one place: goals, code examples and the key terms. A lesson with a memory check waiting stays closed until you have taken the check, so the check still shows what you remember.', 'small.muted'),
    h('div.row-wrap', tabs, h('span.grow'), search),
    list));
  paint();
}
