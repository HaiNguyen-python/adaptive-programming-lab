/**
 * Read aloud, with the browser's own speech (speechSynthesis). Nothing is sent anywhere and no spoken text is logged.
 * Where the browser cannot speak, supported() is false and the app shows no Listen controls at all.
 *
 * Rules: a code block is never read out (it is replaced by "code example"); speech stops when the learner moves on
 * (a click, a key, a new page, a closed window).
 */

let cfg = { voice: '', rate: 1, show: true };
let token = 0;                 // changes with every speak() and stop(), so late events from an old utterance are ignored
let active = null;             // { owner } while speaking
const watchers = new Set();
let wired = false;

const synth = () => (typeof window !== 'undefined' && window.speechSynthesis) || null;

/** Can this browser read text aloud? */
export function supported() {
  return !!(synth() && typeof window.SpeechSynthesisUtterance === 'function');
}

/** Should Listen buttons be shown? (supported, and not switched off in Settings) */
export function enabled() { return supported() && cfg.show !== false; }

export function configureSpeech(next = {}) {
  cfg = {
    voice: typeof next.voice === 'string' ? next.voice : cfg.voice,
    rate: Number.isFinite(Number(next.rate)) && next.rate !== undefined ? Math.min(1.3, Math.max(0.7, Number(next.rate))) : cfg.rate,
    show: next.show === undefined ? cfg.show : next.show !== false,
  };
}

// ---------------------------------------------------------------- plain text from the app's tiny markdown

