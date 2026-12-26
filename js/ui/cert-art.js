/**
 * The certificate artwork, in the same design as the certificates of HaiEduTech (haiedutech.com): the HaiEduTech logo
 * and name at the top, "Certificate of Completion", the learner's name, the course, Mr. Hai Nguyen's signature, the date,
 * a QR code that opens the online check, the certificate ID and the HaiEduTech footer.
 * Used by the certificate sheet (after a course), the print view and the public check page (#/verify/CODE).
 */
import { h } from '../lib/dom.js';
import qrcode from '../lib/qrcode.js';

const LOGO = 'assets/img/haiedutech-logo.png';
const SVG = 'http://www.w3.org/2000/svg';

// The same handwriting sample as on HaiEduTech certificates.
const SIGNATURE = 'M24 61 C30 43 35 20 42 15 C47 12 46 22 43 35 L34 66 M60 64 C63 43 70 24 79 16 C86 11 84 24 77 35 M35 46 C46 41 58 42 70 39 M70 57 C80 39 94 41 91 52 C87 64 75 69 75 58 C76 48 87 44 94 44 L87 61 C85 68 98 63 108 53 M113 43 L104 61 C101 69 116 64 125 55 M116 31 L118 28 M20 77 C64 65 122 66 165 71 C141 72 98 76 68 83 M122 57 C140 53 156 46 175 43';

function svgNode(tag, attrs) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

function signatureSvg() {
  const svg = svgNode('svg', { class: 'hcert-handwriting', viewBox: '0 0 200 90', width: 150, height: 68, role: 'img', 'aria-label': 'Signature of Mr. Hai Nguyen' });
  svg.append(svgNode('path', { d: SIGNATURE }));
  return svg;
}

/** A QR code as a crisp SVG (one path), or null when the text cannot be encoded. */
export function qrSvg(text, label = 'QR code') {
  let qr;
  try {
    qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
  } catch { return null; }
  const n = qr.getModuleCount();
  const quiet = 2;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
  const svg = svgNode('svg', { class: 'hcert-qr-code', viewBox: `0 0 ${n + quiet * 2} ${n + quiet * 2}`, width: 78, height: 78, role: 'img', 'aria-label': label, 'shape-rendering': 'crispEdges' });
  svg.append(svgNode('rect', { width: n + quiet * 2, height: n + quiet * 2, fill: '#fff' }), svgNode('path', { d, fill: '#111827' }));
  return svg;
}

/**
 * The certificate. name: learner's name; course: the course name on the certificate; lessons, units: counts;
 * issued: a date (ms or a date string); code: the certificate ID when it can be checked online (null before);
 * verifyUrl: the address the QR code opens; preview: true shows a "Preview" mark (not finished yet).
 */
export function certificateArt({ name, course, lessons, units = 0, issued, code = null, verifyUrl = '', preview = false }) {
  const when = typeof issued === 'number' ? issued : Date.parse(issued);
  const qr = code && verifyUrl ? qrSvg(verifyUrl, `QR code to check certificate ${code}`) : null;
  return h('div.hcert', { role: 'group', 'aria-label': `Certificate of completion for ${name}` },
    h('div.hcert-brand',
      h('img.hcert-logo', { src: LOGO, alt: 'HaiEduTech', width: 84, height: 84 }),
      h('div.hcert-brand-text',
        h('span.hcert-brand-name', 'HaiEduTech'),
        h('span.hcert-brand-sub', 'Language & Technology Learning Center')),
      preview ? h('span.hcert-preview', 'Preview') : null),
    h('div.hcert-title', 'Certificate of Completion'),
    h('div.hcert-intro', 'This is to certify that'),
    h('div.hcert-name', name),
    h('div.hcert-body', `has successfully completed all ${lessons} lessons of the course `, h('strong', course), ' at the HaiEduTech Adaptive Programming Lab.'),
    h('div.hcert-detail', [units ? `${units} units` : '', `${lessons} lessons`, 'every exercise checked by running the code'].filter(Boolean).join(' · ')),
    h('div.hcert-signatures',
      h('div.hcert-signed',
        signatureSvg(),
        h('div.hcert-signature', 'Mr. Hai Nguyen'),
        h('div.hcert-caption', 'Instructor · HaiEduTech Founder')),
      h('div',
        h('div.hcert-date', Number.isNaN(when) ? '' : new Date(when).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })),
        h('div.hcert-caption', 'Date issued')),
      h('div.hcert-qr',
        qr || h('div.hcert-qr-empty', 'Online check after sign-in'),
        h('div', qr ? 'Scan to verify' : ''))),
    h('div.hcert-footer',
      h('div.hcert-footer-line', code ? `Certificate ID: ${code} · ` : 'Certificate ID: not issued online yet · ', h('strong', course)),
      h('div.hcert-footer-site', 'www.haiedutech.com · coding.haiedutech.com'),
      h('div.hcert-footer-slogan', 'The Unique Intersection of Language and Technology')));
}

/** Print the open certificate (or save it as PDF) on one landscape A4 page, as on HaiEduTech. */
export function printCertificate() {
  const style = h('style', { id: 'hcert-page' }, '@page { size: A4 landscape; margin: 10mm; }');
  document.head.append(style);
  const done = () => { style.remove(); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  try { window.print(); } finally { setTimeout(done, 60000); }
}

// ---------------------------------------------------------------- certificates issued on this device

const KEY = 'hcl.certificates';
/** The certificate issued online for a course on this device ({ code, name, issued }) or null. */
export function savedCertificate(courseId, userId) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '{}');
    const c = all[courseId];
    return c && c.code && (!userId || !c.userId || c.userId === userId) ? c : null;
  } catch { return null; }
}
export function saveCertificate(courseId, cert) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '{}');
    all[courseId] = cert;
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* storage blocked: the code is still shown now */ }
}
