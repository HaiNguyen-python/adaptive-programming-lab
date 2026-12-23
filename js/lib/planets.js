/**
 * The Coding Universe: every course is a planet that Nova visits. This file holds each planet's name, look and the
 * line Nova says when the ship arrives, and draws the planets as inline SVG (no image files, so they load instantly
 * and stay sharp at any size).
 *
 * A planet drawing is built from a few layers: a lit sphere (radial gradient), land or bands clipped to the sphere,
 * clouds or craters, a thin atmosphere glow, an optional ring and moon, and one small landmark on the horizon that
 * matches the course story (a lighthouse for Python, a train for Go, and so on).
 */

/** Seeded random numbers, so a planet looks the same on every visit and in every browser. */
function rng(seed) {
  let s = 0;
  for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The planets. Keys are course ids. `land` is the surface style: islands, continents, bands, craters, grid or
 * crystals. Colours: base (sea or ground), deep (shadow side), land, light (highlights), glow (atmosphere).
 */
export const PLANETS = {
  python: { name: 'Gull Isle', land: 'islands', base: '#2f7de1', deep: '#122a6b', landC: '#f4d27a', light: '#bfe3ff', glow: '#7cc4ff', mark: 'lighthouse', moon: true,
    arrive: 'A storm wiped Tilo the lighthouse robot\'s memory. Teach him again with Python, one small program at a time.' },
  javascript: { name: 'Velaro', land: 'bands', base: '#f5a524', deep: '#7a3a06', landC: '#ffd56b', light: '#fff1c2', glow: '#ffc35c', mark: 'lanterns',
    arrive: 'Every evening a lantern market lights up the old square. Its stalls need JavaScript to come alive.' },
  sql: { name: 'Pine Lake', land: 'continents', base: '#1f9e83', deep: '#0b3d36', landC: '#2f6b3a', light: '#9ff2d6', glow: '#53e3b6', mark: 'pines',
    arrive: 'The summer camp shop keeps every sale in a database. Be the records keeper and answer with SQL.' },
  web: { name: 'Coral Island', land: 'islands', base: '#19b6c9', deep: '#0b4a63', landC: '#ffb3a1', light: '#c7fbff', glow: '#6ff0ff', mark: 'palm',
    arrive: 'Rain keeps washing the village notices away. Build the island\'s first web pages with HTML and CSS.' },
  java: { name: 'Willow Street', land: 'continents', base: '#f08a3c', deep: '#6b2808', landC: '#ffd0a1', light: '#ffe3c9', glow: '#ffab6b', mark: 'house', moon: true,
    arrive: 'A little hotel for cats, dogs and parrots needs careful Java programs while families travel.' },
  c: { name: 'Willowford', land: 'craters', base: '#7a63f0', deep: '#231a63', landC: '#5444c4', light: '#d6ceff', glow: '#a594ff', mark: 'gear',
    arrive: 'Grandma Tomoko repairs small machines by the river. Her workshop runs on careful C.' },
  ai: { name: 'Maplecross', land: 'continents', base: '#86c232', deep: '#2b4a0b', landC: '#4f8a1d', light: '#e3ffb0', glow: '#b8f25c', mark: 'tree', ring: true,
    arrive: 'The library garden is full of seeds and news. Build a small learning helper that is fair and honest.' },
  typescript: { name: 'Altavela', land: 'grid', base: '#3178c6', deep: '#0e2a5c', landC: '#7fb2f0', light: '#d4e7ff', glow: '#79b4ff', mark: 'tower',
    arrive: 'The Guild of Careful Maps checks every label. Say what each value is, and let the checker help.' },
  react: { name: 'Port Selin', land: 'bands', base: '#27c3e8', deep: '#0a4560', landC: '#8ff0ff', light: '#e0fdff', glow: '#61dafb', mark: 'dome', ring: true,
    arrive: 'The Museum of Small Wonders needs touch screens. Build them with React, one small piece at a time.' },
  swift: { name: 'Willow Park', land: 'continents', base: '#f26a4b', deep: '#6b1b0b', landC: '#5cb85c', light: '#ffd2c4', glow: '#ff9a7f', mark: 'tree',
    arrive: 'The keepers of a riverside animal park need Swift programs, from the snack stand to feeding time.' },
  go: { name: 'Juniper Junction', land: 'rails', base: '#22b8cf', deep: '#08495a', landC: '#9be7f2', light: '#dcfaff', glow: '#5ee2f5', mark: 'train', moon: true,
    arrive: 'Many train lines meet at one busy little station. Keep it running smoothly with Go.' },
  rust: { name: 'Kestrel Pass', land: 'craters', base: '#c2703d', deep: '#4a1f08', landC: '#8a4a22', light: '#ffd9bd', glow: '#f0a36b', mark: 'mountains',
    arrive: 'A mountain hut for hikers needs tools that never break. Rust checks every step for you.' },
  kotlin: { name: 'Harbour Isle', land: 'islands', base: '#9b5de5', deep: '#341063', landC: '#f8a5ff', light: '#ead6ff', glow: '#c48cff', mark: 'boat',
    arrive: 'Every Friday the harbour hall hosts a game club. Write the Kotlin that keeps the fun fair.' },
  csharp: { name: 'Starlight Station', land: 'bands', base: '#6b3fb5', deep: '#1c0b45', landC: '#9a7bff', light: '#e2d6ff', glow: '#a98bff', mark: 'station', ring: true,
    arrive: 'A space station circles a quiet blue world. Its crew needs C# programs for daily life on board.' },
  fullstack: { name: 'Willowbrook', land: 'continents', base: '#5865f2', deep: '#151a63', landC: '#7fd38a', light: '#d9ddff', glow: '#8f99ff', mark: 'leaf',
    arrive: 'The school garden club shares seeds on paper. Build their web app from the first request to launch day.' },
  git: { name: 'Riverside', land: 'branches', base: '#f05133', deep: '#5c1306', landC: '#ffb199', light: '#ffd8cf', glow: '#ff8a70', mark: 'robot',
    arrive: 'The robot club is building for the science fair. Keep every good idea safe with Git.' },
  linux: { name: 'Fernhollow', land: 'continents', base: '#2f8f46', deep: '#0b3315', landC: '#1d5e2b', light: '#c9f5d2', glow: '#6fe08a', mark: 'tent',
    arrive: 'A summer camp in the pines has one old computer: only a terminal. Learn its commands.' },
  dsa: { name: 'Brightwater', land: 'crystals', base: '#c026d3', deep: '#4a0752', landC: '#f5a3ff', light: '#ffd6ff', glow: '#f07bff', mark: 'lanterns', moon: true,
    arrive: 'More visitors come to the lantern festival every year. Make its programs fast and smart.' },
  dataeng: { name: 'Riverton', land: 'rails', base: '#e0a11b', deep: '#5c3c04', landC: '#4fa35a', light: '#fff0c2', glow: '#ffcf5c', mark: 'bike',
    arrive: 'Green bikes wait at stations all over town. Turn messy ride records into clear answers.' },
  security: { name: 'Maplewood', land: 'grid', base: '#e04848', deep: '#5c0e0e', landC: '#ff9a9a', light: '#ffd6d6', glow: '#ff7a7a', mark: 'shield',
    arrive: 'One website serves every school club. Help the team keep each member and their data safe.' },
  swe: { name: 'Elmsworth', land: 'continents', base: '#0ea5e9', deep: '#063a5c', landC: '#38c18f', light: '#d4f1ff', glow: '#62ccff', mark: 'book', ring: true,
    arrive: 'The town library wants an app for borrowing books. Plan, build, test and ship it as a team.' },
  gamedev: { name: 'Pebble Bay', land: 'crystals', base: '#ec4899', deep: '#5c0a33', landC: '#ffd166', light: '#ffd6ea', glow: '#ff86c0', mark: 'joystick',
    arrive: 'A tiny game studio sits above a seaside bakery. Make three small games for the town fair.' },
};

const FALLBACK = { name: 'Unknown world', land: 'craters', base: '#64748b', deep: '#1e293b', landC: '#475569', light: '#e2e8f0', glow: '#94a3b8', mark: null, arrive: '' };

/** A course's planet (always returns something, even for a course added later). */
export const planetOf = (courseId) => PLANETS[courseId] || { ...FALLBACK, name: `Planet ${String(courseId || '').toUpperCase()}` };

/** The frame of the whole story, told once on the Universe screen. */
export const UNIVERSE = {
  title: 'Nova\'s voyage through the Coding Universe',
  premise: 'Nova is a small robot explorer with a big ship and an even bigger question: why are the planets of the Coding Universe going dark? '
    + 'On every planet, people need small programs to keep their lights on. Fly with Nova from world to world, help the people you meet, '
    + 'and each planet you finish shines again on the star map.',
};

let serial = 0;

/** Land shapes, clipped to the sphere. Coordinates are in a 200 x 200 box with the planet centred at 100,100, r 80. */
function landLayer(p, rand) {
  const out = [];
  const blob = (cx, cy, r, fill, op = 1) => {
    // A soft irregular blob from a few bumps around a circle.
    const n = 7;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = r * (0.7 + rand() * 0.5);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      d += `Q${a[0].toFixed(1)} ${a[1].toFixed(1)} ${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
    }
    return `<path d="${d}Z" fill="${fill}" opacity="${op}"/>`;
  };
  switch (p.land) {
    case 'islands':
      for (let i = 0; i < 7; i++) out.push(blob(30 + rand() * 140, 35 + rand() * 130, 7 + rand() * 13, p.landC));
      break;
    case 'continents':
      for (let i = 0; i < 4; i++) out.push(blob(35 + rand() * 130, 40 + rand() * 120, 20 + rand() * 22, p.landC, 0.92));
      for (let i = 0; i < 5; i++) out.push(blob(30 + rand() * 140, 30 + rand() * 140, 4 + rand() * 6, p.light, 0.35));
      break;
    case 'bands':
      for (let i = 0; i < 6; i++) {
        const y = 28 + i * 25 + rand() * 8;
        out.push(`<path d="M10 ${y}Q60 ${y - 9 + rand() * 18} 100 ${y}T190 ${y}" stroke="${i % 2 ? p.landC : p.light}" stroke-width="${5 + rand() * 9}" stroke-linecap="round" fill="none" opacity="${0.45 + rand() * 0.35}"/>`);
      }
      out.push(`<ellipse cx="${70 + rand() * 60}" cy="${95 + rand() * 30}" rx="15" ry="8" fill="${p.deep}" opacity=".45"/>`);
      break;
    case 'craters':
      for (let i = 0; i < 9; i++) {
        const cx = 30 + rand() * 140; const cy = 30 + rand() * 140; const r = 4 + rand() * 12;
        out.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${p.landC}" opacity=".75"/><circle cx="${(cx + r * 0.25).toFixed(1)}" cy="${(cy + r * 0.25).toFixed(1)}" r="${(r * 0.7).toFixed(1)}" fill="${p.deep}" opacity=".35"/>`);
      }
      break;
    case 'grid':
      for (let i = 1; i < 8; i++) {
        out.push(`<path d="M${i * 25} 0V200M0 ${i * 25}H200" stroke="${p.landC}" stroke-width="1.4" opacity=".45"/>`);
      }
      for (let i = 0; i < 6; i++) out.push(`<rect x="${(Math.floor(rand() * 7) * 25 + 3)}" y="${(Math.floor(rand() * 7) * 25 + 3)}" width="19" height="19" rx="3" fill="${p.landC}" opacity=".55"/>`);
      break;
    case 'rails':
      for (let i = 0; i < 3; i++) {
        const y = 50 + i * 45 + rand() * 10;
        out.push(`<path d="M0 ${y}C60 ${y - 30} 140 ${y + 30} 200 ${y}" stroke="${p.landC}" stroke-width="5" fill="none" opacity=".7"/><path d="M0 ${y}C60 ${y - 30} 140 ${y + 30} 200 ${y}" stroke="${p.deep}" stroke-width="1.4" stroke-dasharray="3 5" fill="none" opacity=".6"/>`);
      }
      for (let i = 0; i < 3; i++) out.push(blob(30 + rand() * 140, 30 + rand() * 140, 10 + rand() * 10, p.light, 0.3));
      break;
    case 'branches': {
      const lines = [[30, 150, 170, 50], [60, 170, 120, 40], [20, 100, 180, 120]];
      for (const [x1, y1, x2, y2] of lines) out.push(`<path d="M${x1} ${y1}Q${(x1 + x2) / 2 + 30} ${(y1 + y2) / 2} ${x2} ${y2}" stroke="${p.landC}" stroke-width="4" fill="none" opacity=".75"/>`);
      for (let i = 0; i < 6; i++) out.push(`<circle cx="${30 + rand() * 140}" cy="${30 + rand() * 140}" r="5" fill="${p.light}" stroke="${p.landC}" stroke-width="2.5"/>`);
      break;
    }
    case 'crystals':
      for (let i = 0; i < 8; i++) {
        const x = 30 + rand() * 140; const y = 35 + rand() * 130; const s = 6 + rand() * 9;
        out.push(`<path d="M${x} ${y - s * 1.4}L${x + s} ${y}L${x} ${y + s * 1.4}L${x - s} ${y}Z" fill="${i % 2 ? p.landC : p.light}" opacity="${0.55 + rand() * 0.35}"/>`);
      }
      break;
    default:
      break;
  }
  // A few soft clouds over everything.
  for (let i = 0; i < 3; i++) {
    const y = 40 + rand() * 120;
    out.push(`<path d="M${20 + rand() * 40} ${y}h${50 + rand() * 60}" stroke="#fff" stroke-width="${3 + rand() * 4}" stroke-linecap="round" opacity=".16"/>`);
  }
  return out.join('');
}

