import test from 'node:test';
import assert from 'node:assert/strict';
import {
  selectHallTicketStudents, assignSeatNumbers, seatNumberFor,
  renderHallTicket, renderHallTicketSheet, hallTicketCss,
  hallTicketWarnings, normalizeSubjects, formatExamDate, formatExamTime,
  hallTicketVerifyUrl, HALL_TICKET_LAYOUTS,
} from '../school-erp-pro/src/services/hallTicket.js';
import { decodeVerifyPayload } from '../school-erp-pro/src/services/verifyQr.js';

const student = (overrides = {}) => ({
  id: 's1',
  name: 'Aarav Patil',
  student_name_mr: 'आरव पाटील',
  className: '9',
  division: 'A',
  rollNo: 7,
  grNo: '1234',
  pen: '27190113523001', motherName: 'Sunita Patil',
  ...overrides,
});
const exam = (overrides = {}) => ({
  examName: 'प्रथम सत्र परीक्षा / First Semester Exam',
  academicYear: '2026-27',
  subjects: [
    { subject: 'गणित / Mathematics', date: '2026-10-06', startTime: '11:00', endTime: '14:00' },
    { subject: 'मराठी / Marathi', date: '2026-10-05', startTime: '11:00', endTime: '14:00' },
    { subject: '', date: '', startTime: '', endTime: '' },
  ],
  ...overrides,
});
const settings = {
  sansthaName: 'स्व. अमानउल्ला मोतीवाला शिक्षण प्रसारक मंडळ, औरंगाबाद',
  schoolName: 'स्व. गुरुबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय',
  address: 'नायगाव (भिकापूर), ता. जि. छ. संभाजीनगर',
  udise: '27190113523',
};
const count = (html, needle) => html.split(needle).length - 1;

test('selection: class/division, roll order, left+archived excluded, new student auto', () => {
  const roster = [
    student({ id: 'a', name: 'Asha', rollNo: 2 }),
    student({ id: 'b', name: 'Bala', rollNo: 1 }),
    student({ id: 'c', name: 'Chetan', division: 'B', rollNo: 1 }),
    student({ id: 'd', name: 'Divya', className: '10', rollNo: 1 }),
    student({ id: 'e', name: 'Esha', rollNo: 3, status: 'School Left' }),
    student({ id: 'f', name: 'Farhan', rollNo: 4, archivedAt: '2026-01-01' }),
    student({ id: 'g', name: 'Gita', rollNo: 5 }), // new admission, auto-included
    student({ id: 'h', name: 'Hari', rollNo: 6, status: 'TC/LC Issued' }),
  ];
  assert.deepEqual(
    selectHallTicketStudents(roster, { className: '9', division: 'A' }).map(s => s.id),
    ['b', 'a', 'g'], 'roll order, left/archived/TC excluded');
  assert.deepEqual(
    selectHallTicketStudents(roster, { className: '9' }).map(s => s.id),
    ['b', 'a', 'g', 'c'], 'whole class across divisions');
  assert.deepEqual(selectHallTicketStudents([], { className: '9' }), []);
});

test('seat numbers: sequential with prefix/start and class+roll mode', () => {
  const roster = [student({ rollNo: 7 }), student({ rollNo: 8 }), student({ rollNo: '' })];
  assert.deepEqual(assignSeatNumbers(roster).map(s => s.seatNo), ['001', '002', '003']);
  assert.deepEqual(
    assignSeatNumbers(roster, { seatPrefix: '9A-', seatStart: 41 }).map(s => s.seatNo),
    ['9A-041', '9A-042', '9A-043']);
  assert.deepEqual(
    assignSeatNumbers(roster, { seatMode: 'class-roll' }).map(s => s.seatNo),
    ['9A-07', '9A-08', '9A-03'], 'missing roll falls back to position, seats stay unique');
  assert.equal(seatNumberFor(student(), 0, { seatMode: 'class-roll', seatPrefix: 'HT-' }), 'HT-9A-07');
  // Input records are not mutated.
  assert.equal(roster[0].seatNo, undefined);
});

