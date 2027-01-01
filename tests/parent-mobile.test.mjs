import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMobile, reviewStudentImport, skippedMobileColumns } from '../school-erp-pro/src/services/studentImport.js';
import { mapHeaders } from '../school-erp-pro/src/services/excel.js';

test('common Marathi and English mobile headings are recognised', () => {
  const expected = { 'मोबाईल': 'mobile', 'मोबाईल नंबर': 'mobile', 'पालक मोबाईल': 'mobile', 'Mobile No.': 'mobile', 'Contact No': 'mobile', "Father's Mobile No": 'fatherMobile', 'वडिलांचा मोबाईल': 'fatherMobile', 'आईचा मोबाईल': 'motherMobile', 'WhatsApp No': 'whatsapp', 'Parent Mobile': 'mobile', 'Father Mobile': 'fatherMobile' };
  for (const [header, field] of Object.entries(expected)) assert.equal(mapHeaders([header])[header], field, header);
});
test('a number reaches the student, and a left-out number column is reported', () => {
  const rows = [{ 'GR Number': '1', 'Name': 'Demo', 'Class': '9', 'पालक मोबाईल': '9000000001.0', 'इतर': '90000 00002' }], headers = Object.keys(rows[0]), mapping = mapHeaders(headers);
  const [result] = reviewStudentImport(rows, mapping, []);
  assert.deepEqual(result.errors, []); assert.equal(result.student.mobile, '9000000001');
  assert.deepEqual(skippedMobileColumns(rows, headers, mapping), ['इतर']);
  assert.equal(normalizeMobile('12345.0'), null);
});
