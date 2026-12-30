// Shared activity-photo logic: the Activities page (recipient preview), the
// /api/activity-photos endpoint (server-side re-check before sending) and the
// tests all use these exact functions, so the preview count a teacher sees is
// the count the server will act on. No browser or server APIs in here.

export const ACTIVITY_CLASSES = ['8', '9', '10', '11', '12'];
export const MAX_ACTIVITY_PHOTOS = 10;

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
  const school = cleanText(schoolName, 160) || 'शाळा';
  const details = activityDetails({ title, date, description, photoIndex, photoCount });
  return `${school} — ${details}`;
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
  const school = cleanText(schoolName, 160) || 'शाळा';
  return {
    school: senderLabel ? cleanText(`${school} — ${senderLabel}`, 200) : school,
    details: activityDetails({ title, date, description, photoIndex, photoCount }),
  };
}

export function validateActivityInput({ title, date, description, wholeSchool, classes, photoCount } = {}) {
  if (!cleanText(title, 160)) return 'कार्यक्रमाचे शीर्षक लिहा.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return 'कार्यक्रमाचा दिनांक निवडा.';
  if (cleanText(description, 600).length > 500) return 'वर्णन ५०० अक्षरांपेक्षा कमी ठेवा.';
  const audience = normalizeAudience({ wholeSchool, classes });
  if (!audience.wholeSchool && !audience.classes.length) return 'संपूर्ण शाळा किंवा किमान एक इयत्ता निवडा.';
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

// One-word status for an activity, from its message counts.
export function activityStatus(counts = {}) {
  const { sent = 0, queued = 0, failed = 0, already = 0, unconfirmed = 0, sending = 0, total = 0 } = counts;
  if (!total) return 'draft';
  if (sending) return 'sending';
  if (queued && !sent && !already) return 'queued';
  if (failed && !sent && !already && !queued) return 'failed';
  if (sent + already >= total) return 'sent';
  if (queued || failed || unconfirmed) return 'partial';
  return 'sent';
}

export const activityStatusLabel = (status, language = 'mr') => ({
  draft: ['Draft', 'मसुदा'],
  sending: ['Sending…', 'पाठवत आहे…'],
  queued: ['Queued — WhatsApp not set up yet', 'रांगेत आहे — WhatsApp अजून सेट नाही'],
  sent: ['Sent to parents & staff', 'पालक व कर्मचाऱ्यांना पाठवले'],
  partial: ['Partly sent — retry pending', 'काही पाठवले — उरलेले पुन्हा प्रयत्न करा'],
  failed: ['Failed — retry', 'अयशस्वी — पुन्हा प्रयत्न करा'],
}[status] || [status, status])[language === 'mr' ? 1 : 0];