/** Small landmark silhouettes that stand on the top of the planet (drawn around 100,22). */
function landmark(mark, p) {
  const ink = p.deep;
  const lit = p.light;
  const glow = p.glow;
  switch (mark) {
    case 'lighthouse':
      return `<path d="M93 28L95 6H105L107 28Z" fill="#fff"/><path d="M94.2 18H105.8M94.8 11H105.2" stroke="#e5484d" stroke-width="3"/><rect x="95.5" y="0" width="9" height="6" rx="1.5" fill="${ink}"/><circle cx="100" cy="3" r="3" fill="#ffe680"/><path d="M104 2L128 -6V10Z" fill="#fff8c9" opacity=".55"/>`;
    case 'lanterns':
      return `<path d="M72 14Q100 4 128 14" stroke="${ink}" stroke-width="1.5" fill="none"/>${[80, 92, 104, 116].map((x, i) => `<ellipse cx="${x}" cy="${12 - (i % 2) * 2}" rx="4.6" ry="6" fill="${i % 2 ? '#ff6b6b' : '#ffd166'}"/><ellipse cx="${x}" cy="${12 - (i % 2) * 2}" rx="7" ry="8" fill="#ffd166" opacity=".25"/>`).join('')}`;
    case 'pines':
      return [86, 100, 113].map((x, i) => `<path d="M${x} ${2 + i * 2}L${x + 8} ${24}H${x - 8}Z" fill="${i === 1 ? '#1d5e2b' : '#2f7a3a'}"/>`).join('') + '<rect x="98.5" y="24" width="3" height="5" fill="#6b4423"/>';
    case 'palm':
      return '<path d="M100 28Q98 16 102 6" stroke="#8a5a2b" stroke-width="3" fill="none"/><path d="M102 6Q90 0 82 8M102 6Q112 -1 120 6M102 6Q96 10 90 18M102 6Q110 10 116 17" stroke="#2fa35a" stroke-width="3.4" fill="none" stroke-linecap="round"/>';
    case 'house':
      return `<path d="M86 28V14L100 3L114 14V28Z" fill="#fff"/><path d="M83 15L100 1L117 15" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="96" y="18" width="8" height="10" fill="${ink}"/><circle cx="91" cy="18" r="2" fill="#ffd166"/><circle cx="109" cy="18" r="2" fill="#ffd166"/>`;
    case 'gear': {
      const teeth = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return `<rect x="97" y="0" width="6" height="7" rx="1" fill="${lit}" transform="rotate(${(a * 180) / Math.PI} 100 13)"/>`; }).join('');
      return `${teeth}<circle cx="100" cy="13" r="9" fill="${lit}"/><circle cx="100" cy="13" r="3.5" fill="${ink}"/>`;
    }
    case 'tree':
      return `<rect x="98" y="14" width="4" height="14" fill="#7a4a24"/><circle cx="100" cy="10" r="10" fill="#3f9e3a"/><circle cx="93" cy="14" r="6" fill="#56b84a"/><circle cx="107" cy="13" r="6" fill="#56b84a"/><circle cx="104" cy="6" r="2" fill="#ff6b6b"/><circle cx="95" cy="9" r="2" fill="#ffd166"/>`;
    case 'tower':
      return `<path d="M94 28V8H106V28Z" fill="${lit}"/><path d="M92 9L100 -2L108 9Z" fill="${ink}"/><rect x="98" y="14" width="4" height="6" fill="${ink}"/><path d="M100 -2V-10" stroke="${ink}" stroke-width="1.5"/><path d="M100 -10L109 -7L100 -4Z" fill="#ffd166"/>`;
    case 'dome':
      return `<path d="M84 28A16 16 0 0 1 116 28Z" fill="${lit}"/><path d="M84 28H116" stroke="${ink}" stroke-width="2"/><path d="M100 12V4" stroke="${ink}" stroke-width="1.5"/><circle cx="100" cy="3" r="2.5" fill="${glow}"/>`;
    case 'train':
      return `<rect x="78" y="10" width="44" height="14" rx="4" fill="${lit}"/><rect x="82" y="13" width="7" height="5" rx="1" fill="${ink}"/><rect x="93" y="13" width="7" height="5" rx="1" fill="${ink}"/><rect x="104" y="13" width="7" height="5" rx="1" fill="${ink}"/><path d="M122 12L128 18V24H122Z" fill="${lit}"/><circle cx="86" cy="26" r="3" fill="${ink}"/><circle cx="114" cy="26" r="3" fill="${ink}"/><circle cx="127" cy="20" r="2" fill="#ffe680"/>`;
    case 'mountains':
      return `<path d="M76 28L92 4L104 20L112 10L126 28Z" fill="${ink}"/><path d="M88 10L92 4L96 10L93 9Z" fill="#fff"/><path d="M110 13L112 10L114 13Z" fill="#fff"/><rect x="98" y="21" width="8" height="7" fill="#7a4a24"/><path d="M96.5 21.5L102 17L107.5 21.5" fill="#b5653a"/>`;
    case 'boat':
      return `<path d="M84 22H116L110 29H90Z" fill="${lit}"/><path d="M100 22V2" stroke="${ink}" stroke-width="2"/><path d="M101 3L115 19H101Z" fill="#fff"/><path d="M99 6L89 19H99Z" fill="#ffd166"/>`;
    case 'station':
      return `<rect x="96" y="2" width="8" height="24" rx="2" fill="${lit}"/><rect x="76" y="11" width="20" height="6" rx="1" fill="${glow}"/><rect x="104" y="11" width="20" height="6" rx="1" fill="${glow}"/><circle cx="100" cy="14" r="5" fill="${ink}" stroke="${lit}" stroke-width="2"/>`;
    case 'leaf':
      return `<path d="M100 28Q86 18 98 2Q116 12 100 28Z" fill="#4fbf6a"/><path d="M100 26Q100 14 99 5" stroke="#2c7a3e" stroke-width="1.6" fill="none"/><circle cx="112" cy="20" r="4" fill="#ff8fb1"/><circle cx="88" cy="22" r="3" fill="#ffd166"/>`;
    case 'robot':
      return `<rect x="90" y="8" width="20" height="16" rx="4" fill="${lit}"/><circle cx="96" cy="15" r="2.6" fill="${ink}"/><circle cx="104" cy="15" r="2.6" fill="${ink}"/><path d="M100 8V2" stroke="${ink}" stroke-width="1.6"/><circle cx="100" cy="2" r="2.2" fill="#ffd166"/><rect x="93" y="24" width="4" height="5" fill="${ink}"/><rect x="103" y="24" width="4" height="5" fill="${ink}"/>`;
    case 'tent':
      return '<path d="M82 28L100 4L118 28Z" fill="#ff9f43"/><path d="M100 4L94 28H106Z" fill="#7a3a06"/><path d="M122 28Q124 20 126 28" fill="#ff6b3d"/><path d="M124 24Q125 18 127 22" fill="#ffd166"/>';
    case 'shield':
      return `<path d="M100 1L114 6V15Q114 25 100 30Q86 25 86 15V6Z" fill="${lit}"/><path d="M93 15L98 20L108 9" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'book':
      return `<path d="M82 26V8Q91 4 100 9Q109 4 118 8V26Q109 22 100 27Q91 22 82 26Z" fill="#fff"/><path d="M100 9V27" stroke="${ink}" stroke-width="1.5"/><path d="M86 13H96M86 17H96M104 13H114M104 17H114" stroke="${p.base}" stroke-width="1.4"/>`;
    case 'bike':
      return `<circle cx="88" cy="20" r="7" fill="none" stroke="${ink}" stroke-width="2.4"/><circle cx="112" cy="20" r="7" fill="none" stroke="${ink}" stroke-width="2.4"/><path d="M88 20L97 9H108L112 20M97 9L102 20H88M106 6H111" stroke="#2fa35a" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'joystick':
      return `<rect x="84" y="18" width="32" height="10" rx="4" fill="${lit}"/><path d="M100 18V7" stroke="${ink}" stroke-width="3"/><circle cx="100" cy="6" r="5" fill="#ff5f7e"/><circle cx="110" cy="23" r="2.2" fill="#ffd166"/><circle cx="90" cy="23" r="2.2" fill="#61dafb"/>`;
    default:
      return '';
  }
}

