import { cloudEnabled, schoolFirebase } from '../backend/firebaseClient';
import { createFirebaseRepository } from '../backend/firebaseRepository';
import { sharedOperationalEnabled } from '../backend/sharedReadCache';
import { configForAttendance } from './attendanceAutomationStore';

// Sending happens on the school server. This file never sees the WhatsApp key.
export const autoAvailable = sharedOperationalEnabled && cloudEnabled;
export const autoKinds = () => { const saved = configForAttendance().autoWhatsApp; return Array.isArray(saved) ? saved : ['Absent']; };
async function post(body) {
  const { auth, schoolId } = schoolFirebase(); if (!auth.currentUser) throw Error('पुन्हा लॉगिन करा.');
  const response = await fetch('/api/parent-messages', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await auth.currentUser.getIdToken() }, body: JSON.stringify({ ...body, schoolId }), signal: AbortSignal.timeout(110000) });
  const result = await response.json().catch(() => ({})); if (!response.ok) throw Error(result.error || 'संदेश सेवा उपलब्ध नाही.'); return result;
}
let ready;
export function autoReady() { if (!autoAvailable) return Promise.resolve(false); return ready ||= post({ action: 'status' }).then(r => r.ready === true).catch(() => { ready = undefined; return false; }); }
export async function saveAutoKinds(kinds) {
  const repo = createFirebaseRepository(schoolFirebase()); await repo.membership();
  let old = null; try { old = await repo.read('settings', 'attendance-automation'); } catch { /* first save */ }
  await repo.mutate({ collection: 'settings', id: 'attendance-automation', classId: '', expectedVersion: old?.version || 0, data: { ...(old?.data || {}), autoWhatsApp: kinds }, mutationId: crypto.randomUUID() });
}
export async function sendAutomatically({ kind, date, items, text, schoolName, onProgress = () => {} }) {
  const size = ['Result', 'Receipt', 'Document'].includes(kind) ? 1 : 5, all = [];
  for (let i = 0; i < items.length; i += size) {
    const part = await Promise.all(items.slice(i, i + size).map(async item => item.prepare ? { ...item, ...await item.prepare(), prepare: undefined } : item));
    try { all.push(...(await post({ kind, date, text, schoolName, items: part })).results); }
    catch (error) { error.results = all; throw error; } // Safe to run again: the server skips messages already sent.
    onProgress(all.length, items.length);
  }
  return all;
}
export const summary = results => { const n = state => results.filter(r => r.state === state).length; return [`${n('sent')} संदेश WhatsApp कडे दिले`, n('already') && `${n('already')} आधीच पाठवलेले`, n('skipped') && `${n('skipped')} वगळले (${[...new Set(results.filter(r => r.state === 'skipped').map(r => r.reason))].join(', ')})`, n('failed') && `${n('failed')} अयशस्वी (${[...new Set(results.filter(r => r.state === 'failed').map(r => r.reason))].join(', ')})`].filter(Boolean).join(' · '); };
export async function afterFinalSubmit(rows, date, today) {
  if (date !== today || !await autoReady()) return '';
  const all = []; for (const kind of autoKinds()) { const items = rows.filter(r => r.status === kind).map(r => ({ studentId: r.studentId, attendanceId: r.id, key: ['parent-send', kind, date, '', r.studentId].join('|') })); if (items.length) all.push(...await sendAutomatically({ kind, date, items })); }
  return all.length ? summary(all) : '';
}
