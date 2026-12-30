import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildVerifyUrl, decodeVerifyPayload, stripSensitive } from '../school-erp-pro/src/services/verifyQr.js';
import { qrImage } from '../school-erp-pro/src/qr.js';
import { verificationText, officialCss } from '../school-erp-pro/src/services/officialForms.js';
import { renderAttendanceCertificate, renderGeneralRegister, schoolDocumentsCss } from '../school-erp-pro/src/services/schoolDocuments.js';
import { renderIdCard, idCardCss } from '../school-erp-pro/src/services/idCard.js';

const school = 'स्व. गुरुबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय';
const student = {
  name: 'Aarav Dilip Pawar', student_name_mr: 'पवार आरव दिलीप',
  className: '9', division: 'A', rollNo: '12', grNo: '1135', pen: '2719010096',
  dob: '2011-05-04', mobile: '9876543210', aadhaar: '1234 5678 9012',
};
const payloadOf = url => JSON.parse(Buffer.from(new URL(url).searchParams.get('d'), 'base64url').toString('utf8'));

test('verify URL: host/path, base64url payload, Marathi roundtrip', () => {
  const url = buildVerifyUrl({
    school, doc: 'शाळा सोडल्याचे प्रमाणपत्र', student,
    date: '2026-12-30', serial: '1006',
  });
  const parsed = new URL(url);
  assert.equal(parsed.protocol, 'https:');
  assert.equal(parsed.host, 'www.perfectedu.co.in');
  assert.equal(parsed.pathname, '/verify');
  assert.match(parsed.searchParams.get('d'), /^[A-Za-z0-9_-]+$/, 'base64url, no padding');
  assert.ok(url.length < 360, `URL stays QR-scannable (${url.length} chars)`);
  const expected = {
    school, doc: 'शाळा सोडल्याचे प्रमाणपत्र', name: 'पवार आरव दिलीप',
    className: '9', division: 'A', grPen: '1135/2719010096', roll: '12',
    date: '2026-12-30', serial: '1006', extra: '',
  };
  assert.deepEqual(decodeVerifyPayload(url), expected);
  assert.deepEqual(decodeVerifyPayload(`?d=${parsed.searchParams.get('d')}`), expected);
  assert.deepEqual(decodeVerifyPayload(parsed.searchParams.get('d')), expected);
  // Short keys only in the payload.
  assert.deepEqual(Object.keys(payloadOf(url)).sort(),
    ['c', 'd', 'dt', 'g', 'n', 'r', 's', 'sr', 't', 'v']);
});

test('no Aadhaar/mobile/DOB ever enters the payload', () => {
  const url = buildVerifyUrl({
    school, doc: 'बोनाफाईड प्रमाणपत्र', student,
    aadhaar: '123456789012', mobile: '9876543210', dob: '2011-05-04',
    date: '2026-12-30', serial: 'DOC-1',
    extra: { aadhaar: '123456789012', mobile: '9876543210', dob: '2011-05-04', reason: 'शिष्यवृत्ती' },
  });
  const raw = JSON.stringify(payloadOf(url));
  for (const secret of ['123456789012', '1234 5678 9012', '9876543210', '2011-05-04']) {
    assert.ok(!raw.includes(secret), `payload leaked ${secret}`);
  }
  assert.equal(decodeVerifyPayload(url).extra, 'reason: शिष्यवृत्ती');
  assert.equal(stripSensitive('Aadhaar: 123456789012\nMobile: 9876543210\nकारण: प्रवेश'), 'कारण: प्रवेश');
  assert.equal(stripSensitive('आधार: 1234\nजन्मतारीख: 04/05/2011\nवर्ष: 2026-27'), 'वर्ष: 2026-27');
});

test('invalid payloads decode to null', () => {
  for (const bad of ['', null, undefined, 'not a payload!', '?d=', '?d=%%%',
    Buffer.from('{"v":2,"n":"x"}').toString('base64url'),
    Buffer.from('{"v":1}').toString('base64url'),
    Buffer.from('hello').toString('base64url')]) {
    assert.equal(decodeVerifyPayload(bad), null, JSON.stringify(bad));
  }
});

