import test from 'node:test';
import assert from 'node:assert/strict';
import { numberWords, dateWords, leavingValues, leavingProblems, serialProblem, nextSerial, renderLeaving, renderBonafide, schoolForForms, officialCss } from '../src/services/officialForms.js';
import { PAPERS, GRADED, RULES, calcSem, calcStudent, calcClass, classSummary, mark, renderRegister } from '../src/services/evaluationRegister.js';
import { entryColumns, entryTotal, reviewEntry, setCell, withRevision } from '../src/services/evaluationStore.js';

const settings = { tenantId: 'gbs-school', schoolName: 'चाचणी विद्यालय', sansthaName: 'चाचणी मंडळ संचलित\n(टीप)', address: 'चाचणी गाव' };
const student = { id: 's1', grNo: '101', name: 'Test Student', student_name_mr: 'चाचणी नमुना विद्यार्थी', dob: '2011-06-04', gender: 'Female', className: '9', division: 'A', aadhaar: '123412341234' };
const extras = { issue_date: '2026-06-10', serial_number: '1055', mother_name: 'नमुना', nationality: 'भारतीय', mother_tongue: 'मराठी', birth_place: 'अ', birth_taluka: 'ब', birth_district: 'क', birth_state: 'महाराष्ट्र', birth_country: 'भारत', admission_date: '2024-06-15', admission_class: '८ वी', progress: 'चांगली', conduct: 'चांगली', leaving_date: '2026-05-31', last_class: '९ वी', reason: 'विनंती' };

