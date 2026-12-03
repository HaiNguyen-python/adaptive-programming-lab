/**
 * Share cards: a proud moment (a streak, a level, a badge, a finished course, a good week) as a PNG picture the
 * learner can share. The picture is drawn on a canvas on this device: no library, no network, system fonts.
 *
 * Privacy: the card shows no name, no email and no learner code unless the learner switches on "Show my name"
 * (off every time the sheet opens). Nothing is uploaded: sharing hands the picture to the device's own share menu,
 * or saves it as a file.
 *
 * `drawShareCard(ctx, spec)` is plain drawing code that only needs a canvas-like context, so tests can record it.
 * `buildSpec(...)` turns numbers into the words on the card. Both are pure.
 */
import { h } from '../lib/dom.js';
import { novaSvg, NOVA_COLORS } from '../lib/art.js';
import { store } from '../store.js';
import { now, log } from '../app.js';
import * as catalog from '../catalog.js';
import { APP } from '../config.js';
import { levelInfo, streak, BADGES, weekReport } from '../engine/rewards.js';
import { openSheet, toast } from './common.js';
import { wornOutfit } from './celebrate.js';

export const APP_URL = APP.url;
export const SIZES = { square: { w: 1080, h: 1080, label: 'Square' }, story: { w: 1080, h: 1920, label: 'Story' } };
export const KINDS = ['streak', 'level', 'badge', 'course', 'week'];

const FONT = '"Instrument Sans", "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';
const INK = '#0b0e1a';
const TEXT = '#f3f5ff';
const TEXT2 = '#b4bce0';
const MINT = '#3ddc97';

/** The language colours of css/app.css (the night theme), by course accent. */
export const ACCENT_COLORS = {
  sky: '#4f8cff', flame: '#f7d046', aurora: '#2ee6b6', lingon: '#ff5c8a', orange: '#ff8a3d', violet: '#9b8cff', cyan: '#a3e635',
  ts: '#4a8fe0', react: '#61dafb', swift: '#f05138', fullstack: '#7c83ff', git: '#f1613c', dsa: '#e879f9', go: '#00add8',
  rust: '#dea584', kotlin: '#c757bc', csharp: '#b58cf0', linux: '#5fd068',
  dataeng: '#ffb020', security: '#ff6b6b', swe: '#38bdf8', gamedev: '#f472b6',
};
export const accentColor = (id) => ACCENT_COLORS[id] || MINT;

const APP_LOGO_SIZE = 48;

// ---------------------------------------------------------------- the words on a card

/**
 * Turn one proud moment into the texts and colours of a card. Pure.
 * kind: streak | level | badge | course | week.
 * data: streak { days }, level { level, xp }, badge { name, how }, course { title, lessons }, week { days, kept, lessons }.
 * opts: { size: 'square' | 'story', accent: course accent id, color: Nova colour, name: string, showName: boolean }.
 * The name goes onto the card only when showName is true.
 */
