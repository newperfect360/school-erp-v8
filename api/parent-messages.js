import { configured, examConfigured, sendTemplate, settings, templates, clean, senderEntries, selectSender, teacherOf } from '../lib/whatsapp.js';
import { safeId, schoolStore } from '../lib/schoolStore.js';
import { logRetryDecision, parentContactOf, SENDING_LEASE_MS, UNCONFIRMED_RETRY_MS } from '../shared/activityPhotos.js';
import { templateName } from '../shared/whatsappTemplates.js';
import { createHash } from 'node:crypto';

// One shared rule for choosing a parent's number (also used by activity
// photos, whose preview must match what the server sends to).
export const parentOf = parentContactOf;
const indiaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const withPdf = ['Result', 'Receipt', 'Document', 'HallTicket'], personal = ['Receipt', 'Document', 'Dues', 'Homework', 'Exam', 'HallTicket'];
// Kinds whose subject is stable across days (one exam result, one saved
// receipt/document, one exam-paper reminder slot): their log id carries no
// date, so sending again on a later day is deduped instead of delivering a
// second copy. Attendance, notices, dues and homework are dated subjects
// and keep the date. (The Exam subject hash itself includes the paper date.)
const stableSubject = ['Result', 'Receipt', 'Document', 'Exam', 'HallTicket'];
const reply = (res, code, body) => res.status(code).json(body);
const hash = (value, length) => createHash('sha256').update(String(value)).digest('hex').slice(0, length);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return reply(res, 405, { error: 'Method not allowed' }); }
  const body = req.body && typeof req.body === 'object' ? req.body : {}, config = settings(process.env, body.schoolId), token = String(req.headers?.authorization || '').replace(/^Bearer /, ''), projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;
  if (!token || !safeId(body.schoolId) || !projectId) return reply(res, 401, { error: 'पुन्हा लॉगिन करा.' });
  const store = schoolStore({ projectId, schoolId: body.schoolId, token });
  try {
    const member = await store.member(), ready = configured(config) && config.schools.includes(body.schoolId);
    // Exam reminders additionally need the school's approved exam
    // template named in WHATSAPP_EXAM_TEMPLATE; until then they queue.
    const examReady = examConfigured(config) && config.schools.includes(body.schoolId);
    if (body.action === 'status') return reply(res, 200, { ready, examReady, examTemplateConfigured: !!config.examTemplate });
    if (/^(read.?only|view.?only)$/i.test(member.role)) return reply(res, 403, { error: 'या खात्याला संदेश पाठवण्याचा अधिकार नाही.' });
    const { kind, date, items } = body;
    if (!templates[kind] || !/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !Array.isArray(items) || !items.length || items.length > (withPdf.includes(kind) ? 1 : 5) || items.some(i => !safeId(i?.studentId))) return reply(res, 400, { error: 'संदेशाची माहिती अपूर्ण आहे.' });
    const attendance = ['Present', 'Absent', 'Late'].includes(kind), text = kind === 'Notice' ? clean(body.text) : '';
    if (kind === 'Notice' && text.length < 5) return reply(res, 400, { error: 'सूचना लिहा.' });
    // Exam paper reminder: date is the paper date, each item names the exam,
    // subject and slot ('eve' = day before 18:00 IST, 'morning' = paper day
    // 06:00 IST; scheduling itself lives in examReminders.js on the client).
    // A paper already past is refused so a stale queued reminder can never
    // go out late with a wrong उद्या/आज text.
    if (kind === 'Exam') {
      if (date < indiaToday()) return reply(res, 400, { error: 'पेपरची तारीख निघून गेली आहे; आठवण पाठवली नाही.' });
      if (items.some(i => clean(i?.exam, 80).length < 2 || clean(i?.subject, 80).length < 2 || !['eve', 'morning'].includes(i?.slot))) return reply(res, 400, { error: 'परीक्षा आठवणीची माहिती अपूर्ण आहे.' });
    }
    // Attendance is normally today-only. The exception is a message already
    // queued/failed/stuck for that past day (e.g. WhatsApp was not set up
    // when attendance was submitted): it stays retryable later instead of
    // being lost. A past day with no such log is still refused.
    if (attendance && date > indiaToday()) return reply(res, 400, { error: 'आपोआप संदेश फक्त आजच्या उपस्थितीसाठी जातात.' });
    if (attendance && date !== indiaToday()) {
      let retryable = false;
      for (const item of items) {
        const old = await store.get('communication_logs', logIdFor(item, '')).catch(() => null);
        if (old && !old.deleted && ['Queued', 'Failed', 'Sending', 'Unconfirmed', 'Accepted'].includes(old.data?.status)) { retryable = true; break; }
      }
      if (!retryable) return reply(res, 400, { error: 'आपोआप संदेश फक्त आजच्या उपस्थितीसाठी जातात.' });
    }
    const general = await store.get('settings', 'general').catch(() => null);
    const school = clean(general?.data?.schoolName || general?.data?.schoolNameMr || body.schoolName, 120);
    // Every parent message starts with the school name; without one, fail
    // clearly instead of sending/queueing a message headed '-'.
    if (!school || school === '-') return reply(res, 400, { error: 'शाळेचे नाव सेट केलेले नाही. आधी सेटिंग्जमध्ये शाळेचे नाव भरा, मग संदेश पाठवा.' });
    const senders = senderEntries(general?.data?.whatsappSenders);
    const kindReady = kind === 'Exam' ? examReady : ready;
    const queueReason = kindReady ? ''
      : kind === 'Exam' && ready ? `परीक्षा आठवणीचा template (${templateName(body.schoolId, 'exam')}) अजून मंजूर/सेट नाही. मंजूर झाल्यावर पुन्हा प्रयत्न करा — तोपर्यंत आठवण रांगेत राहील, पाठवलेली नाही.`
      : 'WhatsApp API अजून सेट केलेली नाही. सेट झाल्यावर पुन्हा प्रयत्न करा — तोपर्यंत संदेश रांगेत राहील, पाठवलेला नाही.';
    const results = [];
    // Per-item isolation: one student's record/log error must not lose the
    // rest of the batch or the results already earned.
    for (const item of items) {
      try { results.push({ studentId: item.studentId, ...await one(item) }); }
      catch { results.push({ studentId: item.studentId, state: 'failed', reason: 'या विद्यार्थ्याचा संदेश जतन/पाठवता आला नाही. पुन्हा प्रयत्न करा.' }); }
    }
    return reply(res, 200, { ready: kindReady, mode: kindReady ? 'sent' : 'queued', queueReason, results });

    function subjectFor(item, own) {
      if (attendance) return kind;
      if (kind === 'Result' || kind === 'HallTicket') return hash(`${item.exam}|${item.year}`, 16);
      // One reminder per paper + slot per student, whichever day it is
      // retried on; eve and morning are distinct subjects.
      if (kind === 'Exam') return hash(`${date}|${clean(item.exam, 80)}|${clean(item.subject, 80)}|${item.slot}`, 16);
      if (item.recordId && withPdf.includes(kind)) return hash(item.recordId, 16);
      return hash(own, 16);
    }
    function logIdFor(item, own) {
      const subject = subjectFor(item, own), student = hash(item.studentId, 24);
      return stableSubject.includes(kind)
        ? `auto_${kind === 'Result' ? 'result' : kind}_${subject}_${student}`
        : `auto_${date}_${kind === 'Result' ? 'result' : kind}_${subject}_${student}`;
    }
    // Pre-fix stable-subject logs carried the date; honour an accepted/
    // in-flight legacy log so the id change cannot resend it once.
    function legacyLogIdFor(item, own) {
      return stableSubject.includes(kind)
        ? `auto_${date}_${kind === 'Result' ? 'result' : kind}_${subjectFor(item, own)}_${hash(item.studentId, 24)}`
        : '';
    }

    async function one(item) {
      const row = await store.get('students', item.studentId).catch(() => null), s = row?.data;
      if (!s || row.deleted || s.archivedAt) return { state: 'skipped', reason: 'विद्यार्थी सापडला नाही' };
      if (attendance) { // The saved, final-submitted register decides, never the browser.
        const mark = safeId(item.attendanceId) ? await store.get('attendance', item.attendanceId).catch(() => null) : null;
        if (!mark || mark.deleted || mark.data.studentId !== item.studentId || mark.data.date !== date || mark.data.status !== kind || !mark.data.submittedAt) return { state: 'skipped', reason: 'अंतिम उपस्थिती जुळत नाही' };
      }
      const own = personal.includes(kind) ? clean(item.text) : text;
      if (personal.includes(kind) && own.length < 5) return { state: 'skipped', reason: 'संदेश रिकामा आहे' };
      if (kind === 'Receipt' || kind === 'Document') { // Only a saved, valid receipt or approved document of this student.
        const saved = safeId(item.recordId) ? await store.get(kind === 'Receipt' ? 'fees' : 'certificates', item.recordId).catch(() => null) : null;
        if (!saved || saved.deleted || saved.data.studentId !== item.studentId || saved.data.voidedAt || saved.data.draft) return { state: 'skipped', reason: 'जतन केलेली नोंद जुळत नाही' };
      }
      const contact = parentOf(s); if (!contact) return { state: 'skipped', reason: 'पालकांचा वैध क्रमांक नाही' };
      const pdf = withPdf.includes(kind) ? Buffer.from(String(item.pdf || ''), 'base64') : null;
      if (pdf && (pdf.length > 3e6 || pdf.subarray(0, 5).toString() !== '%PDF-')) return { state: 'skipped', reason: 'PDF योग्य नाही' };
      const id = logIdFor(item, own);
      let old = await store.get('communication_logs', id);
      if ((!old || old.deleted) && legacyLogIdFor(item, own)) {
        const legacy = await store.get('communication_logs', legacyLogIdFor(item, own)).catch(() => null);
        if (legacy && !legacy.deleted && logRetryDecision(legacy.data).blocked) old = legacy;
      }
      const oldData = old && !old.deleted ? old.data : null;
      const decision = logRetryDecision(oldData);
      if (decision.blocked) return { state: decision.state, reason: decision.reason };
      if (attendance && date !== indiaToday() && !oldData) return { state: 'skipped', reason: 'आपोआप संदेश फक्त आजच्या उपस्थितीसाठी जातात.' };
      // The sender is chosen server-side (class mapping, then rotation, then
      // fallback). A client-supplied senderIndex is dropped, never honoured.
      const senderChoice = { className: s.className, division: s.division, senders };
      const senderLabel = kindReady ? selectSender(config, { ...senderChoice, peek: true })?.label || '' : '';
      // The school name is fixed in the school's own template; the class teacher/sender label closes the message.
      const values = { student: s.student_name_mr || s.name, className: [s.className, s.division].filter(Boolean).join('/'), date: date.split('-').reverse().join('/'), school, sender: teacherOf(body.classTeachers, s.className, s.division) || senderLabel, text: own, exam: clean(item.exam, 80), subject: clean(item.subject, 80), time: clean(item.time, 40) || 'ठरलेल्या वेळेत', marks: item.marks, result: item.result };
      const attempts = (oldData?.attempts || 0) + 1;
      const data = { studentId: item.studentId, studentName: s.name, className: s.className || '', division: s.division || '', attendanceDate: date, parentName: contact.name, parentMobile: contact.mobile, contactType: contact.id, initiatedBy: store.uid, initiatedAt: new Date().toISOString(), channel: 'whatsappApi', source: 'Automatic WhatsApp', type: kind, message: own || kind, bulkKey: clean(item.key, 900), status: 'Sending', remark: '', attempts };
      if (!kindReady) {
        // WhatsApp off (or, for Exam, template not set): queue the message as a Queued log instead of losing
        // it to a 503. It is honestly reported queued, never sent, and a
        // later retry (even on a later day for attendance) sends it.
        if (oldData?.status === 'Queued') return { state: 'queued', reason: queueReason };
        const claim = await store.writeLog(id, row.class_id, old || null, { ...data, status: 'Queued', queueReason, queuedAt: new Date().toISOString() });
        return claim ? { state: 'queued', reason: queueReason } : { state: 'queued', reason: queueReason };
      }
      const sendingSince = new Date();
      let claim = await store.writeLog(id, row.class_id, old || null, { ...data, status: 'Sending', stage: pdf ? 'upload' : 'prepare', sendingSince: sendingSince.toISOString(), leaseExpiresAt: new Date(sendingSince.getTime() + SENDING_LEASE_MS).toISOString() });
      if (!claim) return { state: 'sending', reason: 'संदेश पाठवत आहे' };
      let stage = pdf ? 'upload' : 'prepare';
      const onStage = async nextStage => {
        if (nextStage === stage) return;
        stage = nextStage;
        const updated = await store.writeLog(id, row.class_id, claim, { ...data, status: 'Sending', stage, sendingSince: sendingSince.toISOString(), leaseExpiresAt: new Date(sendingSince.getTime() + SENDING_LEASE_MS).toISOString() }).catch(() => null);
        if (updated) claim = updated;
      };
      let outcome;
      try {
        const document = pdf ? { bytes: pdf, filename: clean(item.filename, 80) } : undefined;
        const sent = await sendTemplate(config, kind, contact.mobile, values, document, { ...senderChoice, onStage });
        outcome = { status: 'Accepted', stage: 'message', providerId: sent.id, senderIndex: sent.senderIndex, senderLabel: sent.senderLabel, senderFallback: sent.fallback, acceptedAt: new Date().toISOString() };
      } catch (error) {
        const failedStage = error.stage || stage;
        // Upload/prepare failure or an explicit provider rejection means the
        // message was not accepted: Failed, safe to retry. A message-stage
        // failure with no provider answer may still have been delivered:
        // Unconfirmed, retryable only after its lease (see logRetryDecision).
        outcome = error.ambiguous || (!error.provider && failedStage === 'message')
          ? { status: 'Unconfirmed', stage: failedStage, failureReason: 'WhatsApp did not answer in time', unconfirmedAt: new Date().toISOString(), retryAfter: new Date(Date.now() + UNCONFIRMED_RETRY_MS).toISOString() }
          : { status: 'Failed', stage: failedStage, failureReason: error.provider ? `WhatsApp code ${error.provider}` : 'WhatsApp upload did not complete', failedAt: new Date().toISOString() };
      }
      const saved = await store.writeLog(id, row.class_id, claim, { ...data, ...outcome }).catch(() => null);
      if (!saved && outcome.status === 'Accepted') return { state: 'unconfirmed', reason: 'संदेश WhatsApp कडे गेला, पण नोंद जतन झाली नाही' };
      return outcome.status === 'Accepted' ? { state: 'sent' }
        : outcome.status === 'Unconfirmed' ? { state: 'unconfirmed', reason: outcome.failureReason }
        : { state: 'failed', reason: outcome.failureReason };
    }
  } catch (error) {
    return reply(res, error.status || 502, { error: error.status === 401 ? 'पुन्हा लॉगिन करा.' : error.status === 403 ? 'या खात्याला परवानगी नाही.' : 'सेवेशी संपर्क झाला नाही.' });
  }
}