test('date of birth in Marathi words', () => { assert.equal(new Set(numberWords).size, 100); assert.equal(dateWords('2009-06-04'), 'चार जून दोन हजार नऊ'); assert.equal(dateWords('1999-12-31'), 'एकतीस डिसेंबर एकोणीसशे नव्व्याण्णव'); assert.equal(dateWords('2009-02-30'), ''); });
test('leaving certificate uses Student Master, validates dates and hides Aadhaar unless requested', () => {
  assert.deepEqual([leavingValues(student).first_name, leavingValues(student).father_name, leavingValues(student).surname], ['चाचणी', 'नमुना', 'विद्यार्थी']); assert.deepEqual(leavingProblems(student, extras), []);
  assert.ok(leavingProblems(student, { ...extras, leaving_date: '2020-01-01' }).length); assert.ok(leavingProblems({ ...student, dob: '' }, extras).length); assert.ok(leavingProblems(student, { ...extras, serial_number: '' }).length);
  const html = renderLeaving(student, settings, extras, { number: 'LC-1' }); assert.match(html, /चार जून दोन हजार अकरा/); assert.match(html, /sf-draft/); assert.equal((html.match(/<i>/g)).length, 39); assert.doesNotMatch(html, /<i>4<\/i><i>1<\/i>/); assert.match(renderLeaving(student, settings, { ...extras, print_aadhaar: 'yes' }), /<i>4<\/i><i>1<\/i>/);
  assert.doesNotMatch(renderLeaving({ ...student, grNo: '<script>' }, settings, extras), /<script>/); assert.doesNotMatch(renderLeaving(student, settings, extras, { draft: false }), /sf-draft/);
});
test('serial numbers and duplicate copies', () => {
  const history = [{ reason: 'Leaving Certificate', studentId: 's1', draft: false, details: { serial_number: '1054' } }, { reason: 'Leaving Certificate', studentId: 's9', draft: true, details: { serial_number: '9999' } }];
  assert.equal(nextSerial(history), '1055'); assert.ok(serialProblem(history, 's1', '1055')); assert.ok(serialProblem(history, 's2', '1054')); assert.equal(serialProblem(history, 's2', '1055'), ''); assert.equal(serialProblem(history, 's1', '1054', 'duplicate'), ''); assert.ok(serialProblem(history, 's1', '1', 'duplicate'));
});
test('bonafide wording and tenant identity separation', () => {
  assert.match(renderBonafide(student, settings, extras), /कुमारी .*ही विद्यार्थी.*तिचा/s); assert.match(renderBonafide({ ...student, gender: 'Male' }, settings, extras), /हा विद्यार्थी.*त्याचा/s);
  const other = schoolForForms({ tenantId: 'school-x', schoolName: 'दुसरी शाळा' }); assert.equal(other.udise, ''); assert.equal(other.email, ''); assert.equal(schoolForForms(settings).trust, 'चाचणी मंडळ'); assert.doesNotMatch(officialCss, /[<>]|url\s*\(|@import/);
});
const full = w => ({ marks: Object.fromEntries([...PAPERS, ...GRADED].map(p => [p.id, [0, 1].map(s => ({ p: p.sem[s].map(x => String(Math.ceil(x[1] * .8))), w: p.written ? String(p.written * w) : '' }))])) });
test('register totals follow the printed book', () => {
  const p = id => PAPERS.find(x => x.id === id); assert.equal(calcSem(p('mar'), 0, { p: ['5', '4', '4', '4'], w: '28' }).total, 45); assert.equal(calcSem(p('bhu'), 0, { p: ['9', '10'], w: '20' }).internal, 9); assert.equal(calcSem(p('bhu'), 0, { p: ['9', '10'], w: '20' }, { ...RULES, internalRound: 'half-up' }).internal, 10);
  assert.equal(mark('', 5).v, null); assert.equal(mark('४', 5).v, 4); assert.ok(mark('6', 5).error); assert.ok(mark('AB', 5).ab);
  const absent = full(.5); absent.marks.alg[1].w = 'AB'; const blank = full(.5); blank.marks.hin[1].w = ''; const rows = calcClass([full(.9), full(.5), full(.5), full(.4), absent, blank]);
  assert.deepEqual(rows.map(r => r.rank), [1, 2, 2, 4, null, null]); assert.deepEqual(rows.slice(4).map(r => r.result), ['अनुत्तीर्ण', 'अपूर्ण']); assert.equal(classSummary(rows).percent, null); assert.equal(calcStudent(full(.5)).total, calcStudent(full(.5)).subjects.reduce((a, s) => a + s.value, 0));
  assert.doesNotMatch(renderRegister(Array.from({ length: 42 }, (_, i) => ({ ...full(.5), name: 'चाचणी', roll: i + 1 })), { class: '9', year: '2026-27' }), /undefined|NaN/);
});
test('entry keeps Firestore-safe data, validates and records corrections', () => {
  const base = { id: 'r1', studentName: 'चाचणी', marks: {}, tests: [] }, cols = entryColumns('mar', 0); let draft = base; ['5', '4', '4', '4', '28'].forEach((v, i) => { draft = setCell(draft, 'mar', cols[i], v); });
  assert.equal(entryTotal(draft, 'mar', 0), 45); assert.equal(reviewEntry(base, draft, 'mar', 0).corrections.length, 0); assert.equal(reviewEntry(base, draft, 'mar', 0).changes.length, 5); assert.deepEqual(base.marks, {});
  const fixed = setCell(draft, 'mar', cols[0], '3'), review = reviewEntry(draft, fixed, 'mar', 0); assert.equal(review.corrections[0].before, '5'); assert.equal(withRevision(fixed, review.corrections, { reason: 'चूक', actor: 'u', at: 'x' }).revisions[0].changes[0].after, '3'); assert.equal(reviewEntry(draft, setCell(draft, 'mar', cols[0], '9'), 'mar', 0).errors.length, 1);
  const tested = setCell(draft, 'test', entryColumns('test', 1)[0], '12'); const nested = v => Array.isArray(v) ? v.some(Array.isArray) || v.some(nested) : v && typeof v === 'object' ? Object.values(v).some(nested) : false; assert.equal(nested(JSON.parse(JSON.stringify(tested))), false); assert.equal(tested.tests[1].p[0], '12');
});
