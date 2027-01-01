import { classTeacherNames } from './classTeachers';
import { cloudEnabled, schoolFirebase } from '../backend/firebaseClient';
import { sharedOperationalEnabled } from '../backend/sharedReadCache';
import { mergeMessageResult, statusCounts } from '../../../shared/activityPhotos.js';

// Sending happens on the school server (/api/activity-photos). This file
// never sees the WhatsApp key. Uploading activity photos calls
// sendActivityPhotos automatically — there is no separate send step.
// Parents (chosen audience) and ALL staff (Headmaster, teachers,
// non-teaching) receive the photos; the server re-reads staff records
// itself, so this file only says how many staff slices to request.
export const activitySendAvailable = sharedOperationalEnabled && cloudEnabled;

async function post(body) {
  const { auth, schoolId } = schoolFirebase();
  if (!auth.currentUser) throw Error('पुन्हा लॉगिन करा.');
  const response = await fetch('/api/activity-photos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await auth.currentUser.getIdToken() },
    body: JSON.stringify({ ...body, schoolId, ...(body.action ? {} : { classTeachers: classTeacherNames() }) }),
    signal: AbortSignal.timeout(110000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(result.error || 'फोटो संदेश सेवा उपलब्ध नाही.');
  return result;
}

export async function activityWhatsAppStatus() {
  if (!activitySendAvailable) return { ready: false, activityReady: false, templateConfigured: false, local: true };
  try { return await post({ action: 'status' }); }
  catch { return { ready: false, activityReady: false, templateConfigured: false, unreachable: true }; }
}

// studentIds are the deduped representative students (one per parent
// number); staffCount is the preview count of staff with a number. The
// server re-checks audience, numbers, staff records and dedupe before
// sending/queueing. Batches stay under the server cap of 40 photo-messages
// per request: parent batches first, then staff slices by offset into the
// server-sorted staff list. A number that is both parent and staff is sent
// once (server log id); results are deduped here by message key so the
// counts shown are unique photo-messages, matching the preview.
export async function sendActivityPhotos({ activityId, photoCount, studentIds, staffCount = 0, schoolName, onProgress = () => {} }) {
  const size = Math.max(1, Math.min(25, Math.floor(40 / Math.max(1, photoCount))));
  const calls = [];
  for (let i = 0; i < studentIds.length; i += size) calls.push({ studentIds: studentIds.slice(i, i + size), units: Math.min(size, studentIds.length - i) });
  for (let offset = 0; offset < staffCount; offset += size) calls.push({ studentIds: [], staffOffset: offset, units: Math.min(size, staffCount - offset) });
  // Staff slices cover up to this offset; if the server reports more staff
  // with numbers than the preview knew (stale preview), slices are extended
  // so no staff member is missed.
  let staffCovered = Math.ceil(staffCount / size) * size;
  let total = studentIds.length + staffCount;
  const byMessage = new Map();
  let mode = 'queued', queueReason = '', done = 0, staffMissingNames = [], staffMissingCount = 0, firstError = null;
  const counts = () => statusCounts([...byMessage.values()]);
  for (let index = 0; index < calls.length; index++) {
    const call = calls[index];
    try {
      const result = await post({ activityId, ...call, schoolName });
      mode = result.mode; queueReason = result.queueReason || '';
      staffMissingNames = result.staffMissingNames || staffMissingNames;
      staffMissingCount = result.staffMissingCount ?? staffMissingCount;
      while (Number.isInteger(result.staffTotalRecipients) && result.staffTotalRecipients > staffCovered) {
        calls.push({ studentIds: [], staffOffset: staffCovered, units: Math.min(size, result.staffTotalRecipients - staffCovered) });
        total += Math.min(size, result.staffTotalRecipients - staffCovered);
        staffCovered += size;
      }
      for (const row of result.results || []) {
        const key = row.messageKey ? `${row.photoId}:${row.messageKey}` : `skipped:${row.studentId || row.staffId}`;
        // 'already' never upgrades an unconfirmed message to sent.
        mergeMessageResult(byMessage, key, row);
      }
    } catch (error) {
      // Per-batch isolation: one failed batch does not stop the remaining
      // parent/staff batches. The first error is reported at the end with
      // the counts earned; retry is safe (server skips accepted/queued).
      firstError ||= error;
    }
    done += call.units;
    onProgress({ done, total, counts: counts(), mode, queueReason });
  }
  if (firstError) {
    firstError.counts = counts(); firstError.mode = mode; firstError.queueReason = queueReason;
    throw firstError;
  }
  return { counts: counts(), mode, queueReason, staffMissingNames, staffMissingCount };
}

export const activitySummary = (counts, mode) => [
  counts.sent && `${counts.sent} फोटो संदेश WhatsApp कडे दिले`,
  counts.already && `${counts.already} आधीच पाठवलेले`,
  counts.queued && `${counts.queued} रांगेत आहेत (WhatsApp सेट झाल्यावर पुन्हा प्रयत्न करा)`,
  counts.failed && `${counts.failed} अयशस्वी`,
  counts.unconfirmed && `${counts.unconfirmed} पोहोचल्याची खात्री नाही`,
  counts.sending && `${counts.sending} पाठवत आहे`,
  counts.skipped && `${counts.skipped} वगळले (वैध क्रमांक नाही)`,
].filter(Boolean).join(' · ') || (mode === 'queued' ? 'संदेश रांगेत आहेत.' : 'संदेश नाहीत.');
