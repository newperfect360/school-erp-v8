import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/activity-photos.js';
import {
  activityCaption, activityStatus, activityTemplateValues, normalizeAudience,
  parentContactOf, selectRecipients, statusCounts, validateActivityInput,
} from '../shared/activityPhotos.js';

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

function world(t, { role = 'Admin', restrictFirstSender = false } = {}) {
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
  };
  const sent = [], media = [], logs = [];
  const json = (status, body) => new Response(JSON.stringify(body), { status });
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    url = String(url);
    if (url.startsWith('https://firestore')) {
      assert.equal(init.headers.Authorization, 'Bearer ' + token);
      if (url.endsWith(':commit')) {
        const [w] = JSON.parse(init.body).writes, key = w.update.name.split('/schools/gbs-school/')[1];
        if (w.currentDocument.exists === false && docs[key]) return json(409, {});
        docs[key] = { raw: w.update.fields };
        if (key.startsWith('communication_logs/')) logs.push(w.update.fields.data.mapValue.fields);
        return json(200, { writeResults: [{ updateTime: 't' }, {}] });
      }
      const key = decodeURIComponent(url.split('/schools/gbs-school/')[1]), d = docs[key];
      return d ? json(200, { fields: d.raw || enc(d).mapValue.fields, updateTime: 't' }) : json(404, {});
    }
    assert.equal(init.headers.Authorization, 'Bearer server-secret');
    if (url.endsWith('/media')) { media.push(url); return json(200, { id: 'media-' + media.length }); }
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

  process.env.WHATSAPP_ACTIVITY_TEMPLATE = 'perfectedu_activity';
  const retried = await call({ activityId: 'act1', studentIds: ['s1', 's5'] });
  assert.equal(retried.body.counts.sent, 4);
  assert.equal(w.sent.length, 4);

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
