/**
 * Practice hub: fresh versions of "what does this print?" and fill-in items (docs/GROWTH_BRIEF.md).
 *
 * A variant changes a few number literals and names of people in a finished lesson's verified code, keeping their types,
 * keeping them small and keeping their order (so `if score > 10` with `score = 12` still takes the same branch).
 * The changed code is then RUN with the real runner, and the variant is used only when the run succeeds, prints
 * something new and short, and prints the same number of lines as before. The answer is always the real output:
 * nothing here invents an answer. Pure functions, no DOM; the runner is passed in (the browser's runners.js, or
 * Node's tools in tests).
 */
import { normOut } from '../engine/grade.js';
import { fillCode } from '../engine/content.js';

/** Languages whose code the browser can run, so variants can be checked. */
export const VARIANT_LANGS = ['python', 'javascript', 'typescript', 'sql'];

/** Numbers that usually carry meaning (start, step, halves, percent): never changed. */
const PROTECTED = new Set([0, 1, 2, 10, 100, 1000]);
/** Words that are names of types or values in code, never story words. */
const RESERVED_WORDS = new Set(['number', 'string', 'boolean', 'object', 'function', 'undefined', 'symbol', 'bigint',
  'true', 'false', 'null', 'none', 'utf', 'ascii', 'strict', 'use', 'int', 'str', 'float', 'list', 'dict', 'set',
  'tuple', 'bool', 'json', 'name', 'value', 'key', 'keys', 'values', 'items', 'length', 'id', 'type', 'error']);
/** Names of people from many cultures. A name is replaced by one of the same length (so `len()` and padding keep working). */
const NAMES = ['Ada', 'Mei', 'Leo', 'Nia', 'Ali', 'Kai', 'Eva', 'Ana',
  'Ravi', 'Omar', 'Lina', 'Kofi', 'Sana', 'Yuki', 'Zara', 'Ines', 'Hana', 'Elif', 'Joon', 'Noor',
  'Tomas', 'Arjun', 'Malik', 'Amara', 'Pablo', 'Priya', 'Aisha', 'Kenji', 'Sofia',
  'Hassan', 'Ingrid', 'Amelie', 'Nikhil', 'Yasmin', 'Rafael', 'Leilani', 'Anneke'];
/** Output words that mean something broke (a lookup that missed, a missing value). */
const SUSPICIOUS = ['undefined', 'NaN', 'Infinity', 'None', 'null', '[object Object]', 'Error', '⚠'];

const isIdent = (ch) => !!ch && /[A-Za-z0-9_$]/.test(ch);

/**
 * Find the literals in a piece of code. Returns [{ type: 'num' | 'str', start, end, text, value, fixed }]:
 * `fixed` literals are never changed (f-strings, template literals, triple quotes, escapes, numbers after `%`).
 * Comments are skipped. Unknown or odd syntax makes literals fixed rather than guessing.
 */
