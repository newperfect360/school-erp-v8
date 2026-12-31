import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalizeBookRow, planBookImport } from '../school-erp-pro/src/services/libraryImport.js';

test('book master CSV shape normalizes with extra register fields preserved', () => {
  const book = normalizeBookRow({ bookId: '55A', name: 'चाचणी पुस्तक', author: 'लेखक', copies: '1', shelf: '', subject: 'कादंबरी', pages: '128', publisher: 'प्रकाशन', price: '56', purchaseDate: '02-08-2010' });
  assert.equal(book.bookId, '55A');
  assert.equal(book.copies, 1);
  assert.equal(book.pages, 128);
  assert.equal(book.price, 56);
  assert.equal(book.publisher, 'प्रकाशन');
});

test('stock register shape (book_no/title) also imports', () => {
  const book = normalizeBookRow({ sr_no: '1', book_no: '1', title: 'संस्कार दीप', author: 'अनसूया कुमार', copies: '01', price: '56.00' });
  assert.equal(book.bookId, '1');
  assert.equal(book.name, 'संस्कार दीप');
  assert.equal(book.copies, 1);
});

test('duplicates against catalog and within file are skipped, invalid counted', () => {
  const plan = planBookImport([
    { bookId: '1', name: 'एक' },
    { bookId: '2', name: 'दोन' },
    { bookId: '2', name: 'दोन पुन्हा' },
    { bookId: '', name: 'नाव फक्त' },
    { bookId: '3', name: '' },
  ], [{ bookId: '1', name: 'आधीचे' }]);
  assert.deepEqual(plan.books.map(b => b.bookId), ['2']);
  assert.equal(plan.duplicates, 2);
  assert.equal(plan.invalid, 2);
});

test('library page wires CSV import with dedupe message and total count', () => {
  const page = fs.readFileSync('school-erp-pro/src/pages/Library.jsx', 'utf8');
  assert.match(page, /planBookImport/);
  assert.match(page, /CSV \/ Excel मधून पुस्तके import करा/);
  assert.match(page, /एकूण पुस्तके/);
});
