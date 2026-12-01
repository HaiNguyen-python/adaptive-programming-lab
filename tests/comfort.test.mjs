// Reading comfort settings, the data attributes they set, and read-aloud (with a fake speechSynthesis).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="app"></div><div id="layer"></div></body></html>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
dom.window.matchMedia = dom.window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));

const { store } = await import('../js/store.js');
const { newState, repairState, DEFAULT_SETTINGS } = await import('../js/engine/state.js');
const { applyLook } = await import('../js/app.js');
const sp = await import('../js/lib/speech.js');
const { listenTeach, listenQuestion } = await import('../js/ui/listen.js');
const { teachView } = await import('../js/ui/items.js');

const profile = { id: 'p1', name: 'Mia', color: 'sky', code: 'L-ABCDEF', createdAt: 1 };

// ---- a fake speechSynthesis
function installFake({ voices = [] } = {}) {
  const spoken = [];
  const fake = {
    spoken, cancelled: 0, current: [],
    getVoices: () => voices,
    speak(u) { spoken.push(u); this.current.push(u); },
    cancel() { this.cancelled++; this.current = []; },
    addEventListener() {}, removeEventListener() {},
  };
  window.speechSynthesis = fake;
  window.SpeechSynthesisUtterance = function Utterance(text) { this.text = text; this.rate = 1; };
  return fake;
}
function uninstallFake() { delete window.speechSynthesis; delete window.SpeechSynthesisUtterance; }
const finish = (fake) => { const last = fake.current[fake.current.length - 1]; fake.current = []; if (last && last.onend) last.onend(); };

// ---------------------------------------------------------------- settings

test('defaults: reading comfort changes nothing, Listen buttons are on', () => {
  const s = DEFAULT_SETTINGS;
  assert.deepEqual([s.readFont, s.readLeading, s.readWidth, s.contrast, s.codeSize], ['standard', 'normal', 'normal', 'normal', 'text']);
  assert.equal(s.listen, true);
  assert.equal(s.voice, '');
  assert.equal(s.speechRate, 1);
});

test('repairState: an older save gets the defaults, bad values are replaced, the speed is kept in range', () => {
  const old = { v: 3, profile, settings: { theme: 'day', textSize: 'l' } };
  const fixed = repairState(old);
  assert.equal(fixed.settings.readFont, 'standard');
  assert.equal(fixed.settings.listen, true);
  assert.equal(fixed.settings.theme, 'day');
  const bad = repairState({ v: 3, profile, settings: { readFont: 'comic', readLeading: 7, readWidth: null, contrast: 'max', codeSize: 'huge', listen: 'yes', voice: 4, speechRate: 9 } });
  assert.equal(bad.settings.readFont, 'standard');
  assert.equal(bad.settings.readLeading, 'normal');
  assert.equal(bad.settings.readWidth, 'normal');
  assert.equal(bad.settings.contrast, 'normal');
  assert.equal(bad.settings.codeSize, 'text');
  assert.equal(bad.settings.voice, '');
  assert.equal(bad.settings.speechRate, 1.3);
  assert.equal(repairState({ v: 3, profile, settings: { speechRate: 'fast' } }).settings.speechRate, 1);
  const keep = repairState({ v: 3, profile, settings: { readFont: 'dyslexia', readLeading: 'extra', readWidth: 'narrow', contrast: 'high', codeSize: 'large', listen: false, voice: 'x', speechRate: 0.8 } });
  assert.deepEqual([keep.settings.readFont, keep.settings.readLeading, keep.settings.readWidth, keep.settings.contrast, keep.settings.codeSize, keep.settings.listen, keep.settings.voice, keep.settings.speechRate],
    ['dyslexia', 'extra', 'narrow', 'high', 'large', false, 'x', 0.8]);
});

test('applyLook sets the reading data attributes next to the theme', () => {
  store.state = newState(profile);
  applyLook();
  const d = document.documentElement.dataset;
  assert.deepEqual([d.font, d.leading, d.measure, d.contrast, d.codesize], ['standard', 'normal', 'normal', 'normal', 'text']);
  Object.assign(store.state.settings, { readFont: 'dyslexia', readLeading: 'roomy', readWidth: 'narrow', contrast: 'high', codeSize: 'large', theme: 'day' });
  applyLook();
  assert.deepEqual([d.font, d.leading, d.measure, d.contrast, d.codesize, d.theme], ['dyslexia', 'roomy', 'narrow', 'high', 'large', 'day']);
});

