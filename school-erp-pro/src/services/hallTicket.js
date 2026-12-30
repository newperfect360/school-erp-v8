import { fixMarathiSurname } from './bilingualStudent.js';
import { qrImage } from '../qr.js';
import { escapeHtml } from './html.js';
import { buildVerifyUrl } from './verifyQr.js';
import { idCardEligible, hasIdCardPhoto } from './idCard.js';
import { schoolLogoFor } from './schoolLogo.js';
import { displayGrNo } from './grNumber.js';

// Exam hall tickets generated automatically from the live student list:
// pick class/division, enter the exam + subject schedule once, and every
// currently enrolled student (new admissions included, left/archived
// excluded) gets a ticket with an auto seat number. HTML uses only
// sanitize-safe tags (div, span, b, img, small, p, table, ul, li, header,
// footer) and class attributes; all styling lives in hallTicketCss.
// Include hallTicketCss once wherever tickets are printed (documentHtml).

export const HALL_TICKET_LAYOUTS = { two: 2, one: 1 }; // tickets per A4 page

export const DEFAULT_HALL_TICKET_INSTRUCTIONS = [
  'विद्यार्थ्याने परीक्षा सुरू होण्यापूर्वी १५ मिनिटे परीक्षा हॉलमध्ये उपस्थित राहावे.',
  'हॉल तिकीटाशिवाय परीक्षेला बसता येणार नाही. दररोज हॉल तिकीट सोबत आणावे.',
  'मोबाईल फोन व इलेक्ट्रॉनिक उपकरणे परीक्षा हॉलमध्ये आणू नयेत.',
  'Reach the exam hall 15 minutes before the paper starts and bring this hall ticket every day.',
];

// Currently enrolled students of one class (optional division), in roll
// order. Left / passed-out / archived students get no ticket; a student
// admitted after the setup was saved is included automatically because
// selection always runs on the current list.
export function selectHallTicketStudents(students = [], { className = '', division = '' } = {}) {
  return (Array.isArray(students) ? students : [])
    .filter(student => student && idCardEligible(student))
    .filter(student => (!className || String(student.className ?? '').trim() === String(className).trim())
      && (!division || String(student.division ?? '').trim() === String(division).trim()))
    .sort((a, b) => (Number(String(a.className ?? '').match(/\d+/)?.[0]) || 999)
        - (Number(String(b.className ?? '').match(/\d+/)?.[0]) || 999)
      || String(a.division || '').localeCompare(String(b.division || ''))
      || (Number(a.rollNo) || 999) - (Number(b.rollNo) || 999)
      || String(a.name || '').localeCompare(String(b.name || '')));
}

const pad = (value, width) => String(value).padStart(width, '0');

// Seat number for one student. Modes:
//  'sequential' (default): prefix + running number from seatStart,
//    e.g. prefix "9A-" -> 9A-001, 9A-002, ...
//  'class-roll': prefix + class + division + roll,
//    e.g. prefix "" -> 9A-07 for class 9/A roll 7. A missing roll falls
//    back to the student's position in the list so seats stay unique.
export function seatNumberFor(student = {}, index = 0, { seatPrefix = '', seatMode = 'sequential', seatStart = 1 } = {}) {
  const prefix = String(seatPrefix ?? '').trim();
  if (seatMode === 'class-roll') {
    const classPart = `${String(student.className ?? '').trim()}${String(student.division ?? '').trim()}`;
    const roll = Number(student.rollNo) || (index + 1);
    return `${prefix}${classPart ? `${classPart}-` : ''}${pad(roll, 2)}`;
  }
  const start = Number.isFinite(Number(seatStart)) && Number(seatStart) > 0 ? Math.floor(Number(seatStart)) : 1;
  return `${prefix}${pad(start + index, 3)}`;
}

// Copy of the list with seatNo on every student (input order = roll order).
export function assignSeatNumbers(students = [], options = {}) {
  return (Array.isArray(students) ? students : [])
    .map((student, index) => ({ ...student, seatNo: seatNumberFor(student, index, options) }));
}

