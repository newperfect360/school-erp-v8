import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/activity-photos.js';
import {
  ACTIVITY_FOLDER_PRESETS, academicYearForDate, activityCaption, activityNeedsRetry, activityStatusLabel, activityStatus, activityTemplateValues,
  createZipBytes, dataUriToBytes, findActivityFolder, folderMatchesYear, logRetryDecision, normalizeAcademicYear,
  mergeMessageResult, normalizeAudience, parentContactOf, selectActivityRecipients, selectRecipients,
  selectStaffRecipients, staffContactOf, statusCounts, validateActivityInput,
} from '../shared/activityPhotos.js';
import { createHash } from 'node:crypto';

const students = [
  { id: 's1', name: 'A', className: '9', division: 'A', fatherName: 'F1', fatherMobile: '9876543210' },
  { id: 's2', name: 'B', className: '9', division: 'A', fatherName: 'F1', fatherWhatsapp: '+91 98765 43210' }, // sibling, same number
  { id: 's3', name: 'C', className: '10', division: 'A', motherName: 'M3', motherMobile: '8765432109' },
  { id: 's4', name: 'D', className: '8', division: 'A', mobile: '12' }, // no valid number
  { id: 's5', name: 'E', className: '9', division: 'A', whatsapp: '7654321098' }, // WhatsApp field only
  { id: 's6', name: 'F', className: '9', division: 'A', fatherMobile: '6543210987', status: 'School Left' },
];

test('recipient selection: audience, dedupe by number, missing numbers, inactive excluded', () => {
  const class9 = selectRecipients(students, { wholeSchool: false, classes: ['9'] });
  assert.equal(class9.audienceStudents, 3);
  assert.equal(class9.recipientCount, 2);
  assert.equal(class9.sharedNumberStudents, 1);
  assert.deepEqual(class9.recipients[0].studentIds, ['s1', 's2']);
  assert.equal(class9.recipients[1].contactType, 'whatsapp');

  const whole = selectRecipients(students, { wholeSchool: true, classes: [] });
  assert.equal(whole.audienceStudents, 5);
  assert.equal(whole.recipientCount, 3);
  assert.equal(whole.withoutNumberCount, 1);
  assert.deepEqual(whole.withoutNumberIds, ['s4']);

  assert.deepEqual(normalizeAudience({ wholeSchool: false, classes: ['10', '9', '9', '7', 'x'] }), { wholeSchool: false, classes: ['9', '10'] });
  assert.equal(parentContactOf({ fatherMobile: 'bad', motherMobile: '9876543210', primaryNotificationContact: 'mother' }).id, 'mother');
  assert.equal(parentContactOf({ mobile: '123' }), null);
});

const staff = [
  { id: 'hm', kind: 'teacher', name: 'A Head', designation: 'Headmaster', staffType: 'Teaching', whatsapp: '9822000001' },
  { id: 't1', kind: 'teacher', name: 'B Teacher', designation: 'Teacher', staffType: 'Teaching', mobile: '9876543210' }, // also parent of s1/s2
  { id: 't2', kind: 'teacher', name: 'C Peon', designation: 'Peon', staffType: 'Non-teaching', whatsapp: '+91 98220 00002' },
  { id: 't3', kind: 'teacher', name: 'D Missing', designation: 'Teacher', staffType: 'Teaching', mobile: '', mobileMasked: '******0003' },
  { id: 't4', kind: 'teacher', name: 'E Gone', designation: 'Teacher', mobile: '9822000004', status: 'Archived' },
  { id: 'att1', kind: 'staff_attendance', name: 'F Register', mobile: '9822000005' },
];

