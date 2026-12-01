/** First-run welcome: who you are, what to learn, how much, and how Nova helps. Also used to add a learner. */
import { h, md } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { novaSvg, NOVA_COLORS, svgEl } from '../lib/art.js';
import { store, save, createProfile } from '../store.js';
import { applyLook, log } from '../app.js';
import * as catalog from '../catalog.js';
import { APP, STUDY_INFO } from '../config.js';
import { enrol, getPendingStudy, setPendingStudy } from '../study.js';
import { DATA_VERSION } from '../engine/help-policy.js';
import { signInSheet } from './account-ui.js';
import { ensureLearner } from '../account.js';
import { GOALS } from '../engine/rewards.js';
import { GOAL_OPTIONS, recommend } from '../engine/recommend.js';

const HOW = [
  ['target', 'You try first', 'Thinking before you get help is what makes new ideas stick.'],
  ['bulb', 'Nova nudges, but never tells', 'You get a hint, a hint to explain back, or a similar worked example. Not the answer.'],
  ['solo', 'You prove it on your own', 'After help comes one question with no help, to show what you can really do.'],
  ['memory', 'Nova checks again later', 'The next day and one week later. That is how you know it lasted.'],
];

const firstTitles = new Map();

/** Title of a course's first lesson, from the loaded course or (before it is loaded) from its content module. */
export async function firstLessonTitle(meta) {
  const loaded = catalog.getCourse(meta.id);
  if (loaded) return loaded.lessons[0].title;
  if (!firstTitles.has(meta.id)) {
    firstTitles.set(meta.id, Promise.resolve().then(() => meta.load()).then((m) => {
      const u = m.default && m.default.units && m.default.units.find((x) => x.lessons && x.lessons.length);
      return u ? u.lessons[0].title : null;
    }).catch(() => null));
  }
  return firstTitles.get(meta.id);
}

