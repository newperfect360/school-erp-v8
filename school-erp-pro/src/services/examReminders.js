// Exam paper reminders to parents: pure scheduling logic shared by the
// ExamReminders component and the tests. No browser/server APIs in here
// (storage and sending are injected), so node can import it directly.
//
// For every paper two reminders are planned, in IST:
//   'eve'     — the day before the paper at 18:00 (उद्या पेपर आहे)
//   'morning' — the paper day at 06:00 (आज पेपर आहे)
// There is no server cron in this stack: jobs are stored on the device
// (localStorage erp_pro_exam_reminders) and processDueReminders runs while
// the app is open, sending through /api/parent-messages kind 'Exam'.
// Until WhatsApp keys and the approved perfectedu_exam template are set
// (WHATSAPP_EXAM_TEMPLATE), the server queues the message and the job stays
// honestly 'queued' — never reported sent.
import { isActiveStudent, parentContactOf } from '../../../shared/activityPhotos.js';

export const EXAM_REMINDERS_KEY = 'erp_pro_exam_reminders';
export const EXAM_REMINDER_SLOTS = [
  { slot: 'eve', time: '18:00', dayOffset: -1, labelMr: 'आदल्या दिवशी संध्याकाळी ६', labelEn: 'Day before, 6:00 pm' },
  { slot: 'morning', time: '06:00', dayOffset: 0, labelMr: 'पेपरच्या दिवशी सकाळी ६', labelEn: 'Paper day, 6:00 am' },
];
// A queued job (WhatsApp/template not set up yet) is retried at most this
// often while the app stays open, instead of on every processing tick.
export const EXAM_RETRY_MS = 30 * 60 * 1000;

const clean = (value, max = 200) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// 'YYYY-MM-DD' that is a real calendar date, else ''.
export function paperDateOf(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? '').trim());
  if (!match) return '';
  const [, y, m, d] = match.map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d));
  return probe.getUTCFullYear() === y && probe.getUTCMonth() === m - 1 && probe.getUTCDate() === d
    ? match[0] : '';
}
const shiftDate = (date, days) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};
export const showPaperDate = date => (paperDateOf(date) ? date.split('-').reverse().join('/') : String(date ?? ''));

// When a reminder for this paper/slot should go out, as ISO with +05:30 so
// the stored value is unambiguous on any device timezone.
export function reminderSendAt(paperDate, slot) {
  const date = paperDateOf(paperDate);
  const rule = EXAM_REMINDER_SLOTS.find(s => s.slot === slot);
  if (!date || !rule) return '';
  return `${shiftDate(date, rule.dayOffset)}T${rule.time}:00+05:30`;
}

// After this instant the reminder text would be wrong or useless: the eve
// message says उद्या (tomorrow), so it dies at paper-day midnight; the
// morning message dies when the paper starts (end of day if the start time
// is not a parseable clock time).
export function reminderExpiresAt(paperDate, slot, startTime = '') {
  const date = paperDateOf(paperDate);
  if (!date) return '';
  if (slot === 'eve') return `${date}T00:00:00+05:30`;
  const match = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec(clean(startTime, 20));
  if (!match) return `${date}T23:59:00+05:30`;
  let hour = Number(match[1]) % 12;
  if (/pm/i.test(match[3] || '')) hour += 12;
  else if (!match[3]) hour = Number(match[1]);
  if (hour > 23 || Number(match[2]) > 59) return `${date}T23:59:00+05:30`;
  return `${date}T${String(hour).padStart(2, '0')}:${match[2]}:00+05:30`;
}

