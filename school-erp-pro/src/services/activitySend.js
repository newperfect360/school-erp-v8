import { cloudEnabled, schoolFirebase } from '../backend/firebaseClient';
import { sharedOperationalEnabled } from '../backend/sharedReadCache';
import { mergeCounts } from '../../../shared/activityPhotos.js';

// Sending happens on the school server (/api/activity-photos). This file
// never sees the WhatsApp key. Uploading activity photos calls
// sendActivityPhotos automatically — there is no separate send step.
export const activitySendAvailable = sharedOperationalEnabled && cloudEnabled;

async function post(body) {
  const { auth, schoolId } = schoolFirebase();
  if (!auth.currentUser) throw Error('पुन्हा लॉगिन करा.');
  const response = await fetch('/api/activity-photos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await auth.currentUser.getIdToken() },
    body: JSON.stringify({ ...body, schoolId }),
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

// studentIds are the deduped representative students (one per parent number);
// the server re-checks audience, numbers and dedupe before sending/queueing.
// Batches stay under the server cap of 40 photo-messages per request.
export async function sendActivityPhotos({ activityId, photoCount, studentIds, schoolName, onProgress = () => {} }) {
  const size = Math.max(1, Math.min(25, Math.floor(40 / Math.max(1, photoCount))));
  let counts = mergeCounts(), mode = 'queued', queueReason = '', done = 0;
  for (let i = 0; i < studentIds.length; i += size) {
    const part = studentIds.slice(i, i + size);
    try {
      const result = await post({ activityId, studentIds: part, schoolName });
      mode = result.mode; queueReason = result.queueReason || '';
      counts = mergeCounts(counts, result.counts);
    } catch (error) {
      // Safe to retry: the server skips messages already accepted/queued.
      error.counts = counts; error.mode = mode; error.queueReason = queueReason;
      throw error;
    }
    done += part.length;
    onProgress({ done, total: studentIds.length, counts, mode, queueReason });
  }
  return { counts, mode, queueReason };
}

export const activitySummary = (counts, mode) => [
  counts.sent && `${counts.sent} फोटो संदेश WhatsApp कडे दिले`,
  counts.already && `${counts.already} आधीच पाठवलेले`,
  counts.queued && `${counts.queued} रांगेत आहेत (WhatsApp सेट झाल्यावर पुन्हा प्रयत्न करा)`,
  counts.failed && `${counts.failed} अयशस्वी`,
  counts.unconfirmed && `${counts.unconfirmed} पोहोचल्याची खात्री नाही`,
  counts.skipped && `${counts.skipped} वगळले (वैध क्रमांक नाही)`,
].filter(Boolean).join(' · ') || (mode === 'queued' ? 'संदेश रांगेत आहेत.' : 'संदेश नाहीत.');