export function openWelcome({ onDone, onCancel }) {
  const list = catalog.courseMetas();
  const data = { name: '', color: 'ember', course: list[0] ? list[0].id : null, knows: false, aim: null, aimView: 'ask', goal: 50, helpMode: 'adaptive', study: getPendingStudy(), agreed: false };
  // A study link adds an information-and-consent step and takes the help choice out of the learner's hands.
  const stepNames = () => (data.study ? ['hero', 'consent', 'name', 'aim', 'course', 'goal', 'how'] : ['hero', 'name', 'aim', 'course', 'goal', 'how']);
  const last = () => stepNames().length - 1;
  let step = 0;
  const root = h('div.welcome', { role: 'dialog', 'aria-modal': 'true', 'aria-label': `Welcome to ${APP.name}` });
  document.body.append(root);
  const appEl = document.getElementById('app');
  if (appEl) appEl.inert = true;
  const closeRoot = () => { root.remove(); if (appEl) appEl.inert = false; };

  const choice = (on, onclick, title, sub, left) => h(`button.choice${on ? '.is-on' : ''}`, { type: 'button', 'aria-pressed': on ? 'true' : 'false', onclick },
    left || null, h('span.grow', h('b', title), sub ? h('span.sub', sub) : null));

  /** Declining (or a link without a participant code) clears the study completely, also for later learners. */
  function declineStudy() {
    data.study = null;
    data.agreed = false;
    step = 1;
    setPendingStudy(null);
    if (location.search) history.replaceState(null, '', location.pathname + location.hash);
  }

  /** The goal question, the recommendation, and the list to pick another course. */
  function aimBody() {
    const metaOf = (id) => list.find((c) => c.id === id);
    if (data.aimView === 'ask') {
      return h('div.welcome-body.aim',
        h('h1.step-title', 'What would you like to do?'),
        h('p.aim-lead', 'Pick the one that sounds best. Nova will suggest where to start.'),
        h('div.choices.aim-choices', GOAL_OPTIONS.map((g) => choice(g.id === data.aim, () => { data.aim = g.id; data.course = recommend(g.id, list).course.id; data.aimView = 'result'; render(); },
          g.label, g.sub, h('span.aim-ic', { html: iconSvg(g.icon, 'ic') })))),
        h('p.small.muted', 'You can skip this and choose a course yourself.'));
    }
    if (data.aimView === 'pick') {
      return h('div.welcome-body',
        h('h1.step-title', 'Choose a course'),
        h('div.choices', list.map((c) => choice(c.id === data.course, () => { data.course = c.id; data.aimView = 'result'; render(); }, c.title, c.tagline, h('span.glyph', { 'data-accent': c.accent, style: { background: 'var(--accent)', color: 'var(--accent-ink)' } }, c.glyph)))));
    }
    const rec = recommend(data.aim, list);
    const c = metaOf(data.course) || rec.course;
    const own = c.id !== rec.course.id;
    const lessonLine = h('p.aim-lesson', { 'aria-live': 'polite' });
    firstLessonTitle(c).then((t) => { if (t) { lessonLine.replaceChildren(h('span', 'First lesson'), h('b', t)); } });
    return h('div.welcome-body.aim',
      h('p.aim-kicker', own ? 'Your choice' : 'Nova suggests'),
      h('div.aim-card', { 'data-accent': c.accent },
        h('div.aim-head',
          h('span.glyph.glyph--lg', c.glyph),
          h('div', h('h1.aim-title', c.title), rec.path ? h('span.tag.aim-path', `${rec.path.title} path`) : null)),
        h('p.aim-why', own ? c.tagline : rec.reason),
        lessonLine),
      h('div.aim-know', { role: 'group', 'aria-label': 'Have you done this before?' },
        h('b', 'Have you done this before?'),
        h('div.aim-chips',
          h(`button.know-chip${!data.knows ? '.is-on' : ''}`, { type: 'button', 'aria-pressed': String(!data.knows), onclick: () => { data.knows = false; render(); } }, 'I am new to this'),
          h(`button.know-chip${data.knows ? '.is-on' : ''}`, { type: 'button', 'aria-pressed': String(data.knows), onclick: () => { data.knows = true; render(); } }, 'I know some already'))),
      h('div.aim-links',
        h('button.btn.btn--quiet.btn--sm', { type: 'button', onclick: () => { data.aimView = 'pick'; render(); } }, 'Choose a different course'),
        h('button.btn.btn--quiet.btn--sm', { type: 'button', onclick: () => { data.aimView = 'ask'; render(); } }, 'Change my goal')));
  }

  function body() {
    const which = stepNames()[step];
    if (which === 'consent') {
      const s = data.study;
      if (!s.pid) {
        // Without a participant code the data could not be linked to the participant, so nobody is enrolled.
        return h('div.welcome-body',
          h('h1.step-title', STUDY_INFO.title),
          md(`This link is for the study **${s.id}**, but it has no participant code, so you cannot be enrolled with it. Ask the researcher for your personal link, or use the app without taking part.`),
          h('button.btn.btn--ghost', { type: 'button', onclick: () => { declineStudy(); render(); } }, 'Use the app without taking part'));
      }
      const box = h('input', { type: 'checkbox', id: 'consent-box', checked: data.agreed, onchange: () => { data.agreed = box.checked; render(); } });
      return h('div.welcome-body',
        h('h1.step-title', STUDY_INFO.title),
        md(`This app is used in the study **${s.id}**. Your code is **${s.pid || 'not set'}**. It is used instead of your name.`),
        md('**What is recorded:** your answers, when you ask for help and which kind, the confidence you rate, what you write when you explain a hint or chat with Nova, and your results on later memory checks.'),
        s.upload !== false
          ? md('**Where it goes:** it is saved on this device and sent automatically to the research database of the study (Supabase, in the EU), under your code only. Your name stays on this device. Only the researcher can read the data.')
          : md('**Where it is kept:** only on this device. Nothing is sent anywhere. At the end you may send the file you download in Settings to the researcher.'),
        md('**Your choice:** taking part is voluntary. You can stop at any time and remove everything in Settings.'),
        STUDY_INFO.contact ? md(`**Contact:** ${STUDY_INFO.contact}`) : null,
        STUDY_INFO.ethics ? md(STUDY_INFO.ethics, 'small.muted') : null,
        h('label.row', { for: 'consent-box', style: { gap: '10px', alignItems: 'flex-start' } }, box, h('span', 'I have read this and I agree to take part.')),
        h('button.btn.btn--quiet', { type: 'button', onclick: () => { declineStudy(); render(); } }, 'No thanks, I only want to use the app'));
    }
    if (which === 'hero') {
      const names = list.map((c) => c.title);
      // With many courses, name the best-known few and count the rest.
      const shown = names.length > 6 ? [...names.slice(0, 5), `${names.length - 5} more`] : names;
      const langs = shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}` : shown[0] || 'code';
      return h('div.welcome-body',
        svgEl(novaSvg('cheer', data.color)),
        h('h1.hero-title', 'Learn to code.', h('br'), 'Make it stick.'),
        h('p.hero-sub', `Short lessons in ${langs} that adapt to you. Nova, your guide, gives you a nudge when you are stuck, then checks later that it really stuck.`),
        // First run on this device: someone with an account can bring their progress here instead of starting over.
        !store.state && !data.study ? h('button.btn.btn--quiet.welcome-account', { type: 'button', onclick: () => signInSheet({
          mode: 'in',
          // Signed in: bring the account's progress, or (an account with no progress yet) make a learner from the
          // account, then go straight to the main page.
          onDone: async () => {
            try { await ensureLearner({ defaultCourse: data.course }); } catch { /* falls back to the welcome steps */ }
            if (store.state && store.state.onboarded) { applyLook(); closeRoot(); onDone({ placement: false }); }
          },
        }) }, 'I already have an account') : null);
    }
    if (which === 'name') {
      const input = h('input.input', { type: 'text', maxlength: '24', autocomplete: 'off', placeholder: 'A first name or a nickname', value: data.name, 'aria-label': 'Your name', 'data-autofocus': '' });
      input.addEventListener('input', () => { data.name = input.value; });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && !e.repeat) { e.preventDefault(); e.stopPropagation(); setTimeout(() => go(1), 0); } });
      const preview = h('div', { html: novaSvg('happy', data.color) });
      const swatches = h('div.swatches', { role: 'group', 'aria-label': 'Colour for Nova' }, Object.entries(NOVA_COLORS).map(([id, c]) => h(`button.swatch${id === data.color ? '.is-on' : ''}`, {
        type: 'button', 'aria-label': c.name, 'aria-pressed': id === data.color ? 'true' : 'false', style: { '--c': c.edge },
        onclick: (e) => {
          data.color = id;
          preview.innerHTML = novaSvg('happy', id);
          for (const b of e.currentTarget.parentElement.children) { b.classList.toggle('is-on', b === e.currentTarget); b.setAttribute('aria-pressed', b === e.currentTarget ? 'true' : 'false'); }
        },
      })));
      return h('div.welcome-body', preview,
        h('div.field', h('label', { style: { fontSize: '1.3rem', fontWeight: '700' } }, 'What should Nova call you?'), input, h('span.small.muted', 'Your name stays on this device.')),
        h('div.field', h('label', 'Pick a colour for Nova'), swatches));
    }
    if (which === 'aim') return aimBody();
    if (which === 'course') {
      return h('div.welcome-body',
        h('h1.step-title', 'What do you want to learn first?'),
        h('div.choices', list.map((c) => choice(c.id === data.course, () => { data.course = c.id; render(); }, c.title, c.tagline, h('span.glyph', { 'data-accent': c.accent, style: { background: 'var(--accent)', color: 'var(--accent-ink)' } }, c.glyph)))),
        h('h3', { style: { marginTop: '8px' } }, 'Have you done this before?'),
        h('div.choices',
          choice(!data.knows, () => { data.knows = false; render(); }, 'I am new to this', 'Start with the very first lesson.'),
          choice(data.knows, () => { data.knows = true; render(); }, 'I know some already', 'Nova asks a few questions and skips what you know.')),
        h('p.small.muted', 'You can switch courses any time.'));
    }
    if (which === 'goal') {
      return h('div.welcome-body',
        h('h1.step-title', 'How much do you want to learn each day?'),
        h('div.choices', GOALS.map((g) => choice(g.xp === data.goal, () => { data.goal = g.xp; render(); }, g.label, `${g.xp} XP, ${g.note}`, h('span', { html: iconSvg('target', 'ic') })))),
        h('p.small.muted', 'A little every day beats a lot once a week. You can change this later.'));
    }
    return h('div.welcome-body',
      h('h1.step-title', 'How Nova helps you learn'),
      h('div.how', HOW.map(([ic, title, text]) => h('div.how-row', h('div.ic', { html: iconSvg(ic) }), h('div', h('b', title), h('span', text))))),
      data.study ? h('p.small.muted', data.study.upload !== false
        ? 'In this study Nova sets how help is chosen for you. What you do is saved on this device and sent to the research database under your code, as you agreed.'
        : 'In this study Nova sets how help is chosen for you. Everything you do here is saved on this device only.') : [
        h('h3', { style: { marginTop: '6px' } }, 'How should Nova choose the help?'),
        h('div.choices',
          choice(data.helpMode === 'adaptive', () => { data.helpMode = 'adaptive'; render(); }, 'Adapt it to me (recommended)', 'Nova tries each kind of help now and then, and learns which one works best for you.'),
          choice(data.helpMode === 'fixed', () => { data.helpMode = 'fixed'; render(); }, 'Always the same order', 'A hint, then a more specific hint, then a worked example.')),
        h('p.small.muted', 'Everything you do here is saved on this device only. You can change all of this in Settings.')]);
  }

  function finish() {
    const state = createProfile({ name: data.name, color: data.color });
    state.settings.dailyGoal = data.goal;
    state.settings.helpMode = data.helpMode;
    let study = null;
    if (data.study) study = enrol(state, data.study, { consentAt: Date.now(), consentVersion: STUDY_INFO.version });
    state.course = data.course;
    state.goal = data.aim || null;
    state.onboarded = true;
    save();
    applyLook();
    if (study) {
      log('study_enrolled', { study: study.id, pid: study.pid, cond: study.cond, assignment: study.assignment, pAssign: study.pAssign, requested: study.requested, consentVersion: study.consentVersion, arms: study.arms, floor: study.floor });
      setPendingStudy(null);
      if (location.search) history.replaceState(null, '', location.pathname + location.hash);
    }
    log('onboarded', { goal: data.aim || null, course: data.course, knows: data.knows, goal: data.goal, helpMode: state.settings.helpMode, tzOffsetMin: new Date().getTimezoneOffset(), dataVersion: DATA_VERSION });
    closeRoot();
    onDone({ placement: data.knows });
  }

  function go(d) {
    if (d > 0 && stepNames()[step] === 'consent' && (!data.agreed || !data.study.pid)) return;
    if (d > 0 && step === last()) { finish(); return; }
    if (d < 0 && step === 0) { if (onCancel) { closeRoot(); onCancel(); } return; }
    const here = stepNames()[step];
    // Inside the goal step: Back returns to the previous view, Continue without a goal skips the question.
    if (here === 'aim' && d < 0 && data.aimView !== 'ask') { data.aimView = data.aimView === 'pick' ? 'result' : 'ask'; render(); return; }
    if (here === 'aim' && d > 0 && data.aimView === 'pick') { data.aimView = 'result'; render(); return; }
    if (here === 'aim' && d > 0 && data.aimView === 'ask' && data.aim) { data.aimView = 'result'; render(); return; }
    if (here === 'aim' && d > 0 && data.aimView === 'ask' && !data.aim) { step += 1; render(); return; }
    step += d;
    // A goal already chose the course, so the course step is not shown (going back lands on the recommendation).
    if (stepNames()[step] === 'course' && data.aim) step += d;
    render();
  }

  function render() {
    const back = step > 0 || onCancel ? h('button.btn.btn--ghost', { type: 'button', onclick: () => go(-1) }, step === 0 ? 'Cancel' : 'Back') : null;
    const which = stepNames()[step];
    const skipping = which === 'aim' && data.aimView === 'ask' && !data.aim;
    const nextLabel = step === 0 ? 'Get started' : step === last() ? 'Start learning' : skipping ? 'Skip for now' : which === 'aim' && data.aimView === 'result' ? 'Sounds good' : 'Continue';
    const nextBtn = h(`button.btn.${skipping ? 'btn--ghost' : 'btn--primary'}.btn--lg`, { type: 'button', style: { flex: '1' }, disabled: stepNames()[step] === 'consent' && (!data.agreed || !data.study.pid), onclick: () => go(1) }, nextLabel);
    root.replaceChildren(h('div.welcome-in',
      h('div.welcome-dots', { 'aria-hidden': 'true' }, Array.from({ length: last() + 1 }, (_, i) => h(`i${i <= step ? '.is-on' : ''}`))),
      body(),
      h('div.row.welcome-foot', back, nextBtn)));
    const focus = root.querySelector('[data-autofocus]');
    if (focus) focus.focus(); else nextBtn.focus({ preventScroll: true });
    root.scrollTop = 0;
  }

  render();
}
