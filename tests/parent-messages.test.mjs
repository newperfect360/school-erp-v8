import test from 'node:test';
import assert from 'node:assert/strict';
import handler, { parentOf } from '../api/parent-messages.js';
import { createHash } from 'node:crypto';
import { absenceMessage, parentContacts } from '../school-erp-pro/src/services/absenceCommunication.js';
const hash = (v, n) => createHash('sha256').update(String(v)).digest('hex').slice(0, n);

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()), token = 'h.' + Buffer.from('{"user_id":"u1"}').toString('base64url') + '.s';
Object.assign(process.env, { VITE_FIREBASE_PROJECT_ID: 'demo', WHATSAPP_ENABLED: 'true', WHATSAPP_TOKEN: 'server-secret', WHATSAPP_PHONE_NUMBER_ID: '123', WHATSAPP_SCHOOL_IDS: 'gbs-school' });
const enc = v => Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : v && typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } } : { stringValue: String(v) };
function world(t, { reject = false, failMedia = 0, failMessage = 0, failLogIncludes = '' } = {}) {
  const docs = { 'members/u1': { active: true, passwordSetupComplete: true, role: 'Class Teacher' }, 'settings/general': { data: { schoolName: 'नमुना' } }, 'students/s1': { class_id: '9:A', data: { name: 'Demo', student_name_mr: 'डेमो', className: '9', division: 'A', fatherMobile: '9876543210' } }, 'students/s2': { class_id: '9:A', data: { name: 'No Phone', className: '9', division: 'A', mobile: '12' } }, 'students/s3': { class_id: '9:A', data: { name: 'Third', className: '9', division: 'A', fatherMobile: '8765432109' } }, 'attendance/a1': { data: { studentId: 's1', date: today, status: 'Absent', submittedAt: 'x' } }, 'attendance/a2': { data: { studentId: 's1', date: today, status: 'Absent' } } }, sent = [];
  const json = (status, body) => new Response(JSON.stringify(body), { status });
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    url = String(url);
    if (url.startsWith('https://firestore')) {
      assert.equal(init.headers.Authorization, 'Bearer ' + token);
      if (url.endsWith(':commit')) { const [w] = JSON.parse(init.body).writes, key = w.update.name.split('/schools/gbs-school/')[1]; if (failLogIncludes && key.includes(failLogIncludes)) return json(500, {}); if (w.currentDocument.exists === false && docs[key]) return json(409, {}); docs[key] = { raw: w.update.fields }; return json(200, { writeResults: [{ updateTime: 't' }, {}] }); }
      const key = decodeURIComponent(url.split('/schools/gbs-school/')[1]), d = docs[key]; return d ? json(200, { fields: d.raw || enc(d).mapValue.fields, updateTime: 't' }) : json(404, {});
    }
    assert.equal(init.headers.Authorization, 'Bearer server-secret');
    if (url.endsWith('/media')) { if (failMedia-- > 0) throw Error('network down'); return json(200, { id: 'm1' }); }
    if (failMessage-- > 0) throw Error('network down');
    if (reject) return json(400, { error: { code: 132001 } });
    sent.push({ ...JSON.parse(init.body), __url: url }); return json(200, { messages: [{ id: 'w1' }] });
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
  process.env.WHATSAPP_SCHOOL_IDS = 'other'; assert.equal((await call({ action: 'status' })).body.ready, false);
  const queued = await call({ kind: 'Notice', date: today, text: 'सूचना आहे', items: [{ studentId: 's1' }] });
  assert.equal(queued.code, 200); assert.equal(queued.body.mode, 'queued'); assert.equal(queued.body.results[0].state, 'queued'); assert.equal(w.sent.length, 1); // queued, not sent, not lost
  process.env.WHATSAPP_SCHOOL_IDS = 'gbs-school';
  assert.equal((await call({ kind: 'Notice', date: today, text: 'सूचना आहे', items: [{ studentId: 's1' }] })).body.results[0].state, 'sent');
  assert.equal((await call({ kind: 'Notice', date: today, text: 'सूचना आहे', items: [{ studentId: 's1' }] })).body.results[0].state, 'already');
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

test('WhatsApp off: attendance queues as a Queued log and stays retryable on a later day', async t => {
  const w = world(t);
  process.env.WHATSAPP_ENABLED = 'false';
  const queued = await call({ kind: 'Absent', date: today, items: [{ studentId: 's1', attendanceId: 'a1' }] });
  assert.equal(queued.code, 200); assert.equal(queued.body.mode, 'queued');
  assert.equal(queued.body.results[0].state, 'queued'); assert.equal(w.sent.length, 0);
  const logKey = Object.keys(w.docs).find(k => k.startsWith('communication_logs/'));
  assert.equal(w.docs[logKey].raw.data.mapValue.fields.status.stringValue, 'Queued');
  // Queueing again while still off does not duplicate or claim sent.
  assert.equal((await call({ kind: 'Absent', date: today, items: [{ studentId: 's1', attendanceId: 'a1' }] })).body.results[0].state, 'queued');
  process.env.WHATSAPP_ENABLED = 'true';
  assert.equal((await call({ kind: 'Absent', date: today, items: [{ studentId: 's1', attendanceId: 'a1' }] })).body.results[0].state, 'sent');
  assert.equal(w.sent.length, 1);

  // A queued log from a past day (WhatsApp was off then) can still be sent;
  // a past day with no queued log is still refused (see earlier test).
  const w2 = world(t);
  w2.docs['attendance/aOld'] = { data: { studentId: 's1', date: '2020-01-01', status: 'Absent', submittedAt: 'x' } };
  w2.docs[`communication_logs/auto_2020-01-01_Absent_Absent_${hash('s1', 24)}`] = { class_id: '9:A', data: { status: 'Queued', attempts: 1, initiatedAt: '2020-01-01T00:00:00.000Z' } };
  const later = await call({ kind: 'Absent', date: '2020-01-01', items: [{ studentId: 's1', attendanceId: 'aOld' }] });
  assert.equal(later.code, 200); assert.equal(later.body.results[0].state, 'sent');
  assert.equal(w2.sent[0].template.components[0].parameters[3].text, '01/01/2020');
});

test('stable subjects dedupe across days: result/receipt log id has no date', async t => {
  const w = world(t), pdf = Buffer.from('%PDF-1.4 x').toString('base64');
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const result = { studentId: 's1', pdf, filename: 'r.pdf', exam: 'E', year: 'Y', marks: '1/2', result: 'P' };
  assert.equal((await call({ kind: 'Result', date: today, items: [result] })).body.results[0].state, 'sent');
  assert.equal((await call({ kind: 'Result', date: tomorrow, items: [result] })).body.results[0].state, 'already');
  assert.ok(Object.keys(w.docs).some(k => k.startsWith('communication_logs/auto_result_')));
  assert.ok(!Object.keys(w.docs).some(k => k.includes(`auto_${today}_result`)));
  w.docs['fees/f1'] = { class_id: '9:A', data: { studentId: 's1', receipt: '1' } };
  const receipt = { studentId: 's1', pdf, filename: 'r.pdf', text: 'वार्षिक शुल्क मिळाले. पावती 1', recordId: 'f1' };
  assert.equal((await call({ kind: 'Receipt', date: today, items: [receipt] })).body.results[0].state, 'sent');
  assert.equal((await call({ kind: 'Receipt', date: tomorrow, items: [receipt] })).body.results[0].state, 'already');
  assert.equal(w.sent.length, 2);
});

test('stuck Sending/Unconfirmed: fresh lease blocks honestly, expired lease retries', async t => {
  const notice = { kind: 'Notice', date: today, text: 'उद्या सुट्टी आहे', items: [{ studentId: 's1' }] };
  const id = `communication_logs/auto_${today}_Notice_${hash('उद्या सुट्टी आहे', 16)}_${hash('s1', 24)}`;
  const w = world(t);
  w.docs[id] = { class_id: '9:A', data: { status: 'Sending', stage: 'message', sendingSince: new Date().toISOString(), leaseExpiresAt: new Date(Date.now() + 600000).toISOString() } };
  assert.equal((await call(notice)).body.results[0].state, 'sending'); assert.equal(w.sent.length, 0);
  w.docs[id] = { class_id: '9:A', data: { status: 'Unconfirmed', stage: 'message', unconfirmedAt: new Date().toISOString(), retryAfter: new Date(Date.now() + 1800000).toISOString() } };
  assert.equal((await call(notice)).body.results[0].state, 'unconfirmed'); assert.equal(w.sent.length, 0); // never upgraded to already/sent
  w.docs[id] = { class_id: '9:A', data: { status: 'Sending', stage: 'upload', initiatedAt: new Date(Date.now() - 3600000).toISOString() } };
  assert.equal((await call(notice)).body.results[0].state, 'sent'); assert.equal(w.sent.length, 1);
});

test('upload-stage failure is Failed/retryable; message-stage silence is Unconfirmed', async t => {
  const pdf = Buffer.from('%PDF-1.4 x').toString('base64');
  const result = { studentId: 's1', pdf, filename: 'r.pdf', exam: 'E', year: 'Y', marks: '1/2', result: 'P' };
  const w = world(t, { failMedia: 1 });
  assert.equal((await call({ kind: 'Result', date: today, items: [result] })).body.results[0].state, 'failed');
  assert.equal((await call({ kind: 'Result', date: today, items: [result] })).body.results[0].state, 'sent');

  const w2 = world(t, { failMessage: 1 });
  const notice = { kind: 'Notice', date: today, text: 'उद्या सुट्टी आहे', items: [{ studentId: 's1' }] };
  assert.equal((await call(notice)).body.results[0].state, 'unconfirmed');
  assert.equal((await call(notice)).body.results[0].state, 'unconfirmed'); // lease blocks an immediate duplicate
  assert.equal(w2.sent.length, 0);
});

test('one item failing does not lose the rest of the batch', async t => {
  const w = world(t, { failLogIncludes: hash('s3', 24) });
  const out = await call({ kind: 'Notice', date: today, text: 'उद्या सुट्टी आहे', items: [{ studentId: 's3' }, { studentId: 's1' }, { studentId: 's2' }] });
  assert.equal(out.code, 200);
  assert.deepEqual(out.body.results.map(r => r.state), ['failed', 'sent', 'skipped']);
  assert.equal(w.sent.length, 1);
});

test('missing school name is a clear error, never a "-" message; client senderIndex is dropped', async t => {
  const w = world(t);
  w.docs['settings/general'] = { data: { schoolName: '' } };
  const out = await call({ kind: 'Notice', date: today, text: 'उद्या सुट्टी आहे', items: [{ studentId: 's1' }] });
  assert.equal(out.code, 400); assert.ok(out.body.error.includes('शाळेचे नाव')); assert.equal(w.sent.length, 0);

  // Class mapping decides the sender; a client senderIndex pointing at the
  // other number is ignored.
  w.docs['settings/general'] = { data: { schoolName: 'नमुना', whatsappSenders: [{ label: '९वी शिक्षक', phoneNumberId: '222', classes: ['9'] }] } };
  process.env.WHATSAPP_PHONE_NUMBER_IDS = '111,222';
  try {
    const sent = await call({ kind: 'Notice', date: today, text: 'उद्या सुट्टी आहे', senderIndex: 0, items: [{ studentId: 's1', senderIndex: 0 }] });
    assert.equal(sent.body.results[0].state, 'sent');
    assert.ok(w.sent[0].__url.includes('/222/messages'));
    assert.equal(w.sent[0].template.components[0].parameters[0].text, 'नमुना — ९वी शिक्षक');
  } finally { delete process.env.WHATSAPP_PHONE_NUMBER_IDS; }
});

test('manual absence contacts prefer the WhatsApp number; message starts with school name', () => {
  const contacts = parentContacts({ fatherName: 'F', fatherMobile: '9876543210', fatherWhatsapp: '8765432109', motherName: 'M', motherMobile: '7654321098', motherWhatsapp: 'bad' });
  assert.equal(contacts.find(c => c.id === 'father').mobile, '+918765432109');
  assert.equal(contacts.find(c => c.id === 'mother').mobile, '+917654321098'); // invalid WhatsApp field falls back
  const message = absenceMessage({ name: 'Asha', className: '8', division: 'A' }, '2026-09-17', { language: 'mr', schoolName: 'नमुना विद्यालय', templates: {} });
  assert.ok(message.startsWith('नमुना विद्यालय — '));
});
