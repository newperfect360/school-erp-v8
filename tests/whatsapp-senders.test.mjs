import test from 'node:test';
import assert from 'node:assert/strict';
import { settings, configured, selectSender, sendTemplate, senderEntries, isRestriction, teacherOf } from '../lib/whatsapp.js';

const env = { WHATSAPP_ENABLED: 'true', WHATSAPP_TOKEN: 't', WHATSAPP_SCHOOL_IDS: 'gbs-school', WHATSAPP_PHONE_NUMBER_IDS: '111, 222,333,444,555,666' };
const config = settings(env);
const senders = [
  { label: 'पवार सर — ९वी', phoneNumber: '9421310664', phoneNumberId: '222', classes: ['9'] },
  { label: '१०वी वर्गशिक्षक', phoneNumberId: '111', classes: ['10/A'] },
];

test('up to 20 sender ids from env, single-id fallback, off unless enabled', () => {
  assert.deepEqual(config.phoneIds, ['111', '222', '333', '444', '555', '666']);
  assert.equal(config.phoneId, '111');
  assert.equal(configured(config), true);
  assert.deepEqual(settings({ WHATSAPP_PHONE_NUMBER_ID: '999' }).phoneIds, ['999']);
  assert.equal(configured(settings({ ...env, WHATSAPP_ENABLED: 'false' })), false);
  assert.equal(configured(settings({ WHATSAPP_ENABLED: 'true', WHATSAPP_TOKEN: 't', WHATSAPP_SCHOOL_IDS: 'x' })), false);
  assert.deepEqual(settings({ WHATSAPP_PHONE_NUMBER_IDS: 'abc,111,111,222' }).phoneIds, ['111', '222']);
});

test('sender selection: explicit index, then class mapping, then rotation', () => {
  assert.equal(selectSender(config, { senderIndex: 2, senders }).phoneId, '333');
  assert.equal(selectSender(config, { senderIndex: 9, className: '9', senders }).phoneId, '222');
  const byClass = selectSender(config, { className: '9', division: 'A', senders });
  assert.equal(byClass.phoneId, '222'); assert.equal(byClass.label, 'पवार सर — ९वी');
  assert.equal(selectSender(config, { className: '10', division: 'A', senders }).phoneId, '111');
  const a = selectSender(config, {}), b = selectSender(config, {});
  assert.notEqual(a.index, b.index);
  const peeked = selectSender(config, { peek: true });
  assert.equal(selectSender(config, {}).index, peeked.index);
});

test('sender entries are sanitised and capped at 20', () => {
  const rows = senderEntries([...senders, ...Array.from({ length: 30 }, (_, i) => ({ label: 'x' + i, phoneNumberId: 'bad' }))]);
  assert.equal(rows.length, 20);
  assert.equal(rows[2].phoneNumberId, '');
  assert.deepEqual(senderEntries('nope'), []);
});

test('restricted sender falls back to next number once; other errors do not', async t => {
  const urls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    urls.push(String(url));
    if (String(url).includes('/222/')) return new Response(JSON.stringify({ error: { code: 131031 } }), { status: 400 });
    return new Response(JSON.stringify({ messages: [{ id: 'w2' }] }), { status: 200 });
  });
  const sent = await sendTemplate(config, 'Absent', '919876543210', { school: 'शाळा — पवार सर', student: 'विद्यार्थी', className: '9/A', date: '30/12/2026' }, undefined, { className: '9', senders });
  assert.equal(sent.id, 'w2'); assert.equal(sent.fallback, true); assert.equal(sent.senderIndex, 2);
  assert.equal(urls.length, 2); assert.ok(urls[0].includes('/222/messages')); assert.ok(urls[1].includes('/333/messages'));

  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => { calls++; return new Response(JSON.stringify({ error: { code: 132001 } }), { status: 400 }); });
  await assert.rejects(sendTemplate(config, 'Absent', '919876543210', { school: 'शाळा', student: 's', className: '9', date: 'd' }, undefined, { senderIndex: 0 }));
  assert.equal(calls, 1);
  assert.equal(isRestriction({ provider: 131048 }), true);
  assert.equal(isRestriction({ provider: 132001 }), false);
});

test('the school template is used and the sender closes the message', async t => {
  let body;
  t.mock.method(globalThis, 'fetch', async (url, init) => { body = JSON.parse(init.body); return new Response(JSON.stringify({ messages: [{ id: 'w1' }] }), { status: 200 }); });
  await sendTemplate(config, 'Notice', '919876543210', { school: 'स्व. गुरूबक्षसिंग साबरवाल विद्यालय', sender: 'पवार सर', student: 'विद्यार्थी', text: 'उद्या सुट्टी' }, undefined, { senderIndex: 0 });
  assert.equal(body.template.name, 'gbs_school_notice');
  assert.equal(body.template.components[0].parameters.at(-1).text, 'पवार सर');
});

