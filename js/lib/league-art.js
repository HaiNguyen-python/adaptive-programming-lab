/**
 * League emblems: six flat, faceted shields that share one silhouette and grow richer with each tier
 * (Bronze plain, Silver winged, Gold laurel and crown, Sapphire gem, Ruby winged gem, Diamond radiant crystal).
 * Inline SVG, no image files. Every gradient/clip id carries a per-instance counter so many emblems can share a page.
 */
import { LEAGUES } from '../leagues.js';

let serial = 0;
const r1 = (n) => Math.round(n * 10) / 10;
const pts = (a) => a.map((p) => `${r1(p[0])},${r1(p[1])}`).join(' ');

const SHIELD = 'M50 6L85 17V47C85 69 69 84 50 95C31 84 15 69 15 47V17Z';
const INNER = 'M50 13L78 22V47C78 65 65 77 50 87C35 77 22 65 22 47V22Z';

/** rim: metal edge top/bottom; face: shield face top/bottom; mark: inner symbol; gem: six facet shades light to dark. */
const PAL = [
  { rim: ['#f6c493', '#7a4220'], face: ['#d9965c', '#97562b'], mark: '#fff1df', line: '#5c3015', gem: [], glow: '#e08a4a' },
  { rim: ['#f7fafd', '#6a788b'], face: ['#cdd6e1', '#8392a5'], mark: '#ffffff', line: '#445166', gem: [], glow: '#aebbd0' },
  { rim: ['#fff0a6', '#a8740a'], face: ['#f6cf55', '#c48a14'], mark: '#fff8dc', line: '#7a5206', gem: [], glow: '#f0c030' },
  { rim: ['#e6edf9', '#5a6c92'], face: ['#244a9c', '#112a63'], mark: '#ffffff', line: '#0b1b44', gem: ['#9cc4ff', '#5f9bff', '#3a78f0', '#2a5fd0', '#1f49a8', '#79adff'], glow: '#3b82f6' },
  { rim: ['#ffd6dd', '#8a2336'], face: ['#651428', '#33091a'], mark: '#ffe3e8', line: '#2a0714', gem: ['#ff9aae', '#f2607b', '#d93a5a', '#b02444', '#861a35', '#ff7f97'], glow: '#e0445f' },
  { rim: ['#f4feff', '#3f9db8'], face: ['#164462', '#0a2538'], mark: '#ffffff', line: '#07202f', gem: ['#ffffff', '#c9f6ff', '#8de6f5', '#5fd0e6', '#38aac6', '#a9efff'], glow: '#5fd6e8' },
];
const LOCK = { rim: ['#cfd5de', '#737c8b'], face: ['#98a1af', '#69727f'], mark: '#e4e8ee', line: '#4d5562', gem: ['#d6dbe3', '#bcc3ce', '#a3abb8', '#8b93a1', '#757d8b', '#c9cfd8'], glow: '#98a1af' };

function wing(side) {
  const f = 'M17 22L2 13L8 25L1 25L9 36L3 40L16 46Z';
  return `<path d="${f}" transform="${side < 0 ? '' : 'translate(100 0) scale(-1 1)'}" fill="url(#R)" stroke="L" stroke-width="1" stroke-linejoin="round"/>`;
}

