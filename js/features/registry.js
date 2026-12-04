/**
 * Growth features (projects, practice gym, memory map, story mode, missions, portfolio, interview practice, Teach
 * Nova, 2-minute mode, class goals, due banner). Each feature lives in its own module under js/features/ and plugs
 * into the app only through the hooks below, so features stay independent of each other and of the core screens.
 *
 * Every feature is OFF in a study (featuresOn): a study measures unaided learning with planned practice only, and
 * extra practice, stories or missions before the delayed checks would confound it. The hooks are not even called
 * then. Each hook is called inside try / catch: a broken feature never breaks a core screen.
 *
 * Hooks (all optional; each function gets one context object and returns a DOM element, an array, or null):
 *   notices      ({ state, course })              rows above the course map on Learn (use noticeRow-like markup)
 *   sideCards    ({ state, course })              cards in the Learn side column (wide screens)
 *   todayItems   ({ state, course })              { icon, title, sub, go } entries for "Today's plan"
 *   unitExtras   ({ state, course, unit, index }) elements shown under a unit's header on the course map
 *   lessonActions({ state, course, lesson, status, close }) buttons in a lesson's sheet (close() closes the sheet)
 *   meCards      ({ state })                      cards in a "Your work" section on Me
 *   pages        { id: (el) => void }             extra pages at #/<id> (lazy-import heavy code inside); registerPage
 *   nav          [{ id, label, icon }]            entries in the main navigation (the page must be in `pages`)
 *   drillSummary { kind: ({ session, state, finish }) => element }  extra lines on the summary of a drill session
 *                (finish() leaves the summary exactly like its main button, then the player's onClose runs)
 *
 * Events (listen with on(name, fn); never in a study):
 *   itemChecked  { state, session, entry, item, correct, attempt, answer }  after every graded attempt in the player
 *                (answer: the learner's code or answer text). Listeners must be quick and must not throw.
 */
export const registry = {
  notices: [], sideCards: [], todayItems: [], unitExtras: [], lessonActions: [], meCards: [],
  pages: {}, openPages: new Set(), nav: [], drillSummary: {},
};

/** Growth features are for normal learning only, never in a study. */
export const featuresOn = (state) => !!state && !state.study;

/** Call every function of a hook list; flatten arrays and drop empties. Errors are logged, never thrown. */
export function collect(name, ctx) {
  if (!featuresOn(ctx && ctx.state)) return [];
  const out = [];
  for (const fn of registry[name] || []) {
    try {
      const r = fn(ctx);
      if (Array.isArray(r)) out.push(...r.filter(Boolean)); else if (r) out.push(r);
    } catch (e) { console.error(`feature hook ${name} failed`, e); }
  }
  return out;
}

export function register(name, fn) { registry[name].push(fn); }
/** An extra page at #/<id>. `open: true` lets it show before onboarding and in a study (for example a shared portfolio). */
export function registerPage(id, page, { open = false } = {}) { registry.pages[id] = page; if (open) registry.openPages.add(id); }
export function registerNav(entry) { registry.nav.push(entry); }
export function registerDrillSummary(kind, fn) { registry.drillSummary[kind] = fn; }

const listeners = {};
/** Listen to a feature event (see the list above). */
export function on(name, fn) { (listeners[name] || (listeners[name] = [])).push(fn); }
/** Called by the core screens; does nothing in a study. */
export function emitFeature(name, payload) {
  if (!featuresOn(payload && payload.state)) return;
  for (const fn of listeners[name] || []) { try { fn(payload); } catch (e) { console.error(`feature event ${name} failed`, e); } }
}
