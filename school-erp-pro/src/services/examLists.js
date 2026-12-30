import { qrImage } from '../qr.js';
import { escapeHtml as esc } from './html.js';
import { buildVerifyUrl } from './verifyQr.js';
import { formatExamDate, formatExamTime, normalizeSubjects } from './hallTicket.js';

// Exam presenty (attendance) lists and marks lists (गुण याद्या), generated
// automatically subject-wise from the same exam setup as hall tickets and
// the current student list. Each subject/paper gets its own printable A4
// list with a QR code; scanning it opens the verify page showing exam,
// subject, class and paper date/time.

const nameOf = s => s.student_name_mr || s.name_mr || s.name || '';
const schoolNameOf = settings => settings.schoolNameMr || settings.schoolName || settings.schoolNameEn || '';

export function examListVerifyUrl({ settings = {}, exam = {}, subject = {}, kind = 'attendance' }) {
  return buildVerifyUrl({
    school: schoolNameOf(settings),
    doc: kind === 'marks' ? 'गुण यादी' : 'परीक्षा उपस्थिती यादी',
    name: subject.subject || '',
    className: exam.className || '',
    division: exam.division || '',
    date: subject.date || '',
    extra: [exam.name, exam.academicYear, subject.startTime && `वेळ: ${formatExamTime(subject.startTime)}${subject.endTime ? `–${formatExamTime(subject.endTime)}` : ''}`].filter(Boolean).join(' · '),
  });
}

function header(settings, exam, subject, title) {
  const url = examListVerifyUrl({ settings, exam, subject, kind: title.kind });
  const qr = qrImage(url);
  return `<header class="el-head"><div class="el-head-text">
    ${settings.sansthaName || settings.trust ? `<p>${esc(settings.sansthaName || settings.trust)}</p>` : ''}
    <h1>${esc(schoolNameOf(settings))}</h1>
    ${settings.address ? `<p>${esc(settings.address)}</p>` : ''}
    <h2>${esc(title.text)} — ${esc(exam.name || '')}${exam.academicYear ? ` (${esc(exam.academicYear)})` : ''}</h2>
    <p><b>विषय:</b> ${esc(subject.subject || '')} · <b>इयत्ता:</b> ${esc(exam.className || '')}${exam.division ? `/${esc(exam.division)}` : ''}
    ${subject.date ? ` · <b>दिनांक:</b> ${esc(formatExamDate(subject.date))}` : ''}
    ${subject.startTime ? ` · <b>वेळ:</b> ${esc(formatExamTime(subject.startTime))}${subject.endTime ? `–${esc(formatExamTime(subject.endTime))}` : ''}` : ''}</p>
  </div>${qr ? `<div class="el-qr"><img src="${qr}" alt="पडताळणी QR"><small>पडताळणीसाठी QR स्कॅन करा</small></div>` : ''}</header>`;
}

const footer = labels => `<footer class="el-sign">${labels.map(l => `<span>${esc(l)}</span>`).join('')}</footer>`;

export function renderAttendanceList(students = [], exam = {}, subject = {}, settings = {}) {
  const rows = students.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.rollNo || '')}</td><td>${esc(s.seatNo || '')}</td><td class="el-name">${esc(nameOf(s))}</td><td class="el-box"></td><td class="el-box"></td><td class="el-sign-cell"></td></tr>`).join('');
  return `<div class="el-page">${header(settings, exam, subject, { kind: 'attendance', text: 'परीक्षा उपस्थिती यादी (Presenty List)' })}
  <table class="el-table"><thead><tr><th>अ.क्र.</th><th>हजेरी क्र.</th><th>आसन क्र.</th><th>विद्यार्थ्याचे नाव</th><th>उपस्थित ✓</th><th>गैरहजर ✗</th><th>विद्यार्थी सही</th></tr></thead>
  <tbody>${rows}</tbody></table>
  <p class="el-summary">एकूण विद्यार्थी: ${students.length} · उपस्थित: ______ · गैरहजर: ______</p>
  ${footer(['पर्यवेक्षक सही', 'वर्गशिक्षक सही', 'मुख्याध्यापक सही'])}</div>`;
}

export function renderMarksList(students = [], exam = {}, subject = {}, settings = {}, { columns = ['लेखी गुण', 'तोंडी/प्रात्यक्षिक गुण', 'एकूण गुण'] } = {}) {
  const cols = (Array.isArray(columns) && columns.length ? columns : ['गुण']).slice(0, 5);
  const rows = students.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.rollNo || '')}</td><td>${esc(s.seatNo || '')}</td><td class="el-name">${esc(nameOf(s))}</td>${cols.map(() => '<td class="el-marks"></td>').join('')}<td class="el-sign-cell"></td></tr>`).join('');
  return `<div class="el-page">${header(settings, exam, subject, { kind: 'marks', text: 'गुण यादी (Marks List)' })}
  <table class="el-table"><thead><tr><th>अ.क्र.</th><th>हजेरी क्र.</th><th>आसन क्र.</th><th>विद्यार्थ्याचे नाव</th>${cols.map(c => `<th>${esc(c)}</th>`).join('')}<th>शेरा</th></tr></thead>
  <tbody>${rows}</tbody></table>
  <p class="el-summary">एकूण विद्यार्थी: ${students.length} · गुण भरून यादी कार्यालयात परत द्यावी.</p>
  ${footer(['विषय शिक्षक सही', 'वर्गशिक्षक सही', 'मुख्याध्यापक सही'])}</div>`;
}

// One list per subject in the exam schedule.
export function renderExamLists(students = [], exam = {}, settings = {}, kind = 'attendance', options = {}) {
  const subjects = normalizeSubjects(exam.subjects || []);
  const list = subjects.length ? subjects : [{ subject: '', date: '', startTime: '', endTime: '' }];
  return list.map(subject => kind === 'marks'
    ? renderMarksList(students, exam, subject, settings, options)
    : renderAttendanceList(students, exam, subject, settings)).join('');
}

export const examListsCss = `
@page { size: A4 portrait; margin: 10mm; }
.el-page { font-family: "Nirmala UI","Noto Sans Devanagari",Mangal,sans-serif; color:#111; page-break-after: always; }
.el-page:last-child { page-break-after: auto; }
.el-head { display:flex; justify-content:space-between; gap:6mm; border-bottom:2px solid #111; padding-bottom:3mm; margin-bottom:4mm; }
.el-head-text { text-align:center; flex:1; } .el-head p { margin:1mm 0; } .el-head h1 { font-size:16pt; margin:1mm 0; } .el-head h2 { font-size:13pt; margin:2mm 0; }
.el-qr { text-align:center; flex:none; } .el-qr img { width:20mm; height:20mm; display:block; background:#fff; } .el-qr small { font-size:7.5pt; }
.el-table { width:100%; border-collapse:collapse; font-size:11pt; }
.el-table th, .el-table td { border:1px solid #333; padding:2mm; text-align:center; height:8mm; }
.el-table th { background:#eef2f7; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
.el-name { text-align:left !important; } .el-box { width:16mm; } .el-marks { width:24mm; } .el-sign-cell { width:32mm; }
.el-summary { margin-top:4mm; font-weight:600; }
.el-sign { display:flex; justify-content:space-between; margin-top:14mm; font-weight:600; }
`;