export function scanLiterals(code, lang) {
  const src = String(code);
  const out = [];
  const py = lang === 'python';
  const sql = lang === 'sql';
  const js = !py && !sql;
  // A regular expression literal in JavaScript: leave every literal on that line alone.
  const regexLines = new Set();
  if (js) {
    src.split('\n').forEach((line, i) => { if (/(^|[=(,:!&|?{};]\s*|return\s+)\/(?![/*\s])[^/\n]+\/[gimsuy]*/.test(line)) regexLines.add(i); });
  }
  // A line that only prints a sum made of numbers (`print(6 * 3)`): the numbers are the question, so they may change.
  const sumLines = new Set();
  src.split('\n').forEach((ln, k) => {
    const m = /^\s*(?:print|console\.log)\((.*)\);?\s*$/.exec(ln);
    if (m && /\d/.test(m[1]) && /^[\d\s+\-*/%().]+$/.test(m[1])) sumLines.add(k);
  });
  let line = 0;
  let i = 0;
  // Where a literal stands. Only data values change: a value given to a name, in a list, or passed to a call
  // (`x = 5`, `[4, 7]`, `area(3, 4)`). Values inside a calculation or a comparison (`n * 3`, `size < 20`) are
  // part of what the code means (a function called `triple` multiplies by 3), so they stay.
  const place = (start, end) => {
    const before = src.slice(0, start).replace(/[ \t]+$/, '');
    const prev = before.slice(-1);
    const prev2 = before.slice(-2, -1);
    const rest = src.slice(end).replace(/^[ \t]+/, '');
    const next = rest[0] || '\n';
    const lastLine = before.split('\n').pop();
    const opening = '(,[{'.includes(prev) || (prev === '=' && !'=<>!+-*/%&|^:'.includes(prev2)) || (prev === ':' && !(js && /\?[^:]*$/.test(lastLine)));
    const closing = ',)]};\n'.includes(next) || (py && next === '#') || (js && rest.startsWith('//'));
    // `d["key"]` or `{"key": 1}`: a name for a field, not a story value. `print("Fast")`, `return "big"`: a message.
    const key = (prev === '[' && /[A-Za-z0-9_$)\]]$/.test(before.slice(0, -1))) || next === ':';
    const message = /(\bprint|console\.log)\(\s*$/.test(before) || /\breturn$/.test(before);
    return { data: opening && closing, key, message };
  };
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\n') { line++; i++; continue; }
    // comments
    if ((py && ch === '#') || (sql && ch === '-' && src[i + 1] === '-') || (js && ch === '/' && src[i + 1] === '/')) {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if (js && ch === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end < 0 ? src.length : end + 2;
      for (let k = i; k < stop; k++) if (src[k] === '\n') line++;
      i = stop;
      continue;
    }
    // strings (with Python prefixes such as f, r, b)
    let prefix = '';
    if (py && /[rRbBfFuU]/.test(ch) && !isIdent(src[i - 1])) {
      const m = /^[rRbBfFuU]{1,2}(?=["'])/.exec(src.slice(i, i + 3));
      if (m) prefix = m[0];
    }
    const q = src[i + prefix.length];
    if (q === '"' || q === "'" || (js && q === '`')) {
      const start = i;
      let k = i + prefix.length;
      const triple = py && src.slice(k, k + 3) === q.repeat(3);
      let fixed = !!prefix || triple || q === '`' || sql;
      if (triple) {
        const end = src.indexOf(q.repeat(3), k + 3);
        k = end < 0 ? src.length : end + 3;
      } else {
        k++;
        let depth = 0;
        while (k < src.length) {
          const c = src[k];
          if (c === '\\') { fixed = true; k += 2; continue; }
          if (q === '`' && c === '$' && src[k + 1] === '{') { depth++; k += 2; continue; }
          if (q === '`' && depth && c === '}') { depth--; k++; continue; }
          if (c === q && !depth) {
            if (sql && src[k + 1] === q) { k += 2; continue; }
            k++;
            break;
          }
          if (c === '\n' && q !== '`') break;
          k++;
        }
      }
      const text = src.slice(start, k);
      for (let p = start; p < k; p++) if (src[p] === '\n') line++;
      const value = triple || prefix ? text : text.slice(1, -1);
      const at = place(start, k);
      out.push({ type: 'str', start, end: k, text, value, quote: q, fixed: fixed || regexLines.has(line) || !at.data || at.key || at.message });
      i = k;
      continue;
    }
    // numbers
    if (/[0-9]/.test(ch) && !isIdent(src[i - 1]) && src[i - 1] !== '.') {
      const m = /^\d+(\.\d+)?/.exec(src.slice(i));
      const after = src[i + m[0].length];
      const text = m[0];
      if (isIdent(after) || after === '.' || (text.length > 1 && text[0] === '0' && text[1] !== '.')) {
        i += text.length;
        while (isIdent(src[i])) i++;
        continue;
      }
      // SQL changes numbers in conditions too (a different price limit is still the same question).
      const data = sql || sumLines.has(line) || place(i, i + text.length).data;
      out.push({ type: 'num', start: i, end: i + text.length, text, value: Number(text), decimals: m[1] ? m[1].length - 1 : 0, fixed: !data || regexLines.has(line) });
      i += text.length;
      continue;
    }
    i++;
  }
  return out;
}

/** Can this number be changed? Whole numbers 3 to 99 (not the protected ones), or small decimals. */
export function changeableNumber(lit) {
  if (lit.fixed) return false;
  if (lit.decimals) return lit.decimals <= 2 && lit.value > 0 && lit.value < 100;
  return Number.isInteger(lit.value) && lit.value >= 3 && lit.value <= 99 && !PROTECTED.has(lit.value);
}

/** The identifiers in the code outside strings and comments (to spot words used as names, like object keys). */
function identifiers(code, lits) {
  let bare = String(code);
  for (const l of [...lits].sort((a, b) => b.start - a.start)) if (l.type === 'str') bare = bare.slice(0, l.start) + ' '.repeat(l.end - l.start) + bare.slice(l.end);
  bare = bare.replace(/#.*$/gm, ' ').replace(/\/\/.*$/gm, ' ');
  return new Set(bare.match(/[A-Za-z_$][A-Za-z0-9_$]*/g) || []);
}

/** Can this string be changed? A person's name given as a data value, not used as a name in the code, not part of another string. Other words (messages, labels, keys) carry meaning and stay. */
export function changeableWord(lit, lits, idents, avoid = []) {
  if (lit.type !== 'str' || lit.fixed || !/^[A-Z][a-z]{2,9}$/.test(lit.value)) return false;
  if (RESERVED_WORDS.has(lit.value.toLowerCase()) || idents.has(lit.value)) return false;
  if (avoid.some((t) => String(t).includes(lit.value))) return false;
  return !lits.some((o) => o.type === 'str' && o.value !== lit.value && String(o.value).includes(lit.value));
}

/**
 * Choose new values: returns Map(oldText -> newText) for numbers and Map(oldValue -> newValue) for words.
 * Numbers keep their order among all the numbers in the code; every copy of a value changes the same way.
 */
export function planChanges(code, lang, rng, { avoid = [] } = {}) {
  const lits = scanLiterals(code, lang);
  const idents = identifiers(code, lits);
  const nums = lits.filter((l) => l.type === 'num');
  // A value is changeable only when every copy of it is changeable (the same number in a `%` stays put everywhere).
  const byValue = new Map();
  for (const l of nums) {
    const key = l.value;
    const ok = changeableNumber(l) && !avoid.some((t) => new RegExp(`(^|[^0-9.])${l.text.replace('.', '\\.')}([^0-9]|$)`).test(String(t)));
    const cur = byValue.get(key);
    byValue.set(key, { value: key, decimals: Math.max(l.decimals, cur ? cur.decimals : 0), ok: cur ? cur.ok && ok : ok });
  }
  const values = [...byValue.values()].sort((a, b) => a.value - b.value);
  const chosen = values.filter((v) => v.ok && rng() < 0.7);
  if (!chosen.length) { const any = values.filter((v) => v.ok); if (any.length) chosen.push(any[Math.floor(rng() * any.length)]); }
  const pickSet = new Set(chosen.map((v) => v.value));
  const numMap = new Map();
  let prevNew = -Infinity;
  for (let k = 0; k < values.length; k++) {
    const v = values[k];
    if (!pickSet.has(v.value)) { numMap.set(v.value, v.value); prevNew = v.value; continue; }
    const unit = v.decimals ? (v.decimals === 1 ? 0.5 : 0.25) : 1;
    const nextFixed = values.slice(k + 1).find((w) => !pickSet.has(w.value));
    const low = Math.max(prevNew + (v.decimals ? 0.01 : 1), v.decimals ? unit : 3);
    const high = Math.min(nextFixed ? nextFixed.value - (v.decimals ? 0.01 : 1) : Infinity, v.value * 2 + 3, 99);
    const span = v.value >= 20 ? 5 : 3;
    const options = [];
    for (let d = -span; d <= span; d++) {
      const n = Math.round((v.value + d * unit) * 100) / 100;
      if (d !== 0 && n >= low && n <= high && !PROTECTED.has(n)) options.push(n);
    }
    const n = options.length ? options[Math.floor(rng() * options.length)] : v.value;
    numMap.set(v.value, n);
    prevNew = n;
  }
  const numText = new Map();
  for (const l of nums) {
    const n = numMap.get(l.value);
    if (n !== undefined && n !== l.value) numText.set(l.text, l.decimals ? n.toFixed(l.decimals) : String(n));
  }
  // Names: one new name per old name, the same everywhere, never a word already in the code.
  const used = new Set([...idents, ...lits.filter((l) => l.type === 'str').map((l) => l.value)].map((w) => String(w).toLowerCase()));
  const wordMap = new Map();
  if (lang !== 'sql') {
    const strs = [...new Set(lits.filter((l) => l.type === 'str').map((l) => String(l.value)))];
    const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
    // Sorting and comparing words must give the same order as before, with every other string in the code.
    const keepsOrder = (oldW, newW) => strs.every((o) => o === oldW || cmp(oldW, o) === cmp(newW, wordMap.get(o) || o));
    for (const l of lits) {
      if (wordMap.has(l.value) || !changeableWord(l, lits, idents, avoid) || rng() >= 0.5) continue;
      const free = NAMES.filter((w) => w.length === l.value.length && !used.has(w.toLowerCase()) && keepsOrder(l.value, w));
      if (!free.length) continue;
      const w = free[Math.floor(rng() * free.length)];
      used.add(w.toLowerCase());
      wordMap.set(l.value, w);
    }
  }
  return { lits, numText, wordMap };
}

/** Apply a plan to the code. Returns the new code (equal to the old one when nothing changed). */
export function applyChanges(code, { lits, numText, wordMap }) {
  let src = String(code);
  for (const l of [...lits].sort((a, b) => b.start - a.start)) {
    let rep = null;
    if (l.type === 'num' && numText.has(l.text) && !l.fixed) rep = numText.get(l.text);
    if (l.type === 'str' && wordMap.has(l.value) && !l.fixed) rep = `${l.quote}${wordMap.get(l.value)}${l.quote}`;
    if (rep !== null) src = src.slice(0, l.start) + rep + src.slice(l.end);
  }
  return src;
}

/** Old literal texts that changed (numbers as written, words as their value), to check prompts and explanations. */
export function changedTexts(plan) {
  return [...plan.numText.keys(), ...plan.wordMap.keys()];
}

/** Does `text` mention any of these literal values (whole numbers or words, not as part of a longer one)? */
export function mentions(text, values) {
  const t = String(text || '');
  return values.some((v) => new RegExp(`(^|[^A-Za-z0-9_.])${String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z0-9_]|$)`).test(t));
}

/** Is a variant's output acceptable compared with the original output? */
export function goodOutput(out, original, lang) {
  const o = normOut(out);
  const a = normOut(original);
  if (!o || o === a) return false;
  const lines = o.split('\n');
  if (lang === 'sql') { if (lines.length > Math.max(3, a.split('\n').length)) return false; } else if (lines.length !== a.split('\n').length) return false;
  if (o.length > Math.max(80, a.length + 30) || lines.some((l) => l.length > 64)) return false;
  // Long decimal tails (13 / 3) are hard to type and not the point of the question.
  if (/\d\.\d{5,}/.test(o) && !/\d\.\d{5,}/.test(a)) return false;
  return !SUSPICIOUS.some((w) => o.includes(w) && !a.includes(w));
}

/** A small seeded random generator (mulberry32), so a variant can be rebuilt and tested. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GENERIC_EXPLAIN = 'This is a new version of a question from your lesson, with different values. The answer is what the computer really printed when it ran this exact code.';

/** The explanation to keep: the original one if it does not mention anything that changed. */
function explainFor(item, plan, oldAnswer) {
  const changed = changedTexts(plan);
  const answerBits = normOut(oldAnswer).split(/\s+/).filter((w) => w.length > 0);
  // Any number in the explanation may be a value worked out from the old code, so such an explanation is not kept.
  if (item.explain && !/\d/.test(item.explain) && !mentions(item.explain, changed) && !mentions(item.explain, answerBits)) return item.explain;
  return GENERIC_EXPLAIN;
}

/**
 * One checked variant of a predict item, or null. runner(lang, code) -> Promise<{ out, err, unavailable }>.
 * The variant is always a typed predict (its old wrong options belonged to the old values).
 * Tries a few different changes; returns { item, code, answer } on success, or { unavailable: true } when the
 * runner cannot run code at all (so the caller can stop trying).
 */
export async function predictVariant(item, { runner, rng, tries = 4, id = '' }) {
  if (!item || item.kind !== 'predict' || !VARIANT_LANGS.includes(item.lang) || !item.code || item.answer === undefined) return null;
  const seen = new Set([String(item.code)]);
  for (let t = 0; t < tries; t++) {
    const plan = planChanges(item.code, item.lang, rng, { avoid: [item.prompt || ''] });
    const code = applyChanges(item.code, plan);
    if (seen.has(code)) continue;
    seen.add(code);
    let r;
    try { r = await runner(item.lang, code); } catch { r = { unavailable: true }; }
    if (!r || r.unavailable) return { unavailable: true };
    if (r.err || !goodOutput(r.out, item.answer, item.lang)) continue;
    const answer = normOut(r.out);
    const variant = {
      ...item,
      id: `${item.id}~v${id || hashText(code)}`,
      code,
      answer,
      options: undefined,
      mode: 'type',
      level: Math.max(2, item.level || 1),
      hints: [],
      pool: false,
      explain: explainFor(item, plan, item.answer),
      fx: { base: item.id, variant: true },
    };
    delete variant.options;
    return { item: variant, code, answer };
  }
  return null;
}

/** Every ordered way to put chips from the bank into n gaps (by bank position), or null when there are too many. */
export function chipCombos(bank, n, max = 40) {
  const out = [];
  const used = new Array(bank.length).fill(false);
  const cur = [];
  let tooMany = false;
  (function rec() {
    if (tooMany) return;
    if (cur.length === n) { out.push(cur.map((k) => bank[k])); if (out.length > max) tooMany = true; return; }
    for (let k = 0; k < bank.length; k++) {
      if (used[k]) continue;
      used[k] = true; cur.push(k); rec(); cur.pop(); used[k] = false;
    }
  }());
  return tooMany ? null : out;
}

/**
 * One checked variant of a fill item, or null. The literals in the code (outside the gaps) change; chips and the
 * literals they mention do not. Like the content checker, the completed code must run, and no wrong choice of
 * chips may print the same output (else a different answer would also "work" and still be marked wrong).
 */
export async function fillVariant(item, { runner, rng, tries = 3, maxCombos = 30, id = '' }) {
  if (!item || item.kind !== 'fill' || !VARIANT_LANGS.includes(item.lang) || item.lang === 'sql' || !item.code) return null;
  const primary = item.blanks.map((b) => b[0]);
  const combos = chipCombos(item.bank, item.blanks.length, maxCombos);
  if (!combos) return null;
  const avoid = [item.prompt || '', ...item.bank];
  let original = item.output;
  if (original === undefined) {
    let r0;
    try { r0 = await runner(item.lang, fillCode(item.code, primary)); } catch { r0 = { unavailable: true }; }
    if (!r0 || r0.unavailable) return { unavailable: true };
    if (r0.err) return null;
    original = r0.out;
  }
  const seen = new Set([String(item.code)]);
  for (let t = 0; t < tries; t++) {
    const plan = planChanges(item.code.replace(/___/g, '_fxgap_'), item.lang, rng, { avoid });
    const code = applyChanges(item.code.replace(/___/g, '_fxgap_'), plan).replace(/_fxgap_/g, '___');
    if (seen.has(code)) continue;
    seen.add(code);
    let r;
    try { r = await runner(item.lang, fillCode(code, primary)); } catch { r = { unavailable: true }; }
    if (!r || r.unavailable) return { unavailable: true };
    if (r.err || !goodOutput(r.out, original, item.lang)) continue;
    const want = normOut(r.out);
    let clash = false;
    for (const toks of combos) {
      if (toks.every((tk, k) => item.blanks[k].includes(tk))) continue;      // an accepted answer
      let w;
      try { w = await runner(item.lang, fillCode(code, toks)); } catch { w = { unavailable: true }; }
      if (!w || w.unavailable) return { unavailable: true };
      if (!w.err && normOut(w.out) === want) { clash = true; break; }
    }
    if (clash) continue;
    const variant = {
      ...item,
      id: `${item.id}~v${id || hashText(code)}`,
      code,
      output: want,
      hints: [],
      pool: false,
      explain: explainFor(item, plan, original),
      fx: { base: item.id, variant: true },
    };
    return { item: variant, code, answer: want };
  }
  return null;
}

/** A short stable hash for ids. */
export function hashText(s) {
  let x = 2166136261;
  const t = String(s);
  for (let i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 16777619); }
  return (x >>> 0).toString(36);
}
