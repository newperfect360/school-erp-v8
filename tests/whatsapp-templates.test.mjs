import test from 'node:test';
import assert from 'node:assert/strict';
import { schoolTemplates, TEMPLATE_TYPES } from '../shared/whatsappTemplates.js';
import { settings, configured, sendTemplate } from '../lib/whatsapp.js';

test('every school gets its own template names with its name in the text', () => {
  const a = schoolTemplates('gbs-school', 'पहिली शाळा'), b = schoolTemplates('School-2719', 'दुसरी शाळा');
  assert.equal(a[0].name, 'gbs_school_absent'); assert.equal(b[0].name, 'school_2719_absent');
  a.forEach((row, i) => {
    assert.match(row.name, /^[a-z0-9_]+$/); assert.notEqual(row.name, b[i].name); assert.notEqual(row.text, b[i].text);
    assert.ok(row.text.startsWith('शाळा: पहिली शाळा. ')); assert.ok(row.text.length < 1024);
  });
});
test('blanks follow Meta rules and match the values the server sends', () => {
  const v = { student: 's', className: 'c', date: 'd', text: 't', exam: 'e', subject: 'j', time: 'h', marks: 'm', result: 'r', details: 'x', sender: 'p' };
  for (const row of schoolTemplates('gbs-school', 'शाळा')) {
    const blanks = [...row.text.matchAll(/\{\{(\d+)\}\}/g)].map(m => Number(m[1])), item = TEMPLATE_TYPES[row.type];
    assert.deepEqual(blanks, blanks.map((_, i) => i + 1), row.name);
    assert.equal(item.values(v).length, blanks.length, row.name); assert.ok(item.values(v).every(Boolean), row.name); assert.equal(row.sample.length, blanks.length, row.name);
    assert.doesNotMatch(row.text, /^\{\{|\}\}$|\}\}\s*\{\{/, row.name);
  }
});
test('with several schools, each needs its own number and never borrows another', async t => {
  const env = { WHATSAPP_ENABLED: 'true', WHATSAPP_TOKEN: 'common', WHATSAPP_SCHOOL_IDS: 'gbs-school,abc-school,new-school', WHATSAPP_PHONE_NUMBER_IDS: '999', WHATSAPP_PHONE_NUMBER_IDS_GBS_SCHOOL: '111', WHATSAPP_PHONE_NUMBER_IDS_ABC_SCHOOL: '222', WHATSAPP_TOKEN_ABC_SCHOOL: 'abc', WHATSAPP_EXAM_TEMPLATE: 'gbs_school_exam' };
  assert.equal(configured(settings(env, 'new-school')), false);
  assert.equal(settings(env, 'gbs-school').examTemplate, 'gbs_school_exam'); assert.equal(settings(env, 'abc-school').examTemplate, '');
  const seen = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => { seen.push([String(url).split('/')[4], init.headers.Authorization, JSON.parse(init.body).template.name]); return new Response(JSON.stringify({ messages: [{ id: 'w' }] })); });
  const v = { school: 'शाळा', student: 's', className: '9', date: 'd' };
  for (const id of ['gbs-school', 'abc-school']) await sendTemplate(settings(env, id), 'Absent', '919000000000', v);
  assert.deepEqual(seen, [['111', 'Bearer common', 'gbs_school_absent'], ['222', 'Bearer abc', 'abc_school_absent']]);
});