// Missing-photo / missing-roll warnings + page count for the selection,
// so the office can fix records before printing blank boxes.
export function hallTicketWarnings(students = [], layout = 'two') {
  const list = Array.isArray(students) ? students : [];
  const perPage = HALL_TICKET_LAYOUTS[layout] || 2;
  const missingPhoto = list.filter(student => !hasIdCardPhoto(student));
  const missingRoll = list.filter(student => !Number(student.rollNo));
  return {
    total: list.length,
    perPage,
    pages: Math.ceil(list.length / perPage),
    missingPhoto,
    missingPhotoCount: missingPhoto.length,
    missingRoll,
    missingRollCount: missingRoll.length,
  };
}

// Subject rows worth printing (a subject name), in exam order: by date,
// then start time; undated rows keep their entered order at the end.
export function normalizeSubjects(subjects = []) {
  return (Array.isArray(subjects) ? subjects : [])
    .map((row, index) => ({
      subject: String(row?.subject ?? '').trim(),
      date: String(row?.date ?? '').trim(),
      startTime: String(row?.startTime ?? '').trim(),
      endTime: String(row?.endTime ?? '').trim(),
      index,
    }))
    .filter(row => row.subject)
    .sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99')
      || (a.startTime || '99:99').localeCompare(b.startTime || '99:99')
      || a.index - b.index)
    .map(({ index: _index, ...row }) => row);
}

const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAYS_MR = ['रविवार', 'सोमवार', 'मंगळवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];

// "2026-10-05" -> { date: "05-10-2026", day: "Monday", dayMr: "सोमवार" }.
// Parsed as UTC so the weekday never shifts with the local timezone.
export function formatExamDate(value) {
  const match = String(value ?? '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return { date: String(value ?? '').trim(), day: '', dayMr: '' };
  const [, year, month, day] = match;
  const weekday = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))).getUTCDay();
  return {
    date: `${pad(day, 2)}-${pad(month, 2)}-${year}`,
    day: DAYS_EN[weekday] || '',
    dayMr: DAYS_MR[weekday] || '',
  };
}