/**
 * A planet as SVG text. `size` sets the drawn width in px (the viewBox is fixed, so it scales cleanly).
 * Options: dim (greyed out: not visited yet), spin (the land drifts slowly; CSS turns it off for reduced motion),
 * label (accessible name).
 */
export function planetSvg(courseId, { size = 200, dim = false, spin = false, label = '' } = {}) {
  const p = planetOf(courseId);
  const rand = rng(courseId);
  const id = `pl${serial++}`;
  const ringBack = p.ring ? `<ellipse cx="100" cy="112" rx="118" ry="26" fill="none" stroke="${p.light}" stroke-width="7" opacity=".35" transform="rotate(-14 100 112)" clip-path="url(#${id}t)"/>` : '';
  const ringFront = p.ring ? `<ellipse cx="100" cy="112" rx="118" ry="26" fill="none" stroke="${p.light}" stroke-width="7" opacity=".75" transform="rotate(-14 100 112)" clip-path="url(#${id}b)"/><ellipse cx="100" cy="112" rx="104" ry="20" fill="none" stroke="${p.glow}" stroke-width="2.5" opacity=".6" transform="rotate(-14 100 112)" clip-path="url(#${id}b)"/>` : '';
  const moon = p.moon ? `<circle class="planet-moon" cx="176" cy="44" r="11" fill="url(#${id}m)"/>` : '';
  const land = landLayer(p, rand);
  return `<svg class="planet${dim ? ' is-dim' : ''}${spin ? ' is-spin' : ''}" viewBox="-30 -30 260 260" width="${size}" height="${size}" role="img" aria-label="${label || p.name}">`
    + `<defs>`
    + `<radialGradient id="${id}s" cx="38%" cy="34%" r="72%"><stop offset="0" stop-color="${p.light}"/><stop offset=".28" stop-color="${p.base}"/><stop offset="1" stop-color="${p.deep}"/></radialGradient>`
    + `<radialGradient id="${id}a" cx="50%" cy="50%" r="50%"><stop offset=".78" stop-color="${p.glow}" stop-opacity="0"/><stop offset=".88" stop-color="${p.glow}" stop-opacity=".45"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="${id}h" cx="70%" cy="72%" r="60%"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>`
    + `<radialGradient id="${id}m" cx="35%" cy="35%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#8b93b5"/></radialGradient>`
    + `<clipPath id="${id}c"><circle cx="100" cy="100" r="80"/></clipPath>`
    + `<clipPath id="${id}t"><rect x="-40" y="-40" width="280" height="150"/></clipPath>`
    + `<clipPath id="${id}b"><rect x="-40" y="110" width="280" height="150"/></clipPath>`
    + `</defs>`
    + `<circle cx="100" cy="100" r="98" fill="url(#${id}a)"/>`
    + ringBack
    + `<circle cx="100" cy="100" r="80" fill="url(#${id}s)"/>`
    + `<g clip-path="url(#${id}c)"><g class="planet-land">${land}</g></g>`
    + `<circle cx="100" cy="100" r="80" fill="url(#${id}h)"/>`
    + `<path d="M48 64A62 62 0 0 1 96 36" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".35"/>`
    + ringFront
    + moon
    + (p.mark ? `<g class="planet-mark" transform="translate(100 23) scale(1.75) translate(-100 -28)">${landmark(p.mark, p)}</g>` : '')
    + `</svg>`;
}