test('staff always included: headmaster first, missing excluded, parent=staff deduped', () => {
  const selection = selectStaffRecipients(staff);
  assert.equal(selection.staffTotal, 4); // archived + attendance register excluded
  assert.equal(selection.recipientCount, 3);
  assert.equal(selection.recipients[0].staffId, 'hm');
  assert.deepEqual(selection.missing.map(s => s.name), ['D Missing']);
  assert.equal(staffContactOf({ whatsapp: 'bad', mobile: '9822000009' }).id, 'mobile');
  assert.equal(staffContactOf({ mobileMasked: '******0003' }), null);

  // Class audience: staff still all included, shared parent/staff number once.
  const class9 = selectActivityRecipients(students, staff, { wholeSchool: false, classes: ['9'] });
  assert.equal(class9.parentCount, 2);
  assert.equal(class9.staffCount, 3);
  assert.equal(class9.recipientCount, 4); // 2 parents + headmaster + peon
  assert.equal(class9.sharedParentStaff, 1);
  assert.equal(class9.staffMissingCount, 1);
  const shared = class9.recipients.find(r => r.mobile === '+919876543210');
  assert.deepEqual(shared.recipientTypes, ['parent', 'staff']);
  assert.equal(shared.staffName, 'B Teacher');

  const whole = selectActivityRecipients(students, staff, { wholeSchool: true });
  assert.equal(whole.parentCount, 3);
  assert.equal(whole.staffCount, 3);
  assert.equal(whole.recipientCount, 5);
});

test('caption starts with the school name; template values and validation', () => {
  const caption = activityCaption({ schoolName: 'नमुना विद्यालय', title: 'विज्ञान प्रदर्शन', date: '2026-12-30', description: 'विद्यार्थ्यांनी प्रयोग सादर केले', photoIndex: 2, photoCount: 3 });
  assert.ok(caption.startsWith('नमुना विद्यालय — विज्ञान प्रदर्शन (30/12/2026)'));
  assert.ok(caption.includes('(छायाचित्र 2/3)'));
  const values = activityTemplateValues({ schoolName: 'नमुना विद्यालय', senderLabel: 'पवार सर — ९वी', title: 'विज्ञान प्रदर्शन', date: '2026-12-30' });
  assert.equal(values.school, 'नमुना विद्यालय — पवार सर — ९वी');
  assert.equal(values.details, 'विज्ञान प्रदर्शन (30/12/2026)');

  assert.equal(validateActivityInput({ title: 'x', date: '2026-12-30', wholeSchool: true, photoCount: 1 }), '');
  assert.ok(validateActivityInput({ title: '', date: '2026-12-30', wholeSchool: true, photoCount: 1 }));
  assert.ok(validateActivityInput({ title: 'x', date: '2026-12-30', wholeSchool: false, classes: [], photoCount: 1 }));
  assert.ok(validateActivityInput({ title: 'x', date: '2026-12-30', wholeSchool: true, photoCount: 11 }));
});

test('status counts and one-word activity status', () => {
  const counts = statusCounts([{ state: 'sent' }, { status: 'Queued' }, { status: 'Failed' }, { state: 'already' }]);
  assert.deepEqual(counts, { sent: 1, queued: 1, failed: 1, already: 1, skipped: 0, unconfirmed: 0, sending: 0, total: 4 });
  assert.equal(activityStatus({ queued: 4, total: 4 }), 'queued');
  assert.equal(activityStatus({ sent: 3, already: 1, total: 4 }), 'sent');
  assert.equal(activityStatus({ sent: 2, failed: 2, total: 4 }), 'partial');
  assert.equal(activityStatus({ failed: 2, total: 2 }), 'failed');
  assert.equal(activityStatus({}), 'draft');
});

// ---- endpoint, with Firestore + WhatsApp mocked like parent-messages.test ----
const token = 'h.' + Buffer.from('{"user_id":"u1"}').toString('base64url') + '.s';
Object.assign(process.env, {
  VITE_FIREBASE_PROJECT_ID: 'demo', WHATSAPP_ENABLED: 'true', WHATSAPP_TOKEN: 'server-secret',
  WHATSAPP_PHONE_NUMBER_IDS: '111,222', WHATSAPP_SCHOOL_IDS: 'gbs-school', WHATSAPP_ACTIVITY_TEMPLATE: 'perfectedu_activity',
});
const jpeg = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 7)]).toString('base64');
const enc = v => Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
  : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? { integerValue: String(v) }
  : v && typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } }
  : { stringValue: String(v) };