// "11:00" -> "11:00 AM", "14:30" -> "2:30 PM"; anything else passes through.
export function formatExamTime(value) {
  const match = String(value ?? '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return String(value ?? '').trim();
  const hour = Number(match[1]);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  return `${hour % 12 || 12}:${match[2]} ${suffix}`;
}

const sigImg = (data, alt) => /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(data || '') ? `<img class="ht-sign-img" src="${data}" alt="${escapeHtml(alt)}">` : '';
const safeImage = (data, className, alt) =>
  /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(data || '')
    ? `<img class="${className}" src="${data}" alt="${escapeHtml(alt)}">`
    : '';

// Public verification URL encoded in the ticket QR. Guarded: if the
// verify builder is unavailable or fails, fall back to a plain-text
// reference line so the ticket still prints with its seat number.
export function hallTicketVerifyUrl(student = {}, exam = {}, settings = {}, seatNo = '') {
  const grPen = [student.grNo, student.pen].map(value => String(value ?? '').trim()).filter(Boolean);
  try {
    const url = buildVerifyUrl({
      school: settings.schoolName || settings.schoolNameEn || settings.tenantId || '',
      doc: 'Hall Ticket',
      name: student.name || student.student_name_mr || student.name_mr || '',
      className: student.className || '',
      division: student.division || '',
      grPen: [...new Set(grPen)].join('/'),
      date: normalizeSubjects(exam.subjects)[0]?.date || exam.date || '',
      serial: seatNo || student.seatNo || '',
      extra: [
        exam.examName && `Exam: ${exam.examName}`,
        exam.academicYear && `Year: ${exam.academicYear}`,
        student.rollNo && `Roll: ${student.rollNo}`,
        (seatNo || student.seatNo) && `Seat: ${seatNo || student.seatNo}`,
      ].filter(Boolean).join(' · '),
    });
    if (url) return url;
  } catch { /* fall through to the plain-text reference */ }
  return [
    'Hall Ticket',
    exam.examName,
    student.name || student.student_name_mr,
    student.className && `Class ${student.className}${student.division ? `/${student.division}` : ''}`,
    (seatNo || student.seatNo) && `Seat ${seatNo || student.seatNo}`,
  ].filter(Boolean).join(' · ');
}

function field(label, value, valueClass = '') {
  return `<div class="ht-field"><span class="ht-label">${escapeHtml(label)}</span><span class="ht-value ${valueClass}">${escapeHtml(value || '-')}</span></div>`;
}

// One hall ticket. exam: { examName, academicYear, subjects, instructions,
// seatPrefix, seatMode, seatStart }; options: { seatNo, index, layout }.
// Seat comes from options.seatNo, then student.seatNo, then is derived
// from the seat options + index.
export function renderHallTicket(student = {}, exam = {}, settings = {}, options = {}) {
  const seatNo = options.seatNo || student.seatNo
    || seatNumberFor(student, options.index || 0, exam);
  const layout = options.layout === 'one' ? 'one' : 'two';
  let trust = settings.trustLine || String(settings.sansthaName || settings.institutionName || '').trim()
    || 'स्व. अमानउल्ला मोतीवाला शिक्षण प्रसारक मंडळ, औरंगाबाद\n(अल्पसंख्याक शैक्षणिक संस्था)';
  if (/अमानउल्ला/.test(trust) && !/अल्पसंख्याक/.test(trust)) trust += '\n(अल्पसंख्याक शैक्षणिक संस्था)';
  const school = settings.schoolName || settings.schoolNameEn || '';
  const address = String(settings.address || settings.addressEn || 'नायगांव (भिकापूर), ता. जि. छत्रपती संभाजीनगर').replace(/औरंगाबाद/g, 'छत्रपती संभाजीनगर').replace(/Aurangabad/gi, 'Chhatrapati Sambhajinagar');
  const udise = settings.udise || settings.udiseCode || settings.schoolCode || '';
  const logoSrc = schoolLogoFor(settings);
  const logo = safeImage(logoSrc, 'ht-logo', 'School logo');
  const watermark = safeImage(logoSrc, 'ht-watermark', '');

  const nameMr = fixMarathiSurname(String(student.student_name_mr || student.name_mr || '').trim());
  const nameEn = String(student.name || '').trim();
  const mother = String(student.mother_name_mr || student.motherName || '').trim();
  const classText = student.division
    ? `${student.className || '-'} / ${student.division}` : String(student.className || '-');
  const grNo = displayGrNo(student);

  const headLabel = Number(student.className) >= 11 ? 'प्राचार्य' : 'मुख्याध्यापक';
  const verifyUrl = hallTicketVerifyUrl(student, exam, settings, seatNo);
  const qr = safeImage(qrImage(verifyUrl), 'ht-qr', 'Hall ticket QR code');
  const photo = safeImage(student.photo, 'ht-photo', 'Student photo')
    || '<div class="ht-photo ht-photo-empty"><span>PLEASE AFFIX<br>RECENT PASSPORT<br>SIZE COLOUR<br>PHOTOGRAPH<br>फोटो लावा</span></div>';

  const subjects = normalizeSubjects(exam.subjects);
  const scheduleRows = subjects.length
    ? subjects.map(row => {
      const when = formatExamDate(row.date);
      return `<tr><td>${escapeHtml(seatNo)}</td>`
        + `<td><b>${escapeHtml(row.subject)}</b></td>`
        + `<td>${escapeHtml(when.date || '-')}</td>`
        + `<td>${escapeHtml([when.day, when.dayMr].filter(Boolean).join(' / ') || '-')}</td>`
        + `<td>${escapeHtml(formatExamTime(row.startTime) || '-')}</td>`
        + `<td>${escapeHtml(formatExamTime(row.endTime) || '-')}</td></tr>`;
    }).join('\n')
    : '<tr><td colspan="6">परीक्षा वेळापत्रक / Exam schedule —</td></tr>';

  const instructionLines = (Array.isArray(exam.instructions)
    ? exam.instructions
    : String(exam.instructions || '').split('\n'))
    .map(line => String(line).trim()).filter(Boolean);
  const instructions = (instructionLines.length ? instructionLines : DEFAULT_HALL_TICKET_INSTRUCTIONS)
    .map(line => `<li>${escapeHtml(line)}</li>`).join('\n');

  return `<div class="ht-ticket ht-ticket-${layout}">
  ${watermark}
  <header class="ht-header">
    ${logo}
    <div class="ht-header-text">
      <p class="ht-trust">${escapeHtml(trust)}</p>
      ${school ? `<p class="ht-school"><b>${escapeHtml(school)}</b></p>` : ''}
      <p class="ht-exam">${escapeHtml([exam.examName, exam.academicYear].filter(Boolean).join(' · '))}</p>
      <p class="ht-admission"><b>ADMISSION CARD / हॉल तिकीट</b></p>
    </div>
    <div class="ht-qr-box">${qr}<small>पडताळणी QR</small></div>
  </header>
  <div class="ht-student">
    <div class="ht-fields">
      ${field("विद्यार्थ्याचे नाव / CANDIDATE NAME", (nameEn || nameMr).toUpperCase(), 'ht-name')}
      ${nameMr && nameMr !== nameEn ? field('नाव (मराठी)', nameMr) : ''}
      ${field("आईचे नाव / MOTHER NAME", mother.toUpperCase())}
      ${field('CLASS / DIVISION · इयत्ता / तुकडी', classText)}
      ${field('ROLL NO. / हजेरी क्रमांक', student.rollNo)}
      ${field('GR NO. / जनरल रजिस्टर क्र.', grNo)}
      ${field('CENTRE / परीक्षा केंद्र', [school, address].filter(Boolean).join(', '))}
      ${udise ? field('UDISE CODE', 'UDISE: ' + udise) : ''}
    </div>
    <div class="ht-photo-col">
      ${photo}
      <div class="ht-student-sign"><span>विद्यार्थी सही / Student Signature</span></div>
      <div class="ht-seat"><span class="ht-seat-label">आसन क्रमांक / SEAT NO.</span><b class="ht-seat-no">${escapeHtml(seatNo)}</b></div>
    </div>
  </div>
  <table class="ht-schedule">
    <thead><tr><th>SEAT NO.</th><th>SUBJECT / विषय</th><th>EXAM DATE</th><th>DAY / वार</th><th>START TIME</th><th>END TIME</th></tr></thead>
    <tbody>
${scheduleRows}
    </tbody>
  </table>
  <div class="ht-instructions">
    <b>सूचना / Instructions:</b>
    <ul>
${instructions}
    </ul>
  </div>
  <footer class="ht-signatures">
    <div class="ht-sign">${sigImg(settings.classTeacherSignature,'वर्गशिक्षक सही') || '<span class="ht-sign-space"></span>'}<span>वर्गशिक्षक सही / Class Teacher</span>${settings.classTeacherName ? `<span class="ht-sign-name">${escapeHtml(settings.classTeacherName)}</span>` : ''}</div>
    <div class="ht-sign ht-sign-hm">${sigImg(settings.headmasterSignature,'मुख्याध्यापक सही') || '<span class="ht-sign-space"></span>'}<span>${headLabel} सही व शिक्का / Headmaster Sign &amp; Stamp</span>${settings.headmasterName ? `<span class="ht-sign-name">${escapeHtml(settings.headmasterName)}</span>` : ''}</div>
  </footer>
  <small class="ht-verify">${escapeHtml(verifyUrl)}</small>
</div>`;
}

// Full print sheet: seats assigned in list (roll) order, tickets grouped
// 2 per A4 page (default, cut on the dashed line) or 1 per page.
export function renderHallTicketSheet(students = [], exam = {}, settings = {}, options = {}) {
  const layout = options.layout === 'one' ? 'one' : 'two';
  const perPage = HALL_TICKET_LAYOUTS[layout];
  const seated = assignSeatNumbers(students, { ...exam, ...options });
  const pages = [];
  for (let i = 0; i < seated.length; i += perPage) {
    const tickets = seated.slice(i, i + perPage)
      .map((student, offset) => renderHallTicket(student, exam, settings,
        { seatNo: student.seatNo, index: i + offset, layout }))
      .join('\n<div class="ht-cut"></div>\n');
    pages.push(`<div class="ht-page ht-page-${layout}">\n${tickets}\n</div>`);
  }
  return pages.join('\n');
}

export const hallTicketCss = `
/* A4 portrait; 2 tickets per page (cut on the dashed line) or 1 per page.
   Print at Actual size / 100%. */
@page { size: A4 portrait; margin: 10mm; }
html, body { margin: 0; padding: 0; }
.document { margin: 0; padding: 0; break-after: page; page-break-after: always; }
.document:last-child { break-after: auto; page-break-after: auto; }
.ht-page { box-sizing: border-box; width: 190mm; margin: 0 auto 8mm; page-break-after: always; break-after: page; }
.ht-page:last-child { page-break-after: auto; break-after: auto; }
.ht-ticket, .ht-ticket * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.ht-ticket { border: 0.4mm solid #1b4fa0; border-radius: 2mm; padding: 4mm 5mm 3mm; background: #fff; color: #111; font-family: Arial, 'Noto Sans Devanagari', Helvetica, sans-serif; display: flex; flex-direction: column; page-break-inside: avoid; break-inside: avoid; }
.ht-ticket-two { min-height: 133mm; }
.ht-ticket-one { min-height: 272mm; font-size: 12pt; }
.ht-cut { border-top: 0.3mm dashed #8aa0c2; margin: 3mm 0; }
.ht-header { display: flex; align-items: center; gap: 4mm; text-align: center; }
.ht-logo { width: 16mm; height: 16mm; object-fit: contain; flex: none; }
.ht-header-text { flex: 1; min-width: 0; }
.ht-trust { font-size: 9pt; line-height: 1.3; white-space: pre-line; }
.ht-school b { font-size: 15pt; line-height: 1.3; color: #1b4fa0; overflow-wrap: anywhere; }
.ht-ticket-one .ht-school b { font-size: 18pt; }
.ht-address { font-size: 9.5pt; line-height: 1.3; }
.ht-title { margin-top: 2.5mm; background: #1b4fa0; color: #fff; text-align: center; padding: 1.6mm 3mm; border-radius: 1.5mm; }
.ht-title b { display: block; font-size: 14pt; letter-spacing: 0.4pt; }
.ht-title span { display: block; font-size: 10.5pt; margin-top: 0.6mm; }
.ht-student { display: flex; gap: 5mm; margin-top: 3.5mm; align-items: flex-start; }
.ht-photo { width: 25mm; height: 30mm; object-fit: cover; object-position:center 68%; border: 0.35mm solid #1b4fa0; background: #fff; flex: none; }
.ht-ticket-one .ht-photo { width: 32mm; height: 38mm; }
.ht-photo-empty { display: flex; align-items: center; justify-content: center; text-align: center; color: #888; font-size: 9pt; font-weight: bold; }
.ht-fields { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1.6mm; padding-top: 1mm; }
.ht-field { display: flex; align-items: baseline; gap: 3mm; border-bottom: 0.2mm dotted #b9c4d6; padding-bottom: 0.8mm; }
.ht-label { width: 52mm; flex: none; font-size: 9.5pt; font-weight: bold; color: #33475f; }
.ht-value { flex: 1; min-width: 0; font-size: 11pt; font-weight: bold; overflow-wrap: anywhere; }
.ht-name { font-size: 13pt; color: #1b4fa0; }
.ht-seat { width: 38mm; flex: none; text-align: center; border: 0.35mm solid #1b4fa0; border-radius: 2mm; padding: 2mm 1.5mm; }
.ht-seat-label { display: block; font-size: 8.5pt; font-weight: bold; color: #33475f; line-height: 1.3; }
.ht-seat-no { display: block; font-size: 17pt; color: #d32f2f; margin: 1mm 0; overflow-wrap: anywhere; }
.ht-qr { width: 20mm; height: 20mm; background: #fff; }
.ht-verify { display: block; font-size: 5.5pt; color: #555; overflow-wrap: anywhere; line-height: 1.25; margin-top: 1mm; }
.ht-schedule { width: 100%; border-collapse: collapse; margin-top: 3.5mm; }
.ht-schedule th, .ht-schedule td { border: 0.25mm solid #8aa0c2; padding: 1.1mm 2mm; font-size: 10pt; text-align: left; }
.ht-schedule th { background: #e3ebf8; font-size: 9pt; }
.ht-ticket-one .ht-schedule th, .ht-ticket-one .ht-schedule td { padding: 2mm 2.5mm; font-size: 11.5pt; }
.ht-sign-cell { width: 34mm; }
.ht-instructions { margin-top: 3mm; font-size: 8.5pt; line-height: 1.45; color: #26313f; }
.ht-ticket-one .ht-instructions { font-size: 10pt; }
.ht-instructions ul { margin: 1mm 0 0 5mm; }
.ht-signatures { margin-top: auto; padding-top: 4mm; display: flex; justify-content: space-between; gap: 6mm; }
.ht-sign { flex: 1; text-align: center; font-size: 9pt; font-weight: bold; color: #33475f; }
.ht-sign-space { display: block; height: 9mm; border-bottom: 0.3mm solid #33475f; margin-bottom: 1.2mm; }

/* Admission-card style (school's own design, owner sample 2026-12-30) */
.ht-ticket { position: relative; overflow: hidden; border-color: #123a6d; border-radius: 4mm; }
.ht-watermark { position: absolute; left: 50%; top: 52%; width: 85mm; height: 85mm; object-fit: contain; transform: translate(-50%,-50%); opacity: 0.09; pointer-events: none; }
.ht-header, .ht-student, .ht-schedule, .ht-instructions, .ht-signatures, .ht-verify { position: relative; z-index: 1; }
.ht-header { align-items: flex-start; }
.ht-logo { width: 24mm; height: 24mm; }
.ht-trust { font-size: 10pt; font-weight: bold; color: #8c1d2f; }
.ht-school b { color: #123a6d; }
.ht-exam { font-size: 11pt; font-weight: bold; margin-top: 1mm; }
.ht-admission { font-size: 13pt; letter-spacing: 0.5pt; margin-top: 1mm; color: #111; }
.ht-qr-box { width: 24mm; flex: none; text-align: center; font-size: 7.5pt; color: #33475f; }
.ht-qr-box .ht-qr { width: 22mm; height: 22mm; }
.ht-photo-col { width: 38mm; flex: none; display: flex; flex-direction: column; gap: 2mm; align-items: center; }
.ht-photo-col .ht-photo { width: 28mm; height: 37mm; object-fit: cover; object-position:center 68%; display: block; }
.ht-ticket-two .ht-photo-col .ht-photo { width: 26mm; height: 34mm; }
.ht-ticket-two { padding: 3mm 4mm 2.5mm; }
.ht-ticket-two .ht-logo { width: 18mm; height: 18mm; }
.ht-ticket-two .ht-qr-box { width: 19mm; } .ht-ticket-two .ht-qr-box .ht-qr { width: 17mm; height: 17mm; }
.ht-ticket-two .ht-school b { font-size: 13pt; } .ht-ticket-two .ht-trust { font-size: 8.5pt; }
.ht-ticket-two .ht-student { margin-top: 2mm; } .ht-ticket-two .ht-fields { gap: 1mm; }
.ht-ticket-two .ht-schedule { margin-top: 2mm; } .ht-ticket-two .ht-schedule th, .ht-ticket-two .ht-schedule td { padding: 0.7mm 1.5mm; font-size: 9pt; }
.ht-ticket-two .ht-instructions { margin-top: 1.5mm; font-size: 7.5pt; line-height: 1.3; }
.ht-ticket-two .ht-student-sign { min-height: 14mm; } .ht-ticket-two .ht-seat-no { font-size: 14pt; }
.ht-sign-img { display:block; height:10mm; max-width:38mm; object-fit:contain; margin:0 auto; }
.ht-sign-name { display:block; font-size:8.5pt; margin-top:0.5mm; }
.ht-photo-empty span { font-size: 7.5pt; line-height: 1.5; }
.ht-student-sign { width: 100%; box-sizing: border-box; border: 0.3mm solid #33475f; min-height: 17mm; display: flex; align-items: flex-end; justify-content: center; padding: 1mm; font-size: 7.5pt; color: #33475f; text-align: center; }
.ht-photo-col .ht-seat { width: 100%; }
.ht-schedule th { background: #d9e2ef; text-align: center; }
.ht-schedule td { text-align: center; background: rgba(255,255,255,.75); }
.ht-schedule td:nth-child(2) { text-align: left; }
.ht-sign-hm .ht-sign-space { height: 13mm; }
@media print {
  html, body { margin: 0; padding: 0; }
  .ht-page { margin: 0 auto; }
  .ht-ticket { page-break-inside: avoid; break-inside: avoid; }
}
`.trim();
