/**
 * The parts of the search pages that are not plain course listings (used by tools/build-seo.mjs):
 *   - valid Course structured data (Google needs an offer and a workload as an ISO 8601 duration)
 *   - a short FAQ on every course page, with FAQPage structured data
 *   - what a learner can do after each unit (the lesson goals)
 *   - Vietnamese pages (/vi/ and /vi/<course>/): most of HaiEduTech's learners search in Vietnamese
 *   - a 404 page for wrong addresses
 * Every fact comes from the course content or from js/config.js (prices), so nothing goes out of date.
 */

/** Minutes per lesson, as Help says ("Each lesson is about 5 minutes"). */
const LESSON_MINUTES = 5;
/** Course languages whose code runs in the browser (the Playground lists the same ones). */
const RUNS_IN_BROWSER = new Set(['python', 'javascript', 'typescript', 'sql', 'web', 'react']);
const LANG_NAME = { python: 'Python', javascript: 'JavaScript', typescript: 'TypeScript' };

export const hours = (c) => Math.max(2, Math.round((c.lessons * LESSON_MINUTES) / 60));

/** The language a course builds on, when it is not the course itself (AI Foundations builds on Python). */
const builtOn = (c) => (LANG_NAME[c.lang] && LANG_NAME[c.lang] !== c.title ? LANG_NAME[c.lang] : null);

// ---------------------------------------------------------------- English FAQ

export function faqFor(c, plans) {
  const base = builtOn(c);
  return [
    [`Is the ${c.title} course free?`,
      `The first unit is free, together with the playground and the memory checks, and you do not need an account to start. Pro opens every unit of every course, Nova the AI tutor and course certificates for ${plans.half.price} for 6 months or ${plans.year.price} a year, after a ${plans.trialDays}-day free trial.`],
    [`Do I need to install anything to learn ${c.title}?`,
      RUNS_IN_BROWSER.has(c.lang) && !base
        ? `No. ${c.title} code runs right in your browser, on a computer, tablet or phone.`
        : 'No. Every lesson works in your browser, on a computer, tablet or phone. You read, predict, complete and fix real programs step by step.'],
    [`How long does the ${c.title} course take?`,
      `${c.lessons} lessons of about ${LESSON_MINUTES} minutes each, in ${c.units.length} units: about ${hours(c)} hours of lessons, plus short memory checks a day and a week after each lesson. You learn at your own pace.`],
    [`Can a beginner take the ${c.title} course?`,
      base
        ? `The examples are written in ${base}, so it helps to know the basics of ${base} first. The lessons themselves are short and start with the simplest idea.`
        : 'Yes. It starts with the very first step and needs no experience. Each lesson adds one small idea and lets you try it before it explains.'],
    ['What happens when I get stuck?',
      'Nova, the AI tutor, offers a hint or asks a question instead of showing the answer, so you still do the thinking. A day and a week later you get a short check from memory, which is what makes it stick.'],
    ['Do I get a certificate?',
      `Yes. When you have finished every lesson of ${c.title} you can open your certificate. With Pro you can share it with a link that anyone can check.`],
  ];
}

export const faqHtml = (faq, heading, esc) => `<h2>${esc(heading)}</h2>
${faq.map(([q, a]) => `<h3>${esc(q)}</h3>\n<p>${esc(a)}</p>`).join('\n')}`;

export const faqLd = (faq) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
});

/** What a learner can do after a unit: the goals of its lessons. */
export const goalsHtml = (u, md, label) => {
  const goals = u.lessons.flatMap((l) => l.goals);
  if (!goals.length) return '';
  return `\n<details><summary>${label}</summary><ul>${goals.map((g) => `<li>${md(g)}</li>`).join('')}</ul></details>`;
};

// ---------------------------------------------------------------- structured data