export function buildSpec(kind, data = {}, opts = {}) {
  const size = SIZES[opts.size] || SIZES.square;
  const spec = {
    kind, w: size.w, h: size.h, size: SIZES[opts.size] ? opts.size : 'square',
    accent: accentColor(opts.accent), novaColor: NOVA_COLORS[opts.color] ? opts.color : 'ember',
    appName: APP.name, url: APP_URL, name: opts.showName && opts.name && String(opts.name).trim() ? String(opts.name).trim().slice(0, 24) : null,
    kicker: '', big: null, label: '', headline: '', line: '', stats: null, medal: false,
  };
  if (kind === 'streak') {
    const n = Math.max(0, Math.round(data.days || 0));
    Object.assign(spec, { kicker: 'Streak', big: String(n), label: n === 1 ? 'day in a row' : 'days in a row',
      headline: n >= 30 ? 'A whole month of coding' : n >= 7 ? 'A full week of coding' : 'Learning to code, one day at a time', line: 'Short lessons that stick.' });
  } else if (kind === 'level') {
    const level = Math.max(1, Math.round(data.level || 1));
    Object.assign(spec, { kicker: 'Level up', big: String(level), label: 'Level reached', headline: `${Math.round(data.xp || 0).toLocaleString('en-US')} XP earned so far`, line: 'Every lesson counts.' });
  } else if (kind === 'badge') {
    Object.assign(spec, { kicker: 'New badge', medal: true, label: String(data.name || 'A new badge'), headline: String(data.how || ''), line: '' });
    spec.accent = '#ffb547';
  } else if (kind === 'course') {
    const n = Math.max(0, Math.round(data.lessons || 0));
    Object.assign(spec, { kicker: 'Course complete', big: String(n), label: n === 1 ? 'lesson finished' : 'lessons finished', headline: String(data.title || 'A whole course'), line: 'Every lesson done.' });
  } else if (kind === 'week') {
    const d = Math.round(data.days || 0);
    Object.assign(spec, { kicker: 'My week', stats: [
      { value: String(d), label: d === 1 ? 'day learned' : 'days learned' },
      { value: String(Math.round(data.kept || 0)), label: 'ideas kept for a week' },
      { value: String(Math.round(data.lessons || 0)), label: Math.round(data.lessons || 0) === 1 ? 'lesson done' : 'lessons done' },
    ], label: 'My week of learning', headline: 'Small steps, every week.', line: '' });
  }
  return spec;
}

/** Which cards this learner can make now, with their data. Pure (the catalog is passed in). */
export function availableShares(state, courses, t) {
  const out = [];
  const st = streak(state, t);
  const lv = levelInfo(state.xp);
  const current = courses.find((c) => c.id === state.course) || courses[0] || null;
  const accent = current ? current.accent : null;
  if (st.count >= 1) out.push({ kind: 'streak', label: 'Streak', data: { days: st.count }, accent });
  out.push({ kind: 'level', label: 'Level', data: { level: lv.level, xp: state.xp }, accent });
  const got = BADGES.filter((b) => state.badges[b.id]).sort((a, b) => state.badges[b.id] - state.badges[a.id]);
  if (got.length) out.push({ kind: 'badge', label: 'Badge', data: { name: got[0].name, how: got[0].how, id: got[0].id }, accent, badges: got });
  const done = (c) => c.lessons.length > 0 && c.lessons.every((l) => state.lessons[l.id] && state.lessons[l.id].done);
  const finished = courses.filter(done);
  const course = finished.find((c) => c.id === state.course) || finished[0];
  if (course) out.push({ kind: 'course', label: 'Course', data: { title: course.title, lessons: course.lessons.length }, accent: course.accent });
  const wk = weekReport(state, t).week;
  if (wk.days >= 1) {
    const kept = Object.values(state.concepts).filter((c) => c && c.best >= 3).length;
    out.push({ kind: 'week', label: 'My week', data: { days: wk.days, kept, lessons: wk.lessons }, accent });
  }
  return out;
}

// ---------------------------------------------------------------- drawing

const rgba = (hex, a) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex) || [null, '3ddc97'];
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

function roundRectPath(ctx, x, y, w, hgt, r) {
  const rr = Math.min(r, w / 2, hgt / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + hgt, rr);
  ctx.arcTo(x + w, y + hgt, x, y + hgt, rr);
  ctx.arcTo(x, y + hgt, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** A four-pointed spark with soft sides, like Nova's mark. */
function sparkPath(ctx, cx, cy, r) {
  const k = r * 0.2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + k, cy - k, cx + r, cy);
  ctx.quadraticCurveTo(cx + k, cy + k, cx, cy + r);
  ctx.quadraticCurveTo(cx - k, cy + k, cx - r, cy);
  ctx.quadraticCurveTo(cx - k, cy - k, cx, cy - r);
  ctx.closePath();
}

const widthOf = (ctx, text, px) => (ctx.measureText ? ctx.measureText(text).width : text.length * px * 0.55);

/** Set a font and shrink it until the text fits `max` pixels wide (never below `min`). Returns the size used. */
function fitFont(ctx, text, weight, px, max, min = 28) {
  let size = px;
  ctx.font = `${weight} ${size}px ${FONT}`;
  while (size > min && widthOf(ctx, text, size) > max) { size -= 2; ctx.font = `${weight} ${size}px ${FONT}`; }
  return size;
}

/** Break text into at most `maxLines` lines no wider than `max`; the last line ends in "..." when text is cut. */
function wrap(ctx, text, max, px, maxLines) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const tryLine = cur ? `${cur} ${words[i]}` : words[i];
    if (cur && widthOf(ctx, tryLine, px) > max) {
      if (lines.length === maxLines - 1) { cur = `${[cur, ...words.slice(i)].join(' ')}`; break; }
      lines.push(cur); cur = words[i];
    } else cur = tryLine;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) lines.length = maxLines;
  const last = lines.length - 1;
  while (last >= 0 && lines[last].length > 3 && widthOf(ctx, lines[last], px) > max) lines[last] = `${lines[last].slice(0, -4).trimEnd()}...`;
  return lines;
}