test('qrImage renders the verify URL as a data URL with quiet zone', () => {
  // No QR decoder is available here (no cv2/pyzbar/zbar/jsQR/Chromium),
  // so assert the rendered image shape and decode the payload from the URL.
  const url = buildVerifyUrl({ school, doc: 'बोनाफाईड प्रमाणपत्र', student, date: '2026-12-30' });
  const image = qrImage(url);
  assert.match(image, /^data:image\/gif;base64,[A-Za-z0-9+/=]+$/);
  const gif = Buffer.from(image.split(',')[1], 'base64');
  assert.equal(gif.toString('ascii', 0, 6), 'GIF87a');
  const width = gif.readUInt16LE(6), height = gif.readUInt16LE(8);
  assert.equal(width, height);
  assert.equal(width % 8, 0, '8px cells');
  assert.ok(width >= (21 + 8) * 8, 'modules plus 4-module quiet zone each side');
  assert.equal(decodeVerifyPayload(url).name, 'पवार आरव दिलीप');
});

test('all document QR generators encode verify URLs at scannable sizes', () => {
  const tc = verificationText({ name: school }, 'शाळा सोडल्याचे प्रमाणपत्र', student,
    { name: 'आरव दिलीप पवार', issueDate: '2026-12-30', serial: '1006', number: 'LC-1' });
  assert.ok(tc.startsWith('https://www.perfectedu.co.in/verify?d='));
  assert.deepEqual(
    (({ doc, name, grPen, date, serial, extra }) => ({ doc, name, grPen, date, serial, extra }))(decodeVerifyPayload(tc)),
    { doc: 'शाळा सोडल्याचे प्रमाणपत्र', name: 'आरव दिलीप पवार', grPen: '1135/2719010096', date: '2026-12-30', serial: '1006', extra: 'क्र.: LC-1' });
  assert.match(officialCss, /\.sf-qr img\{width:20mm;height:20mm/);

  const settings = { tenantId: 'gbs-school', schoolName: school, academicYear: '2026-27' };
  for (const html of [
    renderAttendanceCertificate(student, settings, { issue_date: '2026-12-30', outward_no: '55' }),
    renderGeneralRegister([student], settings, { className: '9', division: 'A', issue_date: '2026-12-30' }),
  ]) assert.match(html, /<img class="sd-qr" src="data:image\/gif;base64,/);
  assert.match(schoolDocumentsCss, /\.sd-qr\{width:20mm;height:20mm/);
  assert.match(schoolDocumentsCss, /\.sd-gr \.sd-qr\{width:18mm;height:18mm/);

  assert.match(renderIdCard(student, settings), /<img class="idc-qr" src="data:image\/gif;base64,/);
  assert.match(idCardCss, /\.idc-qr \{ width: 13mm; height: 13mm;/);

  // resultCard.js imports the vite-only @development-auth alias (via
  // schoolIdentity), so node cannot import qrText; guard its wiring in
  // source and roundtrip the exact payload shape it builds.
  const resultCard = readFileSync(new URL('../school-erp-pro/src/services/resultCard.js', import.meta.url), 'utf8');
  assert.match(resultCard, /export function qrText[\s\S]*?buildVerifyUrl\(/);
  const result = buildVerifyUrl({
    school, doc: 'निकाल पत्रक', student, name: student.name, date: '30/12/2026',
    extra: 'Annual Exam 2026-27 · Marks: 450/500 (90%) · Result: Pass · UDISE: 27190113523',
  });
  const decoded = decodeVerifyPayload(result);
  assert.equal(decoded.doc, 'निकाल पत्रक');
  assert.match(decoded.extra, /Annual Exam 2026-27 · Marks: 450\/500 \(90%\) · Result: Pass · UDISE: 27190113523/);
  assert.ok(!JSON.stringify(payloadOf(result)).includes('9876543210'));
});

test('templates QR and /verify route are wired', () => {
  // templates.js uses extensionless imports node cannot resolve; guard the wiring in source.
  const templates = readFileSync(new URL('../school-erp-pro/src/services/templates.js', import.meta.url), 'utf8');
  assert.match(templates, /qrImage\(buildVerifyUrl\(/);
  assert.ok(!templates.includes('studentReference'));
  const main = readFileSync(new URL('../school-erp-pro/src/main.jsx', import.meta.url), 'utf8');
  assert.match(main, /import VerifyPage from '\.\/pages\/VerifyPage'/);
  assert.match(main, /'\/verify' \? <VerifyPage\/>/);
});