export function courseLd(c, { url, name, description, inLanguage, plain, PUBLISHER, OG }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name,
    description,
    url,
    image: OG,
    inLanguage,
    educationalLevel: builtOn(c) ? 'Intermediate' : 'Beginner',
    provider: { ...PUBLISHER, sameAs: 'https://haiedutech.com' },
    teaches: c.units.map((u) => u.title),
    offers: { '@type': 'Offer', category: 'Partially Free' },
    hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Online', courseWorkload: `PT${hours(c)}H` },
    syllabusSections: c.units.map((u, i) => ({ '@type': 'Syllabus', name: `Unit ${i + 1}: ${u.title}`, description: plain(u.blurb) })),
  };
}

/** <link rel="alternate"> for the English and Vietnamese version of a page. */
export const alternates = (SITE, en, vi) => [
  `<link rel="alternate" hreflang="en" href="${SITE}${en}">`,
  `<link rel="alternate" hreflang="vi" href="${SITE}${vi}">`,
  `<link rel="alternate" hreflang="x-default" href="${SITE}${en}">`,
].join('\n');

// ---------------------------------------------------------------- Vietnamese pages

/** Course names, one-line pitches and short descriptions in Vietnamese. Lesson titles stay in English, as in the app. */
export const VI = {
  python: ['Python', 'Rõ ràng, dễ đọc. Ngôn ngữ đầu tiên lý tưởng cho người mới.', 'Python đọc gần giống tiếng Anh nên rất hợp để bắt đầu học lập trình. Python được dùng để làm web, game, khoa học dữ liệu và trí tuệ nhân tạo.'],
  javascript: ['JavaScript', 'Ngôn ngữ của web. Làm cho trang web sống động.', 'JavaScript chạy trong mọi trình duyệt. Nó giúp trang web phản hồi khi bạn bấm, tạo chuyển động trên màn hình và chạy cả trên điện thoại lẫn máy chủ.'],
  sql: ['SQL', 'Đặt câu hỏi cho dữ liệu và nhận câu trả lời.', 'SQL là ngôn ngữ để truy vấn dữ liệu lưu trong các bảng. Hầu hết ứng dụng, cửa hàng và trò chơi đều lưu dữ liệu trong cơ sở dữ liệu mà bạn có thể hỏi bằng SQL.'],
  web: ['HTML & CSS', 'Tự dựng và trang trí trang web của bạn.', 'HTML tạo khung cho trang web, CSS tạo kiểu dáng. Đây là điểm bắt đầu của mọi thứ bạn nhìn thấy trên web.'],
  java: ['Java', 'Chặt chẽ, có cấu trúc. Dùng cho ứng dụng, game và hệ thống lớn.', 'Java là ngôn ngữ định kiểu chặt chẽ, dùng cho ứng dụng Android, game như Minecraft và các hệ thống doanh nghiệp lớn. Bạn sẽ đọc và sửa các chương trình Java thật, từng bước một.'],
  c: ['C', 'Gần với máy tính. Hiểu máy tính thật sự hoạt động thế nào.', 'C là ngôn ngữ nằm bên dưới hệ điều hành và các thiết bị. Học C giúp bạn hiểu máy tính lưu và xử lý dữ liệu ra sao.'],
  ai: ['Nền tảng AI', 'Máy học từ dữ liệu như thế nào, tự xây từng bước bằng Python.', 'Trí tuệ nhân tạo học các quy luật từ dữ liệu. Trong khóa này bạn tự xây các ý tưởng chính bằng những chương trình Python nhỏ: dữ liệu, dự đoán, học từ sai số, mạng nơ-ron, mô hình ngôn ngữ, và cách dùng AI công bằng, tỉnh táo.'],
  typescript: ['TypeScript', 'JavaScript có kiểu dữ liệu. Bắt lỗi trước khi chạy.', 'TypeScript là JavaScript có thêm kiểu dữ liệu. Máy kiểm tra code trước khi chạy nên nhiều lỗi được phát hiện sớm. Nên biết JavaScript cơ bản trước.'],
  react: ['React', 'Xây giao diện tương tác từ các component nhỏ.', 'React là thư viện JavaScript để xây giao diện từ những mảnh nhỏ gọi là component. Bạn viết component, xem kết quả ngay và bấm thử. Nên biết JavaScript và HTML cơ bản trước.'],
  swift: ['Swift', 'Ngôn ngữ của Apple cho ứng dụng iPhone, iPad và Mac.', 'Swift là ngôn ngữ Apple tạo ra cho ứng dụng trên iPhone, iPad, Mac và Apple Watch. Hiện đại, an toàn và khá dễ đọc. Bạn sẽ đọc và sửa các chương trình Swift thật, từng bước một.'],
  go: ['Go', 'Đơn giản và nhanh. Dùng cho máy chủ và công cụ đám mây.', 'Go là ngôn ngữ đơn giản, nhanh, sinh ra cho máy chủ, công cụ đám mây và chương trình dòng lệnh. Ít quy tắc và rõ ràng. Bạn sẽ đọc và sửa các chương trình Go thật, từng bước một.'],
  rust: ['Rust', 'Nhanh và an toàn. Trình biên dịch kiểm tra quy tắc bộ nhớ.', 'Rust là ngôn ngữ nhanh, kiểm tra an toàn bộ nhớ trước khi chương trình chạy. Rust được dùng cho công cụ, game, trình duyệt và những hệ thống cần cả tốc độ lẫn an toàn.'],
  kotlin: ['Kotlin', 'Hiện đại, ngắn gọn. Ngôn ngữ chính cho Android.', 'Kotlin là ngôn ngữ hiện đại, ngắn gọn và là ngôn ngữ chính để làm ứng dụng Android. Bạn sẽ đọc và sửa các chương trình Kotlin thật, từng bước một.'],
  csharp: ['C#', 'Dùng cho ứng dụng Windows, web và game.', 'C# (đọc là "C sharp") được dùng cho ứng dụng Windows, trang web và rất nhiều game làm bằng Unity. Bạn sẽ đọc và sửa các chương trình C# thật, từng bước một.'],
  fullstack: ['Full-Stack Web', 'Xây cả hai phía của ứng dụng web: giao diện, API, dữ liệu và bảo mật.', 'Full-stack nghĩa là làm cả phần người dùng nhìn thấy trong trình duyệt lẫn phần chạy trên máy chủ và giữ dữ liệu. Bạn học hai phía nói chuyện với nhau thế nào và cách xây, bảo vệ một web API nhỏ.'],
  git: ['Git', 'Lưu công việc, sửa sai và làm việc nhóm mà không mất gì.', 'Git giữ lịch sử của một dự án, để bạn quay lại, thử ý tưởng an toàn và làm việc cùng người khác. Bạn học ý tưởng đằng sau Git và các lệnh thật.'],
  linux: ['Dòng lệnh Linux', 'Làm việc trong terminal: tệp, pipe, quyền, sudo và script.', 'Terminal cho phép bạn điều khiển máy tính bằng cách gõ lệnh. Bạn học dòng lệnh Linux từ lệnh đầu tiên đến script của riêng mình.'],
  dsa: ['Cấu trúc dữ liệu và giải thuật', 'Nghĩ về tốc độ, rồi tự xây list, map, cây và đồ thị bằng Python.', 'Cấu trúc dữ liệu là cách lưu dữ liệu để chương trình dùng được nhanh. Giải thuật là các bước xử lý trên đó. Bạn học cách đếm chi phí của code rồi tự xây các cấu trúc quan trọng.'],
  dataeng: ['Data Engineering & AI', 'Làm sạch, chuyển và chuẩn bị dữ liệu cho báo cáo và AI, bằng Python.', 'Data engineering đưa dữ liệu từ nơi sinh ra đến nơi sử dụng: sạch, đúng giờ và đáng tin, cho báo cáo, ứng dụng và AI. Bạn xây từng ý tưởng bằng các chương trình Python nhỏ.'],
  security: ['An ninh mạng', 'Bảo vệ con người và hệ thống: mật khẩu, mã hóa, code an toàn và phát hiện tấn công.', 'An ninh mạng là bảo vệ con người, dữ liệu và hệ thống. Trong khóa này bạn luôn đứng ở phía phòng thủ: lưu mật khẩu an toàn, kiểm tra dữ liệu đầu vào và phát hiện dấu hiệu bất thường.'],
  swe: ['Kỹ nghệ phần mềm', 'Thiết kế, kiểm thử và thay đổi code một cách tự tin, bằng TypeScript.', 'Lập trình là viết code; kỹ nghệ phần mềm là xây phần mềm vẫn chạy tốt khi lớn dần và khi cả nhóm cùng sửa. Bạn học những thói quen của người làm nghề: yêu cầu bằng ví dụ, code dễ đọc, kiểm thử và thay đổi code an toàn.'],
  gamedev: ['Lập trình game', 'Vòng lặp game, chuyển động, va chạm, kẻ địch và hiệu ứng, bằng JavaScript.', 'Mọi trò chơi đều lặp lại một vòng: đọc phím bấm, cập nhật thế giới, vẽ lại. Bạn xây các ý tưởng đằng sau game 2D bằng JavaScript.'],
};