function world(t, { role = 'Admin', restrictFirstSender = false, failMedia = 0, failMessage = 0, failLogIncludes = '' } = {}) {
  const docs = {
    'members/u1': { active: true, passwordSetupComplete: true, role },
    'settings/general': { data: { schoolName: 'नमुना विद्यालय', whatsappSenders: [{ label: 'पवार सर — ९वी', phoneNumberId: '111', classes: ['9'] }] } },
    'settings/act1': { class_id: '', data: { kind: 'activity', title: 'विज्ञान प्रदर्शन', date: '2026-12-30', description: 'प्रयोग सादर केले', wholeSchool: false, classes: ['9'], photoIds: ['ph1', 'ph2'], photoCount: 2 } },
    'settings/ph1': { class_id: '', data: { kind: 'activity_photo', activityId: 'act1', src: jpeg, name: 'a.jpg', order: 0 } },
    'settings/ph2': { class_id: '', data: { kind: 'activity_photo', activityId: 'act1', src: jpeg, name: 'b.jpg', order: 1 } },
    'students/s1': { class_id: '9:A', data: students[0] },
    'students/s2': { class_id: '9:A', data: students[1] },
    'students/s3': { class_id: '10:A', data: students[2] },
    'students/s5': { class_id: '9:A', data: students[4] },
    ...Object.fromEntries(staff.map(s => [`teachers/${s.id}`, { class_id: '', data: s }])),
  };
  const sent = [], media = [], logs = [];
  const json = (status, body) => new Response(JSON.stringify(body), { status });
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    url = String(url);
    if (url.startsWith('https://firestore')) {
      assert.equal(init.headers.Authorization, 'Bearer ' + token);
      if (url.endsWith(':commit')) {
        const [w] = JSON.parse(init.body).writes, key = w.update.name.split('/schools/gbs-school/')[1];
        if (failLogIncludes && key.includes(failLogIncludes)) return json(500, {});
        if (w.currentDocument.exists === false && docs[key]) return json(409, {});
        docs[key] = { raw: w.update.fields };
        if (key.startsWith('communication_logs/')) logs.push(w.update.fields.data.mapValue.fields);
        return json(200, { writeResults: [{ updateTime: 't' }, {}] });
      }
      const path = decodeURIComponent(url.split('/schools/gbs-school/')[1]);
      if (path.startsWith('teachers?')) { // listDocuments, as store.list calls it
        const documents = Object.entries(docs).filter(([key]) => key.startsWith('teachers/'))
          .map(([key, d]) => ({ name: `projects/demo/databases/(default)/documents/schools/gbs-school/${key}`, fields: d.raw || enc(d).mapValue.fields, updateTime: 't' }));
        return json(200, { documents });
      }
      const d = docs[path];
      return d ? json(200, { fields: d.raw || enc(d).mapValue.fields, updateTime: 't' }) : json(404, {});
    }
    assert.equal(init.headers.Authorization, 'Bearer server-secret');
    if (url.endsWith('/media')) { if (failMedia-- > 0) throw Error('network down'); media.push(url); return json(200, { id: 'media-' + media.length }); }
    if (failMessage-- > 0) throw Error('network down');
    if (restrictFirstSender && url.includes('/111/')) return json(400, { error: { code: 131031 } });
    sent.push({ url, body: JSON.parse(init.body) });
    return json(200, { messages: [{ id: 'w' + sent.length }] });
  });
  return { docs, sent, media, logs };
}
const call = async (body, headers = { authorization: 'Bearer ' + token }) => {
  const out = { setHeader() {}, status(c) { out.code = c; return out; }, json(b) { out.body = b; return out; } };
  await handler({ method: 'POST', headers, body: { schoolId: 'gbs-school', ...body } }, out);
  return out;
};

