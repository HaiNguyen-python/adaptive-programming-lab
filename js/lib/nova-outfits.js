/**
 * Nova's wardrobe drawings: flat accessories layered on the Nova mark (js/lib/art.js), in its 120 x 120 viewBox.
 * Original artwork, solid colours, no ids and no gradients. Hats follow the top point of Nova's spark in each mood.
 */
const INK = '#26303f';
const CREAM = '#fff3d6';
const GOLD = '#f2b01e';
const GOLD_DEEP = '#c98a00';

const r1 = (n) => Math.round(n * 10) / 10;

/** Where the top point of the spark is and where its centre sits, per mood (see novaSvg). */
const SHAPE = {
  happy: { top: 24, cy: 60 },
  cheer: { top: 26, cy: 60 },
  proud: { top: 26, cy: 60 },
  wow: { top: 22, cy: 60 },
  think: { top: 26, cy: 56 },
  oops: { top: 29, cy: 60 },
  sleep: { top: 30, cy: 60 },
  wink: { top: 24, cy: 60 },
};

function star(cx, cy, R, r) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r : R;
    d += `${i ? 'L' : 'M'}${r1(cx + rad * Math.cos(a))} ${r1(cy + rad * Math.sin(a))}`;
  }
  return `${d}Z`;
}

/** Each drawing is made for the happy shape (top point at y 24); hats are moved with `dy`. */
const DRAW = {
  scarf: (c, dy) => `<g transform="translate(0 ${dy})">`
    + `<path d="M31 73Q60 90 89 73L92 87Q60 105 28 87Z" fill="${INK}"/>`
    + `<path d="M43 81.5l3 13M60 86.5l.5 14M77 81.5l-3 13" stroke="${CREAM}" stroke-width="3.4" stroke-linecap="round"/>`
    + `<path d="M66 92L70 112 86 108 83 89Z" fill="${INK}"/>`
    + `<path d="M69.5 104l15-4M67.8 98l14.6-4" stroke="${CREAM}" stroke-width="3.4" stroke-linecap="round"/></g>`,
  headphones: (c) => `<path d="M18 68C14 -6 106 -6 102 68" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`
    + `<rect x="8" y="48" width="18" height="32" rx="9" fill="${INK}"/><rect x="94" y="48" width="18" height="32" rx="9" fill="${INK}"/>`
    + `<rect x="12.5" y="54" width="8" height="20" rx="4" fill="${c.mid}"/><rect x="99.5" y="54" width="8" height="20" rx="4" fill="${c.mid}"/>`,
  cap: (c, dy) => `<g transform="translate(0 ${dy})">`
    + `<path d="M34 40C34 10 86 10 86 40Z" fill="${c.ray}"/>`
    + `<path d="M60 14v26" stroke="#fff" stroke-opacity=".32" stroke-width="2.2"/>`
    + `<circle cx="60" cy="13.5" r="3.6" fill="${INK}"/>`
    + `<path d="M26 40Q60 34 94 40Q97 50 84 49L36 49Q23 50 26 40Z" fill="${INK}"/></g>`,
  glasses: (c, dy) => `<g transform="translate(0 ${dy})" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round">`
    + '<circle cx="42" cy="60" r="13" fill="#fff" fill-opacity=".4"/><circle cx="78" cy="60" r="13" fill="#fff" fill-opacity=".4"/>'
    + '<path d="M55 58Q60 54 65 58M29 57L21 53M91 57L99 53"/>'
    + '<path d="M36 55l5-4M72 55l5-4" stroke="#fff" stroke-width="2.6"/></g>',
  crown: (c, dy) => `<g transform="translate(0 ${dy})">`
    + `<path d="M35 40L31 14 47 25 60 8 73 25 89 14 85 40Z" fill="${GOLD}"/>`
    + `<rect x="35" y="34" width="50" height="8" rx="2.5" fill="${GOLD_DEEP}"/>`
    + `<circle cx="31" cy="13" r="3.4" fill="${CREAM}"/><circle cx="60" cy="7" r="3.4" fill="${CREAM}"/><circle cx="89" cy="13" r="3.4" fill="${CREAM}"/>`
    + '<circle cx="60" cy="38" r="2.8" fill="#e5384f"/><circle cx="46" cy="38" r="2" fill="#e5384f"/><circle cx="74" cy="38" r="2" fill="#e5384f"/></g>',
  'camp-hat': (c, dy) => `<g transform="translate(0 ${dy})">`
    + '<path d="M38 41L41 17Q60 9 79 17L82 41Z" fill="#b9833f"/>'
    + `<path d="M38.6 32H81.4L82 41H38Z" fill="${INK}"/>`
    + '<path d="M17 42Q60 27 103 42Q106 51 60 52Q14 51 17 42Z" fill="#dba85f"/>'
    + '<path d="M23 43Q60 33 97 43" fill="none" stroke="#b9833f" stroke-width="2.4" stroke-linecap="round"/></g>',
  'star-badge': () => `<path d="M24 98l-4 14 11-5 11 5-4-14Z" fill="${INK}"/>`
    + `<circle cx="34" cy="86" r="16" fill="${GOLD}"/><circle cx="34" cy="86" r="11.8" fill="none" stroke="${GOLD_DEEP}" stroke-width="2"/>`
    + `<path d="${star(34, 86, 8.6, 3.7)}" fill="${CREAM}"/>`,
  lantern: () => '<g transform="translate(87 90) scale(1.35) translate(-96 -95)">'
    + `<path d="M90 82Q96 71 102 82" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`
    + `<rect x="87" y="81" width="18" height="5" rx="2" fill="${INK}"/>`
    + `<rect x="89" y="85" width="14" height="21" rx="3.5" fill="${GOLD}"/>`
    + `<rect x="92.5" y="88.5" width="7" height="14" rx="3.5" fill="${CREAM}"/>`
    + '<path d="M96 91.5c2.6 2.6 2.6 5.4 0 8.2-2.6-2.8-2.6-5.6 0-8.2z" fill="#ef7d17"/>'
    + `<rect x="87" y="105" width="18" height="4.5" rx="2" fill="${INK}"/></g>`,
  sprout: (c, dy) => `<g transform="translate(0 ${dy})">`
    + '<path d="M60 34Q60 24 60 14" stroke="#2e9e57" stroke-width="4" stroke-linecap="round" fill="none"/>'
    + '<path d="M60 22Q41 24 37 7Q58 4 60 22Z" fill="#3fbf6a"/><path d="M60 16Q80 17 84 -1Q62 -3 60 16Z" fill="#2e9e57"/></g>',
};

/** The ids of the outfits that can be drawn. */
export const OUTFIT_IDS = Object.keys(DRAW);

/** The SVG group for an outfit on Nova in a mood, or an empty string for an unknown outfit. */
export function outfitSvg(id, mood = 'happy', colors) {
  const draw = DRAW[id];
  if (!draw) return '';
  const shape = SHAPE[mood] || SHAPE.happy;
  // Hats ride on the spark's top point; glasses and the scarf follow its centre.
  const dy = ['glasses', 'scarf'].includes(id) ? shape.cy - 60 : shape.top - 24;
  return `<g class="nova-outfit" data-outfit="${id}">${draw(colors, dy)}</g>`;
}