test('schedule normalization: blank rows dropped, chronological, date/day/time format', () => {
  assert.deepEqual(normalizeSubjects(exam().subjects).map(r => r.subject),
    ['मराठी / Marathi', 'गणित / Mathematics']);
  assert.deepEqual(formatExamDate('2026-10-05'),
    { date: '05-10-2026', day: 'Monday', dayMr: 'सोमवार' });
  assert.equal(formatExamTime('11:00'), '11:00 AM');
  assert.equal(formatExamTime('14:30'), '2:30 PM');
  assert.equal(formatExamTime(''), '');
});

test('ticket renders header, student, seat, schedule, instructions, signatures, QR URL', () => {
  const html = renderHallTicket(student(), exam(), settings, { seatNo: '9A-007' });
  for (const text of [
    'स्व. अमानउल्ला मोतीवाला शिक्षण प्रसारक मंडळ, औरंगाबाद',
    'स्व. गुरुबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय',
    'नायगाव (भिकापूर), ता. जि. छ. संभाजीनगर',
    'UDISE: 27190113523',
    'ADMISSION CARD / हॉल तिकीट',
    '(अल्पसंख्याक शैक्षणिक संस्था)', "आईचे नाव / MOTHER NAME", 'CENTRE / परीक्षा केंद्र', 'ht-watermark', 'ht-logo',
    'प्रथम सत्र परीक्षा / First Semester Exam',
    '2026-27',
    'आरव पाटील', 'AARAV PATIL', 'SUNITA PATIL',
    '9 / A',
    'ROLL NO. / हजेरी क्रमांक',
    'आसन क्रमांक', '9A-007',
    'GR NO.', '1234',
    // Schedule table: both subjects, dates, days, times, supervisor column.
    'मराठी / Marathi', 'गणित / Mathematics',
    '05-10-2026', 'Monday / सोमवार', '06-10-2026', 'Tuesday / मंगळवार',
    '11:00 AM', '2:00 PM', 'SEAT NO.', 'SUBJECT / विषय', 'EXAM DATE', 'START TIME', 'END TIME',
    'सूचना / Instructions',
    'वर्गशिक्षक सही / Class Teacher',
    'मुख्याध्यापक सही व शिक्का / Headmaster Sign',
    'PHOTO', // no photo on record -> blank box
  ]) assert.ok(html.includes(text), `missing: ${text}`);
  // Marathi paper (5 Oct) prints before Mathematics (6 Oct).
  assert.ok(html.indexOf('मराठी / Marathi') < html.indexOf('गणित / Mathematics'));
  // QR image + printed verify URL that decodes back to this ticket.
  assert.match(html, /<img class="ht-qr" src="data:image\/gif;base64,/);
  const url = hallTicketVerifyUrl(student(), exam(), settings, '9A-007');
  assert.ok(url.startsWith('https://www.perfectedu.co.in/verify?d='), url);
  assert.ok(html.includes(url), 'verify URL printed under the QR');
  const decoded = decodeVerifyPayload(url);
  assert.equal(decoded.doc, 'Hall Ticket');
  assert.equal(decoded.name, 'Aarav Patil');
  assert.equal(decoded.className, '9');
  assert.equal(decoded.division, 'A');
  assert.equal(decoded.grPen, '1234/27190113523001');
  assert.equal(decoded.serial, '9A-007');
  assert.equal(decoded.date, '2026-10-05');
  assert.ok(decoded.extra.includes('Seat: 9A-007'));
});

test('photo only from data URIs; values escaped; custom instructions', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  const html = renderHallTicket(student({ photo: png }), exam(), { ...settings, logo: png }, {});
  assert.ok(html.includes(`<img class="ht-photo" src="${png}"`));
  assert.ok(html.includes(`<img class="ht-logo" src="${png}"`));
  const unsafe = renderHallTicket(
    student({ name: '<script>alert(1)</script>', photo: 'https://example.com/x.png' }),
    exam({ instructions: 'फक्त एक सूचना\nSecond line' }), settings, {});
  assert.ok(!unsafe.includes('<script>'));
  assert.ok(!unsafe.includes('example.com'));
  assert.ok(unsafe.includes('<li>फक्त एक सूचना</li>'));
  assert.ok(unsafe.includes('<li>Second line</li>'));
});

