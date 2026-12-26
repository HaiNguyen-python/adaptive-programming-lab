/**
 * Writes the files that let search engines and AI answer engines find Code Lab, from the course
 * content itself (so they never go out of date):
 *   courses/index.html          every course, with its units and lesson count
 *   courses/<id>/index.html     one page per course: what you learn, every unit and lesson
 *   sitemap.xml, robots.txt, llms.txt
 * The app itself uses #/ addresses, which search engines cannot index; these plain pages can be.
 * Run after changing courses:  npm run build:seo   (tests/seo.test.mjs checks they are up to date)
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PLANS } from '../js/config.js';
import { alternates, courseLd, faqFor, faqHtml, faqLd, goalsHtml, notFoundPage, viCoursePage, viIndexPage } from './seo-extra.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SITE = 'https://coding.haiedutech.com';
const NAME = 'Code Lab';
const OG = `${SITE}/assets/img/og-image.png`;

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Lesson text uses `code` marks; pages show them as <code>. */
const md = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const plain = (s) => String(s ?? '').replace(/`([^`]+)`/g, '$1');
const ld = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

const PUBLISHER = { '@type': 'EducationalOrganization', name: 'HaiEduTech', url: 'https://haiedutech.com' };

/** The courses with their units, from content/. */
export async function loadCourses() {
  const { COURSES } = await import(pathToFileURL(path.join(ROOT, 'content/index.js')).href);
  return Promise.all(COURSES.map(async (c) => {
    const mod = (await c.load()).default;
    const units = mod.units.map((u) => ({ title: u.title, blurb: u.blurb, lessons: u.lessons.map((l) => ({ title: l.title, goals: l.goals ?? [] })) }));
    return { id: c.id, title: c.title, lang: c.lang, tagline: c.tagline, about: mod.about, units, lessons: units.reduce((n, u) => n + u.lessons.length, 0) };
  }));
}

const STYLE = `<style>
:root{color-scheme:dark}*{box-sizing:border-box}
body{margin:0;background:#0b1020;color:#e6e9f2;font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:860px;margin:0 auto;padding:28px 18px 60px}a{color:#7cc4ff}
nav.crumbs{font-size:14px;color:#9aa3b8;margin-bottom:12px}h1{font-size:2rem;line-height:1.2;margin:.2em 0 .4em}
h2{margin-top:1.8em;font-size:1.3rem}h3{margin:1.2em 0 .2em;font-size:1.05rem}
.lead{font-size:1.1rem;color:#c9d0e0}.muted{color:#9aa3b8}
.cta{display:inline-block;margin:14px 0;padding:10px 18px;border-radius:10px;background:#3b82f6;color:#fff;text-decoration:none;font-weight:600}
ol,ul{padding-left:1.3em}li{margin:.15em 0}code{background:#1b2338;padding:0 .3em;border-radius:4px;font-size:.92em}
.grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));padding:0;list-style:none}
.grid li{background:#141b2f;border:1px solid #232c45;border-radius:12px;padding:14px}
footer{margin-top:48px;font-size:14px;color:#9aa3b8}
</style>`;

function page({ url, title, description, body, jsonLd, lang = 'en', head = '', footer = '' }) {
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">${head ? `\n${head}` : ''}
<meta property="og:type" content="website">
<meta property="og:locale" content="${lang === 'vi' ? 'vi_VN' : 'en_US'}">
<meta property="og:site_name" content="${NAME} by HaiEduTech">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${OG}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/img/icon-32.png" type="image/png" sizes="32x32">
${STYLE}
${jsonLd.map(ld).join('\n')}
</head>
<body>
<main>
${body}
<footer>${footer || `${NAME} is made by <a href="https://haiedutech.com">HaiEduTech</a>, Hai Nguyen's online school. <a href="/courses/">All courses</a> · <a href="/#/help">Help</a> · <a href="/#/privacy">Privacy</a>`}</footer>
</main>
</body>
</html>
`;
}

/** At most `n` characters, ending at the end of a sentence (never in the middle of a word). */
function clipSentences(s, n) {
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  const end = cut.lastIndexOf('. ');
  return end > 60 ? cut.slice(0, end + 1) : `${cut.replace(/\s+\S*$/, '')}...`;
}

function coursePage(c, all) {
  const url = `${SITE}/courses/${c.id}/`;
  const title = `Learn ${c.title} online: ${c.lessons} short lessons | ${NAME}`;
  const description = clipSentences(`${plain(c.about)} ${c.units.length} units, ${c.lessons} lessons that adapt to you. The first unit is free.`, 300);
  const others = all.filter((o) => o.id !== c.id);
  const faq = faqFor(c, PLANS);
  const body = `<nav class="crumbs"><a href="/">${NAME}</a> / <a href="/courses/">Courses</a> / ${esc(c.title)}</nav>
<h1>Learn ${esc(c.title)}</h1>
<p class="lead">${md(c.tagline)}</p>
<p>${md(c.about)}</p>
<p><strong>${c.units.length} units · ${c.lessons} lessons.</strong> Short lessons you try first, a hint from Nova (the AI tutor) when you are stuck instead of the answer, and quick checks a day and a week later so it sticks. The first unit is free.</p>
<a class="cta" href="/">Start learning ${esc(c.title)}</a>
<h2>What you will learn</h2>
${c.units.map((u, i) => `<h3>Unit ${i + 1}: ${esc(u.title)}</h3>
<p class="muted">${md(u.blurb)}</p>
<ol>${u.lessons.map((l) => `<li>${md(l.title)}</li>`).join('')}</ol>${goalsHtml(u, md, 'After this unit you can')}`).join('\n')}
${faqHtml(faq, `${c.title} course: questions and answers`, esc)}
<h2>Other courses</h2>
<ul>${others.map((o) => `<li><a href="/courses/${o.id}/">${esc(o.title)}</a>: ${md(o.tagline)}</li>`).join('')}</ul>`;
  const jsonLd = [
    courseLd(c, { url, name: `${c.title} (${NAME})`, description: plain(c.about), inLanguage: 'en', plain, PUBLISHER, OG }),
    faqLd(faq),
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: NAME, item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Courses', item: `${SITE}/courses/` },
        { '@type': 'ListItem', position: 3, name: c.title, item: url },
      ],
    },
  ];
  return page({ url, title, description, body, jsonLd, head: alternates(SITE, `/courses/${c.id}/`, `/vi/${c.id}/`) });
}

function indexPage(all) {
  const url = `${SITE}/courses/`;
  const total = all.reduce((n, c) => n + c.lessons, 0);
  const title = `${all.length} coding courses: ${all.slice(0, 6).map((c) => c.title).join(', ')} and more | ${NAME}`;
  const description = `Learn to code in short lessons that adapt to you: ${all.map((c) => c.title).join(', ')}. ${total} lessons. The first unit of every course is free.`;
  const body = `<nav class="crumbs"><a href="/">${NAME}</a> / Courses</nav>
<h1>All ${all.length} courses</h1>
<p class="lead">${total} short lessons. Try first, get a nudge when you need it, and prove a day and a week later that it stuck. Python, JavaScript and SQL run right in your browser. The first unit of every course is free.</p>
<a class="cta" href="/">Open ${NAME}</a> <a href="/vi/">Tiếng Việt</a>
<ul class="grid">${all.map((c) => `<li><a href="/courses/${c.id}/"><strong>${esc(c.title)}</strong></a><br>${md(c.tagline)}<br><span class="muted">${c.units.length} units · ${c.lessons} lessons</span></li>`).join('')}</ul>`;
  const jsonLd = [{
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${NAME} courses`,
    itemListElement: all.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/courses/${c.id}/`, name: c.title })),
  }];
  return page({ url, title, description, body, jsonLd, head: alternates(SITE, '/courses/', '/vi/') });
}

function llms(all) {
  const total = all.reduce((n, c) => n + c.lessons, 0);
  return `# ${NAME} (Adaptive Programming Lab)

> Learn to code in short lessons that adapt to the learner, at ${SITE}/. ${all.length} courses and ${total} lessons. Made by HaiEduTech (https://haiedutech.com), Hai Nguyen's online school; one HaiEduTech account works on both sites.

How it works: try first, get a nudge when you need it, and prove a day and a week later that it stuck. When a learner is stuck, Nova, the AI tutor, gives a hint or a question instead of the answer. Python, JavaScript and SQL code runs in the browser, nothing to install. The first unit of every course is free.

## Courses

${all.map((c) => `- [${c.title}](${SITE}/courses/${c.id}/): ${plain(c.tagline)} ${c.units.length} units, ${c.lessons} lessons: ${c.units.map((u) => u.title).join('; ')}.`).join('\n')}

## Price

The first unit of every course, the playground and the memory checks are free, with no account needed. Pro opens every unit, Nova the AI tutor and course certificates: ${PLANS.half.price} for 6 months or ${PLANS.year.price} a year, after a ${PLANS.trialDays}-day free trial.

## Pages

- [Start learning](${SITE}/)
- [All courses](${SITE}/courses/)
- [Tất cả khóa học (Vietnamese)](${SITE}/vi/)
- [Help](${SITE}/#/help)
- [HaiEduTech: English, Chinese, Finnish and programming with Teacher Hai](https://haiedutech.com/)
`;
}

/** All generated files, path -> content. */
export async function build() {
  const all = await loadCourses();
  const files = new Map();
  files.set('courses/index.html', indexPage(all));
  for (const c of all) files.set(`courses/${c.id}/index.html`, coursePage(c, all));
  const ctx = { page, esc, md, plain, SITE, NAME, PUBLISHER, OG, plans: PLANS };
  files.set('vi/index.html', viIndexPage(all, ctx));
  for (const c of all) files.set(`vi/${c.id}/index.html`, viCoursePage(c, all, ctx));
  files.set('404.html', notFoundPage(all, ctx));
  // Each address with its English and Vietnamese version, so search engines show the right one.
  const pairs = [['/', '/vi/'], ['/courses/', '/vi/'], ...all.map((c) => [`/courses/${c.id}/`, `/vi/${c.id}/`])];
  const alt = ([en, vi]) => `<xhtml:link rel="alternate" hreflang="en" href="${SITE}${en}"/><xhtml:link rel="alternate" hreflang="vi" href="${SITE}${vi}"/>`;
  const entries = [...pairs.map((p) => [p[0], p]), ['/vi/', ['/courses/', '/vi/']], ...all.map((c) => [`/vi/${c.id}/`, [`/courses/${c.id}/`, `/vi/${c.id}/`]])];
  files.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.map(([u, p]) => `  <url><loc>${SITE}${u}</loc>${alt(p)}</url>`).join('\n')}
</urlset>
`);
  files.set('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  files.set('llms.txt', llms(all));
  files.set('index.html', homeHtml(await readFile(path.join(ROOT, 'index.html'), 'utf8'), all));
  return files;
}

/** Replaces the text between <!-- NAME ... --> and <!-- /NAME --> (keeps the markers). */
function fill(html, name, inner) {
  const re = new RegExp(`(<!-- ${name}\\b[^>]*-->)[\\s\\S]*?([ \\t]*<!-- /${name} -->)`);
  if (!re.test(html)) throw new Error(`index.html: the ${name} markers are missing`);
  return html.replace(re, (_, open, close) => `${open}\n${inner}\n${close}`);
}

/**
 * The home page: structured data in <head>, and plain links to every course inside the loading
 * screen (search engines read them; the app replaces the loading screen as soon as it starts).
 */
function homeHtml(html, all) {
  const total = all.reduce((n, c) => n + c.lessons, 0);
  const data = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: NAME,
    alternateName: 'Adaptive Programming Lab',
    url: `${SITE}/`,
    description: `Learn to code in short lessons that adapt to you: ${all.length} courses, ${total} lessons. The first unit of every course is free.`,
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Any (web browser)',
    inLanguage: 'en',
    image: OG,
    publisher: PUBLISHER,
    hasPart: all.map((c) => ({ '@type': 'Course', name: c.title, url: `${SITE}/courses/${c.id}/`, description: plain(c.tagline), provider: PUBLISHER })),
  };
  const links = `    <p class="boot-links" style="max-width:640px;margin:0 16px;text-align:center;font-size:13px;line-height:1.9;opacity:.7"><a href="courses/">All ${all.length} courses</a>: ${all.map((c) => `<a href="courses/${c.id}/">${esc(c.title)}</a>`).join(' · ')}</p>`;
  const intro = `    <h1 class="boot-h1" style="max-width:640px;margin:0 16px 6px;text-align:center;font-size:15px;font-weight:600;opacity:.8">Learn to code in short lessons that adapt to you: ${all.length} courses, ${total} lessons</h1>`;
  const alts = alternates(SITE, '/', '/vi/').split('\n').map((l) => `  ${l}`).join('\n');
  // The description lists what the app has today (it used to name 14 languages by hand and went out of date).
  const desc = esc(`Learn to code in 5-minute lessons that adapt to you: ${all.length} courses and ${total} lessons, from Python, JavaScript and SQL to AI, data engineering and cybersecurity. Code runs in your browser. The first unit of every course is free.`);
  const described = html
    .replace(/(<meta name="description" content=")[^"]*(">)/, (_, a, b) => `${a}${desc}${b}`)
    .replace(/(<meta property="og:description" content=")[^"]*(">)/, (_, a, b) => `${a}${desc}${b}`);
  return fill(fill(fill(described, 'SEO:LD', `  ${ld(data)}`), 'SEO:COURSES', `${intro}\n${links}`), 'SEO:ALT', alts);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = await build();
  for (const [rel, text] of files) {
    await mkdir(path.dirname(path.join(ROOT, rel)), { recursive: true });
    await writeFile(path.join(ROOT, rel), text);
  }
  console.log(`Wrote ${files.size} files (${[...files.keys()].filter((f) => f.startsWith('courses/')).length} course pages, sitemap.xml, robots.txt, llms.txt)`);
}