const vi = (c) => { const [name, tagline, about] = VI[c.id] ?? [c.title, c.tagline, c.about]; return { name, tagline, about }; };

function faqVi(c, plans) {
  const v = vi(c);
  const base = builtOn(c);
  return [
    [`Khóa ${v.name} có miễn phí không?`,
      `Chương đầu tiên miễn phí, cùng với phần Playground và các bài kiểm tra trí nhớ. Bạn không cần tài khoản để bắt đầu. Gói Pro mở toàn bộ các chương của mọi khóa học, gia sư AI Nova và chứng chỉ, giá ${plans.half.price} cho 6 tháng hoặc ${plans.year.price} một năm, sau ${plans.trialDays} ngày dùng thử miễn phí.`],
    ['Bài học bằng tiếng Việt hay tiếng Anh?',
      'Bài học viết bằng tiếng Anh đơn giản, câu ngắn. Bạn vừa học lập trình vừa quen với tiếng Anh chuyên ngành, thứ mà người lập trình dùng hằng ngày.'],
    [`Học ${v.name} có cần cài đặt gì không?`,
      RUNS_IN_BROWSER.has(c.lang) && !base
        ? `Không. Code ${v.name} chạy ngay trong trình duyệt, trên máy tính, máy tính bảng hoặc điện thoại.`
        : 'Không. Mọi bài học chạy trong trình duyệt, trên máy tính, máy tính bảng hoặc điện thoại. Bạn đọc, dự đoán, hoàn thành và sửa các chương trình thật, từng bước một.'],
    [`Học hết khóa ${v.name} mất bao lâu?`,
      `${c.lessons} bài học, mỗi bài khoảng ${LESSON_MINUTES} phút, chia thành ${c.units.length} chương: khoảng ${hours(c)} giờ học, cộng thêm các bài kiểm tra ngắn sau một ngày và một tuần. Bạn học theo tốc độ của mình.`],
    [`Người mới bắt đầu có học được ${v.name} không?`,
      base
        ? `Ví dụ trong khóa viết bằng ${base}, nên bạn nên biết ${base} cơ bản trước. Bản thân các bài học thì ngắn và bắt đầu từ ý đơn giản nhất.`
        : 'Được. Khóa học bắt đầu từ bước đầu tiên và không cần kinh nghiệm. Mỗi bài thêm một ý nhỏ và cho bạn tự thử trước khi giải thích.'],
    ['Khi bí thì sao?',
      'Nova, gia sư AI, sẽ gợi ý hoặc đặt câu hỏi chứ không đưa đáp án, nên bạn vẫn là người tự suy nghĩ. Sau một ngày và một tuần, bạn làm một bài kiểm tra ngắn từ trí nhớ để nhớ lâu hơn.'],
  ];
}

