/**
 * Drawings made for Adaptive Programming Lab: Nova the robot, confidence scale, badges and the brand mark.
 * Crisp geometric shapes in a few flat tones plus one neon glow colour: clear at any size, inline SVG, no image files.
 */
import { iconSvg } from './icons.js';
import { outfitSvg, antennaFor } from './nova-outfits.js';

let serial = 0;

/**
 * Colours a learner can pick for Nova. The keys are saved in learner data, so they never change.
 * `edge` is the neon glow (eyes, mouth, antenna), `mid` a softer tint of it, `ray` a deeper tone,
 * `hi` the dark tile behind Nova.
 */
export const NOVA_COLORS = {
  ember: { name: 'Cyan', hi: '#0b1424', mid: '#8af2ff', edge: '#19dcff', ray: '#0a8fb0' },
  flame: { name: 'Amber', hi: '#171520', mid: '#ffdc82', edge: '#ffbe2e', ray: '#b97d00' },
  aurora: { name: 'Mint', hi: '#0b1a1f', mid: '#92f8cd', edge: '#35f0a2', ray: '#0b9a66' },
  sky: { name: 'Blue', hi: '#0d1330', mid: '#aebfff', edge: '#6f8fff', ray: '#3a55d8' },
  lingon: { name: 'Pink', hi: '#1a1226', mid: '#ffa6cf', edge: '#ff5fae', ray: '#c22f78' },
};

const SHELL = '#eaf0f9';
const SHELL_SHADE = '#b3c0d8';
const STEEL = '#6f7e9c';
const VISOR_EDGE = '#070b16';

/** A little four-point sparkle. */
const sparkle = (x, y, s, col) => `<path d="M${x} ${y - s}Q${x + s * 0.18} ${y - s * 0.18} ${x + s} ${y}Q${x + s * 0.18} ${y + s * 0.18} ${x} ${y + s}Q${x - s * 0.18} ${y + s * 0.18} ${x - s} ${y}Q${x - s * 0.18} ${y - s * 0.18} ${x} ${y - s}Z" fill="${col}"/>`;

/** The two LED eyes as a group; `blink` lets CSS close them now and then (css/nova.css). */
const eyes = (inner, blink = true) => `<g${blink ? ' class="nv-eyes"' : ''}>${inner}</g>`;
const led = (cx, cy, w, h, c, glint = true) => `<rect x="${cx - w / 2 - 2}" y="${cy - h / 2 - 2}" width="${w + 4}" height="${h + 4}" rx="${(w + 4) / 2}" fill="${c.edge}" opacity=".16"/>`
  + `<rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="${w / 2}" fill="${c.edge}"/>`
  + (glint ? `<circle cx="${cx - w * 0.16}" cy="${cy - h * 0.24}" r="1.5" fill="#fff" opacity=".85"/>` : '');
