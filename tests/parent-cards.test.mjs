import test from 'node:test';
import assert from 'node:assert/strict';
import { parentCards } from '../school-erp-pro/src/services/parentContactsFile.js';
test('class contact cards: valid numbers only, one card for brothers and sisters', () => {
  const s = (name, mobile) => ({ name, className: '9', division: 'A', mobile });
  const out = parentCards([s('नमुना एक', '9000000001'), s('नमुना दोन', '9000000001'), s('नमुना; तीन', '9000000003'), s('नंबर नाही', ''), s('चुकीचा', '123')]);
  assert.equal(out.count, 2); assert.equal(out.text.match(/BEGIN:VCARD/g).length, 2);
  assert.match(out.text, /FN:9A नमुना एक\\, 9A नमुना दोन पालक\r\nTEL;TYPE=CELL:\+919000000001/); assert.match(out.text, /नमुना\\; तीन/);
});