/** A small robot head drawn by hand: the new Nova, for when the picture is not loaded and for the brand mark. */
function drawRobot(ctx, x, y, size, c) {
  const u = size / 100;
  ctx.fillStyle = c.hi;
  roundRectPath(ctx, x + 3.3 * u, y + 3.3 * u, 93.4 * u, 93.4 * u, 26.7 * u);
  ctx.fill();
  ctx.strokeStyle = c.edge;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#9fb0c8';
  ctx.lineWidth = 3 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 50 * u, y + 31 * u);
  ctx.lineTo(x + 50 * u, y + 19 * u);
  ctx.stroke();
  ctx.fillStyle = c.edge;
  ctx.beginPath();
  ctx.arc(x + 50 * u, y + 16 * u, 4.6 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x + 17 * u, y + 46 * u, 5 * u, 14 * u);
  ctx.fillRect(x + 78 * u, y + 46 * u, 5 * u, 14 * u);
  ctx.fillStyle = '#e6edf7';
  roundRectPath(ctx, x + 22 * u, y + 30 * u, 56 * u, 46 * u, 11 * u);
  ctx.fill();
  ctx.fillStyle = '#0a1020';
  roundRectPath(ctx, x + 28 * u, y + 36 * u, 44 * u, 33 * u, 8 * u);
  ctx.fill();
  ctx.fillStyle = c.edge;
  roundRectPath(ctx, x + 35 * u, y + 44 * u, 9 * u, 11 * u, 4 * u);
  ctx.fill();
  roundRectPath(ctx, x + 56 * u, y + 44 * u, 9 * u, 11 * u, 4 * u);
  ctx.fill();
  ctx.strokeStyle = c.edge;
  ctx.lineWidth = 2.6 * u;
  ctx.beginPath();
  ctx.arc(x + 50 * u, y + 56 * u, 7 * u, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
}

function drawNova(ctx, x, y, size, spec, image) {
  if (image) { ctx.drawImage(image, x, y, size, size); return; }
  // Without the picture: the same robot, drawn by hand.
  drawRobot(ctx, x, y, size, NOVA_COLORS[spec.novaColor] || NOVA_COLORS.ember);
}

function drawMedal(ctx, cx, cy, r, spec) {
  const pts = (rad) => Array.from({ length: 6 }, (_, i) => [cx + rad * Math.cos((i * Math.PI) / 3 - Math.PI / 2), cy + rad * Math.sin((i * Math.PI) / 3 - Math.PI / 2)]);
  const hex = (rad) => { const p = pts(rad); ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < 6; i++) ctx.lineTo(p[i][0], p[i][1]); ctx.closePath(); };
  const g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  g.addColorStop(0, '#ffc95a');
  g.addColorStop(1, '#ee6a3a');
  ctx.save();
  ctx.shadowColor = rgba('#ffb547', 0.55);
  ctx.shadowBlur = 50;
  ctx.fillStyle = g;
  hex(r);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 5;
  hex(r * 0.8);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  sparkPath(ctx, cx, cy, r * 0.45);
  ctx.fill();
}

