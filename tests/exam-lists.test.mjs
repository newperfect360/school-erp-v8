import test from 'node:test';
import assert from 'node:assert/strict';
import { renderExamLists, examListVerifyUrl, examListsCss } from '../school-erp-pro/src/services/examLists.js';
import { decodeVerifyPayload } from '../school-erp-pro/src/services/verifyQr.js';

const students = [{ name: 'Asha Patil', student_name_mr: 'आशा पाटील', rollNo: 1, seatNo: '9A-001' }, { name: 'Rahul Shaikh', rollNo: 2, seatNo: '9A-002' }];
const exam = { name: 'वार्षिक परीक्षा', academicYear: '2026-27', className: '9', division: 'A', subjects: [{ subject: 'गणित', date: '2027-03-10', startTime: '10:00', endTime: '13:00' }, { subject: 'इंग्रजी', date: '2027-03-11', startTime: '10:00' }] };
const settings = { schoolNameMr: 'स्व. गुरूबक्षसिंग साबरवाल विद्यालय, नायगांव', address: 'नायगांव' };

test('presenty lists: one per subject with roll, seat, present/absent, signature', () => {
  const html = renderExamLists(students, exam, settings, 'attendance');
  assert.equal((html.match(/el-page/g) || []).length, 2);
  assert.match(html, /उपस्थिती यादी/); assert.match(html, /गणित/); assert.match(html, /इंग्रजी/);
  assert.match(html, /आशा पाटील/); assert.match(html, /9A-001/); assert.match(html, /विद्यार्थी सही/);
  assert.match(html, /data:image/); // QR
});
test('marks lists: blank written/oral/total columns', () => {
  const html = renderExamLists(students, exam, settings, 'marks');
  assert.match(html, /गुण यादी/); assert.match(html, /लेखी गुण/); assert.match(html, /तोंडी\/प्रात्यक्षिक गुण/); assert.match(html, /एकूण गुण/);
});
test('list QR scans to verify page with exam/subject/class/date', () => {
  const url = examListVerifyUrl({ settings, exam, subject: exam.subjects[0], kind: 'marks' });
  assert.ok(url.startsWith('https://www.perfectedu.co.in/verify?d='));
  const d = decodeVerifyPayload(url);
  assert.equal(d.doc, 'गुण यादी'); assert.equal(d.name, 'गणित'); assert.equal(d.className, '9');
  assert.match(JSON.stringify(d), /वार्षिक परीक्षा/);
  assert.match(examListsCss, /20mm/);
});
