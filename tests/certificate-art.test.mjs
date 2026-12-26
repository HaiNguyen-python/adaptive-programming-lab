// Certificates in the HaiEduTech design: logo, title, name, course, signature, date, QR code with the check link,
// certificate ID and the HaiEduTech footer. The certificate sheet shows the ID and QR once it was issued online.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="layer"></div></body>', { url: 'http://localhost/' });
for (const k of ['window', 'document', 'location', 'sessionStorage', 'localStorage', 'Node', 'HTMLElement', 'history']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : dom.window[k] ?? dom.window.document, configurable: true, writable: true });
}
globalThis.document = dom.window.document;
dom.window.matchMedia = dom.window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));

const { certificateArt, qrSvg, savedCertificate, saveCertificate } = await import('../js/ui/cert-art.js');
const qrcode = (await import('../js/lib/qrcode.js')).default;

test('the artwork carries the HaiEduTech design and the learner, course, date and ID', () => {
  const el = certificateArt({ name: 'Mia Tran', course: 'Python foundations', lessons: 43, units: 11, issued: Date.UTC(2026, 11, 6), code: 'AB12CD34EF', verifyUrl: 'https://coding.haiedutech.com/#/verify/AB12CD34EF' });
  const text = el.textContent;
  assert.equal(el.querySelector('.hcert-logo').getAttribute('src'), 'assets/img/haiedutech-logo.png');
  assert.equal(el.querySelector('.hcert-logo').getAttribute('alt'), 'HaiEduTech');
  assert.match(text, /HaiEduTech/);
  assert.match(text, /Language & Technology Learning Center/);
  assert.match(text, /Certificate of Completion/);
  assert.equal(el.querySelector('.hcert-name').textContent, 'Mia Tran');
  assert.match(text, /all 43 lessons of the course Python foundations at the HaiEduTech Adaptive Programming Lab/);
  assert.match(text, /11 units · 43 lessons/);
  assert.match(text, /Mr\. Hai Nguyen/);
  assert.match(text, /Instructor · HaiEduTech Founder/);
  assert.match(text, /6 December 2026/);
  assert.match(text, /Certificate ID: AB12CD34EF/);
  assert.match(text, /www\.haiedutech\.com/);
  assert.match(text, /The Unique Intersection of Language and Technology/);
  assert.ok(el.querySelector('.hcert-qr-code path'), 'a QR code is drawn');
  assert.match(text, /Scan to verify/);
});

test('without an online ID there is no QR code and the footer says so; names are text, never markup', () => {
  const el = certificateArt({ name: '<b>Ada</b>', course: 'SQL foundations', lessons: 30, issued: 'not a date' });
  assert.equal(el.querySelector('.hcert-qr-code'), null);
  assert.match(el.textContent, /not issued online yet/);
  assert.equal(el.querySelector('.hcert-name b'), null);
  assert.doesNotMatch(el.textContent, /Invalid Date/);
});

test('the QR code encodes the check link exactly (same modules as the library)', () => {
  const url = 'https://coding.haiedutech.com/#/verify/AB12CD34EF';
  const svg = qrSvg(url);
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  const n = q.getModuleCount();
  let dark = 0;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) dark++;
  assert.equal((svg.querySelector('path').getAttribute('d').match(/M/g) || []).length, dark);
  assert.equal(svg.getAttribute('viewBox'), `0 0 ${n + 4} ${n + 4}`);
});

test('an issued certificate is remembered per course and per account on this device', () => {
  assert.equal(savedCertificate('python', 'u1'), null);
  saveCertificate('python', { code: 'X1', name: 'Mia', issued: 1, userId: 'u1' });
  assert.equal(savedCertificate('python', 'u1').code, 'X1');
  assert.equal(savedCertificate('python', 'u2'), null, 'another account on the same device does not get it');
  assert.equal(savedCertificate('sql', 'u1'), null);
});

test('a certificate is not split over two printed pages', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.match(css, /\.hcert \{ break-inside: avoid/);
});

test('printCertificate adds the landscape page rule for the print and removes it afterwards', async () => {
  const { printCertificate } = await import('../js/ui/cert-art.js');
  let during = null;
  dom.window.print = () => { during = document.getElementById('hcert-page') && document.getElementById('hcert-page').textContent; };
  printCertificate();
  assert.match(during, /size: A4 landscape/);
  dom.window.dispatchEvent(new dom.window.Event('afterprint'));
  assert.equal(document.getElementById('hcert-page'), null);
});

test('the certificate sheet after a course: HaiEduTech artwork, then the ID and QR once issued online', async () => {
  const { store } = await import('../js/store.js');
  const catalog = await import('../js/catalog.js');
  const { newState } = await import('../js/engine/state.js');
  const { certificate } = await import('../js/ui/learn.js');
  await catalog.loadAll();
  const course = catalog.courses().find((c) => c.id === 'sql');
  store.state = newState({ id: 'p1', name: 'Mia', color: 'sky', code: 'L-ABCDEF', createdAt: Date.now() });
  for (const l of course.lessons) store.state.lessons[l.id] = { done: Date.UTC(2026, 11, 5), runs: 1 };
  localStorage.removeItem('hcl.account');
  certificate(course);
  let layer = document.querySelector('#layer');
  assert.ok(layer.querySelector('.sheet--wide .hcert'), 'the HaiEduTech certificate is shown');
  assert.equal(layer.querySelector('.hcert-name').textContent, 'Mia');
  assert.match(layer.textContent, new RegExp(`all ${course.lessons.length} lessons of the course SQL foundations`));
  assert.match(layer.textContent, /not issued online yet/);
  assert.ok([...layer.querySelectorAll('button')].some((b) => /Print or save as PDF/.test(b.textContent)));
  layer.replaceChildren();

  // Signed in, with the certificate already issued for this account: ID, QR code and the share link.
  localStorage.setItem('hcl.account', JSON.stringify({ access: 'a', refresh: 'r', expires: Date.now() + 3600e3, email: 'mia@example.com', userId: 'u9' }));
  saveCertificate('sql', { code: 'QW12ER34TY', name: 'Mia Tran', issued: Date.UTC(2026, 11, 6), userId: 'u9' });
  certificate(course);
  layer = document.querySelector('#layer');
  assert.equal(layer.querySelector('.hcert-name').textContent, 'Mia Tran');
  assert.match(layer.textContent, /Certificate ID: QW12ER34TY/);
  assert.ok(layer.querySelector('.hcert-qr-code'));
  assert.match(layer.querySelector('.cert-share input').value, /#\/verify\/QW12ER34TY$/);
  layer.replaceChildren();
  localStorage.removeItem('hcl.account');
});
