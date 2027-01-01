import test from 'node:test'; import assert from 'node:assert/strict';
import { DESCRIPTIVE_NOTES, NOTE_LEVELS, notesForSubject, addCustomNote, removeCustomNote } from '../school-erp-pro/src/services/descriptiveNotes.js';
import { readFileSync } from 'node:fs';
test('notes bank: 9 subjects x 60 unique notes, grouped by level', () => {
  assert.deepEqual(Object.keys(DESCRIPTIVE_NOTES).sort(), ['art','eng','hin','mar','maths','pe8','sci','soc','work']);
  for (const notes of Object.values(DESCRIPTIVE_NOTES)) {
    assert.equal(notes.length, 60);
    assert.equal(new Set(notes.map(n => n.note)).size, 60);
    for (const level of NOTE_LEVELS) assert.equal(notes.filter(n => n.level === level).length, 10, level);
  }
});
test('custom notes add/remove and appear in subject list', () => {
  let custom = addCustomNote({}, 'maths', 'स्वतःची नोंद.');
  custom = addCustomNote(custom, 'maths', 'स्वतःची नोंद.');
  assert.equal(notesForSubject('maths', custom).length, 61);
  assert.equal(notesForSubject('maths', custom).at(-1).level, 'स्वतःच्या नोंदी');
  assert.equal(notesForSubject('maths', removeCustomNote(custom, 'maths', 'स्वतःची नोंद.')).length, 60);
});
test('register UI has grouped dropdown, editable note and bank manager', () => {
  const ui = readFileSync(new URL('../school-erp-pro/src/pages/EvaluationRegister.jsx', import.meta.url), 'utf8');
  for (const x of ['तयार नोंद निवडा','optgroup','नोंद लिहा किंवा बदला','वर्णनात्मक नोंदी बँक','बँकेत जोडा','changeNote(row, e.target.value)']) assert.ok(ui.includes(x), x);
});