test('photos go once per parent number as image-header template, school name first', async t => {
  const w = world(t);
  const first = await call({ activityId: 'act1', studentIds: ['s1', 's2', 's5'] });
  assert.equal(first.code, 200);
  assert.equal(first.body.mode, 'sent');
  assert.equal(first.body.recipients, 2); // siblings s1+s2 deduped
  assert.deepEqual(first.body.counts, { sent: 4, queued: 0, failed: 0, already: 0, skipped: 0, unconfirmed: 0, sending: 0, total: 4 });
  assert.equal(w.sent.length, 4);
  assert.equal(w.media.length, 2); // one upload per photo, reused across parents
  const message = w.sent[0].body;
  assert.equal(message.template.name, 'perfectedu_activity');
  assert.equal(message.template.components[0].parameters[0].type, 'image');
  assert.ok(message.template.components[0].parameters[0].image.id.startsWith('media-'));
  assert.equal(message.template.components[1].parameters[0].text, 'नमुना विद्यालय — पवार सर — ९वी');
  assert.ok(message.template.components[1].parameters[1].text.startsWith('विज्ञान प्रदर्शन (30/12/2026)'));

  const again = await call({ activityId: 'act1', studentIds: ['s1', 's5'] });
  assert.equal(again.body.counts.already, 4);
  assert.equal(w.sent.length, 4); // retry never resends accepted photos
});

test('staff get photos whatever the class audience; parent=staff number sent once', async t => {
  const w = world(t);
  // Activity audience is class 9 only. Client sends parent batch, then a
  // staff slice offset — staff records/numbers come from the server list,
  // and a forged client staff list in the body is ignored.
  const parents = await call({ activityId: 'act1', studentIds: ['s1', 's5'], staff: [{ name: 'Forged', mobile: '9000000000' }] });
  assert.equal(parents.body.parentRecipients, 2);
  assert.equal(parents.body.staffTotalRecipients, 3);
  assert.equal(parents.body.staffMissingCount, 1);
  assert.deepEqual(parents.body.staffMissingNames, ['D Missing']);
  assert.equal(w.sent.length, 4);

  const staffCall = await call({ activityId: 'act1', studentIds: [], staffOffset: 0 });
  assert.equal(staffCall.code, 200);
  assert.equal(staffCall.body.staffRecipients, 3); // headmaster, teacher-parent, peon
  // Headmaster + peon are new (2 photos each); B Teacher already got them as
  // a parent on the same number, so those two are 'already', not resent.
  assert.deepEqual(staffCall.body.counts, { sent: 4, queued: 0, failed: 0, already: 2, skipped: 0, unconfirmed: 0, sending: 0, total: 6 });
  assert.equal(w.sent.length, 8);
  assert.ok(!w.sent.some(m => m.body.to === '919000000000')); // forged number never used
  assert.ok(staffCall.body.results.every(r => r.recipientType === 'staff'));
  const staffLog = w.logs.find(l => l.recipientType?.stringValue === 'staff');
  assert.ok(staffLog.staffName.stringValue);
  assert.equal(staffLog.studentId.stringValue, '');
  const sharedLog = w.logs.find(l => l.recipientTypes?.arrayValue?.values?.length === 2);
  assert.ok(sharedLog); // parent log marked parent+staff
  assert.ok(w.sent.every(m => m.body.template.components[1].parameters[0].text.startsWith('नमुना विद्यालय')));

  const retry = await call({ activityId: 'act1', studentIds: [], staffOffset: 0 });
  assert.equal(retry.body.counts.already, 6);
  assert.equal(w.sent.length, 8);
  assert.equal((await call({ activityId: 'act1', studentIds: [], staffOffset: -1 })).code, 400);
});