const arc = (d, c, w = 4.5) => `<path d="${d}" fill="none" stroke="${c.edge}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** Eyes, mouth and small extras for a mood, drawn inside the visor (eyes at y 66, mouth near y 80). */
function face(mood, c) {
  switch (mood) {
    case 'cheer':
      return eyes(arc('M39 70Q46 58 53 70', c, 4.8) + arc('M67 70Q74 58 81 70', c, 4.8), false)
        + `<path d="M50 76H70Q70 88 60 88Q50 88 50 76Z" fill="${c.edge}"/><path d="M54 84.5Q60 81.5 66 84.5" fill="none" stroke="${VISOR_EDGE}" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>`
        + sparkle(20, 26, 7, c.edge) + sparkle(101, 30, 5.5, c.mid) + sparkle(103, 17, 3, c.edge);
    case 'proud':
      return eyes(`<path d="M38.5 71A7.5 7.5 0 0 1 53.5 71Z" fill="${c.edge}"/><path d="M66.5 71A7.5 7.5 0 0 1 81.5 71Z" fill="${c.edge}"/>`
        + `<path d="M38.5 74.5H53.5M66.5 74.5H81.5" stroke="${c.edge}" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>`)
        + arc('M49 78Q60 90 71 78', c, 3.2)
        + sparkle(100, 28, 6, c.edge) + sparkle(18, 30, 3.6, c.mid);
    case 'think':
      return eyes(led(46, 64, 11, 15, c) + led(75, 66, 10, 8, c, false))
        + arc('M55 81H68', c, 3)
        + `<circle cx="100" cy="41" r="1.8" fill="${c.edge}"/><circle cx="104.5" cy="34" r="2.6" fill="${c.edge}"/><circle cx="108" cy="25" r="3.6" fill="${c.edge}"/>`;
    case 'oops':
      return eyes(led(46, 69, 10, 12, c, false) + led(74, 69, 10, 12, c, false))
        + arc('M36 58L52 53', c, 2.6) + arc('M84 58L68 53', c, 2.6)
        + arc('M49 83Q54.5 78.5 60 83T71 83', c, 2.8)
        + '<path d="M106 30Q112.5 39 106 44Q99.5 39 106 30Z" fill="#7fd8ff"/><path d="M104 38.5Q104.2 41.5 106 42.6" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.3" stroke-linecap="round"/>';
    case 'wow':
      return eyes(`<circle cx="46" cy="66" r="11.5" fill="${c.edge}" opacity=".16"/><circle cx="74" cy="66" r="11.5" fill="${c.edge}" opacity=".16"/>`
        + `<circle cx="46" cy="66" r="8.6" fill="${c.edge}"/><circle cx="74" cy="66" r="8.6" fill="${c.edge}"/>`
        + `<circle cx="43.6" cy="63" r="2.3" fill="#fff" opacity=".9"/><circle cx="71.6" cy="63" r="2.3" fill="#fff" opacity=".9"/>`)
        + `<circle cx="60" cy="82" r="3.8" fill="none" stroke="${c.edge}" stroke-width="2.8"/>`
        + sparkle(20, 28, 5, c.mid) + sparkle(102, 24, 6.5, c.edge);
    case 'wink':
      return eyes(led(46, 66, 11, 15, c), false) + arc('M67 69Q74 60 81 69', c, 4.2)
        + arc('M51 79Q60 86 69 78', c, 3);
    case 'sleep':
      return `<g opacity=".6">${arc('M39 66Q46 72 53 66', c, 3.8)}${arc('M67 66Q74 72 81 66', c, 3.8)}${arc('M56 80H64', c, 2.6)}</g>`
        + `<path d="M93 29h8l-8 9h8" fill="none" stroke="${c.edge}" stroke-opacity=".7" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
        + `<path d="M99 17h5.5l-5.5 6.2h5.5" fill="none" stroke="${c.edge}" stroke-opacity=".5" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
    default:
      return eyes(led(46, 66, 11, 15, c) + led(74, 66, 11, 15, c)) + arc('M52 79Q60 85 68 79', c, 3);
  }
}

/** The glowing antenna, drawn last so it rises in front of or through anything Nova wears. */
function antenna(mood, c, from, tip) {
  const glow = mood === 'oops' ? '#ffb454' : c.edge;
  const dim = mood === 'sleep' ? ' opacity=".35"' : '';
  const big = mood === 'wow' || mood === 'cheer';
  const rays = mood === 'wow'
    ? `<path d="M60 ${tip - 12}V${tip - 9}M46 ${tip - 4}L49 ${tip - 1.5}M74 ${tip - 4}L71 ${tip - 1.5}" stroke="${glow}" stroke-width="2" stroke-linecap="round"/>` : '';
  return `<g${dim}><path d="M60 ${from}V${tip + 4}" stroke="${STEEL}" stroke-width="3.6" stroke-linecap="round"/>`
    + `<circle class="nv-halo" cx="60" cy="${tip}" r="${big ? 12 : 9.5}" fill="${glow}" opacity=".22"/>`
    + `<circle cx="60" cy="${tip}" r="${big ? 6.2 : 5}" fill="${glow}"/><circle cx="58.3" cy="${tip - 1.8}" r="1.5" fill="#fff" opacity=".8"/>${rays}</g>`;
}

/** Everything of Nova except the face and the antenna: neck, ear panels, head, visor and circuit lines. */
function body(c, vid) {
  const bolt = '<circle cx="17" cy="73" r="1.5" fill="#070b16" opacity=".7"/>';
  return `<rect x="49" y="100" width="22" height="9" rx="2.5" fill="${STEEL}"/><path d="M38 108.5H82L86 114.5H34Z" fill="${SHELL_SHADE}"/>`
    + `<rect x="12.5" y="60" width="10" height="26" rx="4" fill="${c.edge}"/><rect x="97.5" y="60" width="10" height="26" rx="4" fill="${c.edge}"/>`
    + bolt + bolt.replace('cx="17"', 'cx="103"')
    + `<path d="M33 40H87L99 52V90L87 102H33L21 90V52Z" fill="${SHELL_SHADE}" stroke="${SHELL_SHADE}" stroke-width="6" stroke-linejoin="round"/>`
    + `<path d="M33 40H87L99 52V87L87 99H33L21 87V52Z" fill="${SHELL}" stroke="${SHELL}" stroke-width="6" stroke-linejoin="round"/>`
    + `<path d="M36 44.5H50M70 44.5H84" stroke="${SHELL_SHADE}" stroke-width="2" stroke-linecap="round"/><circle cx="54" cy="44.5" r="1.7" fill="${c.ray}"/><circle cx="66" cy="44.5" r="1.7" fill="${c.ray}"/>`
    + `<path d="M26 56L33 47M94 56L87 47" stroke="${SHELL_SHADE}" stroke-width="2" stroke-linecap="round"/>`
    + `<circle cx="47" cy="95" r="1.8" fill="${c.edge}"/><circle cx="55" cy="95" r="1.8" fill="${c.mid}"/><circle cx="63" cy="95" r="1.8" fill="${SHELL_SHADE}"/><circle cx="71" cy="95" r="1.8" fill="${SHELL_SHADE}"/>`
    + `<path d="M36 50H84L92 58V82L84 90H36L28 82V58Z" fill="url(#${vid})" stroke="${c.edge}" stroke-opacity=".5" stroke-width="1.4" stroke-linejoin="round"/>`
    + '<path d="M31 58H89M30 64H90M30 70H90M30 76H90M31 82H89" stroke="#fff" stroke-opacity=".035" stroke-width="1"/>'
    + '<path d="M33 86L47 52H57L43 86Z" fill="#fff" opacity=".07"/>';
}

const visorGradient = (id) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#101b36"/><stop offset="1" stop-color="#050913"/></linearGradient></defs>`;

