import test from 'node:test';
import assert from 'node:assert/strict';
import { allNotices, composeNotice } from '../school-erp-pro/src/services/noticeBank.js';

test('every ready notice is complete Marathi text once its blanks are filled', () => {
  assert.ok(allNotices.length >= 35); assert.equal(new Set(allNotices.map(n => n.label)).size, allNotices.length);
  for (const n of allNotices) {
    assert.equal(n.text.includes('{तपशील}'), !!n.detail, n.label);
    const out = composeNotice([n.id], { date: '01/01/2027', time: 'सकाळी 10:00', details: { [n.id]: 'नमुना' } }, 'शाळा');
    assert.deepEqual(out.missing, [], n.label); assert.doesNotMatch(out.text, /[{}_[\]]/, n.label); assert.ok(out.text.length < 300, n.label);
  }
});
test('a notice with an empty date is never ready to send; several are numbered', () => {
  const [a, b] = allNotices.filter(n => n.text.includes('{दिनांक}') && !n.detail);
  assert.deepEqual(composeNotice([a.id], {}, 'शाळा').missing.includes('दिनांक'), true);
  assert.match(composeNotice([a.id, b.id], { date: '01/01/2027', time: '10' }, 'शाळा').text, /\n1\. .*\n2\. /);
});
