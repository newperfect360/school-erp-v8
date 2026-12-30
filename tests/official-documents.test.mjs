import test from 'node:test';
import assert from 'node:assert/strict';
import { renderLeaving, renderBonafide, schoolForForms, verificationText, officialCss } from '../school-erp-pro/src/services/officialForms.js';

const student = {
  name: 'Test Student', student_name_mr: 'चाचणी विद्यार्थी', gender: 'Female',
  className: '9', division: 'A', rollNo: '12', grNo: '1135', pen: '2719010096',
  dob: '2011-05-04', motherName: 'आई', fatherName: 'वडील', academicYear: '2026-27',
};
const extras = {
  issue_date: '2026-12-30', serial_number: '1006', first_name: 'चाचणी', father_name: 'वडील',
  surname: 'विद्यार्थी', reason: 'पुढील शिक्षणासाठी', for_year: '2026-27', academic_year: '2026-27',
  progress: 'चांगली', conduct: 'चांगली', leaving_date: '2026-12-29', last_class: 'नववी',
};
// Exactly the img src shape sanitizeFormatHtml keeps (templates.js); class attr is allowed.
const qrImg = /<img src="data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+" alt="पडताळणीसाठी QR">/i;

test('gbs-school defaults fill trust, note, school name and address when settings are missing', () => {
  for (const settings of [{}, { tenantId: 'gbs-school' }]) {
    const s = schoolForForms(settings);
    assert.equal(s.trust, 'स्व. अमानउल्ला मोतीवाला शिक्षण प्रसारक मंडळ, औरंगाबाद');
    assert.equal(s.trustNote, '(अल्पसंख्याक शैक्षणिक संस्था)');
    assert.equal(s.name, 'स्व. गुरुबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय');
    assert.equal(s.address, 'नायगांव (भिकापूर), ता. जि. औरंगाबाद');
    assert.equal(s.email, 'late.gbsschoolnaigaon03@gmail.com');
    assert.equal(s.udise, '27190113523');
  }
  // Saved settings win over defaults; other tenants never get gbs identity.
  assert.equal(schoolForForms({ schoolName: 'माझी शाळा' }).name, 'माझी शाळा');
  const other = schoolForForms({ tenantId: 'other-school' });
  assert.deepEqual([other.trust, other.trustNote, other.name, other.address, other.email, other.udise], ['', '', '', '', '', '']);
});

test('leaving certificate matches printed form header, signatures, note and carries QR', () => {
  const html = renderLeaving(student, {}, extras, { number: 'LC-20261230-TEST', draft: false });
  for (const text of [
    'स्व. अमानउल्ला मोतीवाला शिक्षण प्रसारक मंडळ, औरंगाबाद', '(अल्पसंख्याक शैक्षणिक संस्था)',
    'स्व. गुरुबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय', 'नायगांव (भिकापूर), ता. जि. औरंगाबाद',
    'late.gbsschoolnaigaon03@gmail.com', '27190113523', 'शाळा सोडल्याचे प्रमाणपत्र',
    'दाखला देण्यात येतो की, वरील माहिती शाळेतील प्रवेश निर्गम प्रमाणे आहे.',
    'वर्गशिक्षक', 'लेखनिक', 'मुख्याध्यापक',
    'टीप :- १) शाळा सोडल्याचे दाखलामध्ये अनाधिकृतरित्या बदल केल्यास संबंधितांवर कायदेशीर कारवाई करण्यात येईल.',
    'पडताळणीसाठी QR',
  ]) assert.ok(html.includes(text), `TC missing: ${text}`);
  assert.match(html, qrImg);
  assert.ok(!html.includes('style='), 'no inline styles (sanitizer would strip them)');
});

test('bonafide matches printed form wording, signatures and carries QR', () => {
  const html = renderBonafide(student, { tenantId: 'gbs-school' }, extras, { number: 'DOC-20261230-TEST', draft: false });
  for (const text of [
    'स्व. अमानउल्ला मोतीवाला शिक्षण प्रसारक मंडळ, औरंगाबाद', 'संचलित',
    'स्व. गुरुबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय', 'नायगांव (भिकापूर), ता. जि. औरंगाबाद',
    'बोनाफाईड प्रमाणपत्र', 'प्रमाणित करण्यात येते की, कुमारी', 'ही विद्यार्थी', 'हजेरी क्र.',
    'जन्मतारीख', 'ही आहेत.', 'करीता सन', 'साठी बोनाफाईड प्रमाणपत्र देण्यात येत आहे.',
    'वरिष्ठ लिपीक', 'प्राचार्य', 'पडताळणीसाठी QR',
  ]) assert.ok(html.includes(text), `Bonafide missing: ${text}`);
  assert.match(html, qrImg);
  assert.ok(!html.includes('style='), 'no inline styles (sanitizer would strip them)');
});

test('QR verification text carries school, document, student, class, GR/PEN, date and serial', () => {
  const s = schoolForForms({});
  const tc = verificationText(s, 'शाळा सोडल्याचे प्रमाणपत्र', student, { name: 'चाचणी वडील विद्यार्थी', issueDate: extras.issue_date, serial: extras.serial_number, number: 'LC-1' });
  assert.deepEqual(tc.split('\n'), [
    'स्व. गुरुबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय',
    'शाळा सोडल्याचे प्रमाणपत्र',
    'विद्यार्थी: चाचणी वडील विद्यार्थी',
    'इयत्ता/तुकडी: 9 / A',
    'GR/PEN: 1135 / 2719010096',
    'दिनांक: 30/12/2026',
    'क्रमांक: 1006 · LC-1',
  ]);
  const bona = verificationText(s, 'बोनाफाईड प्रमाणपत्र', student, { issueDate: extras.issue_date, number: 'DOC-1' });
  assert.ok(bona.includes('बोनाफाईड प्रमाणपत्र') && bona.includes('विद्यार्थी: चाचणी विद्यार्थी') && bona.includes('क्रमांक: DOC-1'));
  assert.match(officialCss, /\.sf-qr img\{width:20mm;height:20mm/);
});
