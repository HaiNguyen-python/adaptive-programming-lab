/**
 * Course registry. Each course is loaded on demand so the app starts fast.
 * To add a course: create content/<id>/index.js and list it here.
 */
export const COURSES = [
  {
    id: 'python',
    title: 'Python',
    lang: 'python',
    glyph: 'Py',
    accent: 'sky',
    tagline: 'Clear and friendly. A great first language.',
    load: () => import('./python/index.js'),
  },
  {
    id: 'javascript',
    title: 'JavaScript',
    lang: 'javascript',
    glyph: 'JS',
    accent: 'flame',
    tagline: 'The language of the web. Make pages come alive.',
    load: () => import('./javascript/index.js'),
  },
  {
    id: 'sql',
    title: 'SQL',
    lang: 'sql',
    glyph: 'SQL',
    accent: 'aurora',
    tagline: 'Ask questions of data and get answers back.',
    load: () => import('./sql/index.js'),
  },
  {
    id: 'web',
    title: 'HTML & CSS',
    lang: 'web',
    glyph: '</>',
    accent: 'lingon',
    tagline: 'Build and style your own web pages.',
    load: () => import('./web/index.js'),
  },
  {
    id: 'java',
    title: 'Java',
    lang: 'java',
    glyph: 'Java',
    accent: 'orange',
    tagline: 'Strong and structured. Used for apps, games and big systems.',
    load: () => import('./java/index.js'),
  },
  {
    id: 'c',
    title: 'C',
    lang: 'c',
    glyph: 'C',
    accent: 'violet',
    tagline: 'Close to the machine. See how computers really work.',
    load: () => import('./c/index.js'),
  },
  {
    id: 'ai',
    title: 'AI Foundations',
    lang: 'python',
    glyph: 'AI',
    accent: 'cyan',
    tagline: 'How machines learn from data, built step by step in Python.',
    load: () => import('./ai/index.js'),
  },
];
