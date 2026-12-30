import { configured, sendTemplate, settings, templates, clean, senderEntries, selectSender } from '../lib/whatsapp.js';
import { safeId, schoolStore } from '../lib/schoolStore.js';
import { createHash } from 'node:crypto';

const mobileOf = (...values) => { for (const value of values) { const n = String(value ?? '').replace(/[\s()-]/g, ''); if (/^(?:\+?91)?[6-9]\d{9}$/.test(n)) return '+91' + n.slice(-10); } return ''; };
export function parentOf(s) {
  const list = [['father', s.fatherName, s.fatherWhatsapp, s.fatherMobile], ['mother', s.motherName, s.motherWhatsapp, s.motherMobile], ['guardian', s.guardianName, s.guardianMobile], ['primary', s.guardianName, s.mobile]];
  const first = s.primaryNotificationContact; list.sort((a, b) => (b[0] === first) - (a[0] === first));
  for (const [id, name, ...numbers] of list) { const mobile = mobileOf(...numbers); if (mobile) return { id, name: name || '', mobile }; }
  return null;
}
const indiaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const withPdf = ['Result', 'Receipt', 'Document'], personal = ['Receipt', 'Document', 'Dues', 'Homework'];
const reply = (res, code, body) => res.status(code).json(body);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return reply(res, 405, { error: 'Method not allowed' }); }
  const body = req.body && typeof req.body === 'object' ? req.body : {}, config = settings(), token = String(req.headers?.authorization || '').replace(/^Bearer /, ''), projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;
  if (!token || !safeId(body.schoolId) || !projectId) return reply(res, 401, { error: 'पुन्हा लॉगिन करा.' });
  const store = schoolStore({ projectId, schoolId: body.schoolId, token });
  try {
    const member = await store.member(), ready = configured(config) && config.schools.includes(body.schoolId);
    if (body.action === 'status') return reply(res, 200, { ready });
    if (!ready) return reply(res, 503, { error: 'WhatsApp API अजून सेट केलेली नाही.' });
    if (/^(read.?only|view.?only)$/i.test(member.role)) return reply(res, 403, { error: 'या खात्याला संदेश पाठवण्याचा अधिकार नाही.' });
    const { kind, date, items } = body;
    if (!templates[kind] || !/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !Array.isArray(items) || !items.length || items.length > (withPdf.includes(kind) ? 1 : 5) || items.some(i => !safeId(i?.studentId))) return reply(res, 400, { error: 'संदेशाची माहिती अपूर्ण आहे.' });
    const attendance = ['Present', 'Absent', 'Late'].includes(kind), text = kind === 'Notice' ? clean(body.text) : '';
    if (attendance && date !== indiaToday()) return reply(res, 400, { error: 'आपोआप संदेश फक्त आजच्या उपस्थितीसाठी जातात.' });
    if (kind === 'Notice' && text.length < 5) return reply(res, 400, { error: 'सूचना लिहा.' });
    const general = await store.get('settings', 'general').catch(() => null), school = clean(general?.data?.schoolName || general?.data?.schoolNameMr || body.schoolName, 120), senders = senderEntries(general?.data?.whatsappSenders), results = [];
    for (const item of items) results.push({ studentId: item.studentId, ...await one(item) });
    return reply(res, 200, { results });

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
      const subject = attendance ? kind : createHash('sha256').update(kind === 'Result' ? `${item.exam}|${item.year}` : item.recordId && withPdf.includes(kind) ? item.recordId : own).digest('hex').slice(0, 16), id = `auto_${date}_${kind === 'Result' ? 'result' : kind}_${subject}_${createHash('sha256').update(item.studentId).digest('hex').slice(0, 24)}`;
      const senderChoice = { senderIndex: Number.isInteger(item.senderIndex) ? item.senderIndex : Number.isInteger(body.senderIndex) ? body.senderIndex : undefined, className: s.className, division: s.division, senders };
      const senderLabel = selectSender(config, { ...senderChoice, peek: true })?.label || '';
      // School name stays first; the assigned class teacher/sender label follows it.
      const values = { student: s.student_name_mr || s.name, className: [s.className, s.division].filter(Boolean).join('/'), date: date.split('-').reverse().join('/'), school: senderLabel ? clean(`${school} — ${senderLabel}`, 160) : school, text: own, exam: item.exam, marks: item.marks, result: item.result };
      const data = { studentId: item.studentId, studentName: s.name, className: s.className || '', division: s.division || '', attendanceDate: date, parentName: contact.name, parentMobile: contact.mobile, contactType: contact.id, initiatedBy: store.uid, initiatedAt: new Date().toISOString(), channel: 'whatsappApi', source: 'Automatic WhatsApp', type: kind, message: own || kind, bulkKey: clean(item.key, 900), status: 'Sending', remark: '' };
      const old = await store.get('communication_logs', id);
      if (old && old.data.status !== 'Failed') return { state: 'already' };
      const claim = await store.writeLog(id, row.class_id, old, data); if (!claim) return { state: 'already' };
      let outcome;
      try {
        const document = pdf ? { bytes: pdf, filename: clean(item.filename, 80) } : undefined;
        const sent = await sendTemplate(config, kind, contact.mobile, values, document, senderChoice);
        outcome = { status: 'Accepted', providerId: sent.id, senderIndex: sent.senderIndex, senderLabel: sent.senderLabel, senderFallback: sent.fallback };
      } catch (error) {
        // A timeout may still have been delivered, so it is not marked for an automatic retry.
        outcome = error.provider ? { status: 'Failed', failureReason: `WhatsApp code ${error.provider}` } : { status: 'Unconfirmed', failureReason: 'WhatsApp did not answer in time' };
      }
      await store.writeLog(id, row.class_id, claim, { ...data, ...outcome }).catch(() => null);
      return outcome.status === 'Accepted' ? { state: 'sent' } : { state: 'failed', reason: outcome.failureReason };
    }
  } catch (error) {
    return reply(res, error.status || 502, { error: error.status === 401 ? 'पुन्हा लॉगिन करा.' : error.status === 403 ? 'या खात्याला परवानगी नाही.' : 'सेवेशी संपर्क झाला नाही.' });
  }
}
