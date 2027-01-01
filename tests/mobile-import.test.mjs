import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewMobiles, applyMobiles } from '../school-erp-pro/src/services/mobileImport.js';

const H = ['GR.\nNo.', 'Name', 'MOTHER', 'DOB', '', 'Mobile', 'Class'], S = (id, grNo, name, className, more = {}) => ({ id, grNo, name, className, division: 'A', status: 'Active', ...more });
const students = [S('a', '101', 'NAMUNA EK PATIL', '8'), S('b', '900000000001', 'DUSRA DEMO SHINDE', '8'), S('c', '103', 'TISRA DEMO MORE', '9', { mobile: '9000000033' }), S('d', '104', 'CHAUTHA DEMO JADHAV', '9', { mobile: '9000000004' }), S('e', '105', 'PACHVA DEMO KALE', '9'), S('f', '106', 'JUNA VIDYARTHI', '9', { archivedAt: 'x' })];
const row = (g, n, m, c) => [g, n, '', '', '', m, c];
test('a school list with a blank column and many sheets fills numbers', () => {
  const r = reviewMobiles([{ name: '8', rows: [H, row(101, 'NAMUNA EK PATIL', 9000000001, 8), row(102, 'SHINDE DUSRA DEMO', 9000000002, '8 th')] }, { name: '9', rows: [H, row(103, 'TISRA DEMO MORE', 9000000003, 9), row(104, 'CHAUTHA DEMO JADHAV', 9000000004, 9), row(105, 'VEGALE NAV', 9000000005, 9), row(106, 'JUNA VIDYARTHI', 9000000006, 9), row(107, 'X Y', '', 9), row(108, 'P Q', 1234567890, 9)] }, { name: 'रिकामे', rows: [] }], students);
  assert.deepEqual(r.rows.map(x => x.state), ['new', 'new', 'change', 'same', 'check', 'missing', 'blank', 'invalid']);
  assert.deepEqual(r.skippedSheets, ['रिकामे']);
  const safe = applyMobiles(students, r.rows); assert.equal(safe.changed, 2); assert.equal(safe.students[1].mobile, '9000000002'); assert.equal(safe.students[2].mobile, '9000000033'); assert.equal(safe.students[4], students[4]);
  assert.equal(applyMobiles(students, r.rows, { replace: true }).students[2].mobile, '9000000003');
});
test('two different numbers for one student are never guessed', () => {
  const r = reviewMobiles([{ name: '8', rows: [H, row(101, 'NAMUNA EK PATIL', 9000000001, 8), row(101, 'NAMUNA EK PATIL', 9000000009, 8)] }], students);
  assert.deepEqual(r.rows.map(x => x.state), ['check', 'check']); assert.equal(applyMobiles(students, r.rows).changed, 0);
});