test('division-specific mapping beats whole-class mapping wherever it sits', () => {
  const rows = [
    { label: '९वी सर्व', phoneNumberId: '111', classes: ['9'] },
    { label: '९वी अ', phoneNumberId: '222', classes: ['9/A'] },
    { label: 'नसलेला', phoneNumberId: '999', classes: ['10/A'] },
    { label: '१०वी सर्व', phoneNumberId: '333', classes: ['10'] },
  ];
  assert.equal(selectSender(config, { className: '9', division: 'A', senders: rows }).phoneId, '222');
  assert.equal(selectSender(config, { className: '9', division: 'B', senders: rows }).phoneId, '111');
  // A mapping to an unconfigured sender id is skipped, not sent from another
  // number under its label; the whole-class mapping takes over.
  const fallback = selectSender(config, { className: '10', division: 'A', senders: rows });
  assert.equal(fallback.phoneId, '333'); assert.equal(fallback.label, '१०वी सर्व');
});

test('restricted senders fall back through every remaining number', async t => {
  const urls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    urls.push(String(url));
    if (/\/(111|222|333)\//.test(String(url))) return new Response(JSON.stringify({ error: { code: 131031 } }), { status: 400 });
    return new Response(JSON.stringify({ messages: [{ id: 'w4' }] }), { status: 200 });
  });
  const sent = await sendTemplate(config, 'Absent', '919876543210', { school: 'शाळा', student: 'विद्यार्थी', className: '9/A', date: '30/12/2026' }, undefined, { senderIndex: 0 });
  assert.equal(sent.id, 'w4'); assert.equal(sent.senderIndex, 3); assert.equal(sent.fallback, true);
  assert.deepEqual(urls.map(u => u.match(/\/(\d+)\/messages/)[1]), ['111', '222', '333', '444']);
});

test('upload vs message stage is annotated; missing school name fails before any call', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async url => { calls++; if (String(url).endsWith('/media')) throw Error('network down'); return new Response(JSON.stringify({ messages: [{ id: 'w' }] }), { status: 200 }); });
  await assert.rejects(
    sendTemplate(config, 'Result', '919876543210', { school: 'शाळा', student: 's', className: '9', exam: 'E', marks: '1', result: 'P' }, { bytes: Buffer.from('%PDF-'), filename: 'r.pdf' }, { senderIndex: 0 }),
    error => error.stage === 'upload' && !error.provider);
  assert.equal(calls, 1); // message never attempted

  t.mock.method(globalThis, 'fetch', async () => { throw Error('network down'); });
  await assert.rejects(
    sendTemplate(config, 'Notice', '919876543210', { school: 'शाळा', student: 's', text: 'सूचना' }, undefined, { senderIndex: 0 }),
    error => error.stage === 'message' && !error.provider);

  let called = false;
  t.mock.method(globalThis, 'fetch', async () => { called = true; return new Response('{}', { status: 200 }); });
  await assert.rejects(
    sendTemplate(config, 'Notice', '919876543210', { school: '', student: 's', text: 'सूचना' }, undefined, { senderIndex: 0 }),
    error => error.provider === 'school-name-missing');
  assert.equal(called, false);
});

test('each class uses its own number; the class teacher of the year signs', async () => {
  const c = settings({ ...env, WHATSAPP_PHONE_NUMBER_IDS: Array.from({ length: 12 }, (_, i) => 100 + i).join(',') });
  const rows = [{ label: 'मुख्य', phoneNumberId: '100' }, ...Array.from({ length: 11 }, (_, i) => ({ label: `इयत्ता ${i + 1}/A`, phoneNumberId: String(101 + i), classes: [`${i + 1}/A`] }))];
  for (let i = 0; i < 11; i++) assert.equal(selectSender(c, { className: String(i + 1), division: 'A', senders: rows }).phoneId, String(101 + i));
  assert.equal(selectSender(c, { className: '12', division: 'B', senders: rows }).phoneId, '100');
  assert.equal(teacherOf({ '9/A': 'पवार' }, '9', 'A'), 'वर्गशिक्षक पवार');
  assert.equal(teacherOf({ '9/A': 'पवार' }, '9', 'B'), ''); assert.equal(teacherOf([], '9', 'A'), ''); assert.equal(teacherOf({ '9/A': { x: 1 } }, '9', 'A'), '');
});
