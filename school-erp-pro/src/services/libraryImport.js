// Library Book Master CSV / Excel import.
// Accepts both the Book Master shape (bookId,name,author,copies,shelf,...)
// and the stock-register shape (book_no,title,author,publisher,...).
// Duplicate bookIds (already in the catalog or repeated in the file) are
// skipped, never overwritten, so re-importing the same file is safe.

const clean = value => String(value ?? "").trim();
const key = value => clean(value).toLowerCase().replace(/[^a-z0-9\u0900-\u097F]+/g, "");

const FIELD_ALIASES = {
  bookId: ["bookid", "bookno", "booknumber", "barcode", "पुस्तकक्र", "पुस्तकक्रमांक"],
  name: ["name", "title", "booktitle", "bookname", "पुस्तकाचेनाव"],
  author: ["author", "लेखक"],
  copies: ["copies", "totalcopies", "noofcopies", "पुस्तकसंख्या"],
  shelf: ["shelf", "rack", "shelfrack"],
  subject: ["subject", "विषय"],
  pages: ["pages", "page", "पृष्ठसंख्या", "पृसं"],
  publisher: ["publisher", "प्रकाशन"],
  price: ["price", "किंमत"],
  purchaseDate: ["purchasedate", "dateofpurchase", "पुस्तकखरेदीदिनांक"],
  category: ["category", "वर्गीकरण"],
  remark: ["remark", "remarks", "शेरा"],
  uncertain: ["uncertain"],
};

export function normalizeBookRow(row) {
  const byKey = {};
  Object.entries(row || {}).forEach(([header, value]) => { byKey[key(header)] = value; });
  const book = {};
  Object.entries(FIELD_ALIASES).forEach(([field, aliases]) => {
    const alias = aliases.find(name => clean(byKey[name]) !== "");
    if (alias) book[field] = clean(byKey[alias]).replace(/^'(?=[=+@-])/, "");
  });
  if (!book.bookId || !book.name) return null;
  const copies = Number.parseInt(book.copies, 10);
  book.copies = Number.isInteger(copies) && copies > 0 ? copies : 1;
  ["pages", "price"].forEach(field => {
    if (book[field] === undefined) return;
    const number = Number(String(book[field]).replace(/[^0-9.]/g, ""));
    if (Number.isFinite(number) && number > 0) book[field] = number;
    else delete book[field];
  });
  if (!book.shelf) book.shelf = "";
  if (!book.author) book.author = "";
  return book;
}

export function planBookImport(rows, existingBooks = []) {
  const seen = new Set(existingBooks.map(book => clean(book.bookId).toLowerCase()).filter(Boolean));
  const books = [];
  let duplicates = 0;
  let invalid = 0;
  (rows || []).forEach(row => {
    const book = normalizeBookRow(row);
    if (!book) { invalid += 1; return; }
    const id = book.bookId.toLowerCase();
    if (seen.has(id)) { duplicates += 1; return; }
    seen.add(id);
    books.push(book);
  });
  return { books, duplicates, invalid };
}
