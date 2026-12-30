import test from 'node:test';
import assert from 'node:assert/strict';
import { renderLeaving, renderBonafide, schoolForForms, verificationText, officialCss, leavingValues, fieldLabels } from '../school-erp-pro/src/services/officialForms.js';
import { decodeVerifyPayload } from '../school-erp-pro/src/services/verifyQr.js';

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
    assert.equal(s.address, 'नायगांव (भिकापूर), ता. जि. छत्रपती संभाजीनगर');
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
    'स्व. गुरुबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय', 'नायगांव (भिकापूर), ता. जि. छत्रपती संभाजीनगर',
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
    'स्व. गुरुबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय', 'नायगांव (भिकापूर), ता. जि. छत्रपती संभाजीनगर',
    'बोनाफाईड प्रमाणपत्र', 'प्रमाणित करण्यात येते की, कुमारी', 'ही विद्यार्थी', 'हजेरी क्र.',
    'जन्मतारीख', 'ही आहेत.', 'करीता सन', 'साठी बोनाफाईड प्रमाणपत्र देण्यात येत आहे.',
    'लिपीक', 'पडताळणीसाठी QR',
  ]) assert.ok(html.includes(text), `Bonafide missing: ${text}`);
  assert.match(html, qrImg);
  assert.ok(!html.includes('style='), 'no inline styles (sanitizer would strip them)');
});

