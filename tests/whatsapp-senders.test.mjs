import test from 'node:test';
import assert from 'node:assert/strict';
import { settings, configured, selectSender, sendTemplate, senderEntries, isRestriction } from '../lib/whatsapp.js';

const env = { WHATSAPP_ENABLED: 'true', WHATSAPP_TOKEN: 't', WHATSAPP_SCHOOL_IDS: 'gbs-school', WHATSAPP_PHONE_NUMBER_IDS: '111, 222,333,444,555,666' };
const config = settings(env);
const senders = [
  { label: 'पवार सर — ९वी', phoneNumber: '9421310664', phoneNumberId: '222', classes: ['9'] },
  { label: '१०वी वर्गशिक्षक', phoneNumberId: '111', classes: ['10/A'] },
];

test('up to 5 sender ids from env, single-id fallback, off unless enabled', () => {
  assert.deepEqual(config.phoneIds, ['111', '222', '333', '444', '555']);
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

test('sender entries are sanitised and capped at 5', () => {
  const rows = senderEntries([...senders, ...Array.from({ length: 6 }, (_, i) => ({ label: 'x' + i, phoneNumberId: 'bad' }))]);
  assert.equal(rows.length, 5);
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

test('school name stays first template parameter', async t => {
  let body;
  t.mock.method(globalThis, 'fetch', async (url, init) => { body = JSON.parse(init.body); return new Response(JSON.stringify({ messages: [{ id: 'w1' }] }), { status: 200 }); });
  await sendTemplate(config, 'Notice', '919876543210', { school: 'स्व. गुरूबक्षसिंग साबरवाल विद्यालय — पवार सर', student: 'विद्यार्थी', text: 'उद्या सुट्टी' }, undefined, { senderIndex: 0 });
  assert.equal(body.template.components[0].parameters[0].text, 'स्व. गुरूबक्षसिंग साबरवाल विद्यालय — पवार सर');
});
