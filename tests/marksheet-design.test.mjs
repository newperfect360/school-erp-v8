import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../school-erp-pro/src/services/resultCard.js', import.meta.url), 'utf8');
// resultCard imports vite aliases, so verify design contract from source
test('school marksheet: trust on top, school header, no board branding', () => {
  for (const t of ['स्व. अमानउल्ला मोतीवाला शिक्षण प्रसारक मंडळ, औरंगाबाद','(अल्पसंख्याक शैक्षणिक संस्था)',
    'गुणपत्रक तथा प्रमाणपत्र','STATEMENT OF MARKS CUM CERTIFICATE','उमेदवाराचे संपूर्ण नाव',
    'आईचे नाव','STATEMENT OF MARKS','In Words','टक्केवारी / Percentage','एकूण गुण / Total Marks',
    'निकाल / Result','जन्म दिनांक / Date of Birth','जन्म ठिकाण / Place of Birth',
    'प्रमाणपत्र / CERTIFICATE','मुख्याध्यापक / Headmaster','हे शाळेचे स्वतःचे गुणपत्रक आहे','schoolLogoFor'])
    assert.ok(src.includes(t), `missing ${t}`);
  for (const bad of ['महाराष्ट्र राज्य माध्यमिक','Divisional Secretary','विभागीय सचिव','Maharashtra State Board'])
    assert.ok(!src.includes(bad), `board branding present: ${bad}`);
});
test('marks in words + subject codes logic present', () => {
  assert.match(src, /marksInWords/); assert.match(src, /subjectCode/); assert.match(src, /resultGrade/);
});
test('marksheet sample structure: index no, seat, dob words, subject names', () => {
  for (const t of ['SCHOOL INDEX NO.','SEAT NO.','56.09.025','56.01.091','SCIENCE & TECHNOLOGY','HEALTH & PHYSICAL EDUCATION','dobInWords','This is to certify that'])
    assert.ok(src.includes(t), `missing ${t}`);
});
