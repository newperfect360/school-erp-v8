import { activityConfigured, clean, configured, selectSender, sendActivityPhoto, senderEntries, settings, teacherOf } from '../lib/whatsapp.js';
import { safeId, schoolStore } from '../lib/schoolStore.js';
import { MAX_ACTIVITY_PHOTOS, SENDING_LEASE_MS, UNCONFIRMED_RETRY_MS, activityCaption, activityTemplateValues, logRetryDecision, normalizeAudience, selectRecipients, selectStaffRecipients, statusCounts, validateActivityInput } from '../shared/activityPhotos.js';
import { createHash } from 'node:crypto';

// Activity photos to parents AND staff. The browser saves the activity + JPG
// photos first (settings records, kind activity / activity_photo) and then
// calls this endpoint automatically; title, caption, audience and photo bytes
// are re-read here from the saved records, never trusted from the request.
// Parents follow the saved audience (whole school or chosen classes); the
// Headmaster, all teachers and non-teaching staff ALWAYS receive the photos
// too — staff records are listed and re-read here from the teachers
// collection, never taken from a client-supplied list. Because one request
// is capped at 40 photo-messages, the client sends parent batches
// (studentIds) and then staff slices (staffOffset into the server-sorted
// staff list); the log id is a hash of activity+photo+number, so a number
// that is both parent and staff, or a repeated slice/batch, is never sent
// twice. One template message (image header) per photo per number, logged
// per recipient-photo in communication_logs with recipientType parent/staff.
// When WhatsApp keys or the approved activity template are not configured
// yet, messages are logged as Queued with the reason — never reported as
// sent. Calling again (retry) is safe: accepted messages are skipped.
const reply = (res, code, body) => res.status(code).json(body);
const MAX_BATCH_MESSAGES = 40;