const WORDS = [
  ['===', ' is exactly equal to '], ['!==', ' is not exactly equal to '], ['==', ' is equal to '], ['!=', ' is not equal to '],
  ['<=', ' is less than or equal to '], ['>=', ' is greater than or equal to '], ['=>', ' arrow '], ['->', ' arrow '],
  ['&&', ' and '], ['||', ' or '], ['**', ' to the power of '], ['//', ' integer divide '], ['++', ' plus plus '], ['--', ' minus minus '],
  ['()', ' open and close brackets '], ['[]', ' empty square brackets '], ['{}', ' empty curly brackets '],
  ['=', ' equals '], ['+', ' plus '], ['*', ' times '], ['/', ' divided by '], ['%', ' remainder '], ['<', ' less than '], ['>', ' greater than '],
  ['(', ' open bracket '], [')', ' close bracket '], ['[', ' open square bracket '], [']', ' close square bracket '],
  ['{', ' open curly bracket '], ['}', ' close curly bracket '], ['"', ' quote '], ["'", ' quote '], ['`', ' '],
  [':', ' colon '], [';', ' semicolon '], [',', ' comma '], ['#', ' hash '], ['!', ' not '], ['&', ' and '], ['|', ' bar '],
  ['_', ' '], ['\\', ' backslash '], ['~', ' tilde '], ['@', ' at '], ['$', ' dollar '], ['^', ' caret '],
];
const WORD_RE = new RegExp(WORDS.map(([k]) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
const WORD_MAP = new Map(WORDS);

/** A short piece of code (an inline `code` span or a code answer) as words a voice can say. */
export function codeWords(code) {
  const s = String(code || '').trim();
  if (!s) return '';
  if (s.length > 60 || s.includes('\n')) return 'a code example';
  return s
    .replace(/(\w)\.(?=[A-Za-z_])/g, '$1 dot ')      // names: print dot upper, not "print. upper"
    .replace(/(\d)\.(\d)/g, '$1 point $2')
    .replace(/(^|[\s(])-(?=\d)/g, '$1minus ')
    .replace(/ - /g, ' minus ')
    .replace(/(\w)-(?=\w)/g, '$1 minus ')
    .replace(WORD_RE, (m) => WORD_MAP.get(m) || m)
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The lesson's tiny markdown as plain, speakable text: `inline code` is read in words, **bold** loses its stars,
 * and a code block (a fenced block or any long or multi-line code) becomes "code example".
 */
export function plainText(text) {
  let s = String(text || '').replace(/\r/g, '');
  s = s.replace(/```[\s\S]*?(```|$)/g, '\n\nCode example.\n\n');
  s = s.replace(/`([^`\n]+)`/g, (_, c) => codeWords(c));
  s = s.replace(/\*\*(.+?)\*\*/gs, '$1').replace(/\*\*/g, '').replace(/`/g, '');
  const paras = s.split(/\n{2,}/).map((p) => p.replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  return paras.map((p) => (/[.!?:;]["')]?$/.test(p) ? p : `${p}.`)).join(' ');
}

/** What a teach card says: title, text, "code example" when there is code, and the note. Never the code itself. */
export function teachSpeech(step) {
  if (!step) return '';
  const parts = [];
  if (step.title) parts.push(plainText(step.title));
  if (step.text) parts.push(plainText(step.text));
  if (step.code !== undefined) parts.push('There is a code example on the screen.');
  if (step.note) parts.push(plainText(step.note));
  return parts.filter(Boolean).join(' ');
}

/**
 * What a question says: the prompt and the answer choices, and nothing else. Never the answer, the explanation or the
 * reason. choices: the visible choice texts (or null); mono: the choices are code.
 */
export function questionSpeech(item, choices = null, mono = false) {
  if (!item) return '';
  const parts = [plainText(item.prompt)];
  if (item.code !== undefined && item.code !== null && item.code !== '') parts.push('There is a code example on the screen.');
  if (Array.isArray(choices) && choices.length) {
    parts.push('The choices are:');
    choices.forEach((c, i) => parts.push(`Choice ${i + 1}. ${mono ? codeWords(c) : plainText(c)}`.replace(/\.?$/, '.')));
  }
  return parts.filter(Boolean).join(' ');
}

// ---------------------------------------------------------------- voices

/** Voices for a language, local ones first. */
export function voices(lang = 'en') {
  const s = synth();
  if (!s || typeof s.getVoices !== 'function') return [];
  const base = String(lang).toLowerCase().split('-')[0];
  const all = (s.getVoices() || []).filter((v) => String(v.lang || '').toLowerCase().replace('_', '-').split('-')[0] === base);
  return all.sort((a, b) => (b.localService ? 1 : 0) - (a.localService ? 1 : 0) || (b.default ? 1 : 0) - (a.default ? 1 : 0) || String(a.name).localeCompare(String(b.name)));
}

/** The chosen voice if it is still there, else the best local voice for the language. */
export function pickVoice(lang = 'en', wantedUri = cfg.voice) {
  const list = voices(lang);
  return list.find((v) => wantedUri && v.voiceURI === wantedUri) || list[0] || null;
}

/** Run fn when the list of voices arrives (some browsers load it late). Returns a function that stops listening. */
export function onVoices(fn) {
  const s = synth();
  if (!s || typeof s.addEventListener !== 'function') return () => {};
  s.addEventListener('voiceschanged', fn);
  return () => s.removeEventListener('voiceschanged', fn);
}

// ---------------------------------------------------------------- speaking

/** Be told whenever speaking starts or stops: fn(speaking, owner). Returns an unsubscribe function. */
export function onSpeechChange(fn) { watchers.add(fn); return () => watchers.delete(fn); }
export function isSpeaking() { return !!active; }
export function speakingOwner() { return active ? active.owner : null; }

function tell() { for (const fn of [...watchers]) { try { fn(!!active, active ? active.owner : null); } catch { /* a listener must not stop the speech */ } } }

/** Break long text at sentence ends: some browsers cut off a long utterance after about 15 seconds. */
export function chunks(text, max = 220) {
  const out = [];
  for (const sentence of String(text || '').match(/[^.!?]+[.!?]*\s*/g) || []) {
    let s = sentence.trim();
    while (s.length > max) {
      let cut = s.lastIndexOf(' ', max);
      if (cut < 40) cut = max;
      out.push(s.slice(0, cut).trim());
      s = s.slice(cut).trim();
    }
    if (s) out.push(s);
  }
  return out;
}

/** Stop speaking now. Safe to call at any time. */
export function stop() {
  const s = synth();
  const was = active;
  token++;
  active = null;
  if (s && typeof s.cancel === 'function') { try { s.cancel(); } catch { /* nothing to cancel */ } }
  if (was) tell();
}

/** Speak plain text. owner: the element that started it (speech stops if it leaves the page). Returns true if it started. */
export function speak(text, { owner = null, lang = 'en' } = {}) {
  if (!supported()) return false;
  const parts = chunks(text);
  if (!parts.length) return false;
  wire();
  stop();
  const mine = ++token;
  active = { owner };
  const voice = pickVoice(lang);
  const s = synth();
  parts.forEach((part, i) => {
    const u = new window.SpeechSynthesisUtterance(part);
    u.lang = voice ? voice.lang : 'en-US';
    if (voice) u.voice = voice;
    u.rate = cfg.rate;
    const done = () => { if (token === mine && i === parts.length - 1) { active = null; tell(); } };
    u.onend = done;
    u.onerror = () => { if (token === mine) { active = null; tell(); } };
    s.speak(u);
  });
  tell();
  return true;
}

/** Stop when the learner moves on, so speech never carries on over the next screen. */
function wire() {
  if (wired || typeof document === 'undefined') return;
  wired = true;
  const isListen = (t) => t && t.closest && t.closest('[data-speech]');
  window.addEventListener('hashchange', stop);
  window.addEventListener('pagehide', stop);
  // Any click or key press on something else (answering, continuing, closing a sheet) ends the reading.
  document.addEventListener('click', (e) => { if (active && !isListen(e.target)) stop(); }, true);
  document.addEventListener('keydown', (e) => {
    if (!active || isListen(e.target)) return;
    if (e.key === 'Enter' || e.key === 'Escape' || /^[1-9]$/.test(e.key)) stop();
  }, true);
  if (typeof window.MutationObserver === 'function') {
    new window.MutationObserver(() => { if (active && active.owner && !active.owner.isConnected) stop(); })
      .observe(document.body, { childList: true, subtree: true });
  }
}
