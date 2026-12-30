import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExamReminders, dueExamReminders, examReminderMessage, loadExamReminders,
  mergeExamReminders, processDueReminders, reminderExpiresAt, reminderSendAt,
  saveExamReminders, summarizeExamReminders,
} from '../school-erp-pro/src/services/examReminders.js';
import { examConfigured, settings, templates } from '../lib/whatsapp.js';
import handler from '../api/parent-messages.js';

const schoolName = 'नमुना विद्यालय, नायगांव';
const exam = {
  id: 'exam-1', name: 'प्रथम सत्र परीक्षा', className: '9', division: 'A',
  subjects: [
    { subject: 'गणित', date: '2027-01-01', startTime: '10:00' },
    { subject: 'गणित', date: '2027-01-01', startTime: '10:00' }, // duplicate paper row
    { subject: 'विज्ञान', date: '2027-01-02', startTime: '10:00' },
    { subject: 'इंग्रजी', date: 'not-a-date', startTime: '10:00' },
  ],
};
const students = [
  { id: 's1', name: 'Asha', student_name_mr: 'आशा', className: '9', division: 'A', fatherWhatsapp: '9876543210' },
  { id: 's1', name: 'Asha again', className: '9', division: 'A', fatherMobile: '9876543210' }, // duplicate row
  { id: 's2', name: 'Bala', className: '9', division: 'A', motherMobile: '+91 87654 32109' },
  { id: 's3', name: 'No Number', className: '9', division: 'A', mobile: '12', fatherMobile: '******3210' },
  { id: 's4', name: 'Other Class', className: '8', division: 'A', fatherMobile: '7654321098' },
  { id: 's5', name: 'Archived', className: '9', division: 'A', archivedAt: 'x', fatherMobile: '7654321098' },
];

test('timing: day before 18:00 IST and paper day 06:00 IST, across month/year/leap boundaries', () => {
  assert.equal(reminderSendAt('2027-01-01', 'eve'), '2026-12-31T18:00:00+05:30');
  assert.equal(reminderSendAt('2027-01-01', 'morning'), '2027-01-01T06:00:00+05:30');
  assert.equal(reminderSendAt('2028-03-01', 'eve'), '2028-02-29T18:00:00+05:30');
  assert.equal(reminderSendAt('2027-02-30', 'eve'), ''); // not a real date
  assert.equal(reminderExpiresAt('2027-01-01', 'eve', '10:00'), '2027-01-01T00:00:00+05:30');
  assert.equal(reminderExpiresAt('2027-01-01', 'morning', '10:00'), '2027-01-01T10:00:00+05:30');
  assert.equal(reminderExpiresAt('2027-01-01', 'morning', '2:30 pm'), '2027-01-01T14:30:00+05:30');
});

test('build: two slots per paper per reachable parent, deduped, missing numbers listed', () => {
  const plan = buildExamReminders({ exam, students, schoolName, now: new Date('2026-12-30T00:00:00+05:30') });
  assert.equal(plan.papers.length, 2); // duplicate paper collapsed
  assert.deepEqual(plan.invalidPapers.map(p => p.subject), ['इंग्रजी']);
  assert.equal(plan.studentCount, 3); // s1 (once), s2, s3 — other class/archived excluded
  assert.equal(plan.jobs.length, 2 * 2 * 2); // 2 papers x 2 slots x 2 reachable parents
  assert.equal(new Set(plan.jobs.map(j => j.key)).size, plan.jobs.length);
  assert.deepEqual(plan.missing.map(s => s.studentId), ['s3']);
  const eve = plan.jobs.find(j => j.studentId === 's1' && j.subject === 'गणित' && j.slot === 'eve');
  assert.equal(eve.sendAt, '2026-12-31T18:00:00+05:30');
  assert.equal(eve.mobile, '+919876543210');
  assert.equal(eve.status, 'scheduled');
  const rows = summarizeExamReminders(plan);
  assert.equal(rows.length, 4);
  assert.ok(rows.every(r => r.recipientCount === 2 && r.missingCount === 1 && !r.queued));
});

test('message starts with the school name and says उद्या / आज', () => {
  const base = { schoolName, studentName: 'आशा', className: '9', division: 'A', examName: 'प्रथम सत्र परीक्षा', subject: 'गणित', paperDate: '2027-01-01', startTime: '10:00' };
  const eve = examReminderMessage({ ...base, slot: 'eve' });
  const morning = examReminderMessage({ ...base, slot: 'morning' });
  assert.ok(eve.startsWith(`${schoolName} — `));
  assert.ok(morning.startsWith(`${schoolName} — `));
  assert.ok(eve.includes('उद्या दिनांक 01/01/2027'));
  assert.ok(morning.includes('आज दिनांक 01/01/2027'));
  assert.ok(eve.includes('गणित पेपर'));
  const plan = buildExamReminders({ exam, students, schoolName });
  assert.ok(plan.jobs.every(j => j.message.startsWith(`${schoolName} — `)));
});

