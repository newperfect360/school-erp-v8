// Shared activity-photo logic: the Activities page (recipient preview), the
// /api/activity-photos endpoint (server-side re-check before sending) and the
// tests all use these exact functions, so the preview count a teacher sees is
// the count the server will act on. No browser or server APIs in here.

export const ACTIVITY_CLASSES = ['8', '9', '10', '11', '12'];
export const MAX_ACTIVITY_PHOTOS = 10;
// Preset storage folders for common school programs/jayantis; custom folders
// can be added. Each folder belongs to one academic year, so the same event
// in a different year is a separate folder with its own photos.
export const ACTIVITY_FOLDER_PRESETS = [
  'महात्मा फुले जयंती', 'डॉ. बाबासाहेब आंबेडकर जयंती', 'छत्रपती शिवाजी महाराज जयंती',
  'सावित्रीबाई फुले जयंती', 'गांधी जयंती', 'शिक्षक दिन', 'बाल दिन',
  '१५ ऑगस्ट', '२६ जानेवारी', 'पालक सभा', 'वृक्षारोपण',
  'वार्षिक स्नेहसंमेलन', 'क्रीडा दिन', 'विज्ञान प्रदर्शन', 'इतर शैक्षणिक कार्यक्रम',
];
export const cleanFolderName = value => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);