/** Nova's little ship (a rounded rocket with a porthole and a flame), as SVG text. */
let shipN = 0;
/**
 * Nova's ship: a round cartoon rocket with Nova at the porthole, swept fins, a gold band, a blinking antenna and a
 * three-layer engine flame. Pure SVG (about 3 KB), so it costs nothing to load; the flame and the light flicker with
 * CSS (transform and opacity only). Gradient ids get a number so several ships can share a page.
 */
export function shipSvg(cls = 'ship') {
  const n = ++shipN;
  const g = (id) => `${id}${n}`;
  return `<svg class="${cls}" viewBox="0 0 170 96" aria-hidden="true">`
    + '<defs>'
    + `<linearGradient id="${g('sb')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e3eaf7"/><stop offset="1" stop-color="#9fb0cf"/></linearGradient>`
    + `<linearGradient id="${g('sn')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8fb1"/><stop offset="1" stop-color="#e2366c"/></linearGradient>`
    + `<linearGradient id="${g('sf')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7aa2"/><stop offset="1" stop-color="#b8174f"/></linearGradient>`
    + `<linearGradient id="${g('sg')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#f0a21a"/></linearGradient>`
    + `<radialGradient id="${g('sw')}" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#2a3d7a"/><stop offset="1" stop-color="#0b1430"/></radialGradient>`
    + `<radialGradient id="${g('sx')}" cx="1" cy=".5" r="1"><stop offset="0" stop-color="#fff6c8"/><stop offset=".35" stop-color="#ffd44d"/><stop offset=".75" stop-color="#ff7a1f"/><stop offset="1" stop-color="#ff4d2e" stop-opacity="0"/></radialGradient>`
    + '</defs>'
    // engine flame (three layers) and two sparks
    + `<g class="ship-flame"><path d="M34 48Q8 34 0 48Q8 62 34 48Z" fill="url(#${g('sx')})"/><path d="M34 48Q16 40 10 48Q16 56 34 48Z" fill="#ffd44d"/><path d="M34 48Q24 44 20 48Q24 52 34 48Z" fill="#fffbe6"/></g>`
    + '<circle class="ship-spark" cx="8" cy="38" r="2" fill="#ffe27a"/><circle class="ship-spark ship-spark--2" cx="5" cy="60" r="1.6" fill="#ffb454"/>'
    // nozzle
    + '<path d="M30 36H40V60H30Q25 48 30 36Z" fill="#6b7896"/><path d="M30 36H40V40H29Z" fill="#8f9bb8"/>'
    // back fins (top and bottom), behind the body
    + `<path d="M46 28L28 2Q44 -1 74 24Z" fill="url(#${g('sf')})"/><path d="M46 68L28 94Q44 97 74 72Z" fill="url(#${g('sf')})"/>`
    // body and nose
    + `<path d="M40 24H108Q150 24 166 48Q150 72 108 72H40Q32 48 40 24Z" fill="url(#${g('sb')})" stroke="#5d6b8c" stroke-width="2"/>`
    + `<path d="M122 25Q150 28 166 48Q150 68 122 71Q133 48 122 25Z" fill="url(#${g('sn')})" stroke="#9e1d4a" stroke-width="2"/>`
    + '<path d="M127 32Q146 36 157 45" stroke="#ffd0de" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8"/>'
    // gold band with rivets
    + `<path d="M56 24.6H66V71.4H56Z" fill="url(#${g('sg')})" stroke="#b9740d" stroke-width="1.5"/>`
    + '<circle cx="61" cy="34" r="1.4" fill="#8a5608"/><circle cx="61" cy="48" r="1.4" fill="#8a5608"/><circle cx="61" cy="62" r="1.4" fill="#8a5608"/>'
    // shine along the top of the body
    + '<path d="M46 31H116" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".75"/>'
    // middle fin
    + `<path d="M74 64L60 88Q78 90 96 68Z" fill="url(#${g('sf')})" stroke="#9e1d4a" stroke-width="1.5"/>`
    // porthole with Nova
    + '<circle cx="96" cy="47" r="18" fill="#c7d2e8" stroke="#5d6b8c" stroke-width="2"/>'
    + `<circle cx="96" cy="47" r="14" fill="url(#${g('sw')})"/>`
    + '<rect x="86" y="40" width="20" height="14" rx="5" fill="#0e1b3f" stroke="#19dcff" stroke-width="1.4"/>'
    + '<circle class="ship-eye" cx="91.5" cy="46" r="2.3" fill="#19dcff"/><circle class="ship-eye" cx="100.5" cy="46" r="2.3" fill="#19dcff"/>'
    + '<path d="M91.5 50Q96 53.5 100.5 50" stroke="#19dcff" stroke-width="1.4" fill="none" stroke-linecap="round"/>'
    + '<path d="M85 37Q91 31 100 32" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/>'
    // antenna with a blinking light
    + '<path d="M82 24L78 10" stroke="#5d6b8c" stroke-width="2" stroke-linecap="round"/><circle class="ship-light" cx="78" cy="8" r="3.6" fill="#3fe3d4"/>'
    + '</svg>';
}