/** Laurel branch on the left (mirrored for the right): small leaves along a curve. */
function laurel(P, mirror) {
  let s = '';
  const [p0, p1, p2] = [[35, 90], [6, 80], [9, 42]];
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0];
    const y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1];
    const dx = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
    const dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
    const a = (Math.atan2(dy, dx) * 180) / Math.PI;
    for (const k of [-1, 1]) s += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="5.2" ry="2.3" transform="rotate(${r1(a + k * 38)} ${r1(x)} ${r1(y)}) translate(${k * 3.5} 0)" fill="${k > 0 ? P.face[1] : P.face[0]}" stroke="${P.line}" stroke-width=".7"/>`;
  }
  return `<g${mirror ? ' transform="translate(100 0) scale(-1 1)"' : ''}>${s}</g>`;
}

function star(cx, cy, R, r) {
  const a = [];
  for (let i = 0; i < 10; i++) { const rr = i % 2 ? r : R; const t = (-90 + i * 36) * (Math.PI / 180); a.push([cx + rr * Math.cos(t), cy + rr * Math.sin(t)]); }
  return pts(a);
}

/** A hexagonal cut gem with a table: six facets plus a bright centre. */
function hexGem(P, cx, cy, R) {
  const o = []; const n = [];
  for (let i = 0; i < 6; i++) { const t = (-90 + i * 60) * (Math.PI / 180); o.push([cx + R * Math.cos(t), cy + R * Math.sin(t)]); n.push([cx + R * 0.46 * Math.cos(t), cy + R * 0.46 * Math.sin(t)]); }
  let s = '';
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; s += `<polygon points="${pts([o[i], o[j], n[j], n[i]])}" fill="${P.gem[i]}" stroke="${P.line}" stroke-width=".6" stroke-linejoin="round"/>`; }
  s += `<polygon points="${pts(n)}" fill="${P.gem[0]}" opacity=".9"/>`;
  s += `<path d="M${r1(cx - R * 0.3)} ${r1(cy - R * 0.55)}L${r1(cx - R * 0.05)} ${r1(cy - R * 0.2)}" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".85"/>`;
  return s;
}

/** Ruby: a pointed oval gem split into four planes with a flame cut over its table. */
function rubyGem(P, cx, cy) {
  const T = [cx, cy - 25]; const Rt = [cx + 17, cy]; const B = [cx, cy + 25]; const L = [cx - 17, cy]; const C = [cx - 2, cy - 3];
  let s = `<polygon points="${pts([T, Rt, C])}" fill="${P.gem[1]}"/><polygon points="${pts([Rt, B, C])}" fill="${P.gem[3]}"/>`;
  s += `<polygon points="${pts([B, L, C])}" fill="${P.gem[4]}"/><polygon points="${pts([L, T, C])}" fill="${P.gem[0]}"/>`;
  s += `<path d="M${cx} ${cy - 25}L${cx + 17} ${cy}L${cx} ${cy + 25}L${cx - 17} ${cy}Z" fill="none" stroke="${P.line}" stroke-width=".8" stroke-linejoin="round"/>`;
  s += `<path d="M${cx} ${cy - 13}C${cx + 8} ${cy - 5} ${cx + 8} ${cy + 3} ${cx + 3} ${cy + 9}C${cx + 3} ${cy + 4} ${cx} ${cy + 3} ${cx - 2} ${cy + 1}C${cx - 6} ${cy + 4} ${cx - 6} ${cy + 9} ${cx - 3} ${cy + 12}C${cx - 11} ${cy + 8} ${cx - 8} ${cy - 2} ${cx - 3} ${cy - 5}C${cx - 2} ${cy - 8} ${cx - 1} ${cy - 10} ${cx} ${cy - 13}Z" fill="#fff" opacity=".78"/>`;
  return s;
}

/** Diamond: classic brilliant outline with crown, table and pavilion facets. */
function crystal(P, cx, cy) {
  const a = [cx - 20, cy - 8]; const b = [cx - 11, cy - 18]; const c = [cx + 11, cy - 18]; const d = [cx + 20, cy - 8]; const e = [cx, cy + 22];
  const t1 = [cx - 6, cy - 8]; const t2 = [cx + 6, cy - 8];
  const g = P.gem;
  let s = `<polygon points="${pts([a, b, t1])}" fill="${g[2]}"/><polygon points="${pts([b, c, t2, t1])}" fill="${g[0]}"/><polygon points="${pts([c, d, t2])}" fill="${g[3]}"/>`;
  s += `<polygon points="${pts([a, t1, e])}" fill="${g[1]}"/><polygon points="${pts([t1, t2, e])}" fill="${g[5]}"/><polygon points="${pts([t2, d, e])}" fill="${g[4]}"/>`;
  s += `<polygon points="${pts([a, b, c, d, e])}" fill="none" stroke="${P.line}" stroke-width=".8" stroke-linejoin="round"/>`;
  s += `<path d="M${a[0]} ${a[1]}H${d[0]}" stroke="${P.line}" stroke-width=".6" opacity=".6"/>`;
  return s;
}

function rays(P) {
  let s = '';
  for (let i = 0; i < 16; i++) {
    const t = (i * 22.5 - 90) * (Math.PI / 180); const w = 0.07; const R = i % 2 ? 40 : 49;
    s += `<polygon points="${pts([[50 + 30 * Math.cos(t - w), 50 + 30 * Math.sin(t - w)], [50 + R * Math.cos(t), 50 + R * Math.sin(t)], [50 + 30 * Math.cos(t + w), 50 + 30 * Math.sin(t + w)]])}" fill="${P.glow}" opacity="${i % 2 ? '.5' : '.85'}"/>`;
  }
  return s;
}

function spark(cx, cy, R, fill = "#fff") {
  const r = R * 0.22;
  return `<path d="M${cx} ${cy - R}Q${cx + r} ${cy - r} ${cx + R} ${cy}Q${cx + r} ${cy + r} ${cx} ${cy + R}Q${cx - r} ${cy + r} ${cx - R} ${cy}Q${cx - r} ${cy - r} ${cx} ${cy - R}Z" fill="${fill}"/>`;
}

/**
 * Emblem for league `tier` (0 Bronze to 5 Diamond; anything else falls back to Bronze).
 * `locked` draws a muted grey silhouette. `glow` adds a soft halo behind the emblem.
 */
export function leagueEmblem(tier, { size = 64, locked = false, glow = true, decorative = false } = {}) {
  const t = Number.isInteger(tier) && tier >= 0 && tier < LEAGUES.length ? tier : 0;
  const px = Number.isFinite(size) && size > 0 ? Math.round(size) : 64;
  const P = locked ? LOCK : PAL[t];
  const n = ++serial;
  const id = (k) => `lg${n}${k}`;
  const rim = id('r'); const face = id('f'); const gl = id('g'); const clip = id('c');
  const s = [0.94, 0.88, 0.84, 0.9, 0.88, 0.8][t];
  const dy = [0, 0, 5, 0, 1, 1][t];
  const label = `${LEAGUES[t].name} league emblem${locked ? ', locked' : ''}`;

  let back = '';
  if (t === 1 || t === 4) back = wing(-1) + wing(1);
  if (t === 2) back = laurel(P, false) + laurel(P, true);
  if (t === 5) back = rays(P);
  back = back.replace(/url\(#R\)/g, `url(#${rim})`).replace(/stroke="L"/g, `stroke="${P.line}"`);

  let mark = '';
  const chev = (y) => `<path d="M34 ${y + 14}L50 ${y}L66 ${y + 14}" fill="none" stroke="${P.mark}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (t === 0) mark = chev(38) + `<circle cx="30" cy="29" r="2.2" fill="${P.mark}" opacity=".8"/><circle cx="70" cy="29" r="2.2" fill="${P.mark}" opacity=".8"/>`;
  if (t === 1) mark = chev(33) + chev(47);
  if (t === 2) mark = `<polygon points="${star(50, 51, 19, 8)}" fill="${P.mark}" stroke="${P.line}" stroke-width="1" stroke-linejoin="round"/>`;
  if (t === 3) mark = hexGem(P, 50, 51, 23);
  if (t === 4) mark = rubyGem(P, 50, 51);
  if (t === 5) mark = crystal(P, 50, 52);

  const crown = t === 2
    ? `<g transform="translate(50 0)"><path d="M-14 15L-16 3L-8 9L0 1L8 9L16 3L14 15Z" fill="url(#${rim})" stroke="${P.line}" stroke-width="1" stroke-linejoin="round"/><circle cx="-16" cy="3" r="2" fill="${P.mark}"/><circle cx="0" cy="1" r="2" fill="${P.mark}"/><circle cx="16" cy="3" r="2" fill="${P.mark}"/></g>`
    : '';
  const sparkle = t === 5 ? spark(84, 18, 8, P.glow) + spark(15, 80, 5, P.glow) : '';
  const halo = glow && !locked ? `<circle cx="50" cy="50" r="49" fill="url(#${gl})"/>` : '';
  const frame = `translate(50 ${50 + dy}) scale(${s}) translate(-50 -50)`;
  const a11y = decorative ? 'aria-hidden="true"' : `role="img" aria-label="${label}"`;

  return `<svg class="league-emblem le-t${t}${locked ? ' is-locked' : ''}" viewBox="0 0 100 100" width="${px}" height="${px}" ${a11y} focusable="false">`
    + `<defs><linearGradient id="${rim}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.rim[0]}"/><stop offset="1" stop-color="${P.rim[1]}"/></linearGradient>`
    + `<linearGradient id="${face}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.face[0]}"/><stop offset="1" stop-color="${P.face[1]}"/></linearGradient>`
    + `<radialGradient id="${gl}"><stop offset=".45" stop-color="${P.glow}" stop-opacity=".42"/><stop offset="1" stop-color="${P.glow}" stop-opacity="0"/></radialGradient>`
    + `<clipPath id="${clip}"><path d="${INNER}"/></clipPath></defs>`
    + `${halo}<g${locked ? ' opacity=".72"' : ''}>${back}`
    + `<g transform="${frame}"><path d="${SHIELD}" fill="url(#${rim})" stroke="${P.line}" stroke-width="1.2" stroke-linejoin="round"/>`
    + `<path d="${INNER}" fill="url(#${face})"/>`
    + `<g clip-path="url(#${clip})"><path d="M10 10L50 10L50 44L10 72Z" fill="#fff" opacity=".14"/></g>`
    + `<path d="${INNER}" fill="none" stroke="${P.line}" stroke-opacity=".55" stroke-width="1"/>`
    + `${mark}</g>${crown}${sparkle}</g></svg>`;
}

/** The league's accent colour, for borders and glows (CSS custom property --lg). */
export const leagueColor = (tier) => (LEAGUES[tier] || LEAGUES[0]).color;
