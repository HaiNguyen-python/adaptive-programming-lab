/**
 * Course projects: one file per course, loaded on demand (format: docs/PROJECTS_BRIEF.md).
 * To add a project: create content/projects/<courseId>.js and list it here.
 */
export const PROJECTS = {
  python: () => import('./python.js'),
  gamedev: () => import('./gamedev.js'),
  javascript: () => import('./javascript.js'),
  typescript: () => import('./typescript.js'),
  react: () => import('./react.js'),
  sql: () => import('./sql.js'),
  web: () => import('./web.js'),
  fullstack: () => import('./fullstack.js'),
  ai: () => import('./ai.js'),
  dsa: () => import('./dsa.js'),
  dataeng: () => import('./dataeng.js'),
  security: () => import('./security.js'),
  swe: () => import('./swe.js'),
};
