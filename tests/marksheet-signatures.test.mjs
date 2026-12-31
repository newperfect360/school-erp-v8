import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderMarksheetHtml } from '../school-erp-pro/src/services/marksheetHtml.js';
import { withStaffSignatures } from '../school-erp-pro/src/services/staffSignatures.js';
import { renderClass8ResultCard } from '../school-erp-pro/src/services/evaluationRegister.js';

const sig = 'data:image/png;base64,iVBORw0KGgo=';
const student = { id:'1', name:'TEST STUDENT', student_name_mr:'चाचणी विद्यार्थी', className:'9', division:'A', rollNo:1, grNo:'100', pen:'200', dob:'2012-01-01', motherName:'MOTHER' };
const staff = [
  { name:'Dilip Manaji Pawar', designation:'Teacher', classTeacher:'9/A', signature:sig },
  { name:'Santosh Sanduji Jadhav', designation:'Head Teacher', signature:sig },
  { name:'Bansile Suresh Jaganlal', designation:'Clerk', signature:sig },
];

test('staff signatures picked by class and designation', () => {
  const s = withStaffSignatures({ udise:'27190113523' }, staff, student);
  assert.equal(s.classTeacherName, 'Dilip Manaji Pawar');
  assert.equal(s.headmasterName, 'Santosh Sanduji Jadhav');
  assert.equal(s.clerkName, 'Bansile Suresh Jaganlal');
  assert.equal(s.classTeacherSignature, sig);
  assert.equal(s.headmasterSignature, sig);
});

test('marksheet shows class teacher and headmaster signature images', () => {
  const settings = withStaffSignatures({ schoolName:'शाळा', udise:'27190113523' }, staff, student);
  const html = renderMarksheetHtml(student, settings, [{ subject:'मराठी', obtainedMarks:80, maxMarks:100 }], { exam:'Annual Exam', academic_year:'2026-27' });
  assert.equal((html.match(/ms-sigimg/g) || []).length, 2);
  assert.ok(html.includes('वर्गशिक्षक सही'));
  assert.ok(html.includes('मुख्याध्यापक सही व शिक्का'));
  assert.ok(html.includes('Dilip Manaji Pawar'));
  assert.ok(html.includes('Santosh Sanduji Jadhav'));
});

test('class 8 result card shows signature images', () => {
  const html = renderClass8ResultCard({ name:'चाचणी', roll:1, marks:{}, notes:[{},{}] },
    { class:'8 / A', year:'2026-27', resultDate:'2027-05-01', reopenDate:'2027-06-15' },
    { name:'शाळा', classTeacherSignature:sig, classTeacherName:'Lakhan Gawale', headmasterSignature:sig, headmasterName:'Santosh Jadhav' });
  assert.ok((html.match(/alt="वर्गशिक्षक सही"/g) || []).length >= 2);
  assert.ok((html.match(/alt="मुख्याध्यापक सही"/g) || []).length >= 2);
});

test('result card canvas draws signature images and every caller passes staff signatures', () => {
  const card = readFileSync(new URL('../school-erp-pro/src/services/resultCard.js', import.meta.url), 'utf8');
  assert.match(card, /load\(school\.classTeacherSignature\)/);
  assert.match(card, /load\(school\.headmasterSignature\)/);
  assert.match(card, /picture\(sig,/);
  for (const page of ['Results.jsx', 'ParentMessages.jsx', 'SchoolFormats.jsx', 'EvaluationRegister.jsx']) {
    const src = readFileSync(new URL(`../school-erp-pro/src/pages/${page}`, import.meta.url), 'utf8');
    assert.match(src, /withStaffSignatures/, page);
  }
});