test('merge: queueing twice never duplicates; sent jobs are never resent; reschedule updates pending', () => {
  const plan = buildExamReminders({ exam, students, schoolName });
  const now = new Date('2026-12-30T00:00:00+05:30');
  const first = mergeExamReminders([], plan.jobs, now);
  assert.equal(first.added, plan.jobs.length);
  assert.ok(first.jobs.every(j => j.status === 'scheduled'));
  const second = mergeExamReminders(first.jobs, plan.jobs, now);
  assert.equal(second.added, 0);
  assert.equal(second.jobs.length, plan.jobs.length);
  // A sent job survives a re-queue untouched; a moved paper updates pending times.
  const withSent = second.jobs.map((j, i) => (i === 0 ? { ...j, status: 'sent', sentAt: 'x' } : j));
  const moved = buildExamReminders({
    exam: { ...exam, subjects: [{ subject: 'गणित', date: '2027-01-05', startTime: '11:00' }] },
    students, schoolName,
  });
  const third = mergeExamReminders(withSent, moved.jobs, now);
  assert.equal(third.jobs.find(j => j.key === withSent[0].key).status, 'sent');
  const pendingMoved = third.jobs.find(j => j.subject === 'गणित' && j.slot === 'eve' && j.status !== 'sent');
  assert.equal(pendingMoved.sendAt, '2027-01-04T18:00:00+05:30');
  // Already-due jobs merge as queued, not scheduled.
  const late = mergeExamReminders([], plan.jobs, new Date('2026-12-31T19:00:00+05:30'));
  assert.ok(late.jobs.some(j => j.status === 'queued'));
  assert.ok(late.jobs.some(j => j.status === 'scheduled'));
});

test('processDue: due sends, future waits, expired fails honestly, queued throttles retries', async () => {
  const plan = buildExamReminders({ exam, students, schoolName });
  const { jobs } = mergeExamReminders([], plan.jobs, new Date('2026-12-30T00:00:00+05:30'));
  const eveTime = new Date('2026-12-31T18:05:00+05:30');
  assert.equal(dueExamReminders(jobs, eveTime).due.length, 2); // गणित eve x 2 parents
  const sent = await processDueReminders(jobs, {
    now: eveTime,
    sendBatch: async (date, batch) => {
      assert.equal(date, '2027-01-01');
      return batch.map(() => ({ state: 'sent' }));
    },
  });
  assert.equal(sent.jobs.filter(j => j.status === 'sent').length, 2);
  assert.equal(sent.jobs.filter(j => j.status === 'scheduled').length, jobs.length - 2);

  // WhatsApp/template not set: server queues, job stays queued with a throttle.
  const queued = await processDueReminders(jobs, {
    now: eveTime,
    sendBatch: async (date, batch) => batch.map(() => ({ state: 'queued', reason: 'template नाही' })),
  });
  const queuedJobs = queued.jobs.filter(j => j.status === 'queued');
  assert.equal(queuedJobs.length, 2);
  assert.ok(queuedJobs.every(j => Date.parse(j.nextAttemptAt) > eveTime.getTime()));
  assert.equal(dueExamReminders(queued.jobs, new Date(eveTime.getTime() + 60000)).due.length, 0);

  // App closed through the eve slot: at paper-day 07:00 the eve jobs are
  // expired (failed, never sent late) and the morning jobs are due.
  const late = await processDueReminders(jobs, {
    now: new Date('2027-01-01T07:00:00+05:30'),
    sendBatch: async (date, batch) => batch.map(() => ({ state: 'sent' })),
  });
  assert.equal(late.expiredCount, 2);
  assert.ok(late.jobs.filter(j => j.slot === 'eve' && j.subject === 'गणित').every(j => j.status === 'failed' && j.reason.includes('वेळ निघून गेली')));
  assert.ok(late.jobs.filter(j => j.slot === 'morning' && j.subject === 'गणित').every(j => j.status === 'sent'));
});

test('storage round-trip is school-scoped', () => {
  const box = new Map();
  const storage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  const plan = buildExamReminders({ exam, students, schoolName });
  assert.equal(saveExamReminders(plan.jobs, { storage, schoolKey: 'gbs-school' }), true);
  assert.equal(loadExamReminders({ storage, schoolKey: 'gbs-school' }).length, plan.jobs.length);
  assert.deepEqual(loadExamReminders({ storage, schoolKey: 'other-school' }), []);
});

test('whatsapp template: perfectedu_exam values are school-first; env gate like activity', () => {
  assert.equal(templates.Exam.name, 'perfectedu_exam');
  assert.deepEqual(
    templates.Exam.values({ school: 'S', student: 'A', className: '9/A', exam: 'E', subject: 'गणित', date: '01/01/2027', time: '10:00' }),
    ['S', 'A', '9/A', 'E', 'गणित', '01/01/2027', '10:00'],
  );
  const base = { WHATSAPP_ENABLED: 'true', WHATSAPP_TOKEN: 't', WHATSAPP_PHONE_NUMBER_ID: '123', WHATSAPP_SCHOOL_IDS: 'gbs-school' };
  assert.equal(examConfigured(settings(base)), false); // template env not set: queue
  assert.equal(examConfigured(settings({ ...base, WHATSAPP_EXAM_TEMPLATE: 'perfectedu_exam' })), true);
  assert.equal(settings({ ...base, WHATSAPP_EXAM_TEMPLATE: 'Bad Name!' }).examTemplate, '');
});