test('QR verification URL carries school, document, student, class, GR/PEN, date and serial', () => {
  const s = schoolForForms({});
  const tc = verificationText(s, 'शाळा सोडल्याचे प्रमाणपत्र', student, { name: 'चाचणी वडील विद्यार्थी', issueDate: extras.issue_date, serial: extras.serial_number, number: 'LC-1' });
  assert.ok(tc.startsWith('https://www.perfectedu.co.in/verify?d='));
  assert.deepEqual(decodeVerifyPayload(tc), {
    school: s.name, doc: 'शाळा सोडल्याचे प्रमाणपत्र', name: 'चाचणी वडील विद्यार्थी',
    className: '9', division: 'A', grPen: '1135/2719010096', roll: '12',
    date: extras.issue_date, serial: '1006', extra: 'क्र.: LC-1',
  });
  const bona = decodeVerifyPayload(verificationText(s, 'बोनाफाईड प्रमाणपत्र', student, { issueDate: extras.issue_date, number: 'DOC-1' }));
  assert.equal(bona.doc, 'बोनाफाईड प्रमाणपत्र');
  assert.equal(bona.name, 'चाचणी विद्यार्थी');
  assert.equal(bona.serial, 'DOC-1');
  assert.match(officialCss, /\.sf-qr img\{width:20mm;height:20mm/);
});

test('leaving name splits surname-first Marathi; 2/4-word names fall back to English', () => {
  const three = leavingValues({ student_name_mr: 'पवार आरव दिलीप', father_name_mr: 'पवार दिलीप' });
  assert.deepEqual([three.first_name, three.father_name, three.surname], ['आरव', 'दिलीप', 'पवार']);
  // Father stored first-first also yields just his own name.
  assert.equal(leavingValues({ student_name_mr: 'पवार आरव दिलीप', father_name_mr: 'दिलीप पवार' }).father_name, 'दिलीप');
  for (const mr of ['पवार आरव', 'पवार आरव दिलीप रावसाहेब']) {
    const v = leavingValues({ student_name_mr: mr, firstName: 'Aarav', middleName: 'Dilip', lastName: 'Pawar' });
    assert.deepEqual([v.first_name, v.father_name, v.surname], ['आरव', 'दिलीप', 'पवार'], mr); // TC Marathi-only
  }
  // No English parts: best-effort Marathi split, never blank.
  const two = leavingValues({ student_name_mr: 'पवार आरव' });
  assert.deepEqual([two.first_name, two.surname], ['आरव', 'पवार']);
});

test('last_class is fuller: class in words and digits, since when', () => {
  assert.equal(leavingValues({ className: '9', academicYear: '2026-27' }).last_class, 'नववी (९वी) जून २०२६ पासून');
  assert.equal(
    leavingValues({ className: '11', admissionClass: '11', admissionDate: '2026-07-01', academicYear: '2026-27' }).last_class,
    'अकरावी (११वी) जुलै २०२६ पासून');
  assert.equal(leavingValues({ className: '10' }).last_class, 'दहावी (१०वी)');
});

test('every format field has a Marathi label; संचलित follows the trust line', () => {
  // All keys used by templates.js formatFields (not imported: it uses
  // extensionless imports that node cannot resolve).
  const formatFieldKeys = ['reason','for_year','copy_type','serial_number','first_name','father_name','surname','mother_name','nationality','mother_tongue','religion','caste','subcaste','birth_place','birth_taluka','birth_district','birth_state','birth_country','previous_school','admission_date','admission_class','progress','conduct','leaving_date','last_class','remarks','print_aadhaar','study_period','exam','trip_name','destination','trip_date','content','teacher','emergency_contact','medical_note','sport','competition','level','achievement','scholarship','eligibility','documents','deadline','father_occupation','annual_income','bank_account','previous_class','previous_tc','relation','stream','working_days','present_days','remark','meeting_date','discussion','followup_date','month','subject','due_date','title'];
  for (const key of formatFieldKeys) assert.ok(fieldLabels[key], `missing Marathi label: ${key}`);
  for (const key of ['issue_date', 'academic_year', 'progress', 'conduct', 'last_class', 'reason']) assert.ok(fieldLabels[key], key);
  const html = renderBonafide(student, { tenantId: 'gbs-school' }, extras, { draft: false });
  const trustAt = html.indexOf('मंडळ, औरंगाबाद संचलित'), noteAt = html.indexOf('(अल्पसंख्याक शैक्षणिक संस्था)');
  assert.ok(trustAt >= 0 && noteAt > trustAt, 'trust + संचलित, then minority note');
  assert.ok(!html.includes('(अल्पसंख्याक शैक्षणिक संस्था) संचलित'));
});

test('TC is compacted to one A4 and bulk documents break per section', () => {
  assert.match(officialCss, /@page tc\{size:A4 portrait;margin:8mm 12mm\}/);
  assert.match(officialCss, /\.sf-tc\{page:tc;width:186mm;font-size:10\.8pt/);
  assert.match(officialCss, /\.sf-sign\{[^}]*margin-top:8mm/);
  assert.match(officialCss, /\.document\{break-after:page/);
  assert.match(officialCss, /\.document:last-child\{break-after:auto/);
  assert.match(officialCss, /\.document \.sf-tc,\.document \.sf-bona\{break-after:auto/);
});

test('footer says computer generated, no PREVIEW/GR note; DOB in Marathi words', async () => {
  const { dateWords } = await import('../school-erp-pro/src/services/officialForms.js');
  assert.equal(dateWords('2014-05-01'), 'एक मे दोन हजार चौदा');
  const html = renderBonafide({ ...student, dob: '2014-05-01' }, { tenantId: 'gbs-school' }, extras, { draft: false });
  assert.ok(html.includes('हे प्रमाणपत्र संगणकाद्वारे तयार करण्यात आले आहे, त्यामुळे भौतिक सहीची गरज नाही.'));
  assert.ok(!html.includes('संगणकीय नोंद'));
  assert.ok(html.includes('एक मे दोन हजार चौदा'));
});

test('bonafide head label by class: 8-10 मुख्याध्यापक, 11-12 प्राचार्य, only लिपीक', () => {
  for (const [cls, label] of [[8,'मुख्याध्यापक'],[10,'मुख्याध्यापक'],[11,'प्राचार्य'],[12,'प्राचार्य']]) {
    const html = renderBonafide({ ...student, className: cls }, { tenantId: 'gbs-school' }, extras, { draft: false });
    assert.ok(html.includes(label), cls + ' ' + label);
    assert.ok(!html.includes('वरिष्ठ लिपीक'));
  }
});

test('bonafide shows student photo right side, placeholder if missing', () => {
  const withPhoto = renderBonafide({ ...student, photo: 'data:image/png;base64,iVBORw0KGgo=' }, { tenantId: 'gbs-school' }, extras, { draft: false });
  assert.ok(withPhoto.includes('class="sf-photo"'));
  const without = renderBonafide(student, { tenantId: 'gbs-school' }, extras, { draft: false });
  assert.ok(without.includes('sf-photo-empty'));
});
