import { classTeacherNames } from './classTeachers';
import { cloudEnabled, schoolFirebase } from '../backend/firebaseClient';
import { createFirebaseRepository } from '../backend/firebaseRepository';
import { sharedOperationalEnabled } from '../backend/sharedReadCache';
import { configForAttendance } from './attendanceAutomationStore';

// Sending happens on the school server. This file never sees the WhatsApp key.
export const autoAvailable = sharedOperationalEnabled && cloudEnabled;
export const autoKinds = () => { const saved = configForAttendance().autoWhatsApp; return Array.isArray(saved) ? saved : ['Absent']; };
async function post(body) {
  const { auth, schoolId } = schoolFirebase(); if (!auth.currentUser) throw Error('पुन्हा लॉगिन करा.');
  const response = await fetch('/api/parent-messages', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await auth.currentUser.getIdToken() }, body: JSON.stringify({ ...body, schoolId, ...(body.action ? {} : { classTeachers: classTeacherNames() }) }), signal: AbortSignal.timeout(110000) });
  const result = await response.json().catch(() => ({})); if (!response.ok) throw Error(result.error || 'संदेश सेवा उपलब्ध नाही.'); return result;
}
let ready;
export function autoReady() {
  if (!autoAvailable) return Promise.resolve(false);
  // Only a positive answer is cached: after WhatsApp is set up, the next
  // check must see it without a page reload.
  return ready ||= post({ action: 'status' }).then(r => { if (r.ready !== true) ready = undefined; return r.ready === true; }).catch(() => { ready = undefined; return false; });
}
export async function saveAutoKinds(kinds) {
  const repo = createFirebaseRepository(schoolFirebase()); await repo.membership();
  let old = null; try { old = await repo.read('settings', 'attendance-automation'); } catch { /* first save */ }
  await repo.mutate({ collection: 'settings', id: 'attendance-automation', classId: '', expectedVersion: old?.version || 0, data: { ...(old?.data || {}), autoWhatsApp: kinds }, mutationId: crypto.randomUUID() });
}
export async function sendAutomatically({ kind, date, items, text, schoolName, onProgress = () => {} }) {
  const size = ['Result', 'Receipt', 'Document', 'HallTicket'].includes(kind) ? 1 : 5, all = [];
  for (let i = 0; i < items.length; i += size) {
    const batch = items.slice(i, i + size), prepared = [], local = new Map();
    // Per-item isolation: one item whose PDF preparation fails, or one
    // failed batch request, must not lose the remaining items/batches.
    // The sender is chosen server-side; a client senderIndex is dropped.
    await Promise.all(batch.map(async (item, index) => {
      try {
        const { senderIndex: _droppedSenderIndex, prepare, ...rest } = item;
        prepared[index] = prepare ? { ...rest, ...await prepare() } : rest;
        delete prepared[index].senderIndex;
      } catch { local.set(index, { studentId: item.studentId, state: 'failed', reason: 'PDF तयार झाली नाही. पुन्हा प्रयत्न करा.' }); }
    }));
    const toSend = prepared.filter(Boolean);
    let serverResults = [];
    if (toSend.length) {
      try { serverResults = (await post({ kind, date, text, schoolName, items: toSend })).results || []; }
      catch (error) { serverResults = toSend.map(item => ({ studentId: item.studentId, state: 'failed', reason: error.message })); }
    }
    let cursor = 0;
    batch.forEach((item, index) => {
      if (local.has(index)) { all.push(local.get(index)); return; }
      all.push(serverResults[cursor++] || { studentId: item.studentId, state: 'failed', reason: 'संदेश सेवा उपलब्ध नाही.' });
    });
    onProgress(all.length, items.length);
  }
  return all;
}
export const summary = results => {
  const n = state => results.filter(r => r.state === state).length;
  const reasons = state => [...new Set(results.filter(r => r.state === state).map(r => r.reason).filter(Boolean))].join(', ');
  return [
    n('sent') && `${n('sent')} संदेश WhatsApp कडे दिले`,
    n('already') && `${n('already')} आधीच पाठवलेले`,
    n('queued') && `${n('queued')} रांगेत आहेत (WhatsApp सेट झाल्यावर पुन्हा प्रयत्न करा; अजून पाठवलेले नाहीत)`,
    n('sending') && `${n('sending')} पाठवत आहे`,
    n('unconfirmed') && `${n('unconfirmed')} पोहोचल्याची खात्री नाही (${reasons('unconfirmed')})`,
    n('skipped') && `${n('skipped')} वगळले (${reasons('skipped')})`,
    n('failed') && `${n('failed')} अयशस्वी (${reasons('failed')})`,
  ].filter(Boolean).join(' · ');
};
export async function afterFinalSubmit(rows, date, today) {
  // No autoReady gate: when WhatsApp is not set up yet the server queues the
  // attendance messages as Queued logs (honestly reported queued) instead of
  // dropping them, and they stay retryable on a later day.
  if (date !== today || !autoAvailable) return '';
  const all = [];
  for (const kind of autoKinds()) {
    const items = rows.filter(r => r.status === kind).map(r => ({ studentId: r.studentId, attendanceId: r.id, key: ['parent-send', kind, date, '', r.studentId].join('|') }));
    if (!items.length) continue;
    try { all.push(...await sendAutomatically({ kind, date, items })); }
    catch (error) { all.push(...items.map(item => ({ studentId: item.studentId, state: 'failed', reason: error.message }))); }
  }
  return all.length ? summary(all) : '';
}
