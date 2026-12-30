import { activityConfigured, clean, configured, selectSender, sendActivityPhoto, senderEntries, settings } from '../lib/whatsapp.js';
import { safeId, schoolStore } from '../lib/schoolStore.js';
import { MAX_ACTIVITY_PHOTOS, activityCaption, activityTemplateValues, normalizeAudience, selectRecipients, statusCounts, validateActivityInput } from '../shared/activityPhotos.js';
import { createHash } from 'node:crypto';

// Activity photos to parents. The browser saves the activity + JPG photos
// first (settings records, kind activity / activity_photo) and then calls
// this endpoint automatically; title, caption, audience and photo bytes are
// re-read here from the saved records, never trusted from the request.
// One template message (image header) per photo per parent number, deduped
// by number, logged per recipient-photo in communication_logs. When WhatsApp
// keys or the approved activity template are not configured yet, messages
// are logged as Queued with the reason — never reported as sent. Calling
// again (retry) is safe: accepted messages are skipped.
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
  const body = req.body && typeof req.body === 'object' ? req.body : {}, config = settings(), token = String(req.headers?.authorization || '').replace(/^Bearer /, ''), projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;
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
    if (!safeId(body.activityId) || !studentIds.length || studentIds.length > 25 || studentIds.some(id => !safeId(id))) return reply(res, 400, { error: 'उपक्रमाची माहिती अपूर्ण आहे.' });

    const activityRow = await store.get('settings', body.activityId).catch(() => null);
    const activity = activityRow?.data;
    if (!activityRow || activityRow.deleted || activity?.kind !== 'activity') return reply(res, 404, { error: 'उपक्रम सापडला नाही. आधी फोटो अपलोड करा.' });
    const audience = normalizeAudience(activity);
    const photoIds = Array.isArray(activity.photoIds) ? activity.photoIds.filter(safeId).slice(0, MAX_ACTIVITY_PHOTOS) : [];
    const invalid = validateActivityInput({ title: activity.title, date: activity.date, description: activity.description, ...audience, photoCount: photoIds.length });
    if (invalid) return reply(res, 400, { error: invalid });
    if (studentIds.length * photoIds.length > MAX_BATCH_MESSAGES) return reply(res, 400, { error: 'एकावेळी खूप संदेश झाले. लहान गटात पाठवा.' });

    const photos = [];
    for (const [index, photoId] of photoIds.entries()) {
      const row = await store.get('settings', photoId).catch(() => null);
      const bytes = row && !row.deleted && row.data?.kind === 'activity_photo' && row.data.activityId === body.activityId ? jpegOf(row.data.src) : null;
      if (!bytes) return reply(res, 400, { error: 'एका फोटोची नोंद योग्य नाही. फोटो पुन्हा अपलोड करा.' });
      photos.push({ id: photoId, index, bytes, filename: clean(row.data.name, 80).replace(/[^\w.-]+/g, '_') || `activity-${index + 1}.jpg` });
    }

    const general = await store.get('settings', 'general').catch(() => null);
    const school = clean(general?.data?.schoolName || general?.data?.schoolNameMr || body.schoolName, 120);
    const senders = senderEntries(general?.data?.whatsappSenders);
    const rows = await Promise.all(studentIds.map(id => store.get('students', id).catch(() => null)));
    const students = rows.filter(row => row && !row.deleted).map(row => ({ ...row.data, id: row.id, __classId: row.class_id }));
    const { recipients, withoutNumberIds } = selectRecipients(students, audience);
    const classIdOf = new Map(students.map(s => [s.id, s.__classId || `${s.className || ''}:${s.division || ''}`]));
    const queueReason = activityReady ? '' : !ready ? 'WhatsApp API अजून सेट केलेली नाही' : 'Activity फोटो template (image header) अजून सेट/मंजूर नाही';
    const mediaCache = new Map();
    const results = withoutNumberIds.map(studentId => ({ studentId, state: 'skipped', reason: 'पालकांचा वैध क्रमांक नाही' }));

    // Recipients in parallel (small pool), photos in order per recipient.
    let next = 0;
    const worker = async () => {
      while (next < recipients.length) {
        const recipient = recipients[next++];
        for (const photo of photos) results.push(await one(recipient, photo));
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, recipients.length) }, worker));
    return reply(res, 200, { mode: activityReady ? 'sent' : 'queued', queueReason, recipients: recipients.length, counts: statusCounts(results), results });

    async function one(recipient, photo) {
      const base = { studentId: recipient.studentId, photoId: photo.id, mobile: '••••' + recipient.mobile.slice(-4) };
      const id = `activity_${body.activityId}_${photo.id}_${createHash('sha256').update(recipient.mobile).digest('hex').slice(0, 24)}`;
      const senderChoice = { className: recipient.className, division: recipient.division, senders };
      const senderLabel = activityReady ? selectSender(config, { ...senderChoice, peek: true })?.label || '' : '';
      const values = activityTemplateValues({ schoolName: school, senderLabel, title: activity.title, date: activity.date, description: activity.description, photoIndex: photo.index + 1, photoCount: photos.length });
      const data = {
        kind: 'activity', type: 'Activity', activityId: body.activityId, photoId: photo.id, photoIndex: photo.index + 1, photoCount: photos.length,
        title: clean(activity.title, 160), activityDate: activity.date, wholeSchool: audience.wholeSchool, audienceClasses: audience.classes,
        studentId: recipient.studentId, studentName: recipient.studentName, className: recipient.className, division: recipient.division,
        parentName: recipient.parentName, parentMobile: recipient.mobile, contactType: recipient.contactType,
        initiatedBy: store.uid, initiatedAt: new Date().toISOString(), channel: 'whatsappApi', source: 'Activity photos',
        message: activityCaption({ schoolName: school, title: activity.title, date: activity.date, description: activity.description, photoIndex: photo.index + 1, photoCount: photos.length }),
        bulkKey: `activity:${body.activityId}:${photo.id}:${recipient.mobile}`, remark: '',
      };
      const old = await store.get('communication_logs', id);
      const oldStatus = old && !old.deleted ? old.data.status : '';
      // Accepted, in-flight and unconfirmed messages are never resent: an
      // unconfirmed one may already have reached the parent.
      if (['Accepted', 'Sending', 'Unconfirmed'].includes(oldStatus)) return { ...base, state: 'already', reason: oldStatus === 'Unconfirmed' ? 'आधीचा संदेश पोहोचला का खात्री नाही' : 'आधीच पाठवलेला' };
      if (!activityReady) {
        if (oldStatus === 'Queued') return { ...base, state: 'queued', reason: queueReason };
        const claim = await store.writeLog(id, classIdOf.get(recipient.studentId), old || null, { ...data, status: 'Queued', queueReason, attempts: (old?.data?.attempts || 0) + 1 });
        return claim ? { ...base, state: 'queued', reason: queueReason } : { ...base, state: 'already' };
      }
      const claim = await store.writeLog(id, classIdOf.get(recipient.studentId), old || null, { ...data, status: 'Sending', attempts: (old?.data?.attempts || 0) + 1 });
      if (!claim) return { ...base, state: 'already' };
      let outcome;
      try {
        const sent = await sendActivityPhoto(config, recipient.mobile, values, { bytes: photo.bytes, filename: photo.filename, cacheKey: photo.id, cache: mediaCache }, senderChoice);
        outcome = { status: 'Accepted', providerId: sent.id, senderIndex: sent.senderIndex, senderLabel: sent.senderLabel, senderFallback: sent.fallback };
      } catch (error) {
        outcome = error.provider ? { status: 'Failed', failureReason: `WhatsApp code ${error.provider}` } : { status: 'Unconfirmed', failureReason: 'WhatsApp did not answer in time' };
      }
      await store.writeLog(id, classIdOf.get(recipient.studentId), claim, { ...data, attempts: (old?.data?.attempts || 0) + 1, ...outcome }).catch(() => null);
      return outcome.status === 'Accepted' ? { ...base, state: 'sent' } : outcome.status === 'Unconfirmed' ? { ...base, state: 'unconfirmed', reason: outcome.failureReason } : { ...base, state: 'failed', reason: outcome.failureReason };
    }
  } catch (error) {
    return reply(res, error.status || 502, { error: error.status === 401 ? 'पुन्हा लॉगिन करा.' : error.status === 403 ? 'या खात्याला परवानगी नाही.' : 'सेवेशी संपर्क झाला नाही.' });
  }
}