const VI_FOOT = (NAME) => `${NAME} do <a href="https://haiedutech.com">HaiEduTech</a> phát triển, trường học trực tuyến của thầy Hải Nguyễn. <a href="/vi/">Tất cả khóa học</a> · <a href="/courses/">English</a> · <a href="/#/help">Trợ giúp</a> · <a href="/#/privacy">Quyền riêng tư</a>`;

export function viCoursePage(c, all, ctx) {
  const { page, esc, md, plain, SITE, NAME, PUBLISHER, OG, plans } = ctx;
  const v = vi(c);
  const url = `${SITE}/vi/${c.id}/`;
  const title = `Học ${v.name} online cho người mới bắt đầu | ${NAME}`;
  const description = `${v.about} ${c.units.length} chương, ${c.lessons} bài học ngắn khoảng ${LESSON_MINUTES} phút. Chương đầu miễn phí.`;
  const faq = faqVi(c, plans);
  const body = `<nav class="crumbs"><a href="/">${NAME}</a> / <a href="/vi/">Khóa học</a> / ${esc(v.name)}</nav>
<h1>Học ${esc(v.name)} online</h1>
<p class="lead">${esc(v.tagline)}</p>
<p>${esc(v.about)}</p>
<p><strong>${c.units.length} chương · ${c.lessons} bài học.</strong> Mỗi bài khoảng ${LESSON_MINUTES} phút: bạn tự thử trước, khi bí thì Nova (gia sư AI) gợi ý chứ không đưa đáp án, và sau một ngày, một tuần có bài kiểm tra ngắn để nhớ lâu. Chương đầu tiên miễn phí.</p>
<p class="muted">Bài học viết bằng tiếng Anh đơn giản, nên bạn vừa học lập trình vừa quen tiếng Anh chuyên ngành.</p>
<a class="cta" href="/">Bắt đầu học ${esc(v.name)}</a>
<h2>Bạn sẽ học gì</h2>
${c.units.map((u, i) => `<h3>Chương ${i + 1}: ${esc(u.title)}</h3>
<p class="muted">${md(u.blurb)}</p>
<ol>${u.lessons.map((l) => `<li>${md(l.title)}</li>`).join('')}</ol>`).join('\n')}
${faqHtml(faq, 'Câu hỏi thường gặp', esc)}
<h2>Khóa học khác</h2>
<ul>${all.filter((o) => o.id !== c.id).map((o) => `<li><a href="/vi/${o.id}/">${esc(vi(o).name)}</a>: ${esc(vi(o).tagline)}</li>`).join('')}</ul>`;
  const jsonLd = [
    courseLd(c, { url, name: `${v.name} (${NAME})`, description: v.about, inLanguage: 'en', plain, PUBLISHER, OG }),
    faqLd(faq),
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: NAME, item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Khóa học', item: `${SITE}/vi/` },
        { '@type': 'ListItem', position: 3, name: v.name, item: url },
      ],
    },
  ];
  return page({ url, title, description, body, jsonLd, lang: 'vi', head: alternates(SITE, `/courses/${c.id}/`, `/vi/${c.id}/`), footer: VI_FOOT(NAME) });
}