test('sheet layouts: 2 per A4 page and 1 per page, seats in roll order', () => {
  assert.deepEqual(HALL_TICKET_LAYOUTS, { two: 2, one: 1 });
  const roster = Array.from({ length: 5 }, (_, i) =>
    student({ id: `s${i}`, name: `Student ${i + 1}`, rollNo: i + 1 }));
  const two = renderHallTicketSheet(roster, exam({ seatPrefix: '9A-' }), settings, { layout: 'two' });
  assert.equal(count(two, 'class="ht-page ht-page-two"'), 3); // ceil(5/2)
  assert.equal(count(two, 'class="ht-ticket ht-ticket-two"'), 5);
  assert.equal(count(two, 'class="ht-cut"'), 2, 'cut line between the two tickets');
  for (const seat of ['9A-001', '9A-002', '9A-003', '9A-004', '9A-005']) {
    assert.ok(two.includes(seat), `missing seat ${seat}`);
  }
  const one = renderHallTicketSheet(roster, exam(), settings, { layout: 'one' });
  assert.equal(count(one, 'class="ht-page ht-page-one"'), 5);
  assert.equal(count(one, 'class="ht-ticket ht-ticket-one"'), 5);
  assert.equal(renderHallTicketSheet([], exam(), settings), '');
});

test('warnings count missing photos/rolls and pages per layout', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  const roster = [
    student({ id: 'a', photo: png }),
    student({ id: 'b', photo: '', rollNo: '' }),
    student({ id: 'c', photo: 'https://example.com/x.png' }),
  ];
  const warnings = hallTicketWarnings(roster, 'two');
  assert.equal(warnings.total, 3);
  assert.equal(warnings.pages, 2);
  assert.equal(warnings.missingPhotoCount, 2);
  assert.deepEqual(warnings.missingPhoto.map(s => s.id), ['b', 'c']);
  assert.equal(warnings.missingRollCount, 1);
  assert.equal(hallTicketWarnings(roster, 'one').pages, 3);
});

test('print CSS is A4 with page breaks and exact colour', () => {
  assert.ok(hallTicketCss.includes('@page { size: A4 portrait; margin: 10mm; }'));
  assert.ok(hallTicketCss.includes('page-break-after: always'));
  assert.ok(hallTicketCss.includes('page-break-inside: avoid'));
  assert.ok(hallTicketCss.includes('print-color-adjust: exact'));
  assert.match(hallTicketCss, /\.ht-ticket-two \{ min-height: 133mm; \}/);
  assert.match(hallTicketCss, /\.ht-ticket-one \{ min-height: 272mm;/);
});

import { displayGrNo } from '../school-erp-pro/src/services/grNumber.js';
test('GR prints admission number, never PEN', () => {
  assert.equal(displayGrNo({ grNo: '22587859957', pen: '22587859957', admissionNo: '1420' }), '1420');
  assert.equal(displayGrNo({ grNo: '22587859957', pen: '22587859957' }), '-');
  assert.equal(displayGrNo({ grNo: '998', pen: '123' }), '998');
});
test("photo fits portrait box and student signature box is tall", async () => {
  const { hallTicketCss } = await import("../school-erp-pro/src/services/hallTicket.js");
  assert.match(hallTicketCss, /\.ht-photo-col \.ht-photo \{ width: 28mm; height: 37mm; object-fit: cover; object-position: center 22%/);
  assert.match(hallTicketCss, /\.ht-student-sign \{[^}]*min-height: 17mm/);
  assert.match(hallTicketCss, /\.ht-ticket-two \.ht-student-sign \{ min-height: 14mm; \}/);
});