test('comfort.css defines every option and never sets a font on code', async () => {
  const fs = await import('node:fs');
  const css = fs.readFileSync(new URL('../css/comfort.css', import.meta.url), 'utf8');
  for (const sel of ['data-font="easy"', 'data-font="dyslexia"', 'data-leading="roomy"', 'data-leading="extra"', 'data-measure="narrow"', 'data-contrast="high"', 'data-codesize="large"']) assert.ok(css.includes(sel), sel);
  assert.ok(!/@import|url\(|https?:/.test(css), 'no web fonts or network');
  assert.ok(!/--font-code/.test(css), 'the code font is never changed');
});

// ---------------------------------------------------------------- plain text

test('plainText: bold loses its stars, inline code is read in words', () => {
  assert.equal(plain('Use **bold** words.'), 'Use bold words.');
  assert.equal(plain('Run `print("Hi")` now'), 'Run print open bracket quote Hi quote close bracket now.');
  assert.match(plain('Then `x = 5` is stored.'), /x equals 5 is stored/);
  assert.match(plain('Check `a == b`.'), /a is equal to b/);
  assert.match(plain('Call `name.upper()`'), /name dot upper open and close brackets/);
  assert.match(plain('The `user_name` variable'), /user name variable/);
  assert.equal(plain('Prices go up by `-3`.'), 'Prices go up by minus 3.');
});

test('plainText: a code block or long code becomes "code example", never the code', () => {
  const t = plain('Look:\n\n```python\nprint("secret")\nx = 1\n```\n\nDone.');
  assert.match(t, /Code example/);
  assert.doesNotMatch(t, /secret|print/);
  assert.match(t, /Done\./);
  assert.match(plain('Try `for item in range(100): total = total + item * 2 + something_long_here` today'), /a code example/);
  assert.match(plain('Unclosed ```\nprint(1)'), /Code example/);
  assert.doesNotMatch(plain('Unclosed ```\nprint(1)'), /print/);
});

test('plainText: paragraphs, empty input, punctuation', () => {
  assert.equal(plain('One\n\nTwo.'), 'One. Two.');
  assert.equal(plain(''), '');
  assert.equal(plain(null), '');
  assert.equal(plain('Line one\nline two'), 'Line one line two.');
});

test('teachSpeech: title, text, "code example" for code, the note; never the code', () => {
  const t = sp.teachSpeech({ title: 'Say hello', text: 'Use `print` to show text.', code: 'print("SECRETCODE")', output: 'SECRETOUT', note: 'Quotes matter.' });
  assert.match(t, /^Say hello\. Use print to show text\. There is a code example on the screen\. Quotes matter\.$/);
  assert.doesNotMatch(t, /SECRET/);
});

test('questionSpeech: prompt and choices only, never explanations, reasons or answers', () => {
  const item = { prompt: 'What does `len("ab")` give?', code: 'x = len("ab")', answer: '2', explain: 'EXPLAINTEXT', why: 'WHYTEXT', options: [{ t: '2', why: 'WHYOPT' }] };
  const t = sp.questionSpeech(item, ['3', '2'], true);
  assert.match(t, /What does len open bracket quote ab quote close bracket give\?/);
  assert.match(t, /There is a code example on the screen\./);
  assert.match(t, /Choice 1\. 3\./);
  assert.match(t, /Choice 2\. 2\./);
  assert.doesNotMatch(t, /EXPLAIN|WHY|SECRET/);
  assert.doesNotMatch(t, /x equals/, 'the code is not read');
  assert.equal(sp.questionSpeech({ prompt: 'Order the lines.' }), 'Order the lines.');
});

function plain(t) { return sp.plainText(t); }

// ---------------------------------------------------------------- the wrapper

test('unsupported browser: nothing is shown and speak does nothing', () => {
  uninstallFake();
  assert.equal(sp.supported(), false);
  assert.equal(sp.enabled(), false);
  assert.equal(sp.speak('Hello there.'), false);
  const frag = listenTeach({ title: 'T', text: 'Hello' });
  assert.equal(frag.childNodes.length, 0);
  const card = teachView({ title: 'T', text: 'Hello' }, null).el;
  assert.equal(card.querySelector('.listen-btn'), null);
  assert.doesNotMatch(card.textContent, /null/);
});

test('speak: right text, local voice of the language preferred, speed applied, state callbacks', () => {
  const fake = installFake({ voices: [
    { name: 'Online UK', lang: 'en-GB', localService: false, voiceURI: 'on', default: false },
    { name: 'Local German', lang: 'de-DE', localService: true, voiceURI: 'de', default: true },
    { name: 'Local US', lang: 'en-US', localService: true, voiceURI: 'us', default: false },
  ] });
  sp.configureSpeech({ voice: '', rate: 0.8, show: true });
  assert.equal(sp.pickVoice('en').voiceURI, 'us', 'the local English voice wins');
  assert.deepEqual(sp.voices('en').map((v) => v.voiceURI), ['us', 'on']);
  assert.equal(sp.pickVoice('en', 'on').voiceURI, 'on', 'a chosen voice is used');
  assert.equal(sp.pickVoice('en', 'gone').voiceURI, 'us', 'a missing voice falls back');
  const events = [];
  const off = sp.onSpeechChange((on) => events.push(on));
  assert.equal(sp.speak('Hello **there**. `x = 1`'.replace(/\*\*/g, ''), { owner: null }), true);
  assert.equal(fake.spoken.map((u) => u.text).join(' '), 'Hello there. `x = 1`');
  assert.equal(fake.spoken[0].rate, 0.8);
  assert.equal(fake.spoken[0].voice.voiceURI, 'us');
  assert.equal(sp.isSpeaking(), true);
  finish(fake);
  assert.equal(sp.isSpeaking(), false);
  assert.deepEqual(events, [true, false]);
  off();
  sp.configureSpeech({ rate: 5 });
  sp.speak('Fast.');
  assert.equal(fake.spoken.at(-1).rate, 1.3, 'speed is capped');
  sp.stop();
});

test('speak: long text is split at sentence ends', () => {
  const fake = installFake();
  const text = Array.from({ length: 12 }, (_, i) => `This is sentence number ${i + 1} of a long lesson card.`).join(' ');
  sp.speak(text);
  assert.ok(fake.spoken.length > 1);
  assert.ok(fake.spoken.every((u) => u.text.length <= 220));
  assert.equal(fake.spoken.map((u) => u.text).join(' '), text);
  sp.stop();
});

test('Listen button on a teach card: labelled toggle that speaks the card and never the code', () => {
  const fake = installFake();
  store.state = newState(profile);
  const card = teachView({ title: 'Say hello', text: 'Use `print` to show text.', code: 'print("SECRETCODE")', lang: 'python', output: 'SECRETOUT' }, null).el;
  document.body.append(card);
  const btn = card.querySelector('button.listen-btn');
  assert.ok(btn, 'a Listen button is on the card');
  assert.equal(btn.type, 'button');
  assert.match(btn.textContent, /Listen/);
  assert.match(btn.getAttribute('aria-label'), /read this aloud/);
  assert.equal(btn.getAttribute('aria-pressed'), 'false');
  btn.click();
  assert.match(fake.spoken.map((u) => u.text).join(' '), /Say hello\. Use print to show text\. There is a code example on the screen\./);
  assert.doesNotMatch(fake.spoken.map((u) => u.text).join(' '), /SECRET/);
  assert.match(btn.textContent, /Stop/);
  assert.equal(btn.getAttribute('aria-pressed'), 'true');
  btn.click();
  assert.equal(sp.isSpeaking(), false);
  assert.match(btn.textContent, /Listen/);
  card.remove();
});

test('Listen buttons are hidden when switched off in Settings', () => {
  installFake();
  sp.configureSpeech({ show: false });
  assert.equal(teachView({ title: 'T', text: 'Hi' }, null).el.querySelector('.listen-btn'), null);
  sp.configureSpeech({ show: true });
  assert.ok(teachView({ title: 'T', text: 'Hi' }, null).el.querySelector('.listen-btn'));
});

test('question Listen button reads the prompt and the choices on screen, never the explanation', () => {
  const fake = installFake();
  sp.configureSpeech({ show: true });
  const item = { prompt: 'Which word shows text?', explain: 'EXPLAINTEXT', options: [{ t: 'print', why: 'WHYTEXT' }, { t: 'input' }] };
  const answers = document.createElement('div');
  answers.innerHTML = '<div class="opts"><button class="opt"><span class="opt-text">input</span></button><button class="opt"><span class="opt-text">print</span></button></div>';
  const btn = listenQuestion(item, () => answers);
  document.body.append(btn);
  btn.click();
  const said = fake.spoken.map((u) => u.text).join(' ');
  assert.match(said, /Which word shows text\?/);
  assert.match(said, /Choice 1\. input\./);
  assert.match(said, /Choice 2\. print\./);
  assert.doesNotMatch(said, /EXPLAIN|WHY/);
  btn.remove();
});

test('speech stops on navigation, on answering (a click or a key elsewhere), and when the button leaves the page', async () => {
  const fake = installFake();
  sp.configureSpeech({ show: true });
  const mk = () => { const b = listenTeach({ title: 'T', text: 'Some text to hear.' }); document.body.append(b); b.click(); return b; };
  let b = mk();
  assert.equal(sp.isSpeaking(), true);
  window.dispatchEvent(new window.Event('hashchange'));
  assert.equal(sp.isSpeaking(), false, 'navigation stops it');
  assert.ok(fake.cancelled > 0);
  b.remove();

  b = mk();
  const answer = document.createElement('button');
  document.body.append(answer);
  answer.click();
  assert.equal(sp.isSpeaking(), false, 'a click elsewhere (an answer, Continue, closing a sheet) stops it');
  b.remove();

  b = mk();
  document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: '2', bubbles: true }));
  assert.equal(sp.isSpeaking(), false, 'a number key answering stops it');
  b.remove();

  b = mk();
  assert.equal(sp.isSpeaking(), true);
  b.remove();
  await new Promise((r) => setTimeout(r, 20)); // the page observer runs after the change
  assert.equal(sp.isSpeaking(), false, 'the card leaving the page stops it');
  answer.remove();
});

test('a late end event from an old utterance does not change the new one', () => {
  const fake = installFake();
  sp.speak('First.');
  const first = fake.spoken.at(-1);
  sp.speak('Second.');
  first.onend();
  assert.equal(sp.isSpeaking(), true, 'the second is still speaking');
  sp.stop();
  assert.equal(sp.isSpeaking(), false);
});
