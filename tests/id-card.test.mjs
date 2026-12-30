import test from 'node:test';
import assert from 'node:assert/strict';
import { renderIdCard, renderIdCardSheet, idCardCss, romanClass } from '../school-erp-pro/src/services/idCard.js';

const student = (overrides = {}) => ({
  name: 'Aarav Patil',
  motherName: 'Sunita Patil',
  className: '9',
  division: 'A',
  dob: '2012-05-14',
  mobile: '+91 98765 43210',
  address: 'Naigaon (Bhikapur)',
  grNo: '1234',
  pen: '27190113523001',
  academicYear: '2026-27',
  ...overrides,
});
const count = (html, needle) => html.split(needle).length - 1;

test('sheet of 10 students makes 2 pages with 10 cards', () => {
  const html = renderIdCardSheet(Array.from({ length: 10 }, (_, i) => student({ name: `Student ${i + 1}` })), {});
  assert.equal(count(html, 'class="idc-page"'), 2);
  assert.equal(count(html, 'class="idc-card"'), 10);
  assert.equal(count(renderIdCardSheet([student()], {}), 'class="idc-page"'), 1);
  assert.equal(renderIdCardSheet([], {}), '');
});

test('card shows spec header, fields and footer', () => {
  const html = renderIdCard(student(), {});
  for (const text of [
    'Late Amanulla Motiwala Shikshan Prasarak Mandal, Aurangabad (Minority Trust)',
    'LATE GURUBAKSHSING SABARWAL',
    'SEC &amp; HIGHER SEC SCHOOL',
    'GR No', '1234',
    'NAME', 'AARAV PATIL',
    'MOTHER', 'SUNITA PATIL',
    'CLASS', 'IX - A',
    'D.O.B.', '14-05-2012',
    'MOB NO.', '9876543210',
    'ADDRESS', 'NAIGAON (BHIKAPUR)',
    'Head Master Sign',
    'Naigaon (Bhikapur)',
    'Tq. &amp; Dist. Chhatrapati Sambhajinagar',
  ]) assert.ok(html.includes(text), `missing: ${text}`);
});

test('card includes QR image and photo/emblem only from data URIs', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  const html = renderIdCard(student({ photo: png }), { logo: png });
  assert.match(html, /<img class="idc-qr" src="data:image\/gif;base64,/);
  assert.ok(html.includes(`<img class="idc-photo" src="${png}"`));
  assert.ok(html.includes(`<img class="idc-emblem" src="${png}"`));
  const unsafe = renderIdCard(student({ photo: 'https://example.com/x.png' }), { logo: 'javascript:alert(1)' });
  assert.ok(!unsafe.includes('example.com'));
  assert.ok(!unsafe.includes('javascript:'));
  assert.ok(unsafe.includes('PHOTO'));
});

test('class is shown in Roman numerals for classes 8-12', () => {
  assert.deepEqual(['8', '9', '10', '11', '12'].map(romanClass), ['VIII', 'IX', 'X', 'XI', 'XII']);
  assert.equal(romanClass('Class 10'), 'X');
  assert.ok(renderIdCard(student({ className: '12', division: '' }), {}).includes('>XII<'));
});

test('student values are escaped and CSS is print-ready', () => {
  const html = renderIdCard(student({ name: '<script>alert(1)</script>' }), {});
  assert.ok(!html.includes('<script>'));
  assert.ok(idCardCss.includes('@page'));
  assert.ok(idCardCss.includes('size: A4'));
  assert.ok(idCardCss.includes('print-color-adjust: exact'));
  assert.ok(idCardCss.includes('width: 50mm'));
  assert.ok(idCardCss.includes('height: 80mm'));
});
