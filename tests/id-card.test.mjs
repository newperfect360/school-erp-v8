import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import {
  renderIdCard, renderIdCardSheet, idCardCss, romanClass,
  selectIdCardStudents, idCardWarnings,
  ID_CARD_WIDTH_MM, ID_CARD_HEIGHT_MM, ID_CARDS_PER_PAGE,
} from '../school-erp-pro/src/services/idCard.js';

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
    'SEC &amp; HIGHER SEC SCHOOL, NAIGAON',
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

test('print CSS is mm-exact: 50x80mm card, 3x3=9 per A4 sheet', () => {
  assert.equal(ID_CARD_WIDTH_MM, 50);
  assert.equal(ID_CARD_HEIGHT_MM, 80);
  assert.equal(ID_CARDS_PER_PAGE, 9);
  // Card itself: actual small ID-card size, locked against flex shrink.
  assert.match(idCardCss, /\.idc-card \{[^}]*width: 50mm; height: 80mm;/);
  assert.match(idCardCss, /min-width: 50mm; max-width: 50mm; min-height: 80mm; max-height: 80mm;/);
  // Sheet: A4 page, 3 columns x 3 rows of exact card size, 5mm cut gaps.
  assert.match(idCardCss, /@page \{ size: A4 portrait; margin: 23mm 24\.5mm; \}/);
  assert.match(idCardCss, /grid-template-columns: repeat\(3, 50mm\); grid-template-rows: repeat\(3, 80mm\); gap: 5mm;/);
  assert.match(idCardCss, /\.idc-page \{[^}]*width: 160mm; height: 250mm;/);
  assert.ok(idCardCss.includes('outline: 0.2mm dashed'), 'dashed cut guide');
  assert.ok(idCardCss.includes('html, body { margin: 0; padding: 0; }'), 'no body-margin drift');
  assert.match(idCardCss, /@media print \{[\s\S]*\.idc-page \{ margin: 0 auto; \}/);
  // Photo shrunk and QR enlarged (>=11mm, scannable) so header, fields, sign, QR and footer fit the 80mm card.
  assert.match(idCardCss, /\.idc-photo \{ width: 18mm; height: 23mm;/);
  assert.match(idCardCss, /\.idc-qr \{ width: 16mm; height: 16mm;/);
});

test('bulk pagination: every page holds at most 9 cards', () => {
  const many = Array.from({ length: 191 }, (_, i) => student({ id: `s${i}`, name: `Student ${i + 1}` }));
  const html = renderIdCardSheet(many, {});
  assert.equal(count(html, 'class="idc-page"'), 22); // ceil(191/9)
  assert.equal(count(html, 'class="idc-card"'), 191);
  for (const page of html.split('class="idc-page"').slice(1)) {
    assert.ok(count(page, 'class="idc-card"') <= 9);
  }
  assert.equal(count(renderIdCardSheet(many.slice(0, 9), {}), 'class="idc-page"'), 1);
  assert.equal(count(renderIdCardSheet(many.slice(0, 18), {}), 'class="idc-page"'), 2);
});

test('academic year: UI year wins, validity line renders, class from record', () => {
  // Next year: promoted student record (class 10) + edited year 2027-28,
  // even though the stored record still carries the old year.
  const html = renderIdCard(student({ className: '10', academicYear: '2026-27' }), { academicYear: '2027-28' });
  assert.ok(html.includes('Valid: 2027-28'));
  assert.ok(!html.includes('2026-27'));
  assert.ok(html.includes('>X - A<'), 'promoted class in Roman numerals');
  // Falls back to the student record year when no UI year is given.
  assert.ok(renderIdCard(student(), {}).includes('Valid: 2026-27'));
  // Sheet passes the year to every card.
  const sheet = renderIdCardSheet([student(), student({ name: 'B' })], { academicYear: '2027-28' });
  assert.equal(count(sheet, 'Valid: 2027-28'), 2);
});

test('bulk audience: whole school, class-wise and single student', () => {
  const roster = [
    student({ id: 'a', name: 'Asha', className: '8', rollNo: 2 }),
    student({ id: 'b', name: 'Bala', className: '8', rollNo: 1 }),
    student({ id: 'c', name: 'Chetan', className: '9', rollNo: 1 }),
    student({ id: 'd', name: 'Divya', className: '10', division: 'B', rollNo: 1 }),
    student({ id: 'e', name: 'Esha', className: '12', rollNo: 1 }),
    student({ id: 'f', name: 'Farhan', className: '9', rollNo: 2, status: 'School Left' }),
    student({ id: 'g', name: 'Gita', className: '11', rollNo: 1, archivedAt: '2026-01-01' }),
    student({ id: 'h', name: 'Hari', className: '9', rollNo: 3 }), // new admission, auto-included
  ];
  const school = selectIdCardStudents(roster, { audience: 'school' });
  assert.deepEqual(school.map(s => s.id), ['b', 'a', 'c', 'h', 'd', 'e'],
    'all enrolled 8-12, class/roll order, left+archived excluded');
  assert.deepEqual(selectIdCardStudents(roster, { audience: 'class', className: '9' }).map(s => s.id), ['c', 'h']);
  assert.deepEqual(selectIdCardStudents(roster, { audience: 'class', className: '10', division: 'B' }).map(s => s.id), ['d']);
  assert.deepEqual(selectIdCardStudents(roster, { audience: 'class', className: '10', division: 'A' }), []);
  assert.deepEqual(selectIdCardStudents(roster, { audience: 'student', studentId: 'e' }).map(s => s.id), ['e']);
  assert.deepEqual(selectIdCardStudents(roster, { audience: 'student', studentId: 'f' }), [], 'left student gets no card');
  assert.deepEqual(selectIdCardStudents([], { audience: 'school' }), []);
});

test('warnings count missing photos and mobiles for the audience', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  const roster = [
    student({ id: 'a', photo: png }),
    student({ id: 'b', photo: '', mobile: '', whatsapp: '' }),
    student({ id: 'c', photo: 'https://example.com/x.png', mobile: '12345', fatherMobile: '98220 12345' }),
  ];
  const warnings = idCardWarnings(roster);
  assert.equal(warnings.total, 3);
  assert.equal(warnings.pages, 1);
  assert.equal(warnings.missingPhotoCount, 2);
  assert.deepEqual(warnings.missingPhoto.map(s => s.id), ['b', 'c']);
  assert.equal(warnings.missingMobileCount, 1);
  assert.deepEqual(warnings.missingMobile.map(s => s.id), ['b']);
  // Parent-mobile fallback reaches the printed card.
  assert.ok(renderIdCard(roster[2], {}).includes('9822012345'));
  assert.equal(idCardWarnings(Array.from({ length: 191 }, () => student())).pages, 22);
});

test('header wraps instead of clipping; address clamped; card stays 50x80mm', () => {
  assert.ok(!/\.idc-school-pill b \{[^}]*nowrap/.test(idCardCss), 'school line may wrap');
  assert.ok(!/\.idc-school-sub b \{[^}]*nowrap/.test(idCardCss), 'sub line may wrap');
  assert.match(idCardCss, /\.idc-school-pill b \{[^}]*font-size: 7pt/);
  assert.match(idCardCss, /\.idc-address \{[^}]*max-height: 5\.2mm/);
  assert.match(idCardCss, /\.idc-footer \{[^}]*flex: none/);
  assert.match(idCardCss, /\.document \{[^}]*break-after: page/);
  assert.match(idCardCss, /\.document:last-child \{ break-after: auto/);
});

test('GBS identity defaults only for gbs-school; other tenants use their settings', () => {
  const other = renderIdCard(student(), {
    tenantId: 'other-school', schoolName: 'Other Public School',
    sansthaName: 'Other Trust', address: 'Other Town',
  });
  assert.ok(other.includes('Other Public School'));
  assert.ok(other.includes('Other Trust'));
  assert.ok(other.includes('Other Town'));
  for (const gbs of ['GURUBAKSHSING', 'Amanulla', 'Naigaon', 'Chhatrapati Sambhajinagar']) {
    assert.ok(!other.includes(gbs), `GBS default leaked: ${gbs}`);
  }
  const bare = renderIdCard(student(), { tenantId: 'other-school' });
  assert.ok(!bare.includes('GURUBAKSHSING') && !bare.includes('idc-school-pill'), 'no borrowed identity');
  assert.ok(renderIdCard(student(), { tenantId: 'gbs-school' }).includes('LATE GURUBAKSHSING SABARWAL'));
});

test('ID card: PEN never prints as GR, school emblem, photo fit, Sawangi address', async () => {
  const { displayGrNo } = await import('../school-erp-pro/src/services/grNumber.js');
  assert.equal(displayGrNo({ grNo: '22587859957' }), '-');
  assert.equal(displayGrNo({ grNo: '22587859957', admissionNo: '1420' }), '1420');
  const src = readFileSync(new URL('../school-erp-pro/src/services/idCard.js', import.meta.url), 'utf8');
  assert.match(src, /schoolLogoFor\(settings\)/);
  assert.match(src, /width: 18mm; height: 23mm; object-fit: cover; object-position:center 40%/);
  assert.match(src, /Naigaon \(Bhikapur\), Sawangi/);
});