export function viIndexPage(all, ctx) {
  const { page, esc, SITE, NAME, plans } = ctx;
  const url = `${SITE}/vi/`;
  const total = all.reduce((n, c) => n + c.lessons, 0);
  const title = `Học lập trình online: ${all.length} khóa học từ Python đến AI | ${NAME}`;
  const description = `Học lập trình qua các bài ngắn khoảng ${LESSON_MINUTES} phút, tự điều chỉnh theo bạn: Python, JavaScript, SQL, HTML & CSS, Java, AI và nhiều khóa khác. ${total} bài học. Chương đầu của mọi khóa miễn phí.`;
  const faq = [
    ['Code Lab là gì?', `Code Lab là ứng dụng học lập trình của HaiEduTech với ${all.length} khóa học và ${total} bài học ngắn. Bạn tự thử trước, nhận gợi ý khi cần, và làm lại bài kiểm tra ngắn sau một ngày, một tuần để nhớ lâu.`],
    ['Học lập trình ở đây có mất phí không?', `Chương đầu của mọi khóa học, phần Playground và các bài kiểm tra trí nhớ đều miễn phí, không cần tài khoản. Gói Pro mở toàn bộ nội dung, gia sư AI Nova và chứng chỉ, giá ${plans.half.price} cho 6 tháng hoặc ${plans.year.price} một năm, sau ${plans.trialDays} ngày dùng thử miễn phí.`],
    ['Người mới nên bắt đầu từ khóa nào?', 'Nếu bạn chưa từng lập trình, hãy bắt đầu với Python. Muốn làm web thì học HTML & CSS rồi đến JavaScript. Khóa Nền tảng AI cần biết Python cơ bản trước.'],
    ['Bài học bằng tiếng gì?', 'Bài học viết bằng tiếng Anh đơn giản, câu ngắn. Bạn vừa học lập trình vừa quen với tiếng Anh chuyên ngành.'],
    ['Có cần cài phần mềm không?', 'Không. Python, JavaScript, TypeScript, React, SQL và HTML & CSS chạy ngay trong trình duyệt, trên máy tính, máy tính bảng hoặc điện thoại.'],
  ];
  const body = `<nav class="crumbs"><a href="/">${NAME}</a> / Khóa học</nav>
<h1>Học lập trình online: ${all.length} khóa học</h1>
<p class="lead">${total} bài học ngắn. Tự thử trước, nhận gợi ý khi cần, và chứng minh sau một ngày, một tuần rằng bạn vẫn nhớ. Chương đầu của mọi khóa miễn phí.</p>
<a class="cta" href="/">Mở ${NAME}</a>
<ul class="grid">${all.map((c) => `<li><a href="/vi/${c.id}/"><strong>${esc(vi(c).name)}</strong></a><br>${esc(vi(c).tagline)}<br><span class="muted">${c.units.length} chương · ${c.lessons} bài học</span></li>`).join('')}</ul>
${faqHtml(faq, 'Câu hỏi thường gặp', esc)}`;
  const jsonLd = [
    { '@context': 'https://schema.org', '@type': 'ItemList', name: `Khóa học lập trình ${NAME}`, itemListElement: all.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/vi/${c.id}/`, name: vi(c).name })) },
    faqLd(faq),
  ];
  return page({ url, title, description, body, jsonLd, lang: 'vi', head: alternates(SITE, '/courses/', '/vi/'), footer: VI_FOOT(NAME) });
}

/** GitHub Pages shows this for an address that does not exist. Not indexed. */
export function notFoundPage(all, ctx) {
  const { page, esc, SITE, NAME } = ctx;
  const body = `<h1>Page not found</h1>
<p class="lead">This address does not exist. It may have changed or been mistyped.</p>
<a class="cta" href="/">Open ${NAME}</a>
<h2>Courses</h2>
<ul>${all.map((c) => `<li><a href="/courses/${c.id}/">${esc(c.title)}</a></li>`).join('')}</ul>
<p><a href="/vi/">Tiếng Việt: tất cả khóa học</a></p>`;
  return page({ url: `${SITE}/`, title: `Page not found | ${NAME}`, description: 'This address does not exist on Code Lab.', body, jsonLd: [], head: '<meta name="robots" content="noindex">' });
}