/**
 * Draw a card. `spec` comes from buildSpec; `assets.nova` may be an Image of Nova (otherwise a drawn copy is used).
 * Only what is in `spec` is drawn: the name appears only when spec.name is set.
 */
export function drawShareCard(ctx, spec, assets = {}) {
  const { w, h: H } = spec;
  const story = H > w;
  const cx = w / 2;
  const accent = spec.accent;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Studio background: deep ink with a soft glow of the accent colour behind the main number.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#10152a');
  bg.addColorStop(1, '#080a14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, H);
  const glowY = story ? H * 0.46 : H * 0.44;
  const glow = ctx.createRadialGradient(cx, glowY, 20, cx, glowY, 640);
  glow.addColorStop(0, rgba(accent, 0.3));
  glow.addColorStop(1, rgba(accent, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, H);
  // A few small sparks, always in the same places.
  const sparks = [[150, 0.2, 14], [930, 0.27, 20], [90, 0.58, 10], [990, 0.62, 12], [880, 0.84, 16], [200, 0.8, 12]];
  for (const [x, fy, r] of sparks) { ctx.fillStyle = rgba(accent, 0.55); sparkPath(ctx, x, story ? H * fy : H * fy * 0.95 + 20, r); ctx.fill(); }
  ctx.strokeStyle = 'rgba(160, 175, 235, 0.18)';
  ctx.lineWidth = 3;
  roundRectPath(ctx, 36, 36, w - 72, H - 72, 56);
  ctx.stroke();

  // Brand row at the top and the address at the bottom (stories keep clear of the top and bottom where apps overlay buttons).
  const topY = story ? 250 : 112;
  ctx.textAlign = 'left';
  const brand = APP_LOGO_SIZE;
  drawRobot(ctx, 96, topY - brand + 8, brand, NOVA_COLORS.ember);
  ctx.fillStyle = TEXT;
  fitFont(ctx, spec.appName, 700, 34, w - 96 * 2 - brand - 20, 22);
  ctx.fillText(spec.appName, 96 + brand + 18, topY);

  const botY = story ? H - 250 : H - 92;
  ctx.textAlign = 'center';
  ctx.fillStyle = TEXT2;
  const shortUrl = spec.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  fitFont(ctx, shortUrl, 600, 30, w - 192, 20);
  ctx.fillText(shortUrl, cx, botY);
  if (spec.name) {
    ctx.fillStyle = accent;
    fitFont(ctx, `By ${spec.name}`, 700, 34, w - 192, 22);
    ctx.fillText(`By ${spec.name}`, cx, botY - 52);
  }

  // The main block: Nova, a kicker, the big number (or medal, or three numbers), and short text.
  const blockH = 760;
  const top = story ? Math.round((H - blockH) / 2) - 10 : 168;
  let y = top;
  drawNova(ctx, cx - 75, y, 150, spec, assets.nova);
  y += 150 + 34;
  const kick = spec.kicker.toUpperCase();
  ctx.font = `800 26px ${FONT}`;
  const kw = widthOf(ctx, kick, 26) + 56 + (kick.length - 1) * 3;
  ctx.fillStyle = rgba(accent, 0.2);
  roundRectPath(ctx, cx - kw / 2, y, kw, 52, 26);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillText(kick, cx, y + 36);
  y += 52;

  if (spec.medal) {
    drawMedal(ctx, cx, y + 36 + 100, 100, spec);
    y += 36 + 200 + 74;
  } else if (spec.stats) {
    y += 40;
    const colW = (w - 192) / spec.stats.length;
    spec.stats.forEach((s, i) => {
      const x = 96 + colW * i + colW / 2;
      ctx.fillStyle = accent;
      fitFont(ctx, s.value, 800, 150, colW - 24, 60);
      ctx.fillText(s.value, x, y + 130);
      ctx.fillStyle = TEXT;
      ctx.font = `600 30px ${FONT}`;
      const lines = wrap(ctx, s.label, colW - 20, 30, 2);
      ctx.font = `600 30px ${FONT}`;
      lines.forEach((ln, j) => ctx.fillText(ln, x, y + 188 + j * 38));
    });
    y += 330;
  } else {
    y += 20;
    ctx.save();
    ctx.shadowColor = rgba(accent, 0.5);
    ctx.shadowBlur = 60;
    ctx.fillStyle = accent;
    fitFont(ctx, spec.big, 800, 260, w - 192, 100);
    ctx.fillText(spec.big, cx, y + 200);
    ctx.restore();
    y += 200 + 70;
  }

  ctx.fillStyle = TEXT;
  const labelPx = fitFont(ctx, spec.label, 800, 58, w - 192, 34);
  ctx.fillText(spec.label, cx, y);
  y += 28;
  ctx.fillStyle = TEXT2;
  for (const text of [spec.headline, spec.line]) {
    if (!text) continue;
    ctx.font = `600 38px ${FONT}`;
    const lines = wrap(ctx, text, w - 220, 38, 2);
    ctx.font = `600 38px ${FONT}`;
    for (const ln of lines) { y += 52; ctx.fillText(ln, cx, y); }
    y += 6;
    ctx.fillStyle = rgba(TEXT2, 0.8);
  }
  ctx.restore();
  return { height: H, width: w, labelPx };
}

// ---------------------------------------------------------------- making the picture

/** Nova as an Image, from the app's own SVG (so the card matches the app). Resolves null if the picture cannot load. */
export function loadNovaImage(color, mood = 'cheer') {
  return new Promise((resolve) => {
    try {
      const svg = novaSvg(mood, color, 'nova', wornOutfit()).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" ');
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    } catch { resolve(null); }
  });
}

/** Draw a card on a new canvas and return the canvas. */
export async function renderShareCard(spec) {
  const canvas = document.createElement('canvas');
  canvas.width = spec.w;
  canvas.height = spec.h;
  const nova = await loadNovaImage(spec.novaColor, spec.kind === 'badge' || spec.kind === 'course' || spec.kind === 'streak' ? 'cheer' : 'proud');
  drawShareCard(canvas.getContext('2d'), spec, { nova });
  return canvas;
}

export const toBlob = (canvas) => new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));