// --- API: kind Exam through /api/parent-messages ---
const token = 'h.' + Buffer.from('{"user_id":"u1"}').toString('base64url') + '.s';
Object.assign(process.env, {
  VITE_FIREBASE_PROJECT_ID: 'demo', WHATSAPP_ENABLED: 'true', WHATSAPP_TOKEN: 'server-secret',
  WHATSAPP_PHONE_NUMBER_ID: '123', WHATSAPP_SCHOOL_IDS: 'gbs-school',
});
delete process.env.WHATSAPP_EXAM_TEMPLATE;
const indiaToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const shift = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const tomorrow = shift(indiaToday, 1);
const enc = v => Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
  : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? { integerValue: String(v) }
  : v && typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } }
  : { stringValue: String(v) };

function world(t) {
  const docs = {
    'members/u1': { active: true, passwordSetupComplete: true, role: 'Class Teacher' },
    'settings/general': { data: { schoolName: schoolName } },
    'students/s1': { class_id: '9:A', data: { name: 'Asha', student_name_mr: 'आशा', className: '9', division: 'A', fatherMobile: '9876543210' } },
  };
  const sent = [];
  const json = (status, body) => new Response(JSON.stringify(body), { status });
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    url = String(url);
    if (url.startsWith('https://firestore')) {
      if (url.endsWith(':commit')) {
        const [w] = JSON.parse(init.body).writes;
        const key = w.update.name.split('/schools/gbs-school/')[1];
        if (w.currentDocument.exists === false && docs[key]) return json(409, {});
        docs[key] = { raw: w.update.fields };
        return json(200, { writeResults: [{ updateTime: 't' }, {}] });
      }
      const key = decodeURIComponent(url.split('/schools/gbs-school/')[1]);
      const d = docs[key];
      return d ? json(200, { fields: d.raw || enc(d).mapValue.fields, updateTime: 't' }) : json(404, {});
    }
    sent.push(JSON.parse(init.body));
    return json(200, { messages: [{ id: 'w1' }] });
  });
  return { docs, sent };
}
const call = async body => {
  const out = { setHeader() {}, status(c) { out.code = c; return out; }, json(b) { out.body = b; return out; } };
  await handler({ method: 'POST', headers: { authorization: 'Bearer ' + token }, body: { schoolId: 'gbs-school', ...body } }, out);
  return out;
};
const examItem = slot => ({
  studentId: 's1', exam: 'प्रथम सत्र परीक्षा', subject: 'गणित', time: '10:00', slot,
  text: `${schoolName} — आदरणीय पालक, उद्या गणित पेपर आहे.`,
});

test('api Exam: queued until WHATSAPP_EXAM_TEMPLATE set, then sent once per slot', async t => {
  const w = world(t);
  const status = await call({ action: 'status' });
  assert.equal(status.body.ready, true);
  assert.equal(status.body.examReady, false);

  const queued = await call({ kind: 'Exam', date: tomorrow, items: [examItem('eve')] });
  assert.equal(queued.code, 200);
  assert.equal(queued.body.mode, 'queued');
  assert.equal(queued.body.results[0].state, 'queued');
  assert.ok(queued.body.queueReason.includes('perfectedu_exam'));
  assert.equal(w.sent.length, 0); // queued, not sent

  process.env.WHATSAPP_EXAM_TEMPLATE = 'perfectedu_exam';
  try {
    const sentOut = await call({ kind: 'Exam', date: tomorrow, items: [examItem('eve')] });
    assert.equal(sentOut.body.results[0].state, 'sent');
    assert.equal(w.sent.length, 1);
    assert.equal(w.sent[0].template.name, 'perfectedu_exam');
    assert.deepEqual(
      w.sent[0].template.components[0].parameters.map(p => p.text),
      [schoolName, 'आशा', '9/A', 'प्रथम सत्र परीक्षा', 'गणित', tomorrow.split('-').reverse().join('/'), '10:00'],
    );
    // Same slot again: deduped. Morning slot: a distinct reminder.
    assert.equal((await call({ kind: 'Exam', date: tomorrow, items: [examItem('eve')] })).body.results[0].state, 'already');
    assert.equal((await call({ kind: 'Exam', date: tomorrow, items: [examItem('morning')] })).body.results[0].state, 'sent');
    assert.equal(w.sent.length, 2);
  } finally {
    delete process.env.WHATSAPP_EXAM_TEMPLATE;
  }
});

test('api Exam: past paper and bad slot are refused', async t => {
  world(t);
  assert.equal((await call({ kind: 'Exam', date: shift(indiaToday, -1), items: [examItem('morning')] })).code, 400);
  assert.equal((await call({ kind: 'Exam', date: tomorrow, items: [examItem('noon')] })).code, 400);
  assert.equal((await call({ kind: 'Exam', date: tomorrow, items: [{ ...examItem('eve'), subject: '' }] })).code, 400);
});
