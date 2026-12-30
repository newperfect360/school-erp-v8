import test from 'node:test';
import assert from 'node:assert/strict';
import {
  renderGeneralRegister, renderAttendanceCertificate, renderAdmissionForm,
  renderAdmissionApplication, schoolDocumentsCss, generalRegisterHeaders,
  attendancePercentage, attendanceSummary,
} from '../school-erp-pro/src/services/schoolDocuments.js';

const settings = {
  tenantId: 'gbs-school',
  sansthaName: 'स्व. अमानउल्ला मोतीवाला शिक्षण प्रसारक मंडळ संचलित\n(अल्पसंख्याक शैक्षणिक संस्था)',
  schoolName: 'स्व. गुरुबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय',
  address: 'नायगाव (भिकापूर) ता.जि.औरंगाबाद',
  academicYear: '2026-27',
};
const student = {
  name: 'Aarav Dilip Pawar', student_name_mr: 'पवार आरव दिलीप',
  fatherName: 'दिलीप पवार', mother_name_mr: 'स्नेहा पवार',
  className: '9', division: 'A', rollNo: '12', grNo: 'GR-101', pen: 'PEN-9',
  admissionNo: 'A-55', dob: '2012-06-15', gender: 'male', religion: 'हिंदू',
  caste: 'मराठा', subcaste: '', motherTongue: 'मराठी', nationality: 'भारतीय',
  birthPlace: 'नायगाव', birthTaluka: 'औरंगाबाद', birthDistrict: 'छ. संभाजीनगर', birthState: 'महाराष्ट्र',
  address: 'नायगाव, ता.जि.औरंगाबाद', mobile: '9876543210', aadhaar: '1234 5678 9012',
  previousSchool: 'जिल्हा परिषद शाळा, नायगाव', previousClass: '8',
  admissionDate: '2026-06-16', admissionClass: '9', academicYear: '2026-27', category: 'खुला प्रवर्ग',
};
const allowedTags = new Set('div p span b table thead tbody tr td th img h1 h2 small br'.split(' '));
const tagsOf = html => [...html.matchAll(/<\/?([a-z][a-z0-9]*)/gi)].map(m => m[1].toLowerCase());

