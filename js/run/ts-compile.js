/**
 * Compile TypeScript (and React JSX/TSX) lesson code with the real TypeScript compiler, in memory.
 * Used in the browser (inside a worker) and by the content checker in Node, so both see the same type errors.
 *
 * compileTs(ts, code, readLib, { react }) returns { js, errors } where errors are
 * [{ line, message }] from the type checker (strict mode). `readLib(name)` returns the text of a lib file
 * such as 'lib.es2022.d.ts' (or '' if missing). With `react`, the code is a React component file in plain JavaScript
 * with JSX (no type checking, only syntax errors): imports from "react" become the global React, `export default`
 * is dropped, and JSX compiles to React.createElement.
 */

export const TS_VERSION = '6.0.3';

/**
 * Script text that makes React stop a page that keeps drawing itself (a component inside itself, or state set
 * while drawing): after this many elements it throws a RenderLoop error instead of using up all memory.
 * Runs in the page right after React has loaded, in the browser and in the checker alike.
 */
export const RENDER_GUARD = `(function () {
  var make = React.createElement, count = 0, since = Date.now();
  // React's own object may be frozen, so the page gets a copy with a counting createElement.
  window.React = Object.assign({}, React, { createElement: function () {
    // Count elements made in the last 2 seconds: normal clicking never comes close, a drawing loop passes fast.
    var t = Date.now();
    if (t - since > 2000) { since = t; count = 0; }
    if (++count > 20000) { var e = new Error('The page kept drawing itself again and again, so it was stopped. Look for a component that uses itself, or for state that is set while the page is drawn.'); e.name = 'RenderLoop'; throw e; }
    return make.apply(this, arguments);
  } });
})();`;
const FILE = 'main.jsx';

// What the code may use besides the language itself: console, and (for React) a small typed React API.
const BASE_DECL = `declare var console: { log(...data: any[]): void; info(...data: any[]): void; warn(...data: any[]): void; error(...data: any[]): void; table(data: any): void };`;


/** Turn a React component file into a script: the imports become the global React, the default export a plain function. */
export function reactToScript(code) {
  return code
    .replace(/^[ \t]*import\s+React\s*,\s*\{([^}]*)\}\s+from\s+["']react["'];?[ \t]*$/gm, (m, names) => `const {${names}} = React;`)
    .replace(/^[ \t]*import\s+\{([^}]*)\}\s+from\s+["']react["'];?[ \t]*$/gm, (m, names) => `const {${names}} = React;`)
    .replace(/^[ \t]*import\s+React\s+from\s+["']react["'];?[ \t]*$/gm, '')
    .replace(/^([ \t]*)export\s+default\s+function\s+/gm, '$1function ')
    .replace(/^([ \t]*)export\s+(function|const|let|class)\s+/gm, '$1$2 ');
}

export function compileTs(ts, code, readLib, { react = false, libCache = null } = {}) {
  const source = react ? reactToScript(code) : code;
  // Keep line numbers: reactToScript replaces line by line and never adds or removes a line.
  const options = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.None,
    lib: ['lib.es2022.d.ts'],
    strict: true,
    noEmitOnError: false,
    jsx: react ? ts.JsxEmit.React : ts.JsxEmit.Preserve,
    allowJs: true,
    checkJs: false,
    types: [],
    skipLibCheck: true,
    isolatedModules: false,
    noImplicitReturns: false,
  };
  const files = { [FILE]: source, 'globals.d.ts': BASE_DECL + (react ? 'declare var React: any; declare var ReactDOM: any;' : '') };
  const cache = new Map();
  let js = '';
  const host = {
    getSourceFile(name, lang) {
      if (cache.has(name)) return cache.get(name);
      const isLib = !(name in files);
      // Parsed lib files never change, so a caller may keep them between compiles (much faster).
      if (isLib && libCache && libCache.has(name)) return libCache.get(name);
      const text = isLib ? readLib(name.replace(/^.*[\\/]/, '')) : files[name];
      const sf = text === undefined || text === null ? undefined : ts.createSourceFile(name, text, lang, true, name === FILE ? ts.ScriptKind.JSX : undefined);
      if (isLib && libCache) libCache.set(name, sf); else cache.set(name, sf);
      return sf;
    },
    getDefaultLibFileName: () => 'lib.es2022.d.ts',
    writeFile: (name, text) => { if (name.endsWith('.js')) js = text; },
    getCurrentDirectory: () => '',
    getDirectories: () => [],
    fileExists: (name) => name in files || !!readLib(name.replace(/^.*[\\/]/, '')),
    readFile: (name) => (name in files ? files[name] : readLib(name.replace(/^.*[\\/]/, ''))),
    getCanonicalFileName: (n) => n,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
  };
  // Plain TypeScript lessons should not need JSX: compile them as .ts so `<T>value` casts keep their meaning.
  if (!react) { files['main.ts'] = source; delete files[FILE]; }
  const root = react ? FILE : 'main.ts';
  const program = ts.createProgram([root, 'globals.d.ts'], options, host);
  program.emit(program.getSourceFile(root));
  const diags = [...program.getSyntacticDiagnostics(), ...(react ? [] : program.getSemanticDiagnostics())]
    .filter((d) => !d.file || d.file.fileName === root);
  const errors = diags.map((d) => {
    const line = d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start).line + 1 : null;
    return { line, message: ts.flattenDiagnosticMessageText(d.messageText, '\n'), code: d.code };
  });
  // The emitted script may start with "use strict"-free code; module: None leaves plain statements.
  return { js: js.replace(/^export \{\};\s*$/m, ''), errors };
}

/**
 * The text a page shows, one line per element that holds text directly (a paragraph, a button, a list item...),
 * in page order, spaces squashed. Used for React output in the browser and in the checker alike.
 */
export function pageLines(root) {
  const lines = [];
  const walk = (el) => {
    const direct = [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim());
    if (direct) {
      const t = el.textContent.replace(/\s+/g, ' ').trim();
      if (t) lines.push(t);
      return;
    }
    for (const c of el.children) {
      const tag = c.tagName.toLowerCase();
      if (tag === 'script' || tag === 'style') continue;
      if (tag === 'textarea' || (tag === 'input' && !/^(checkbox|radio|button|submit|reset|hidden|image|file|range|color)$/i.test(c.type || ''))) {
        if (c.value) lines.push(c.value);
        continue;
      }
      walk(c);
    }
  };
  walk(root);
  return lines;
}
