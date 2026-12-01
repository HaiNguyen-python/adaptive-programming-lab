/**
 * Nova's wardrobe drawings: accessories layered on the robot in js/lib/art.js, in its 120 x 120 viewBox.
 * Original artwork, flat colours, no ids. Nova's head never changes shape between moods, so every piece has one
 * fixed fit: head top at y 37, head sides at x 21 and 99, visor from y 50 to 90, neck at y 100 to 109.
 * The antenna is drawn after the outfit, so it rises through hats; antennaFor() says where it starts and ends.
 */
const BAND = '#4f5f86';
const BAND_LIGHT = '#8798bd';
const CREAM = '#fff3d6';
const GOLD = '#f2b01e';
const GOLD_DEEP = '#c98a00';

const r1 = (n) => Math.round(n * 10) / 10;

/** Where the antenna starts (on the head or on top of a hat) and where its glowing tip sits. */
const ANTENNA = {
  cap: { from: 29, tip: 17 },
  crown: { from: 25, tip: 13 },
  'camp-hat': { from: 25, tip: 13 },
};
export const antennaFor = (id) => ANTENNA[id] || { from: 37, tip: 20 };

function star(cx, cy, R, r) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r : R;
    d += `${i ? 'L' : 'M'}${r1(cx + rad * Math.cos(a))} ${r1(cy + rad * Math.sin(a))}`;
  }
  return `${d}Z`;
}

