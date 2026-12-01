/**
 * "Nova's wardrobe": the card on the Me page where the learner puts an earned outfit on Nova.
 * Locked outfits stay visible, greyed, with how to unlock them. Not shown in research studies.
 */
import { h } from '../lib/dom.js';
import { novaSvg } from '../lib/art.js';
import { store, save } from '../store.js';
import { now } from '../app.js';
import * as catalog from '../catalog.js';
import { OUTFITS, unlockedOutfits, equippedOutfit } from '../engine/outfits.js';

/** onChange runs after the learner chooses, so other parts of the page can redraw Nova. */
export function wardrobeCard(onChange = () => {}) {
  const state = store.state;
  if (!state || state.study) return null;
  const color = state.profile.color;
  const preview = h('div.ward-preview');
  const grid = h('div.ward-grid', { role: 'group', 'aria-label': 'Outfits for Nova' });
  const summary = h('p.small.muted');
  const card = h('div.card.stack.span-2.wardrobe', { 'data-section': 'wardrobe' },
    h('h2.h3', "Nova's wardrobe"),
    h('div.ward-top', preview, summary),
    grid);

  function choose(id) {
    state.outfit = id;
    save();
    draw();
    onChange(id);
  }

  function draw() {
    const open = new Set(unlockedOutfits(state, now(), catalog.courses()));
    const worn = equippedOutfit(state, now(), catalog.courses());
    preview.innerHTML = novaSvg('happy', color, 'nova', worn);
    const wornName = worn ? OUTFITS.find((o) => o.id === worn).name.toLowerCase() : null;
    summary.textContent = `${open.size} of ${OUTFITS.length} outfits earned. ${wornName ? `Nova is wearing the ${wornName}.` : 'Nova is not wearing anything yet.'} Outfits are earned by learning and are yours to keep.`;
    const item = (id, name, note, art, pressed, locked) => {
      const btn = h(`button.ward-item${locked ? '.is-locked' : ''}`, {
        type: 'button',
        'data-outfit': id || 'none',
        'aria-pressed': locked ? undefined : String(pressed),
        'aria-disabled': locked ? 'true' : undefined,
        'aria-label': locked ? `${name}, locked. To unlock: ${note}` : `${name}${pressed ? ', worn now' : ''}`,
        onclick: () => { if (!locked) choose(id); },
      }, h('span.ward-art', { html: art }), h('b', name), h('span.ward-note', locked ? `To unlock: ${note}` : pressed ? 'Wearing' : 'Wear this'));
      return btn;
    };
    grid.replaceChildren(
      item(null, 'No outfit', 'Plain Nova', novaSvg('happy', color, 'nova'), !worn, false),
      ...OUTFITS.map((o) => item(o.id, o.name, o.how, novaSvg('happy', color, 'nova', o.id), worn === o.id, !open.has(o.id))));
  }
  draw();
  return card;
}
