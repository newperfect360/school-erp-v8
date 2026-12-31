import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLASS_CONFIGS, calcStudent } from '../school-erp-pro/src/services/evaluationRegister.js';
import { renderMarksheetHtml } from '../school-erp-pro/src/services/marksheetHtml.js';

const SCHOOL_SUBJECTS = ['इंग्रजी','हिंदी','इतिहास','समाजशास्त्र','राज्यशास्त्र','भूगोल'];
test('class 11 and 12 have exactly the school subjects (owner list 2026-12-31)', () => {
  for (const level of [11, 12]) {
    assert.deepEqual(CLASS_CONFIGS[level].papers.map(p => p.name), SCHOOL_SUBJECTS, `class ${level}`);
    const graded = CLASS_CONFIGS[level].graded.map(g => g.name);
    assert.ok(graded.includes('पर्यावरण'), `class ${level} पर्यावरण`);
    assert.ok(graded.includes('शारीरिक शिक्षण'), `class ${level} शारीरिक शिक्षण`);
    assert.ok(!CLASS_CONFIGS[level].papers.some(p => /मराठी|मानसशास्त्र|अर्थशास्त्र|शिक्षणशास्त्र/.test(p.name)));
  }
});
test('class 11 total counts all six subjects at 75 each', () => {
  const marks = Object.fromEntries(CLASS_CONFIGS[11].papers.map(p => [p.id, [{p:[5,5,5,5,5,0],w:50},{p:[5,5,5,5,5,0],w:50}]]));
  const r = calcStudent({ marks }, 'year', undefined, CLASS_CONFIGS[11]);
  assert.equal(r.subjects.length, 6);
  assert.equal(r.total, 450);
  assert.equal(r.percent, 100);
});
test('class 12 total counts all six subjects at 100 each', () => {
  const marks = Object.fromEntries(CLASS_CONFIGS[12].papers.map(p => [p.id, [
    {p:p.sem[0].map(([,m])=>m),w:p.written},{p:p.sem[0].map(([,m])=>m),w:p.written}]]));
  const r = calcStudent({ marks }, 'year', undefined, CLASS_CONFIGS[12]);
  assert.equal(r.subjects.length, 6);
  assert.equal(r.total, 600);
});
test('marksheet without rows shows Arts subjects for class 11/12 only', () => {
  const html = renderMarksheetHtml({ className:'11', division:'A', name:'Test' }, { schoolName:'शाळा' }, []);
  for (const s of [...SCHOOL_SUBJECTS,'पर्यावरण','शारीरिक शिक्षण']) assert.ok(html.includes(s.toUpperCase()), s);
  assert.ok(!html.includes('गणित'));
});
test('official identity: address district and school name spelling', () => {
  const identity = JSON.parse(readFileSync(new URL('../assets/school-identity.json', import.meta.url), 'utf8'));
  assert.equal(identity.addressMr, 'नायगाव (भिकापूर), ता. जि. छत्रपती संभाजीनगर');
  assert.ok(identity.schoolNameMr.includes('गुरूबक्षसिंग'));
  assert.ok(identity.institutionNameMr.includes('औरंगाबाद')); // trust registered name retained
});
test('page boundary reloads on stale chunk and retry', () => {
  const src = readFileSync(new URL('../school-erp-pro/src/components/Feedback.jsx', import.meta.url), 'utf8');
  assert.match(src, /isStaleChunkError/);
  assert.match(src, /window\.location\.reload\(\)/);
  const storage = readFileSync(new URL('../school-erp-pro/src/storage.js', import.meta.url), 'utf8');
  assert.match(storage, /typeof row === "object"/);
});