const DRAW = {
  // A scarf wrapped round the neck, one end hanging in front of the shoulder piece.
  scarf: (c) => `<path d="M31 99.5Q60 109.5 89 99.5L90.5 106.5Q60 116 29.5 106.5Z" fill="${c.edge}"/>`
    + '<path d="M31 99.5Q60 109.5 89 99.5" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.6"/>'
    + `<path d="M42 104l2 6M58 106.5l.4 6.5M74 104l-2 6" stroke="${CREAM}" stroke-width="2.6" stroke-linecap="round"/>`
    + `<path d="M71 108L74 115.5 84.5 114 82 106.5Z" fill="${c.ray}"/>`
    + `<path d="M74 112l9-1.6" stroke="${CREAM}" stroke-width="2.2" stroke-linecap="round"/>`,
  // Over-ear headphones: the band sits on the head, the cups cover the ear panels.
  headphones: (c) => `<path d="M15 72C13 14 107 14 105 72" fill="none" stroke="${BAND}" stroke-width="6" stroke-linecap="round"/>`
    + `<path d="M20 52C26 24 94 24 100 52" fill="none" stroke="${BAND_LIGHT}" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>`
    + `<rect x="8" y="54" width="16" height="34" rx="8" fill="${BAND}"/><rect x="96" y="54" width="16" height="34" rx="8" fill="${BAND}"/>`
    + `<rect x="12.5" y="60" width="7" height="22" rx="3.5" fill="${c.edge}"/><rect x="100.5" y="60" width="7" height="22" rx="3.5" fill="${c.edge}"/>`,
  // A sporty cap with a short brim, worn at the top of the head so the visor stays clear.
  cap: (c) => `<path d="M32 42C32 20 88 20 88 42Z" fill="${c.ray}"/>`
    + `<path d="M60 26v16" stroke="#fff" stroke-opacity=".3" stroke-width="2"/><path d="M45 29Q40 34 39 41M75 29Q80 34 81 41" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.8" stroke-linecap="round"/>`
    + `<path d="M25 42Q60 36 95 42Q98 49 84 48.5H36Q22 49 25 42Z" fill="${BAND}"/>`
    + `<path d="M30 44Q60 39.5 90 44" fill="none" stroke="${BAND_LIGHT}" stroke-width="1.6" stroke-linecap="round"/>`,
  // Round glasses with a gold rim in front of the LED eyes.
  glasses: () => `<g fill="none" stroke="${GOLD}" stroke-width="3.4" stroke-linecap="round">`
    + '<circle cx="46" cy="66" r="13.5" fill="#fff" fill-opacity=".07"/><circle cx="74" cy="66" r="13.5" fill="#fff" fill-opacity=".07"/>'
    + '<path d="M59.5 64Q60 61.5 60.5 64M32.6 62L28 58.5M87.4 62L92 58.5"/>'
    + '<path d="M38 59l4-3.5M66 59l4-3.5" stroke="#fff" stroke-width="2.4" stroke-opacity=".85"/></g>',
  // A little gold crown whose middle point carries the antenna.
  crown: () => `<path d="M30 43L27 24 43 33 60 22 77 33 93 24 90 43Z" fill="${GOLD}"/>`
    + `<rect x="30" y="38" width="60" height="8" rx="2.5" fill="${GOLD_DEEP}"/>`
    + `<circle cx="27" cy="23.5" r="3.3" fill="${CREAM}"/><circle cx="93" cy="23.5" r="3.3" fill="${CREAM}"/>`
    + '<circle cx="60" cy="42" r="2.7" fill="#e5384f"/><circle cx="45" cy="42" r="2" fill="#38a8e5"/><circle cx="75" cy="42" r="2" fill="#38a8e5"/>',
  // A scout hat with a wide brim; the antenna rises from the top of the crown.
  'camp-hat': () => '<path d="M38 43L40 29Q60 23 80 29L82 43Z" fill="#b9833f"/>'
    + `<path d="M38.5 37H81.5L82 43H38Z" fill="${BAND}"/>`
    + '<path d="M17 43Q60 30 103 43Q106 50 60 50.5Q14 50 17 43Z" fill="#dba85f"/>'
    + '<path d="M24 44Q60 35.5 96 44" fill="none" stroke="#b9833f" stroke-width="2.2" stroke-linecap="round"/>',
  // A medal pinned at the lower left of the head, with two ribbon tails.
  'star-badge': () => `<path d="M20 106l-3 9 9-3.5 9 3.5-3-9Z" fill="${BAND}"/>`
    + `<circle cx="26" cy="97" r="11" fill="${GOLD}"/><circle cx="26" cy="97" r="8" fill="none" stroke="${GOLD_DEEP}" stroke-width="1.8"/>`
    + `<path d="${star(26, 97, 6, 2.6)}" fill="${CREAM}"/>`,
  // A small lantern held at the lower right.
  lantern: () => '<g transform="translate(94 114) scale(.86) translate(-96 -110)">'
    + `<circle cx="96" cy="96" r="17" fill="${GOLD}" opacity=".18"/>`
    + `<path d="M90 82Q96 71 102 82" fill="none" stroke="${BAND_LIGHT}" stroke-width="3" stroke-linecap="round"/>`
    + `<rect x="87" y="81" width="18" height="5" rx="2" fill="${BAND_LIGHT}"/>`
    + `<rect x="89" y="85" width="14" height="21" rx="3.5" fill="${GOLD}"/>`
    + `<rect x="92.5" y="88.5" width="7" height="14" rx="3.5" fill="${CREAM}"/>`
    + '<path d="M96 91.5c2.6 2.6 2.6 5.4 0 8.2-2.6-2.8-2.6-5.6 0-8.2z" fill="#ef7d17"/>'
    + `<rect x="87" y="105" width="18" height="4.5" rx="2" fill="${BAND_LIGHT}"/></g>`,
  // A green sprout growing from the top of the head, to the right of the antenna.
  sprout: () => '<path d="M83 39Q83 31 83 23" stroke="#2e9e57" stroke-width="3.6" stroke-linecap="round" fill="none"/>'
    + '<path d="M83 27Q95 28 99 15Q85 13 83 27Z" fill="#3fbf6a"/><path d="M83 32Q75 32 72 23Q81 21 83 32Z" fill="#2e9e57"/>',
};

/** The ids of the outfits that can be drawn. */
export const OUTFIT_IDS = Object.keys(DRAW);

/** The SVG group for an outfit on Nova in a mood, or an empty string for an unknown outfit. */
export function outfitSvg(id, mood = 'happy', colors) {
  const draw = DRAW[id];
  if (!draw) return '';
  return `<g class="nova-outfit" data-outfit="${id}">${draw(colors, mood)}</g>`;
}