test('not configured: queued with reason, never sent; retry after setup sends', async t => {
  const w = world(t);
  delete process.env.WHATSAPP_ACTIVITY_TEMPLATE;
  const status = await call({ action: 'status' });
  assert.deepEqual([status.body.ready, status.body.activityReady], [true, false]);
  const queued = await call({ activityId: 'act1', studentIds: ['s1', 's5'] });
  assert.equal(queued.body.mode, 'queued');
  assert.equal(queued.body.counts.queued, 4);
  assert.ok(queued.body.queueReason.includes('template'));
  assert.equal(w.sent.length, 0);
  assert.equal(w.logs.at(-1).status.stringValue, 'Queued');
  const staffQueued = await call({ activityId: 'act1', studentIds: [], staffOffset: 0 });
  assert.equal(staffQueued.body.counts.queued, 6); // staff queued too, shared number once in logs
  assert.equal(w.sent.length, 0);

  process.env.WHATSAPP_ACTIVITY_TEMPLATE = 'perfectedu_activity';
  const retried = await call({ activityId: 'act1', studentIds: ['s1', 's5'] });
  assert.equal(retried.body.counts.sent, 4);
  const staffRetried = await call({ activityId: 'act1', studentIds: [], staffOffset: 0 });
  assert.equal(staffRetried.body.counts.sent, 4);
  assert.equal(staffRetried.body.counts.already, 2);
  assert.equal(w.sent.length, 8);

  process.env.WHATSAPP_ENABLED = 'false';
  const off = await call({ action: 'status' });
  assert.equal(off.body.activityReady, false);
  process.env.WHATSAPP_ENABLED = 'true';
});

test('audience is enforced on the server; auth and role checks match parent messages', async t => {
  const w = world(t);
  const outside = await call({ activityId: 'act1', studentIds: ['s3'] }); // class 10, activity is class 9
  assert.equal(outside.body.recipients, 0);
  assert.equal(w.sent.length, 0);
  assert.equal((await call({ activityId: 'missing', studentIds: ['s1'] })).code, 404);
  assert.equal((await call({ activityId: 'act1', studentIds: ['s1'] }, {})).code, 401);
  assert.equal((await call({ activityId: 'act1', studentIds: [] })).code, 400);
});

test('read-only accounts cannot queue or send', async t => {
  world(t, { role: 'Read Only' });
  assert.equal((await call({ activityId: 'act1', studentIds: ['s1'] })).code, 403);
  assert.equal((await call({ action: 'status' })).code, 200);
});

test('restricted sender falls back to the next number for activity photos', async t => {
  const w = world(t, { restrictFirstSender: true });
  const result = await call({ activityId: 'act1', studentIds: ['s1'] });
  assert.equal(result.body.counts.sent, 2);
  assert.ok(w.sent.every(m => m.url.includes('/222/messages')));
  assert.ok(w.media.some(url => url.includes('/222/media'))); // media re-uploaded for fallback sender
});

test('skipped is not sent; retry stays visible for missing/skipped/unconfirmed', () => {
  assert.equal(activityStatus({ sent: 2, skipped: 2, total: 4 }), 'partial');
  assert.equal(activityStatus({ skipped: 2, total: 2 }), 'partial');
  assert.equal(activityStatus({ queued: 2, skipped: 2, total: 4 }), 'partial');
  assert.equal(activityStatus({ sent: 2, already: 2, total: 4 }), 'sent');
  assert.equal(activityNeedsRetry({ sent: 4, total: 4 }, 'sent', 0), false);
  assert.equal(activityNeedsRetry({ sent: 4, total: 4 }, 'sent', 1), true); // staff/parent missing a number
  assert.equal(activityNeedsRetry({ sent: 3, skipped: 1, total: 4 }, 'partial', 0), true);
  assert.equal(activityNeedsRetry({ unconfirmed: 1, total: 1 }, 'partial', 0), true);
  assert.equal(activityNeedsRetry({ sending: 1, total: 1 }, 'sending', 0), true);
  // 'already' must not upgrade an unconfirmed message to sent.
  const byMessage = new Map();
  mergeMessageResult(byMessage, 'k', { state: 'unconfirmed' });
  mergeMessageResult(byMessage, 'k', { state: 'already' });
  assert.equal(byMessage.get('k').state, 'unconfirmed');
  mergeMessageResult(byMessage, 'k', { state: 'sent' });
  assert.equal(byMessage.get('k').state, 'sent');
  // Missing school name is visibly missing, never invented.
  assert.ok(activityCaption({ title: 'कार्यक्रम', date: '2026-12-30' }).startsWith('कार्यक्रम'));
  assert.equal(activityTemplateValues({ title: 'कार्यक्रम', date: '2026-12-30' }).school, '');
  // Lease decisions.
  const now = Date.now();
  assert.equal(logRetryDecision({ status: 'Sending', leaseExpiresAt: new Date(now + 60000).toISOString() }, now).state, 'sending');
  assert.equal(logRetryDecision({ status: 'Sending', initiatedAt: new Date(now - 3600000).toISOString() }, now).blocked, false);
  assert.equal(logRetryDecision({ status: 'Unconfirmed', retryAfter: new Date(now + 60000).toISOString() }, now).state, 'unconfirmed');
  assert.equal(logRetryDecision({ status: 'Accepted' }, now).state, 'already');
});