// Marathi reminder text. The school name is always first so parents
// recognise the sender at once (same rule as every parent message).
export function examReminderMessage({ schoolName, studentName, className, division, examName, subject, paperDate, startTime, slot } = {}) {
  const school = clean(schoolName, 160);
  const when = slot === 'morning' ? 'आज' : 'उद्या';
  const cls = [clean(className, 20), clean(division, 20)].filter(Boolean).join('/');
  const time = clean(startTime, 40);
  return [
    `${school} — आदरणीय पालक, ${when} दिनांक ${showPaperDate(paperDate)} रोजी ${clean(examName, 80)} परीक्षेचा ${clean(subject, 80)} पेपर आहे.`,
    `विद्यार्थी: ${clean(studentName, 80)}${cls ? `, इयत्ता ${cls}` : ''}.`,
    time ? `पेपरची वेळ: ${time}.` : 'पेपर शाळेत कळवलेल्या वेळेत होईल.',
    'कृपया विद्यार्थ्याला वेळेत शाळेत पाठवा. धन्यवाद.',
  ].join(' ');
}

const examNameOf = exam => clean(exam?.name || exam?.examName || exam?.title, 80);
const examKeyOf = exam => clean(exam?.id, 80)
  || [examNameOf(exam), clean(exam?.className, 20), clean(exam?.division, 20)].join('|');

// One dedupe key per exam + student + subject + slot: queueing the same
// exam twice, or processing twice, can never create/send a second copy.
// (The server log id in api/parent-messages.js dedupes the same way.)
export const examReminderKey = ({ exam, examKey, studentId, subject, slot }) =>
  ['exam-reminder', examKey || examKeyOf(exam), String(studentId), clean(subject, 80), slot].join('|');

// Build the reminder plan for one exam.
// exam: { id?, name, className?, division?, subjects: [{ subject, date, startTime }] }
// students: student rows (only active ones in the exam class/division, when
// the exam names them). Recipients are parents with a valid WhatsApp/mobile
// number (parentContactOf — the same rule the server re-checks); students
// without one are listed in `missing`, never guessed.
export function buildExamReminders({ exam = {}, students = [], schoolName = '', now = new Date() } = {}) {
  const examName = examNameOf(exam);
  const examKey = examKeyOf(exam);
  const className = clean(exam.className, 20);
  const division = clean(exam.division, 20);
  const papers = [];
  const invalidPapers = [];
  const seenPapers = new Set();
  for (const row of Array.isArray(exam.subjects) ? exam.subjects : []) {
    const subject = clean(row?.subject || row?.name, 80);
    const date = paperDateOf(row?.date);
    const startTime = clean(row?.startTime || row?.time, 40);
    if (!subject || !date) { invalidPapers.push({ subject, date: String(row?.date ?? ''), startTime }); continue; }
    const paperKey = `${subject}|${date}|${startTime}`;
    if (seenPapers.has(paperKey)) continue;
    seenPapers.add(paperKey);
    papers.push({ subject, date, startTime });
  }
  papers.sort((a, b) => a.date.localeCompare(b.date) || a.subject.localeCompare(b.subject));

  const inClass = (Array.isArray(students) ? students : []).filter(s => isActiveStudent(s)
    && (!className || String(s.className ?? '').trim() === className)
    && (!division || String(s.division ?? '').trim() === division));
  const uniqueStudents = [...new Map(inClass.map(s => [String(s.id), s])).values()];

  const jobs = [];
  const missing = [];
  const seenJobs = new Set();
  for (const student of uniqueStudents) {
    const contact = parentContactOf(student);
    const studentName = clean(student.student_name_mr || student.name, 80);
    if (!contact) {
      missing.push({ studentId: student.id, studentName, className: clean(student.className, 20), division: clean(student.division, 20) });
      continue;
    }
    for (const paper of papers) {
      for (const { slot } of EXAM_REMINDER_SLOTS) {
        const key = examReminderKey({ examKey, studentId: student.id, subject: paper.subject, slot });
        if (seenJobs.has(key)) continue;
        seenJobs.add(key);
        jobs.push({
          key,
          examKey,
          examName,
          studentId: student.id,
          studentName,
          className: clean(student.className, 20) || className,
          division: clean(student.division, 20) || division,
          subject: paper.subject,
          paperDate: paper.date,
          startTime: paper.startTime,
          slot,
          sendAt: reminderSendAt(paper.date, slot),
          expiresAt: reminderExpiresAt(paper.date, slot, paper.startTime),
          parentName: contact.name || '',
          mobile: contact.mobile,
          message: examReminderMessage({
            schoolName, studentName, className: student.className, division: student.division,
            examName, subject: paper.subject, paperDate: paper.date, startTime: paper.startTime, slot,
          }),
          status: 'scheduled',
          attempts: 0,
          reason: '',
          createdAt: now.toISOString(),
        });
      }
    }
  }
  jobs.sort((a, b) => a.sendAt.localeCompare(b.sendAt) || a.subject.localeCompare(b.subject) || a.studentName.localeCompare(b.studentName));
  return { examName, examKey, papers, invalidPapers, jobs, missing, studentCount: uniqueStudents.length };
}