/**
 * Nova the robot as SVG text: a compact head with a glowing visor, two LED eyes and an antenna, on a dark tile.
 * The mood shows in the eyes, mouth and antenna glow, never in a different head.
 * mood: happy, cheer, proud, think, oops, wow, wink, sleep. color: a key of NOVA_COLORS.
 * outfit: optional id from js/lib/nova-outfits.js (a hat, scarf and so on); without it the drawing is unchanged.
 */
export function novaSvg(mood = 'happy', color = 'ember', cls = 'nova', outfit = null) {
  const c = NOVA_COLORS[color] || NOVA_COLORS.ember;
  const vid = `nv${serial++}`;
  const worn = outfit ? outfitSvg(outfit, mood, c) : '';
  const a = antennaFor(worn ? outfit : null);
  return `<svg class="${cls}" viewBox="0 0 120 120" role="img" aria-label="${worn ? `Nova, wearing ${outfit.replace(/-/g, ' ')}` : 'Nova'}">`
    + `${visorGradient(vid)}<rect x="4" y="4" width="112" height="112" rx="30" fill="${c.hi}" stroke="${c.edge}" stroke-opacity=".3" stroke-width="1.5"/>`
    + `${body(c, vid)}${face(mood, c)}${worn}${antenna(mood, c, a.from, a.tip)}</svg>`;
}

function el(svg) {
  const t = document.createElement('template');
  t.innerHTML = svg;
  return t.content.firstChild;
}

export const nova = (mood, color, cls, outfit) => el(novaSvg(mood, color, cls, outfit));

/** The brand mark: Nova's head with its glowing visor on a dark rounded tile. */
export function logoSvg() {
  const id = `nv${serial++}`;
  const c = NOVA_COLORS.ember;
  return '<svg viewBox="0 0 48 48" aria-hidden="true">'
    + `${visorGradient(id)}<rect width="48" height="48" rx="12" fill="${c.hi}"/>`
    + `<rect x=".5" y=".5" width="47" height="47" rx="11.5" fill="none" stroke="${c.edge}" stroke-opacity=".4" stroke-width="1"/>`
    + `<g transform="translate(0 -1.2) scale(.4)">${body(c, id)}${face('happy', c)}${antenna('happy', c, 37, 20)}</g></svg>`;
}

/** A confidence level from 1 (no idea) to 5 (certain), drawn as a five-step meter. */
export function confFaceSvg(level) {
  const n = Math.max(1, Math.min(5, level));
  let bars = '';
  for (let i = 0; i < 5; i++) {
    const hgt = 8 + i * 5;
    bars += `<rect x="${4 + i * 7}" y="${34 - hgt}" width="5" height="${hgt}" rx="1.5" fill="${i < n ? 'currentColor' : 'var(--line, #ccd)'}"/>`;
  }
  return `<svg viewBox="0 0 40 40" aria-hidden="true">${bars}</svg>`;
}

/** A badge: an icon in a hexagon. Earned badges are coloured by CSS. */
export function medalSvg(iconName) {
  const id = `medal${serial++}`;
  return `<svg class="medal" viewBox="0 0 64 64" aria-hidden="true">`
    + `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--medal-a, #f6b73c)"/><stop offset="1" stop-color="var(--medal-b, #e5602c)"/></linearGradient></defs>`
    + `<path d="M32 3l25 14.5v29L32 61 7 46.5v-29z" fill="url(#${id})"/>`
    + '<path d="M32 9l20 11.6v22.8L32 55 12 43.4V20.6z" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.5"/>'
    + `<svg x="20" y="20" width="24" height="24" viewBox="0 0 24 24" style="color:#fff">${iconSvg(iconName).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`
    + '</svg>';
}

export const svgEl = el;

/** The memory-check mark: a clock-arrow on a soft violet tile. */
export function lanternSvg(lit = true, cls = 'art') {
  return `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true">`
    + `<rect width="48" height="48" rx="13" fill="${lit ? 'var(--memory-soft, #ebe6fb)' : 'var(--surface-2)'}"/>`
    + `<g fill="none" stroke="${lit ? 'var(--grape, #6b4fd8)' : 'var(--text-3)'}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">`
    + '<path d="M13.5 24a10.5 10.5 0 1 0 3.1-7.4"/><path d="M15.5 11.5v5.6h5.6"/><path d="M24 18.5V24l3.8 2.6"/></g></svg>';
}