test('stuck Sending/Unconfirmed activity logs: fresh lease honest, expired retries', async t => {
  const w = world(t);
  const key = createHash('sha256').update('+919876543210').digest('hex').slice(0, 24);
  w.docs[`communication_logs/activity_act1_ph1_${key}`] = { class_id: '9:A', data: { status: 'Unconfirmed', stage: 'message', retryAfter: new Date(Date.now() + 1800000).toISOString() } };
  const out = await call({ activityId: 'act1', studentIds: ['s1'] });
  assert.equal(out.body.counts.unconfirmed, 1); // not 'already', not sent
  assert.equal(out.body.counts.sent, 1);
  assert.equal(activityStatus(out.body.counts), 'partial');
  w.docs[`communication_logs/activity_act1_ph1_${key}`] = { class_id: '9:A', data: { status: 'Sending', stage: 'upload', initiatedAt: new Date(Date.now() - 3600000).toISOString() } };
  const retried = await call({ activityId: 'act1', studentIds: ['s1'] });
  assert.equal(retried.body.counts.sent, 1);
  assert.equal(retried.body.counts.already, 1);
});

test('activity upload failure is Failed; message silence is Unconfirmed; one photo failing keeps the other', async t => {
  const w = world(t, { failMedia: 10 });
  const uploadFail = await call({ activityId: 'act1', studentIds: ['s1'] });
  assert.equal(uploadFail.body.counts.failed, 2);
  assert.equal(uploadFail.body.counts.unconfirmed, 0);
  assert.equal(w.sent.length, 0);

  world(t, { failMessage: 10 });
  const messageFail = await call({ activityId: 'act1', studentIds: ['s1'] });
  assert.equal(messageFail.body.counts.unconfirmed, 2);
  const again = await call({ activityId: 'act1', studentIds: ['s1'] });
  assert.equal(again.body.counts.unconfirmed, 2); // lease blocks duplicates, never 'already'

  const w3 = world(t, { failLogIncludes: 'activity_act1_ph1_' });
  const isolated = await call({ activityId: 'act1', studentIds: ['s1'] });
  assert.equal(isolated.code, 200);
  assert.equal(isolated.body.counts.failed, 1);
  assert.equal(isolated.body.counts.sent, 1);
  assert.equal(w3.sent.length, 1);
});

test('missing school name stops activity photos with a clear error', async t => {
  const w = world(t);
  w.docs['settings/general'] = { data: { schoolName: '' } };
  const out = await call({ activityId: 'act1', studentIds: ['s1'] });
  assert.equal(out.code, 400);
  assert.ok(out.body.error.includes('शाळेचे नाव'));
  assert.equal(w.sent.length, 0);
});

