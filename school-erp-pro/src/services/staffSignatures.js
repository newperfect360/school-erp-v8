import { fallbackClassTeacher, fallbackClerk, fallbackHeadmaster } from './staffFallback.js';

// One place that puts the right person's signature image + name into the
// settings a document renderer receives. Per-teacher signatures uploaded in
// Teacher Directory win; the Settings-page signature is the fallback.
const classKey = value => {
  const text = String(value || '').trim();
  const match = text.match(/(\d{1,2})\s*(?:\/\s*([A-Za-z]))?/);
  return match ? { cls: match[1], div: (match[2] || '').toUpperCase() } : { cls: '', div: '' };
};
export function withStaffSignatures(settings = {}, staff = [], student = {}) {
  const rows = Array.isArray(staff) ? staff : [];
  const wanted = { cls: String(student.className || ''), div: String(student.division || 'A').toUpperCase() };
  const ct = rows.find(r => {
    const key = classKey(r.classTeacher);
    return key.cls && key.cls === wanted.cls && (!key.div || key.div === wanted.div);
  });
  const clerk = rows.find(r => /clerk|लिप[िी]क/i.test(r.designation || ''));
  const head = rows.find(r => /head|principal|मुख्याध्यापक|प्राचार्य/i.test(r.designation || ''));
  return {
    ...settings,
    classTeacherSignature: ct?.signature || settings.classTeacherSignature || '',
    classTeacherName: ct?.name || settings.classTeacherName || fallbackClassTeacher(settings, student.className),
    clerkSignature: clerk?.signature || settings.clerkSignature || '',
    clerkName: clerk?.name || settings.clerkName || fallbackClerk(settings),
    headmasterSignature: head?.signature || settings.headmasterSignature || '',
    headmasterName: head?.name || settings.headmasterName || fallbackHeadmaster(settings),
  };
}