// Per paper + slot rows for the UI: when it goes, to how many parents, how
// many students have no number, and the stored status counts when known.
export function summarizeExamReminders(plan, storedJobs = []) {
  const storedByKey = new Map(storedJobs.map(job => [job.key, job]));
  const rows = [];
  for (const paper of plan?.papers || []) {
    for (const rule of EXAM_REMINDER_SLOTS) {
      const jobs = (plan.jobs || []).filter(job => job.subject === paper.subject && job.paperDate === paper.date && job.slot === rule.slot);
      const statusCounts = { scheduled: 0, queued: 0, sent: 0, failed: 0 };
      for (const job of jobs) {
        const stored = storedByKey.get(job.key);
        if (stored && statusCounts[stored.status] != null) statusCounts[stored.status] += 1;
      }
      rows.push({
        subject: paper.subject,
        paperDate: paper.date,
        startTime: paper.startTime,
        slot: rule.slot,
        slotLabelMr: rule.labelMr,
        slotLabelEn: rule.labelEn,
        sendAt: reminderSendAt(paper.date, rule.slot),
        recipientCount: jobs.length,
        missingCount: (plan.missing || []).length,
        statusCounts,
        queued: jobs.some(job => storedByKey.has(job.key)),
      });
    }
  }
  return rows;
}

// Merge a freshly built plan into the stored jobs. Sent jobs are never
// touched (no second copy); a rescheduled paper updates its still-pending
// job in place; a failed job goes back to scheduled/queued so pressing
// "queue reminders" again is the manual retry.
export function mergeExamReminders(existing = [], built = [], now = new Date()) {
  const byKey = new Map((Array.isArray(existing) ? existing : []).map(job => [job.key, job]));
  let added = 0;
  let updated = 0;
  for (const job of built) {
    const old = byKey.get(job.key);
    const dueStatus = Date.parse(job.sendAt) <= now.getTime() ? 'queued' : 'scheduled';
    if (!old) { byKey.set(job.key, { ...job, status: dueStatus }); added += 1; continue; }
    if (old.status === 'sent') continue;
    if (old.sendAt !== job.sendAt || old.paperDate !== job.paperDate || old.message !== job.message
      || old.status !== dueStatus || old.mobile !== job.mobile) updated += 1;
    byKey.set(job.key, {
      ...old, ...job,
      status: dueStatus,
      attempts: old.attempts || 0,
      reason: '',
      nextAttemptAt: '',
      createdAt: old.createdAt || job.createdAt,
    });
  }
  return { jobs: [...byKey.values()], added, updated };
}

const pending = job => job.status === 'scheduled' || job.status === 'queued';

// Jobs whose send time has come (and whose retry throttle has passed), and
// pending jobs whose moment has passed for good.
export function dueExamReminders(jobs = [], now = new Date()) {
  const at = now.getTime();
  const due = [];
  const expired = [];
  for (const job of Array.isArray(jobs) ? jobs : []) {
    if (!pending(job) || Date.parse(job.sendAt) > at) continue;
    if (job.expiresAt && Date.parse(job.expiresAt) <= at) expired.push(job);
    else if (!job.nextAttemptAt || Date.parse(job.nextAttemptAt) <= at) due.push(job);
  }
  return { due, expired };
}