test('general register has exactly the 21 printed columns', () => {
  assert.equal(generalRegisterHeaders.length, 21);
  assert.equal(generalRegisterHeaders[0], 'प्रवेश अनुक्रमांक');
  assert.equal(generalRegisterHeaders[7], 'जन्म दिनांक अंकात');
  assert.equal(generalRegisterHeaders[8], 'जन्म दिनांक अक्षरात');
  assert.equal(generalRegisterHeaders[20], 'विवरण');
  const html = renderGeneralRegister([student], settings, { className: '9', division: 'A', academicYear: '2026-27', issue_date: '2026-06-20' });
  assert.match(html, /विद्यार्थी प्रवेश निर्गम प्रमाणे नोंदणी रजिस्टर/);
  assert.equal((html.match(/<th class="sd-v">/g) || []).length, 21);
  assert.equal((html.match(/<th class="sd-num">/g) || []).length, 21);
  assert.match(html, /पवार आरव दिलीप/);
  assert.match(html, /पंधरा जून दोन हजार बारा/); // DOB in words
  assert.match(html, /मुख्याध्यापकाची स्वाक्षरी/);
  assert.match(html, /<img class="sd-qr" src="data:image\/gif;base64,/);
  assert.match(schoolDocumentsCss, /@page sd-gr\{size:A4 landscape/);
});

test('attendance certificate calculates percentage and keeps printed wording', () => {
  assert.equal(attendancePercentage(200, 175), '87.5%');
  assert.equal(attendancePercentage(200, 180), '90%');
  assert.equal(attendancePercentage(0, 0), '');
  const html = renderAttendanceCertificate(student, settings, { working_days: 200, present_days: 175, kendra: 'नायगाव', issue_date: '2027-03-31' });
  assert.match(html, /उपस्थिती प्रमाणपत्र/);
  assert.match(html, /प्रमाणित करण्यात येते की/);
  for (const h of ['अ.क्र.', 'कामाचे एकूण दिवस', 'विद्यार्थ्याची उपस्थिती दिवस', 'शेकडेवारी %', 'शेरा']) assert.ok(html.includes(h), h);
  assert.match(html, /87\.5%/);
  assert.match(html, /वर्गशिक्षकाची स्वाक्षरी/);
  assert.match(html, /मुख्याध्यापक स्वाक्षरी \/ शिक्का/);
  assert.match(html, /<img class="sd-qr" src="data:image\/gif;base64,/);
  const rows = renderAttendanceCertificate(student, settings, { rows: [{ working_days: 100, present_days: 90, remark: 'चांगली' }, { working_days: 50, present_days: 40 }] });
  assert.match(rows, /90%/); assert.match(rows, /80%/); assert.match(rows, /चांगली/);
});

test('admission form (प्रवेश पत्रक) is filled with declaration and permission', () => {
  const html = renderAdmissionForm(student, settings, { father_occupation: 'शिक्षक', annual_income: '600000', issue_date: '2026-06-16' });
  assert.match(html, /प्रवेश पत्रक/);
  assert.match(html, /विद्यार्थ्याचे संपूर्ण नाव \(आडनाव प्रथम\)/);
  assert.match(html, /वडिलांचे \/ पालकाचे प्रतिज्ञा पत्र/);
  assert.match(html, /मुख्याध्यापकाची अनुमती/);
  assert.match(html, /हजेरी पटावर/);
  assert.match(html, /वर्गशिक्षकांची स्वाक्षरी/);
  assert.match(html, /लिपीकाची स्वाक्षरी/);
  assert.match(html, /शिक्षक/);
  assert.match(html, /<img class="sd-qr" src="data:image\/gif;base64,/);
});

test('admission application (प्रवेश अर्ज, कला) has office box, subjects and exam table', () => {
  const html = renderAdmissionApplication({ ...student, className: '11' }, settings, {
    receipt_no: 'R-7', previous_exams: [{ exam: 'SSC', year: '2025-26', subject: 'सर्व', marks: '450', percentage: '90%', grade: 'A' }],
    issue_date: '2026-06-16',
  });
  assert.match(html, /प्रवेश अर्ज/);
  assert.match(html, /विद्याशाखा कला/);
  assert.match(html, /फक्त कार्यालयीन उपयोगाकरीता/);
  assert.match(html, /इ\.बी\.सी\. धारक \/ पूर्ण फी देणारा/);
  for (const s of ['इंग्रजी', 'हिंदी', 'इतिहास', 'भूगोल', 'समाजशास्त्र', 'राज्यशास्त्र']) assert.ok(html.includes(s), s);
  assert.match(html, /ज्या वर्गात प्रवेश घेऊ इच्छितो त्याचा तपशील/);
  assert.match(html, /प्रवेशाबाबत तपशील/);
  assert.match(html, /मागील परिक्षा उत्तीर्ण झाल्याचा तपशील/);
  for (const h of ['परिक्षा', 'मिळालेले गुण', 'टक्केवारी', 'श्रेणी']) assert.ok(html.includes(h), h);
  assert.match(html, /पालकांची स्वाक्षरी व नांव/);
  assert.match(html, /<img class="sd-qr" src="data:image\/gif;base64,/);
});

test('output is sanitize-safe and escapes student data', () => {
  const evil = { ...student, student_name_mr: '<script>alert(1)</script>', photo: 'javascript:alert(1)' };
  const outputs = [
    renderGeneralRegister([evil], settings, {}),
    renderAttendanceCertificate(evil, settings, {}),
    renderAdmissionForm(evil, settings, {}),
    renderAdmissionApplication(evil, settings, {}),
    renderGeneralRegister([], settings, {}), // blank register page
    renderAttendanceCertificate({}, {}, {}),
  ];
  for (const html of outputs) {
    assert.ok(!html.includes('<script'), 'no script tag');
    assert.ok(!html.includes('javascript:'), 'no javascript: URL');
    for (const tag of tagsOf(html)) assert.ok(allowedTags.has(tag), `tag <${tag}> not sanitize-safe`);
  }
  assert.match(schoolDocumentsCss, /@page sd-a4\{size:A4 portrait/);
  assert.ok(!/[<>]|url\s*\(|@import/i.test(schoolDocumentsCss), 'CSS passes safeCss');
});

test('general register header rows live in thead and repeat; dates do not wrap', () => {
  const html = renderGeneralRegister([student], settings, { issue_date: '2026-06-20' });
  const thead = html.match(/<thead>([\s\S]*?)<\/thead>/)?.[1] || '';
  assert.equal((thead.match(/<th class="sd-v">/g) || []).length, 21, 'vertical headers in thead');
  assert.equal((thead.match(/<th class="sd-num">/g) || []).length, 21, 'number row in thead');
  assert.match(html, /<tbody><tr>/);
  assert.ok((html.match(/class="sd-nowrap"/g) || []).length >= 3, 'admission/DOB/leaving dates nowrap');
  assert.match(schoolDocumentsCss, /\.sd-gr thead\{display:table-header-group\}/);
  assert.ok(!schoolDocumentsCss.includes('sd-head-row'), 'no tr-as-header-group hack');
  assert.match(schoolDocumentsCss, /\.sd-gr td\{height:5mm\}/);
  assert.match(schoolDocumentsCss, /\.sd-stamp\{[^}]*flex:none;margin:0 4mm/);
});

test('attendance summary: Jun-May year only, Late counts present, percentage capped', () => {
  const att = {
    '2026-05-31': { s1: 'Present' },  // previous year May: excluded
    '2026-06-01': { s1: 'Present' },
    '2026-06-02': { s1: 'Late' },
    '2026-06-03': { s1: 'Absent' },
    '2027-05-31': { s1: 'उशिरा' },
    '2027-06-01': { s1: 'Present' },  // next year June: excluded
    '2026-06-04': { other: 'Present' },
  };
  assert.deepEqual(attendanceSummary(att, 's1', '2026-27'), { workingDays: 4, presentDays: 3 });
  assert.equal(attendancePercentage(100, 120), '100%');
  assert.equal(attendancePercentage(3, 3), '100%');
});

test('admission application: blank exam rows have no name, thead, aligned subjects', () => {
  const html = renderAdmissionApplication({ ...student, className: '11' }, settings, {
    previous_exams: [{ exam: 'SSC', year: '2025-26', subject: 'सर्व', marks: '450', percentage: '90%', grade: 'A' }],
    issue_date: '2026-06-16',
  });
  assert.match(html, /<thead><tr><th>अ\.क्र\.<\/th>/);
  assert.equal((html.match(/पवार आरव दिलीप/g) || []).length >= 1, true);
  const examBody = html.split('<tbody>')[1] || '';
  assert.equal((examBody.match(/पवार आरव दिलीप/g) || []).length, 1, 'name only on the filled exam row');
  assert.match(html, /class="sd-subject-row"/);
  assert.match(schoolDocumentsCss, /\.sd-subject-row\{display:grid;[^}]*align-items:start/);
  assert.match(schoolDocumentsCss, /\.sd-app\{font-size:9\.5pt/);
  assert.match(schoolDocumentsCss, /\.sd-doc tr\{break-inside:avoid/);
});

test('fields shrink instead of overlapping; bulk sections break; संचलित order', () => {
  assert.match(schoolDocumentsCss, /\.sd-f\{[^}]*flex:1 1 0;min-width:0\}/);
  assert.match(schoolDocumentsCss, /\.sd-f \.sd-fill\{min-width:0\}/);
  assert.ok(!/\.sd-f\{[^}]*min-width:32mm/.test(schoolDocumentsCss));
  assert.match(schoolDocumentsCss, /\.document\{break-after:page/);
  assert.match(schoolDocumentsCss, /\.document \.sd-doc\{break-after:auto/);
  const html = renderAdmissionForm(student, settings, { issue_date: '2026-06-16' });
  const trustAt = html.indexOf('मंडळ संचलित'), noteAt = html.indexOf('(अल्पसंख्याक शैक्षणिक संस्था)');
  assert.ok(trustAt >= 0 && noteAt > trustAt, 'trust + संचलित before minority note');
  assert.ok(!html.includes('(अल्पसंख्याक शैक्षणिक संस्था) संचलित'));
});
