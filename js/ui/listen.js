/** The small "Listen" button for teach cards and questions. It shows nothing where the browser cannot speak. */
import { h } from '../lib/dom.js';
import { iconSvg } from '../lib/icons.js';
import { enabled, speak, stop, speakingOwner, onSpeechChange, teachSpeech, questionSpeech } from '../lib/speech.js';

/** A toggle button: Listen starts reading getText(), Stop ends it. Returns null when read aloud is unavailable or off. */
export function listenButton(getText, label = 'Listen') {
  if (!enabled()) return null;
  const btn = h('button.btn.btn--ghost.btn--sm.listen-btn', { type: 'button', 'data-speech': '', 'aria-pressed': 'false' });
  const paint = (speaking, owner) => {
    const on = speaking && owner === btn;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.replaceChildren(h('span.listen-ico', { html: iconSvg(on ? 'x' : 'volume'), 'aria-hidden': 'true' }), on ? 'Stop' : label);
    btn.setAttribute('aria-label', on ? 'Stop reading aloud' : `${label}: read this aloud`);
  };
  paint(false, null);
  btn.addEventListener('click', () => {
    if (speakingOwner() === btn) { stop(); return; }
    speak(getText(), { owner: btn });
  });
  const off = onSpeechChange((speaking, owner) => { if (!btn.isConnected && speakingOwner() !== btn) { off(); return; } paint(speaking, owner); });
  return btn;
}

/** For a teach card: reads the title, the text and the note, and says "code example" instead of the code. */
const none = () => document.createDocumentFragment(); // an empty node, so callers can append the result without checking
export function listenTeach(step) { return listenButton(() => teachSpeech(step)) || none(); }

/**
 * For a question: reads the prompt and the choices as they are on the screen, never the answer, the reason or the solution.
 * getEl: the answer area of the question, read when the button is pressed (the choices are shuffled).
 */
export function listenQuestion(item, getEl) {
  return (listenButton(() => {
    const el = getEl ? getEl() : null;
    const texts = el ? [...el.querySelectorAll('.opts .opt .opt-text')].map((n) => n.textContent) : [];
    return questionSpeech(item, texts, !!item.mono || item.kind === 'predict');
  })) || none();
}
