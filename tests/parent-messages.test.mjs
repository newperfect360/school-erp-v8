import test from 'node:test';
import assert from 'node:assert/strict';
import handler, { parentOf } from '../api/parent-messages.js';

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()), token = 'h.' + Buffer.from('{"user_id":"u1"}').toString('base64url') + '.s';
Object.assign(process.env, { VITE_FIREBASE_PROJECT_ID: 'demo', WHATSAPP_ENABLED: 'true', WHATSAPP_TOKEN: 'server-secret', WHATSAPP_PHONE_NUMBER_ID: '123', WHATSAPP_SCHOOL_IDS: 'gbs-school' });
const enc = v => typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } } : { stringValue: v };
function world(t, { reject = false } = {}) {
  const docs = { 'members/u1': { active: true, passwordSetupComplete: true, role: 'Class Teacher' }, 'settings/general': { data: { schoolName: 'नमुना' } }, 'students/s1': { class_id: '9:A', data: { name: 'Demo', student_name_mr: 'डेमो', className: '9', division: 'A', fatherMobile: '9876543210' } }, 'students/s2': { class_id: '9:A', data: { name: 'No Phone', className: '9', division: 'A', mobile: '12' } }, 'attendance/a1': { data: { studentId: 's1', date: today, status: 'Absent', submittedAt: 'x' } }, 'attendance/a2': { data: { studentId: 's1', date: today, status: 'Absent' } } }, sent = [];
  const json = (status, body) => new Response(JSON.stringify(body), { status });
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    url = String(url);
    if (url.startsWith('https://firestore')) {
      assert.equal(init.headers.Authorization, 'Bearer ' + token);
      if (url.endsWith(':commit')) { const [w] = JSON.parse(init.body).writes, key = w.update.name.split('/schools/gbs-school/')[1]; if (w.currentDocument.exists === false && docs[key]) return json(409, {}); docs[key] = { raw: w.update.fields }; return json(200, { writeResults: [{ updateTime: 't' }, {}] }); }
      const key = decodeURIComponent(url.split('/schools/gbs-school/')[1]), d = docs[key]; return d ? json(200, { fields: d.raw || enc(d).mapValue.fields, updateTime: 't' }) : json(404, {});
    }
    assert.equal(init.headers.Authorization, 'Bearer server-secret');
    if (url.endsWith('/media')) return json(200, { id: 'm1' });
    if (reject) return json(400, { error: { code: 132001 } });
    sent.push(JSON.parse(init.body)); return json(200, { messages: [{ id: 'w1' }] });
  });
  return { docs, sent };
}
const call = async (body, headers = { authorization: 'Bearer ' + token }) => { const out = { setHeader() {}, status(c) { out.code = c; return out; }, json(b) { out.body = b; return out; } }; await handler({ method: 'POST', headers, body: { schoolId: 'gbs-school', ...body } }, out); return out; };

test('absence message goes once, only from the final-submitted register', async t => {
  const w = world(t), send = id => call({ kind: 'Absent', date: today, items: [{ studentId: 's1', attendanceId: id, key: 'k' }] });
  assert.equal((await send('a2')).body.results[0].state, 'skipped'); assert.equal(w.sent.length, 0);
  assert.equal((await send('a1')).body.results[0].state, 'sent'); assert.equal((await send('a1')).body.results[0].state, 'already'); assert.equal(w.sent.length, 1);
  assert.equal(w.sent[0].to, '919876543210'); assert.equal(w.sent[0].template.name, 'perfectedu_absent'); assert.deepEqual(w.sent[0].template.components[0].parameters.map(p => p.text).slice(0, 3), ['नमुना', 'डेमो', '9/A']);
});
test('a rejected message is recorded as failed and can be tried again', async t => {
  world(t, { reject: true }); const send = () => call({ kind: 'Notice', date: today, text: 'उद्या सुट्टी आहे', items: [{ studentId: 's1' }] });
  assert.equal((await send()).body.results[0].state, 'failed'); assert.equal((await send()).body.results[0].state, 'failed');
});
test('result PDF is attached; bad input, missing numbers and other schools are refused', async t => {
  const w = world(t), pdf = Buffer.from('%PDF-1.4 x').toString('base64'), item = { studentId: 's1', pdf, filename: 'r.pdf', exam: 'E', year: 'Y', marks: '1/2', result: 'P' };
  assert.equal((await call({ kind: 'Result', date: today, items: [item] })).body.results[0].state, 'sent'); assert.deepEqual(w.sent[0].template.components[0].parameters[0].document, { id: 'm1', filename: 'r.pdf' });
  assert.equal((await call({ kind: 'Result', date: today, items: [{ ...item, pdf: 'AAAA' }] })).body.results[0].state, 'skipped');
  assert.equal((await call({ kind: 'Notice', date: today, text: 'सूचना आहे', items: [{ studentId: 's2' }] })).body.results[0].state, 'skipped');
  assert.equal((await call({ kind: 'Absent', date: '2020-01-01', items: [{ studentId: 's1' }] })).code, 400);
  assert.equal((await call({ action: 'status' }, {})).code, 401);
  process.env.WHATSAPP_SCHOOL_IDS = 'other'; assert.equal((await call({ action: 'status' })).body.ready, false); assert.equal((await call({ kind: 'Notice', date: today, text: 'सूचना आहे', items: [{ studentId: 's1' }] })).code, 503); process.env.WHATSAPP_SCHOOL_IDS = 'gbs-school';
  assert.equal(parentOf({ fatherMobile: 'x', motherMobile: '+91 98765 43210' }).id, 'mother');
});

test('receipts and certificates go only when the saved record belongs to the student', async t => {
  const w = world(t), pdf = Buffer.from('%PDF-1.4 x').toString('base64'), item = { studentId: 's1', pdf, filename: 'r.pdf', text: 'वार्षिक शुल्क मिळाले. पावती 1' };
  Object.assign(w.docs, { 'fees/f1': { class_id: '9:A', data: { studentId: 's1', receipt: '1' } }, 'fees/f2': { class_id: '9:A', data: { studentId: 's2', receipt: '2' } }, 'fees/f3': { class_id: '9:A', data: { studentId: 's1', voidedAt: 'x' } }, 'certificates/c1': { class_id: '9:A', data: { studentId: 's1', draft: true } }, 'certificates/c2': { class_id: '9:A', data: { studentId: 's1', draft: false } } });
  const send = async (kind, recordId) => (await call({ kind, date: today, items: [{ ...item, recordId }] })).body.results[0].state;
  assert.equal(await send('Receipt', 'f2'), 'skipped'); assert.equal(await send('Receipt', 'f3'), 'skipped'); assert.equal(await send('Receipt'), 'skipped'); assert.equal(await send('Document', 'c1'), 'skipped'); assert.equal(w.sent.length, 0);
  assert.equal(await send('Receipt', 'f1'), 'sent'); assert.equal(await send('Receipt', 'f1'), 'already'); assert.equal(await send('Document', 'c2'), 'sent');
  assert.equal(w.sent[0].template.name, 'perfectedu_document'); assert.equal(w.sent[0].template.components[1].parameters[2].text, item.text);
  assert.equal((await call({ kind: 'Dues', date: today, items: [{ studentId: 's1', text: 'शुल्क बाकी ₹ 700' }] })).body.results[0].state, 'sent'); assert.equal(w.sent[2].template.name, 'perfectedu_notice');
  assert.equal((await call({ kind: 'Homework', date: today, items: [{ studentId: 's1' }] })).body.results[0].state, 'skipped');
});