/** Can this browser hand a picture file to the device's share menu? */
export function canShareFile(file) {
  try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [file] })); } catch { return false; }
}

const fileName = (spec) => `adaptive-programming-lab-${spec.kind}.png`;

// ---------------------------------------------------------------- the sheet

const SHARE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4"/><path d="M8 7.5L12 3.5l4 4"/><path d="M5 12v7h14v-7"/></g></svg>';

/** Share cards are hidden in research studies. */
export const shareOn = (state) => !!state && !state.study;

/**
 * A "Share" button for the Learn, Me and lesson summary screens. `kind` picks the card that is shown first
 * (the learner can switch inside the sheet); returns null in a research study.
 */
export function shareButton({ kind = null, label = 'Share', cls = 'btn.btn--ghost.btn--sm', icon = true } = {}) {
  if (!shareOn(store.state)) return null;
  return h(`button.${cls}.share-btn`, { type: 'button', 'aria-label': label && label !== 'Share' ? label : 'Share a card', onclick: () => openShareSheet({ kind }) }, icon ? h('span.share-ic', { html: SHARE_ICON }) : null, label ? h('span', label) : null);
}

export function openShareSheet({ kind = null } = {}) {
  const state = store.state;
  if (!shareOn(state)) return null;
  const options = availableShares(state, catalog.courses(), now());
  let pick = options.find((o) => o.kind === kind) || options[0];
  let size = 'square';
  let showName = false;
  let blob = null;
  let url = null;
  let spec = null;
  let token = 0;
  const preview = h('div.share-preview', { 'aria-live': 'polite' }, h('div.share-wait', 'Making your card'));
  const status = h('p.small.muted.share-note');
  const tabs = h('div.share-tabs', { role: 'tablist', 'aria-label': 'What to share' });
  const sizes = h('div.share-tabs.share-tabs--size', { role: 'group', 'aria-label': 'Picture size' });
  const nameBox = h('input', { type: 'checkbox', id: 'share-name', onchange: () => { showName = nameBox.checked; make(); } });
  const shareBtn = h('button.btn.btn--primary.btn--lg', { type: 'button', disabled: true, onclick: () => doShare() }, 'Share');
  const saveBtn = h('button.btn.btn--ghost', { type: 'button', disabled: true, onclick: () => save() }, 'Save the picture');
  const copyBtn = h('button.btn.btn--ghost', { type: 'button', onclick: () => copyLink() }, 'Copy the link');

  const paintTabs = () => {
    tabs.replaceChildren(...options.map((o) => h(`button.share-tab${o === pick ? '.is-on' : ''}`, { type: 'button', role: 'tab', 'aria-selected': String(o === pick), onclick: () => { pick = o; paintTabs(); make(); } }, o.label)));
    sizes.replaceChildren(...Object.entries(SIZES).map(([id, s]) => h(`button.share-tab${id === size ? '.is-on' : ''}`, { type: 'button', 'aria-pressed': String(id === size), onclick: () => { size = id; paintTabs(); make(); } }, s.label)));
  };

  async function make() {
    const mine = ++token;
    blob = null;
    shareBtn.disabled = true;
    saveBtn.disabled = true;
    spec = buildSpec(pick.kind, pick.data, { size, accent: pick.accent, color: state.profile.color, name: state.profile.name, showName });
    preview.classList.toggle('is-story', size === 'story');
    try {
      const canvas = await renderShareCard(spec);
      const b = await toBlob(canvas);
      if (mine !== token || !b) return;
      blob = b;
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(b);
      preview.replaceChildren(h('img.share-img', { src: url, alt: `Your card: ${spec.label}${spec.big ? `, ${spec.big}` : ''}. ${spec.headline}`.trim() }));
      shareBtn.disabled = false;
      saveBtn.disabled = false;
      status.textContent = showName ? 'Your name is on the picture.' : 'No name or personal details are on the picture.';
    } catch {
      if (mine === token) { preview.replaceChildren(h('div.share-wait', 'The card could not be made on this device.')); }
    }
  }

  function file() { return new File([blob], fileName(spec), { type: 'image/png' }); }

  async function doShare() {
    if (!blob) return;
    const f = file();
    if (canShareFile(f)) {
      try {
        await navigator.share({ files: [f], title: APP.name, text: `${spec.label}${spec.big ? ` ${spec.big}` : ''}. ${APP.name}: ${APP_URL}` });
        log('share_card', { kind: spec.kind, size, how: 'share' });
      } catch (e) { if (e && e.name !== 'AbortError') save(); }
      return;
    }
    save();
  }

  function save() {
    if (!blob) return;
    const a = h('a', { href: url, download: fileName(spec) });
    document.body.append(a);
    a.click();
    a.remove();
    log('share_card', { kind: spec.kind, size, how: 'download' });
    toast('The picture is saved. You can post it anywhere.', 'check');
  }

  async function copyLink() {
    try { await navigator.clipboard.writeText(APP_URL); toast('Link copied.', 'check'); } catch {
      const t = h('input', { value: APP_URL, readonly: true });
      document.body.append(t); t.select();
      try { document.execCommand('copy'); toast('Link copied.', 'check'); } catch { toast(APP_URL, 'info'); }
      t.remove();
    }
  }

  paintTabs();
  const sheet = openSheet({
    title: 'Share a proud moment',
    wide: true,
    onClose: () => { token++; if (url) URL.revokeObjectURL(url); },
    body: h('div.share-body',
      preview,
      h('div.share-side.stack',
        h('div.stack', { style: { gap: '6px' } }, h('b.small', 'What to share'), tabs),
        h('div.stack', { style: { gap: '6px' } }, h('b.small', 'Picture size'), sizes),
        h('label.share-name', { for: 'share-name' }, nameBox, h('span', h('b', 'Show my name'), h('span.small.muted', ' Off by default. Your name stays private unless you switch this on.'))),
        status,
        h('div.share-actions', shareBtn, h('div.share-actions-row', saveBtn, copyBtn)))),
  });
  make();
  return sheet;
}