/** Where a planet's illustrated picture lives (made in Google Flow, background removed): 512 px WebP, 96 px in small/. */
export const planetImageUrl = (courseId, small = false) => `assets/img/planets/${small ? 'small/' : ''}${String(courseId).replace(/[^a-z0-9-]/g, '')}.webp`;

/**
 * A planet as an element: the illustrated picture, or the drawn SVG if the picture cannot load (offline before the
 * picture was cached, or a course added later without a picture). `size` is the drawn width in px.
 */
export function planetEl(courseId, { size = 200, label = '', eager = false, cls = 'planet-art', defer = false } = {}) {
  const p = planetOf(courseId);
  const img = document.createElement('img');
  img.className = cls;
  // Small slots (course button, chips, the planet strip) load the 96 px copy; big ones the 512 px picture.
  // defer: keep the address aside (data-src) until the caller shows the planet, so far planets cost nothing yet.
  if (defer) img.dataset.src = planetImageUrl(courseId, size <= 64);
  else img.src = planetImageUrl(courseId, size <= 64);
  img.alt = label || p.name;
  img.width = size;
  img.height = size;
  img.decoding = 'async';
  img.loading = eager ? 'eager' : 'lazy';
  img.draggable = false;
  img.addEventListener('error', () => {
    const t = document.createElement('template');
    t.innerHTML = planetSvg(courseId, { size, label: label || p.name });
    if (img.isConnected || img.parentNode) img.replaceWith(t.content.firstChild);
  }, { once: true });
  return img;
}