import { chunkPhotoIds, cleanFolderName } from '../shared/activityPhotos.js';
test('storage folders: presets, name cleaning, send chunking, store validation', () => {
  assert.ok(ACTIVITY_FOLDER_PRESETS.includes('पालक सभा') && ACTIVITY_FOLDER_PRESETS.length >= 15);
  assert.equal(cleanFolderName('  पालक   सभा '), 'पालक सभा');
  assert.deepEqual(chunkPhotoIds(['a','b','a','c'], 2), [['a','b'],['c']]);
  assert.equal(chunkPhotoIds(Array.from({length:25},(_,i)=>'p'+i)).length, 3);
  // Store-only needs no audience; send still does.
  assert.equal(validateActivityInput({ title: 'पालक सभा', date: '2026-12-30', photoCount: 3, mode: 'store' }), '');
  assert.match(validateActivityInput({ title: 'पालक सभा', date: '2026-12-30', photoCount: 3, mode: 'send' }), /इयत्ता/);
  assert.equal(activityStatusLabel('stored', 'mr'), 'फक्त साठवले — पाठवले नाही');
  assert.equal(activityNeedsRetry({ queued: 5 }, 'stored', 3), false);
});

test('preset folders, academic year tagging and year separation', () => {
  for (const name of ['महात्मा फुले जयंती', 'डॉ. बाबासाहेब आंबेडकर जयंती', 'छत्रपती शिवाजी महाराज जयंती', 'सावित्रीबाई फुले जयंती', 'गांधी जयंती', 'शिक्षक दिन', 'बाल दिन', '१५ ऑगस्ट', '२६ जानेवारी', 'पालक सभा', 'वृक्षारोपण', 'वार्षिक स्नेहसंमेलन', 'क्रीडा दिन', 'विज्ञान प्रदर्शन', 'इतर शैक्षणिक कार्यक्रम'])
    assert.ok(ACTIVITY_FOLDER_PRESETS.includes(name), name);
  assert.equal(normalizeAcademicYear('2026-27'), '2026-27');
  assert.equal(normalizeAcademicYear('2026-2027'), '2026-27');
  assert.equal(normalizeAcademicYear('2026-28'), '');
  assert.equal(normalizeAcademicYear(''), '');
  assert.equal(academicYearForDate(new Date(2026, 11, 30)), '2026-27');
  assert.equal(academicYearForDate(new Date(2027, 0, 26)), '2026-27');
  assert.equal(academicYearForDate(new Date(2027, 5, 15)), '2027-28');
  const folders = [
    { id: 'a', name: 'पालक सभा', academicYear: '2026-27' },
    { id: 'b', name: 'पालक सभा', academicYear: '2027-28' },
    { id: 'legacy', name: 'वृक्षारोपण' },
  ];
  assert.equal(findActivityFolder(folders, 'पालक सभा', '2027-28').id, 'b');
  assert.equal(findActivityFolder(folders, 'पालक सभा', '2028-29'), null);
  assert.equal(findActivityFolder(folders, 'वृक्षारोपण', '2026-27'), null); // legacy not silently reused for a year
  assert.equal(folderMatchesYear(folders[0], '2026-27'), true);
  assert.equal(folderMatchesYear(folders[1], '2026-27'), false);
  assert.equal(folderMatchesYear(folders[2], '2026-27'), true); // legacy stays visible
  assert.equal(folderMatchesYear(folders[1], 'all'), true);
});

test('ZIP backup bytes: stored entries, UTF-8 names, duplicate names', () => {
  const jpg = dataUriToBytes('data:image/jpeg;base64,/9j/4AAQ');
  assert.ok(jpg.length > 0);
  assert.equal(dataUriToBytes('not-a-data-uri'), null);
  const zip = createZipBytes([
    { name: '2026-27/पालक सभा/2026-12-30-001.jpg', data: jpg },
    { name: '2026-27/पालक सभा/2026-12-30-001.jpg', data: jpg },
    { name: 'empty.jpg', data: new Uint8Array(0) },
  ]);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  assert.equal(view.getUint32(0, true), 0x04034b50); // local file header
  assert.equal(view.getUint16(zip.length - 22 + 10, true), 2); // 2 entries in EOCD
  const text = new TextDecoder().decode(zip);
  assert.ok(text.includes('2026-27/पालक सभा/2026-12-30-001.jpg'));
  assert.ok(text.includes('2026-12-30-001 (2).jpg'));
});