function jpegOf(src) {
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(src || ''));
  if (!match) return null;
  const bytes = Buffer.from(match[1], 'base64');
  return bytes.length > 100 && bytes.length <= 2_000_000 && bytes[0] === 0xff && bytes[1] === 0xd8 ? bytes : null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return reply(res, 405, { error: 'Method not allowed' }); }
  const body = req.body && typeof req.body === 'object' ? req.body : {}, config = settings(process.env, body.schoolId), token = String(req.headers?.authorization || '').replace(/^Bearer /, ''), projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;
  if (!token || !safeId(body.schoolId) || !projectId) return reply(res, 401, { error: 'पुन्हा लॉगिन करा.' });
  const store = schoolStore({ projectId, schoolId: body.schoolId, token });
  try {
    const member = await store.member();
    const schoolAllowed = config.schools.includes(body.schoolId);
    const ready = configured(config) && schoolAllowed;
    const activityReady = activityConfigured(config) && schoolAllowed;
    if (body.action === 'status') return reply(res, 200, { ready, activityReady, templateConfigured: !!config.activityTemplate });
    if (/^(read.?only|view.?only)$/i.test(member.role)) return reply(res, 403, { error: 'या खात्याला संदेश पाठवण्याचा अधिकार नाही.' });

    const studentIds = Array.isArray(body.studentIds) ? [...new Set(body.studentIds)] : [];
    // staffOffset selects a slice of the server-side staff list (see header);
    // a staff-only call has no studentIds. Anything else is malformed.
    const staffOffset = body.staffOffset === undefined ? null : body.staffOffset;
    if (!safeId(body.activityId) || studentIds.length > 25 || studentIds.some(id => !safeId(id))
      || (staffOffset !== null && (!Number.isInteger(staffOffset) || staffOffset < 0 || staffOffset > 1000))
      || (!studentIds.length && staffOffset === null)) return reply(res, 400, { error: 'उपक्रमाची माहिती अपूर्ण आहे.' });

    const activityRow = await store.get('settings', body.activityId).catch(() => null);
    const activity = activityRow?.data;
    if (!activityRow || activityRow.deleted || activity?.kind !== 'activity') return reply(res, 404, { error: 'उपक्रम सापडला नाही. आधी फोटो अपलोड करा.' });
    if (activity.mode === 'store' && !activity.dispatchOf) return reply(res, 400, { error: 'हे फोटो फक्त साठवलेले आहेत. पाठवण्यासाठी फोल्डरमधून पाठवा निवडा.' });
    const audience = normalizeAudience(activity);
    const photoIds = Array.isArray(activity.photoIds) ? activity.photoIds.filter(safeId).slice(0, MAX_ACTIVITY_PHOTOS) : [];
    const invalid = validateActivityInput({ title: activity.title, date: activity.date, description: activity.description, ...audience, photoCount: photoIds.length });
    if (invalid) return reply(res, 400, { error: invalid });
    if (studentIds.length * photoIds.length > MAX_BATCH_MESSAGES) return reply(res, 400, { error: 'एकावेळी खूप संदेश झाले. लहान गटात पाठवा.' });

    const photos = [];
    for (const [index, photoId] of photoIds.entries()) {
      const row = await store.get('settings', photoId).catch(() => null);
      const bytes = row && !row.deleted && row.data?.kind === 'activity_photo' && [body.activityId, activity.sourceActivityId].includes(row.data.activityId) ? jpegOf(row.data.src) : null;
      if (!bytes) return reply(res, 400, { error: 'एका फोटोची नोंद योग्य नाही. फोटो पुन्हा अपलोड करा.' });
      photos.push({ id: photoId, index, bytes, filename: clean(row.data.name, 80).replace(/[^\w.-]+/g, '_') || `activity-${index + 1}.jpg` });
    }

    const general = await store.get('settings', 'general').catch(() => null);
    const school = clean(general?.data?.schoolName || general?.data?.schoolNameMr || body.schoolName, 120);
    // Caption/template start with the school name; without one, fail clearly
    // instead of queueing/sending photos headed '-' or a made-up name.
    if (!school || school === '-') return reply(res, 400, { error: 'शाळेचे नाव सेट केलेले नाही. आधी सेटिंग्जमध्ये शाळेचे नाव भरा, मग फोटो पाठवा.' });
    const senders = senderEntries(general?.data?.whatsappSenders);
    const rows = await Promise.all(studentIds.map(id => store.get('students', id).catch(() => null)));
    const students = rows.filter(row => row && !row.deleted).map(row => ({ ...row.data, id: row.id, __classId: row.class_id }));
    const parents = selectRecipients(students, audience);
    const classIdOf = new Map(students.map(s => [s.id, s.__classId || `${s.className || ''}:${s.division || ''}`]));

    // Staff are re-read here, whatever the client sent. A staff slice call
    // fails visibly if staff cannot be read; a parent batch still proceeds
    // (the staff slices that follow will surface the error on retry).
    let staffSelection = selectStaffRecipients([]), staffError = '';
    try {
      const staffRows = await store.list('teachers');
      staffSelection = selectStaffRecipients(staffRows.filter(row => !row.deleted).map(row => ({ ...row.data, id: row.id })));
    } catch (error) {
      if (staffOffset !== null) throw error;
      staffError = 'कर्मचाऱ्यांची यादी वाचता आली नाही';
    }
    const sliceSize = Math.max(1, Math.floor(MAX_BATCH_MESSAGES / photoIds.length));
    const staffSlice = staffOffset === null ? [] : staffSelection.recipients.slice(staffOffset, staffOffset + sliceSize);

    // Dedupe across parents + staff in this call by number; across calls the
    // log id (hash of number) dedupes. Parent record carries a shared number.
    const staffByMobile = new Map(staffSelection.recipients.map(r => [r.mobile, r]));
    const byMobile = new Map();
    for (const r of parents.recipients) {
      const staff = staffByMobile.get(r.mobile);
      byMobile.set(r.mobile, { ...r, recipientTypes: staff ? ['parent', 'staff'] : ['parent'], ...(staff ? { staffId: staff.staffId, staffName: staff.staffName, designation: staff.designation } : {}) });
    }
    for (const r of staffSlice) if (!byMobile.has(r.mobile)) byMobile.set(r.mobile, { ...r, recipientTypes: ['staff'] });
    const recipients = [...byMobile.values()];
    if (recipients.length * photoIds.length > MAX_BATCH_MESSAGES) return reply(res, 400, { error: 'एकावेळी खूप संदेश झाले. लहान गटात पाठवा.' });

    const queueReason = activityReady ? '' : !ready ? 'WhatsApp API अजून सेट केलेली नाही' : 'Activity फोटो template (image header) अजून सेट/मंजूर नाही';
    const mediaCache = new Map();
    const results = parents.withoutNumberIds.map(studentId => ({ recipientType: 'parent', studentId, state: 'skipped', reason: 'पालकांचा वैध क्रमांक नाही' }));

    // Recipients in parallel (small pool), photos in order per recipient.
    let next = 0;
    const worker = async () => {
      while (next < recipients.length) {
        const recipient = recipients[next++];
        for (const photo of photos) results.push(await one(recipient, photo));
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, recipients.length) }, worker));
    return reply(res, 200, {
      mode: activityReady ? 'sent' : 'queued', queueReason, recipients: recipients.length,
      parentRecipients: parents.recipientCount, staffRecipients: staffSlice.length,
      staffTotalRecipients: staffSelection.recipientCount, staffMissingCount: staffSelection.missingCount,
      staffMissingNames: staffSelection.missing.map(s => s.name).filter(Boolean), staffError,
      counts: statusCounts(results), results,
    });

    async function one(recipient, photo) {
      const isStaff = recipient.recipientType === 'staff';
      const messageKey = createHash('sha256').update(recipient.mobile).digest('hex').slice(0, 24);
      const base = {
        recipientType: recipient.recipientType, recipientTypes: recipient.recipientTypes || [recipient.recipientType],
        ...(isStaff ? { staffId: recipient.staffId } : { studentId: recipient.studentId }),
        photoId: photo.id, messageKey, mobile: '••••' + recipient.mobile.slice(-4),
      };
      // Per-message isolation: one recipient/photo log error is a failed row,
      // never a lost batch.
      try {
        const id = `activity_${body.activityId}_${photo.id}_${messageKey}`;
        // Staff have no class: the default/rotating sender is used. Caption and
        // template still start with the school name for staff too. The sender
        // is chosen server-side; no client senderIndex is read here.
        const senderChoice = { className: recipient.className, division: recipient.division, senders };
        const senderLabel = activityReady ? selectSender(config, { ...senderChoice, peek: true })?.label || '' : '';
        const values = activityTemplateValues({ schoolName: school, senderLabel: teacherOf(body.classTeachers, recipient.className, recipient.division) || senderLabel, title: activity.title, date: activity.date, description: activity.description, photoIndex: photo.index + 1, photoCount: photos.length });
        const data = {
          kind: 'activity', type: 'Activity', activityId: body.activityId, photoId: photo.id, photoIndex: photo.index + 1, photoCount: photos.length,
          title: clean(activity.title, 160), activityDate: activity.date, wholeSchool: audience.wholeSchool, audienceClasses: audience.classes,
          recipientType: recipient.recipientType, recipientTypes: recipient.recipientTypes || [recipient.recipientType],
          recipientName: isStaff ? recipient.staffName : recipient.parentName, recipientMobile: recipient.mobile,
          contactType: recipient.contactType,
          // Parent fields keep their old meaning; a staff log has no student or
          // class (Firestore rules tie className/division to a student class),
          // and studentName/parentName carry staff name/designation only so the
          // existing communication-history screen stays readable.
          ...(isStaff
            ? { studentId: '', studentName: recipient.staffName, parentName: recipient.designation || 'कर्मचारी', parentMobile: recipient.mobile, staffId: recipient.staffId, staffName: recipient.staffName, designation: recipient.designation, staffType: recipient.staffType }
            : { studentId: recipient.studentId, studentName: recipient.studentName, className: recipient.className, division: recipient.division, parentName: recipient.parentName, parentMobile: recipient.mobile, ...(recipient.staffId ? { staffId: recipient.staffId, staffName: recipient.staffName, designation: recipient.designation } : {}) }),
          initiatedBy: store.uid, initiatedAt: new Date().toISOString(), channel: 'whatsappApi', source: 'Activity photos',
          message: activityCaption({ schoolName: school, title: activity.title, date: activity.date, description: activity.description, photoIndex: photo.index + 1, photoCount: photos.length }),
          bulkKey: `activity:${body.activityId}:${photo.id}:${recipient.mobile}`, remark: '',
        };
        const logClassId = isStaff ? '' : classIdOf.get(recipient.studentId);
        const old = await store.get('communication_logs', id);
        const oldData = old && !old.deleted ? old.data : null;
        const attempts = (oldData?.attempts || 0) + 1;
        // Accepted is 'already'. A fresh Sending/Unconfirmed keeps its own
        // honest state (never upgraded to already/sent); once its lease
        // expires it becomes retryable instead of stuck forever.
        const decision = logRetryDecision(oldData);
        if (decision.blocked) return { ...base, state: decision.state, reason: decision.reason };
        if (!activityReady) {
          if (oldData?.status === 'Queued') return { ...base, state: 'queued', reason: queueReason };
          const claim = await store.writeLog(id, logClassId, old || null, { ...data, status: 'Queued', queueReason, queuedAt: new Date().toISOString(), attempts });
          return claim ? { ...base, state: 'queued', reason: queueReason } : { ...base, state: 'queued', reason: queueReason };
        }
        const sendingSince = new Date();
        const lease = { sendingSince: sendingSince.toISOString(), leaseExpiresAt: new Date(sendingSince.getTime() + SENDING_LEASE_MS).toISOString() };
        let claim = await store.writeLog(id, logClassId, old || null, { ...data, status: 'Sending', stage: 'upload', ...lease, attempts });
        if (!claim) return { ...base, state: 'sending', reason: 'संदेश पाठवत आहे' };
        let stage = 'upload';
        const onStage = async nextStage => {
          if (nextStage === stage) return;
          stage = nextStage;
          const updated = await store.writeLog(id, logClassId, claim, { ...data, status: 'Sending', stage, ...lease, attempts }).catch(() => null);
          if (updated) claim = updated;
        };
        let outcome;
        try {
          const sent = await sendActivityPhoto(config, recipient.mobile, values, { bytes: photo.bytes, filename: photo.filename, cacheKey: photo.id, cache: mediaCache }, { ...senderChoice, onStage });
          outcome = { status: 'Accepted', stage: 'message', providerId: sent.id, senderIndex: sent.senderIndex, senderLabel: sent.senderLabel, senderFallback: sent.fallback, acceptedAt: new Date().toISOString() };
        } catch (error) {
          const failedStage = error.stage || stage;
          // Upload failure / explicit provider rejection: not accepted,
          // Failed and safe to retry. Message-stage silence: Unconfirmed,
          // retryable only after its lease.
          outcome = error.ambiguous || (!error.provider && failedStage === 'message')
            ? { status: 'Unconfirmed', stage: failedStage, failureReason: 'WhatsApp did not answer in time', unconfirmedAt: new Date().toISOString(), retryAfter: new Date(Date.now() + UNCONFIRMED_RETRY_MS).toISOString() }
            : { status: 'Failed', stage: failedStage, failureReason: error.provider ? `WhatsApp code ${error.provider}` : 'WhatsApp upload did not complete', failedAt: new Date().toISOString() };
        }
        const saved = await store.writeLog(id, logClassId, claim, { ...data, attempts, ...outcome }).catch(() => null);
        if (!saved && outcome.status === 'Accepted') return { ...base, state: 'unconfirmed', reason: 'संदेश WhatsApp कडे गेला, पण नोंद जतन झाली नाही' };
        return outcome.status === 'Accepted' ? { ...base, state: 'sent' }
          : outcome.status === 'Unconfirmed' ? { ...base, state: 'unconfirmed', reason: outcome.failureReason }
          : { ...base, state: 'failed', reason: outcome.failureReason };
      } catch {
        return { ...base, state: 'failed', reason: 'या प्राप्तकर्त्याचा संदेश जतन/पाठवता आला नाही. पुन्हा प्रयत्न करा.' };
      }
    }
  } catch (error) {
    return reply(res, error.status || 502, { error: error.status === 401 ? 'पुन्हा लॉगिन करा.' : error.status === 403 ? 'या खात्याला परवानगी नाही.' : 'सेवेशी संपर्क झाला नाही.' });
  }
}