// Send every due job through the injected sender and return the updated job
// list. sendBatch(paperDate, jobs) must resolve to per-job results in the
// same order: { state: 'sent'|'already'|'queued'|'failed'|'skipped'|
// 'unconfirmed'|'sending', reason }. Server states map honestly:
// sent/already -> sent; queued/unconfirmed/sending -> stays queued with a
// retry throttle (the server log dedupes, so a retry cannot double-send);
// failed/skipped -> failed (manual re-queue retries). Expired jobs become
// failed with the reason, never sent late with a wrong उद्या/आज text.
export async function processDueReminders(jobs = [], { now = new Date(), sendBatch } = {}) {
  const list = (Array.isArray(jobs) ? jobs : []).map(job => ({ ...job }));
  const byKey = new Map(list.map(job => [job.key, job]));
  const { due, expired } = dueExamReminders(list, now);
  const results = [];
  for (const job of expired) {
    const target = byKey.get(job.key);
    target.status = 'failed';
    target.reason = 'आठवणीची वेळ निघून गेली (app त्या वेळी उघडे नव्हते), त्यामुळे संदेश पाठवला नाही.';
    results.push({ key: job.key, studentId: job.studentId, state: 'failed', reason: target.reason });
  }
  const byDate = new Map();
  for (const job of due) {
    if (!byDate.has(job.paperDate)) byDate.set(job.paperDate, []);
    byDate.get(job.paperDate).push(job);
  }
  for (const [paperDate, batch] of byDate) {
    let batchResults;
    try {
      batchResults = await sendBatch(paperDate, batch);
    } catch (error) {
      batchResults = batch.map(() => ({ state: 'queued', reason: error?.message || 'संदेश सेवा उपलब्ध नाही.' }));
    }
    batch.forEach((job, index) => {
      const result = (Array.isArray(batchResults) ? batchResults[index] : null) || { state: 'failed', reason: 'संदेश सेवा उपलब्ध नाही.' };
      const target = byKey.get(job.key);
      target.attempts = (target.attempts || 0) + 1;
      target.lastAttemptAt = now.toISOString();
      target.reason = result.reason || '';
      if (result.state === 'sent' || result.state === 'already') {
        target.status = 'sent';
        target.sentAt = now.toISOString();
        target.nextAttemptAt = '';
      } else if (['queued', 'unconfirmed', 'sending'].includes(result.state)) {
        target.status = 'queued';
        target.nextAttemptAt = new Date(now.getTime() + EXAM_RETRY_MS).toISOString();
      } else {
        target.status = 'failed';
        target.nextAttemptAt = '';
      }
      results.push({ key: job.key, studentId: job.studentId, state: target.status, reason: target.reason });
    });
  }
  return { jobs: list, results, dueCount: due.length, expiredCount: expired.length };
}

// Device-local persistence. The envelope carries the school key so jobs
// queued under one school login are never processed under another on the
// same browser. Storage is injected for tests; defaults to localStorage.
const defaultStorage = () => (typeof localStorage !== 'undefined' ? localStorage : null);
export function loadExamReminders({ storage = defaultStorage(), schoolKey = '' } = {}) {
  try {
    const raw = storage?.getItem(EXAM_REMINDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const jobs = Array.isArray(parsed) ? parsed : parsed?.jobs;
    if (!Array.isArray(jobs)) return [];
    if (schoolKey && parsed?.schoolKey && parsed.schoolKey !== schoolKey) return [];
    return jobs.filter(job => job && typeof job.key === 'string'
      && ['scheduled', 'queued', 'sent', 'failed'].includes(job.status));
  } catch { return []; }
}
export function saveExamReminders(jobs, { storage = defaultStorage(), schoolKey = '' } = {}) {
  try {
    storage?.setItem(EXAM_REMINDERS_KEY, JSON.stringify({ version: 1, schoolKey, jobs }));
    return !!storage;
  } catch { return false; }
}
