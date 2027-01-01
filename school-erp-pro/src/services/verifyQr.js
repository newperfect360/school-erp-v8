// Public QR verification links printed on school documents.
//
// A scanned QR opens https://www.perfectedu.co.in/verify?d=<payload> where
// the payload is base64url(JSON with short keys), UTF-8 safe so Marathi
// names survive. It carries only what is already printed on the document
// (school, document, student name, class/division, GR/PEN, roll, date,
// serial, a short extra line) — never Aadhaar, mobile numbers or date of
// birth, even if the caller hands us a full student record.

export const VERIFY_BASE_URL = 'https://www.perfectedu.co.in/verify';

// Short payload keys -> decoded field names.
const FIELDS = {
  s: 'school', d: 'doc', n: 'name', c: 'className', t: 'division',
  g: 'grPen', r: 'roll', dt: 'date', sr: 'serial', x: 'extra',
};

// Anything that must never ride in a public QR, in English or Marathi.
const SENSITIVE_KEY = /aadha+r|uid|mobile|phone|whatsapp|contact|dob|birth|जन्म|आधार|मोबाईल|फोन|संपर्क/i;
const SENSITIVE_LINE = /aadha+r|mobile|whatsapp|\bdob\b|date of birth|जन्मतारीख|जन्मदिनांक|आधार|मोबाईल/i;

const text = value => String(value ?? '').replace(/[\uE000-\uE0FF]/g, '').replace(/\s+/g, ' ').trim();

// Lossless compaction so the QR stays low-density enough to scan from
// print: known document names travel as short codes, and common long
// school phrases as single private-use characters. decodeVerifyPayload
// expands both back to the full printed text.
const DOC_CODES = {
  'शाळा सोडल्याचे प्रमाणपत्र': 'lc', 'बोनाफाईड प्रमाणपत्र': 'bona',
  'उपस्थिती प्रमाणपत्र': 'att', 'प्रवेश पत्रक': 'adm1', 'प्रवेश अर्ज': 'adm2',
  'विद्यार्थी प्रवेश निर्गम प्रमाणे नोंदणी रजिस्टर': 'gr', 'निकाल पत्रक': 'res',
  'Student ID Card': 'id', 'Bonafide Certificate': 'bona', 'Leaving Certificate': 'lc',
  'Character Certificate': 'char', 'Study Certificate': 'study', 'Marksheet': 'mark',
  'Annual Result': 'res', 'प्रगतीपत्रक': 'prog', 'Progress Card': 'prog', 'Attendance Certificate': 'att',
  'Admission Form': 'adm1', 'Admission Application': 'adm2',
  'General Register Extract': 'gr', 'Sports Certificate': 'sport',
  'Achievement Certificate': 'ach', 'Scholarship Form': 'schol',
};
const DOC_NAMES = {};
for (const [name, code] of Object.entries(DOC_CODES)) DOC_NAMES[code] ??= name; // Marathi name wins
const PHRASES = [
  'माध्यमिक व उच्च माध्यमिक विद्यालय', 'उच्च माध्यमिक विद्यालय', 'माध्यमिक विद्यालय',
  'विद्यालय', 'प्रमाणपत्र', 'विद्यार्थी', 'उपस्थिती', 'प्रवेश', 'शाळा',
  'HIGHER SEC SCHOOL', 'SEC SCHOOL', 'School', 'SCHOOL', 'Certificate', 'Student',
];
const compact = value => PHRASES.reduce(
  (out, phrase, i) => out.split(phrase).join(String.fromCharCode(0xE000 + i)), value);
const expand = value => PHRASES.reduce(
  (out, phrase, i) => out.split(String.fromCharCode(0xE000 + i)).join(phrase), value);
const firstText = (...values) => values.map(text).find(Boolean) || '';

// Drop sensitive entries from a free-form extra (string, list or object)
// and cap its length so the QR stays scannable at print size.
export function stripSensitive(extra) {
  let lines = [];
  if (Array.isArray(extra)) lines = extra.map(text);
  else if (extra && typeof extra === 'object') {
    lines = Object.entries(extra)
      .filter(([key, value]) => !SENSITIVE_KEY.test(key) && text(value))
      .map(([key, value]) => `${key}: ${text(value)}`);
  } else if (extra != null) lines = String(extra).split('\n').map(text);
  return lines.filter(line => line && !SENSITIVE_LINE.test(line)).join(' · ').slice(0, 160);
}

function payloadOf(input = {}) {
  const school = input.school && typeof input.school === 'object' ? input.school : {};
  const student = input.student && typeof input.student === 'object' ? input.student : {};
  const grPen = firstText(
    input.grPen,
    [...new Set([student.grNo, student.pen, input.grNo, input.pen, input.gr]
      .map(text).filter(Boolean))].join('/'),
  );
  const values = {
    s: firstText(typeof input.school === 'string' ? input.school : '', school.name, school.schoolName, school.schoolNameEn),
    d: firstText(input.doc, input.document, input.type),
    n: firstText(input.name, typeof input.student === 'string' ? input.student : '',
      student.student_name_mr, student.name_mr, student.name, student.student_name_en),
    c: firstText(input.className, input.standard, input.class, student.className),
    t: firstText(input.division, student.division),
    g: grPen,
    r: firstText(input.roll, input.rollNo, student.rollNo),
    dt: firstText(input.date, input.issueDate, input.issue_date),
    sr: firstText(input.serial, input.number, input.certificateNo, input.certificate_number),
    x: stripSensitive(input.extra),
  };
  // Roll adds nothing when it is already the GR/PEN value.
  if (values.r && values.r === values.g) values.r = '';
  if (DOC_CODES[values.d]) values.d = DOC_CODES[values.d];
  return Object.fromEntries(Object.entries(values)
    .filter(([, value]) => value).map(([key, value]) => [key, compact(value)]));
}

const toBase64Url = bytes => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

/** buildVerifyUrl({ school, doc, student|name, className, division,
 *  grPen, roll, date, serial, extra }) -> public verify URL for the QR. */
export function buildVerifyUrl(input = {}) {
  const json = JSON.stringify({ v: 1, ...payloadOf(input) });
  return `${VERIFY_BASE_URL}?d=${toBase64Url(new TextEncoder().encode(json))}`;
}

/** Decode a payload string, a "?d=…" query or a full verify URL.
 *  Returns { school, doc, name, className, division, grPen, roll, date,
 *  serial, extra } (missing fields as ''), or null when invalid. */
export function decodeVerifyPayload(value) {
  try {
    let payload = String(value ?? '').trim();
    const match = payload.match(/[?&]d=([^&#]+)/);
    if (match) payload = decodeURIComponent(match[1]);
    if (!/^[A-Za-z0-9_-]+$/.test(payload) || payload.length > 4000) return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
      .padEnd(Math.ceil(payload.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || parsed.v !== 1) return null;
    const decoded = Object.fromEntries(Object.values(FIELDS).map(field => [field, '']));
    for (const [key, field] of Object.entries(FIELDS)) {
      const fieldValue = parsed[key];
      if (typeof fieldValue === 'string' || typeof fieldValue === 'number') {
        decoded[field] = expand(String(fieldValue).replace(/\s+/g, ' ').trim()).slice(0, 200);
      }
    }
    if (DOC_NAMES[decoded.doc]) decoded.doc = DOC_NAMES[decoded.doc];
    decoded.extra = stripSensitive(decoded.extra);
    return decoded.school || decoded.doc || decoded.name ? decoded : null;
  } catch {
    return null;
  }
}