// Academic year "2026-27" (June-May). Invalid/legacy values normalize to ''
// so folders created before year tagging keep working as year-less folders.
export function normalizeAcademicYear(value) {
  const m = /^(\d{4})[-–](\d{2}|\d{4})$/.exec(String(value ?? '').trim());
  if (!m) return '';
  const y = Number(m[1]);
  return Number(m[2]) === (y + 1) % 100 || Number(m[2]) === y + 1 ? `${y}-${String(y + 1).slice(-2)}` : '';
}
export function academicYearForDate(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getMonth() >= 5 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}-${String(y + 1).slice(-2)}`;
}
export const folderAcademicYear = folder => normalizeAcademicYear(folder?.academicYear);
// Same name + same year = same folder; same name in another year is separate.
// A year-less legacy folder only matches a year-less lookup.
export const findActivityFolder = (folders, name, academicYear) => (folders || []).find(f =>
  cleanFolderName(f.name) === cleanFolderName(name)
  && folderAcademicYear(f) === normalizeAcademicYear(academicYear)) || null;
// Year filter: 'all' shows everything; a specific year shows that year's
// folders plus year-less legacy folders (so old stored photos never vanish).
export const folderMatchesYear = (folder, yearFilter) => !yearFilter || yearFilter === 'all'
  || !folderAcademicYear(folder) || folderAcademicYear(folder) === normalizeAcademicYear(yearFilter);

// --- ZIP backup (store method, no dependency) ---
const crcTable = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c; }
  return table;
})();
export function crc32(bytes) {
  let crc = -1;
  for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 0xff];
  return (crc ^ -1) >>> 0;
}
export const safeZipPath = value => String(value ?? '').split('/').map(part =>
  part.replace(/[\\:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim().replace(/^\.+$/, '')).filter(Boolean).join('/') || 'photo.jpg';
export function dataUriToBytes(src) {
  const m = /^data:[^;,]*;base64,(.*)$/s.exec(String(src ?? ''));
  if (!m) return null;
  const binary = atob(m[1].replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
// entries: [{ name, data: Uint8Array }] -> ZIP bytes (UTF-8 names, stored).
export function createZipBytes(entries) {
  const encoder = new TextEncoder();
  const chunks = [], central = [];
  let offset = 0;
  const seen = new Map();
  for (const entry of entries || []) {
    if (!entry?.data?.length) continue;
    let name = safeZipPath(entry.name);
    const count = (seen.get(name) || 0) + 1; seen.set(name, count);
    if (count > 1) name = name.replace(/(\.[^/.]+)?$/, ` (${count})$1`);
    const nameBytes = encoder.encode(name);
    const crc = crc32(entry.data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 filename flag
    local.setUint32(14, crc, true);
    local.setUint32(18, entry.data.length, true); local.setUint32(22, entry.data.length, true);
    local.setUint16(26, nameBytes.length, true);
    chunks.push(new Uint8Array(local.buffer), nameBytes, entry.data);
    const head = new DataView(new ArrayBuffer(46));
    head.setUint32(0, 0x02014b50, true); head.setUint16(4, 20, true); head.setUint16(6, 20, true);
    head.setUint16(8, 0x0800, true); head.setUint32(16, crc, true);
    head.setUint32(20, entry.data.length, true); head.setUint32(24, entry.data.length, true);
    head.setUint16(28, nameBytes.length, true); head.setUint32(42, offset, true);
    central.push(new Uint8Array(head.buffer), nameBytes);
    offset += 30 + nameBytes.length + entry.data.length;
  }
  const centralSize = central.reduce((sum, c) => sum + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, seen.size ? [...seen.values()].reduce((a, b) => a + b, 0) : 0, true);
  end.setUint16(10, end.getUint16(8, true), true);
  end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
  const all = [...chunks, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((sum, c) => sum + c.length, 0));
  let at = 0; for (const chunk of all) { out.set(chunk, at); at += chunk.length; }
  return out;
}
// Split a folder's photos into sendable chunks (server cap per activity).
export const chunkPhotoIds = (ids, size = MAX_ACTIVITY_PHOTOS) => { const list=[...new Set((ids||[]).filter(Boolean))]; const out=[]; for(let i=0;i<list.length;i+=size) out.push(list.slice(i,i+size)); return out; };

// Keep in sync with inactiveStatuses in school-erp-pro/src/services/studentLifecycle.js.
const inactiveStatuses = ['Passed Out', 'School Completed', 'School Left', 'Transferred', 'TC/LC Issued', 'Suspended', 'Archived', 'Inactive', 'Transfer', 'Leaving', 'Exit'];
export const isActiveStudent = s => !!s && !s.archivedAt && !inactiveStatuses.includes(s.status);

// Indian mobile numbers only, same rule as the parent-message endpoint:
// a malformed number is rejected, never silently trimmed to 10 digits.
export const normalizeMobile = value => {
  const n = String(value ?? '').replace(/[\s()-]/g, '');
  return /^(?:\+?91)?[6-9]\d{9}$/.test(n) ? '+91' + n.slice(-10) : '';
};

// The one parent number a message goes to for a student. WhatsApp fields are
// preferred over plain mobile fields for the same person, the student's
// primaryNotificationContact wins when set, and the generic WhatsApp field is
// a fallback before the legacy primary mobile.
export function parentContactOf(s) {
  if (!s) return null;
  const list = [
    ['father', s.fatherName, s.fatherWhatsapp, s.fatherMobile],
    ['mother', s.motherName, s.motherWhatsapp, s.motherMobile],
    ['whatsapp', s.guardianName || s.fatherName || s.motherName, s.whatsapp],
    ['guardian', s.guardianName, s.guardianMobile],
    ['primary', s.guardianName, s.mobile],
  ];
  const first = s.primaryNotificationContact;
  list.sort((a, b) => (b[0] === first) - (a[0] === first));
  for (const [id, name, ...numbers] of list) {
    for (const value of numbers) {
      const mobile = normalizeMobile(value);
      if (mobile) return { id, name: name || '', mobile };
    }
  }
  return null;
}

// Audience is either the whole school or a chosen set of classes 8-12.
export function normalizeAudience(input = {}) {
  const wholeSchool = input.wholeSchool === true;
  const classes = wholeSchool ? [] : [...new Set((Array.isArray(input.classes) ? input.classes : []).map(c => String(c).trim()))]
    .filter(c => ACTIVITY_CLASSES.includes(c))
    .sort((a, b) => ACTIVITY_CLASSES.indexOf(a) - ACTIVITY_CLASSES.indexOf(b));
  return { wholeSchool, classes };
}

export const audienceIncludes = (audience, className) => {
  const a = normalizeAudience(audience);
  return a.wholeSchool ? true : a.classes.includes(String(className ?? '').trim());
};

export const audienceLabel = (audience, language = 'mr') => {
  const a = normalizeAudience(audience);
  if (a.wholeSchool) return language === 'mr' ? 'संपूर्ण शाळा' : 'Whole school';
  return a.classes.map(c => (language === 'mr' ? `इयत्ता ${c}` : `Class ${c}`)).join(', ');
};

// Staff always receive activity photos too — Headmaster, every teacher and
// non-teaching staff — whatever the parent audience is. Staff records live
// in the teachers collection (kind teacher/staff; other kinds there are
// registers like staff_attendance and never recipients). UDISE imports carry
// masked mobiles only, so a staff member without a filled mobile/WhatsApp
// number is reported as missing, never guessed from the masked value.
const inactiveStaffStatuses = ['Archived', 'Inactive', 'Left', 'Retired', 'Transferred', 'Suspended', 'School Left'];
export const isActiveStaff = s => !!s && !s.archivedAt && s.active !== false
  && !inactiveStaffStatuses.includes(s.status)
  && ['', 'teacher', 'staff'].includes(String(s.kind || ''));

export const isHeadmaster = s => /headmaster|principal|मुख्याध्यापक/i.test(`${s?.designation || ''} ${s?.role || ''}`);

// The one staff number a message goes to: WhatsApp field preferred.
export function staffContactOf(s) {
  if (!s) return null;
  for (const [id, value] of [['whatsapp', s.whatsapp], ['whatsapp', s.whatsappMobile], ['mobile', s.mobile]]) {
    const mobile = normalizeMobile(value);
    if (mobile) return { id, mobile };
  }
  return null;
}

// All active staff with a usable number, one message per number (two staff
// sharing a number receive the photos once). Headmaster first, then by name,
// so server-side slicing of this list is stable between batches.
export function selectStaffRecipients(staff) {
  const active = (staff || []).filter(isActiveStaff)
    .sort((a, b) => (isHeadmaster(b) - isHeadmaster(a))
      || String(a.name || '').localeCompare(String(b.name || ''))
      || String(a.id || '').localeCompare(String(b.id || '')));
  const byMobile = new Map(), missing = [];
  for (const s of active) {
    const contact = staffContactOf(s);
    if (!contact) {
      missing.push({ id: s.id, name: s.name || '', designation: s.designation || '', staffType: s.staffType || '' });
      continue;
    }
    const existing = byMobile.get(contact.mobile);
    if (existing) { existing.staffIds.push(s.id); existing.staffNames.push(s.name || ''); }
    else byMobile.set(contact.mobile, {
      recipientType: 'staff', mobile: contact.mobile, contactType: contact.id,
      staffId: s.id, staffName: s.name || '', designation: s.designation || '', staffType: s.staffType || '',
      headmaster: isHeadmaster(s), staffIds: [s.id], staffNames: [s.name || ''],
    });
  }
  const recipients = [...byMobile.values()];
  return {
    recipients, recipientCount: recipients.length, staffTotal: active.length,
    missing, missingCount: missing.length,
    sharedNumberStaff: active.length - missing.length - recipients.length,
  };
}

// Recipients for an audience: active students in the audience, one message
// per parent number. Siblings sharing a number receive the photos once; the
// representative student (first seen) carries the log record.
export function selectRecipients(students, audience) {
  const a = normalizeAudience(audience);
  const inAudience = (students || []).filter(s => isActiveStudent(s) && audienceIncludes(a, s.className));
  const byMobile = new Map(), withoutNumber = [];
  for (const s of inAudience) {
    const contact = parentContactOf(s);
    if (!contact) { withoutNumber.push(s); continue; }
    const existing = byMobile.get(contact.mobile);
    if (existing) {
      existing.studentIds.push(s.id);
      if (!existing.classes.includes(String(s.className))) existing.classes.push(String(s.className));
    } else {
      byMobile.set(contact.mobile, {
        recipientType: 'parent', mobile: contact.mobile, parentName: contact.name, contactType: contact.id,
        studentId: s.id, studentName: s.student_name_mr || s.name || '', className: String(s.className ?? ''), division: s.division || '',
        studentIds: [s.id], classes: [String(s.className ?? '')],
      });
    }
  }
  const recipients = [...byMobile.values()];
  return {
    recipients,
    audienceStudents: inAudience.length,
    recipientCount: recipients.length,
    withoutNumberCount: withoutNumber.length,
    withoutNumberIds: withoutNumber.map(s => s.id),
    sharedNumberStudents: inAudience.length - withoutNumber.length - recipients.length,
  };
}

// Everyone who receives an activity: parents of the chosen audience PLUS all
// active staff, deduped across both by number — a teacher who is also a
// parent in the audience gets each photo once. The parent record carries the
// log for a shared number, marked recipientTypes ['parent', 'staff'].
export function selectActivityRecipients(students, staff, audience) {
  const parents = selectRecipients(students, audience);
  const staffSelection = selectStaffRecipients(staff);
  const byMobile = new Map();
  for (const r of parents.recipients) byMobile.set(r.mobile, { ...r, recipientTypes: ['parent'] });
  let sharedParentStaff = 0;
  for (const r of staffSelection.recipients) {
    const existing = byMobile.get(r.mobile);
    if (existing) {
      sharedParentStaff += 1;
      existing.recipientTypes.push('staff');
      existing.staffId = r.staffId; existing.staffName = r.staffName; existing.designation = r.designation;
    } else byMobile.set(r.mobile, { ...r, recipientTypes: ['staff'] });
  }
  const recipients = [...byMobile.values()];
  return {
    recipients, recipientCount: recipients.length,
    parents, parentCount: parents.recipientCount,
    staff: staffSelection, staffCount: staffSelection.recipientCount,
    staffMissing: staffSelection.missing, staffMissingCount: staffSelection.missingCount,
    sharedParentStaff,
    audienceStudents: parents.audienceStudents,
    withoutNumberCount: parents.withoutNumberCount,
    sharedNumberStudents: parents.sharedNumberStudents,
  };
}

const cleanText = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
export const showDate = date => /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? date.split('-').reverse().join('/') : String(date || '');

// Caption always starts with the school name so parents recognise the sender
// at once (standing preference for every parent message).
export function activityCaption({ schoolName, title, date, description, photoIndex, photoCount } = {}) {
  // No invented fallback name: a missing school name stays visibly missing in
  // the preview, and the server refuses to send/queue without one.
  const school = cleanText(schoolName, 160);
  const details = activityDetails({ title, date, description, photoIndex, photoCount });
  return school ? `${school} — ${details}` : details;
}

export function activityDetails({ title, date, description, photoIndex, photoCount } = {}) {
  const head = [cleanText(title, 160), showDate(date) ? `(${showDate(date)})` : ''].filter(Boolean).join(' ');
  const body = cleanText(description, 500);
  const photo = photoCount > 1 && photoIndex ? ` (छायाचित्र ${photoIndex}/${photoCount})` : '';
  return [head, body].filter(Boolean).join(' — ') + photo;
}

// Body parameters for the perfectedu_activity template (image header).
// {{1}} is the school name, so the message starts with the school name.
export function activityTemplateValues({ schoolName, senderLabel, title, date, description, photoIndex, photoCount } = {}) {
  const school = cleanText(schoolName, 160);
  return {
    school: school && senderLabel ? cleanText(`${school} — ${senderLabel}`, 200) : school,
    details: activityDetails({ title, date, description, photoIndex, photoCount }),
  };
}

export function validateActivityInput({ title, date, description, wholeSchool, classes, photoCount, mode } = {}) {
  if (!cleanText(title, 160)) return 'कार्यक्रमाचे शीर्षक लिहा.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return 'कार्यक्रमाचा दिनांक निवडा.';
  if (cleanText(description, 600).length > 500) return 'वर्णन ५०० अक्षरांपेक्षा कमी ठेवा.';
  const audience = normalizeAudience({ wholeSchool, classes });
  // Store-only uploads need no audience; it is chosen later when sending.
  if (mode !== 'store' && !audience.wholeSchool && !audience.classes.length) return 'संपूर्ण शाळा किंवा किमान एक इयत्ता निवडा.';
  if (!Number.isInteger(photoCount) || photoCount < 1) return 'किमान एक JPG फोटो निवडा.';
  if (photoCount > MAX_ACTIVITY_PHOTOS) return `एका वेळी जास्तीत जास्त ${MAX_ACTIVITY_PHOTOS} फोटो अपलोड करा.`;
  return '';
}

// Counts from per-message states/results or stored log statuses.
export function statusCounts(rows = []) {
  const counts = { sent: 0, queued: 0, failed: 0, already: 0, skipped: 0, unconfirmed: 0, sending: 0, total: 0 };
  for (const row of rows) {
    const state = row?.state || ({ Accepted: 'sent', Queued: 'queued', Failed: 'failed', Unconfirmed: 'unconfirmed', Sending: 'sending' })[row?.status] || row?.status;
    if (state in counts && state !== 'total') counts[state] += 1;
    counts.total += 1;
  }
  return counts;
}

export function mergeCounts(...list) {
  const counts = statusCounts([]);
  for (const item of list) for (const key of Object.keys(counts)) counts[key] += Number(item?.[key]) || 0;
  return counts;
}

// One-word status for an activity, from its message counts. Skipped
// recipients (no valid number) are NOT sent: any skipped/queued/failed/
// unconfirmed remainder makes the activity partial, never 'sent'.
export function activityStatus(counts = {}) {
  const { sent = 0, queued = 0, failed = 0, already = 0, unconfirmed = 0, sending = 0, skipped = 0, total = 0 } = counts;
  if (!total) return 'draft';
  if (sending) return 'sending';
  if (sent + already >= total && !queued && !failed && !unconfirmed && !skipped) return 'sent';
  if (queued && !sent && !already && !failed && !unconfirmed && !skipped) return 'queued';
  if (failed && !sent && !already && !queued && !unconfirmed && !skipped) return 'failed';
  return 'partial';
}

export const activityStatusLabel = (status, language = 'mr') => ({
  draft: ['Draft', 'मसुदा'],
  stored: ['Stored only — not sent', 'फक्त साठवले — पाठवले नाही'],
  sending: ['Sending…', 'पाठवत आहे…'],
  queued: ['Queued — WhatsApp not set up yet', 'रांगेत आहे — WhatsApp अजून सेट नाही'],
  sent: ['Sent to parents & staff', 'पालक व कर्मचाऱ्यांना पाठवले'],
  partial: ['Partly sent — retry pending', 'काही पाठवले — उरलेले पुन्हा प्रयत्न करा'],
  failed: ['Failed — retry', 'अयशस्वी — पुन्हा प्रयत्न करा'],
}[status] || [status, status])[language === 'mr' ? 1 : 0];

// Retry must stay visible while anything is still owed: queued, failed,
// unconfirmed, skipped (no number yet), a stale 'sending', or recipients
// currently missing a number — even when everything else already went.
export function activityNeedsRetry(counts = {}, status = '', missingCount = 0) {
  if (status === 'stored') return false;
  return missingCount > 0
    || (counts.queued || 0) > 0 || (counts.failed || 0) > 0
    || (counts.unconfirmed || 0) > 0 || (counts.skipped || 0) > 0
    || (counts.sending || 0) > 0
    || ['queued', 'partial', 'failed', 'sending'].includes(status);
}

// Merging per-message results for the same photo+number seen in two batches
// (parent batch, then staff slice). An 'already' row must never upgrade an
// unconfirmed message to sent: unconfirmed outranks already, and only a real
// 'sent' outranks unconfirmed.
const stateRank = { sent: 6, unconfirmed: 5, queued: 4, failed: 3, sending: 2, already: 1, skipped: 0 };
export function mergeMessageResult(byMessage, key, row) {
  const old = byMessage.get(key);
  if (!old || (stateRank[row.state] ?? 0) > (stateRank[old.state] ?? 0)) byMessage.set(key, row);
  return byMessage;
}

// Sending/Unconfirmed logs carry a lease so a crashed or timed-out attempt
// does not block the message forever. A fresh Sending is in flight on
// another device; once its lease expires a retry may claim it (the claim
// write is version-checked, so two retries cannot both send). Unconfirmed
// (message stage, no provider answer) may already have been delivered, so
// it only becomes retryable after a longer wait. Legacy logs without lease
// fields fall back to initiatedAt; with no usable timestamp they are treated
// as expired rather than stuck forever.
export const SENDING_LEASE_MS = 10 * 60 * 1000;
export const UNCONFIRMED_RETRY_MS = 30 * 60 * 1000;
const timeOf = value => { const t = Date.parse(value || ''); return Number.isFinite(t) ? t : NaN; };
export function logRetryDecision(data, now = Date.now()) {
  const status = data?.status || '';
  if (!status) return { blocked: false, state: '' };
  if (status === 'Accepted') return { blocked: true, state: 'already', reason: 'आधीच पाठवलेला' };
  if (status === 'Queued' || status === 'Failed') return { blocked: false, state: status === 'Queued' ? 'queued' : 'failed' };
  if (status === 'Sending') {
    const expiry = timeOf(data.leaseExpiresAt) || (timeOf(data.sendingSince || data.initiatedAt) + SENDING_LEASE_MS);
    return expiry > now
      ? { blocked: true, state: 'sending', reason: 'संदेश पाठवत आहे' }
      : { blocked: false, state: 'sending', expired: true };
  }
  if (status === 'Unconfirmed') {
    const retryAt = timeOf(data.retryAfter || data.leaseExpiresAt) || (timeOf(data.unconfirmedAt || data.initiatedAt) + UNCONFIRMED_RETRY_MS);
    return retryAt > now
      ? { blocked: true, state: 'unconfirmed', reason: 'आधीचा संदेश पोहोचला का खात्री नाही' }
      : { blocked: false, state: 'unconfirmed', expired: true };
  }
  // Unknown status on our deterministic log id: never resend blindly.
  return { blocked: true, state: 'already', reason: 'आधीच नोंद आहे' };
}
