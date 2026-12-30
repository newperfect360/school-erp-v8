import { fixMarathiSurname } from './bilingualStudent.js';
// शाळेच्या छापील नमुन्यांप्रमाणे: जनरल रजिस्टर (प्रवेश-निर्गम), उपस्थिती प्रमाणपत्र,
// प्रवेश पत्रक व प्रवेश अर्ज (कला). Output uses only sanitize-safe tags
// (div,p,span,b,table,thead,tbody,tr,td,th,img,h1,h2,small,br) so saved issues reprint unchanged.
// Extras accept snake_case (officialForms style) or camelCase; typed extras win over
// student fields, and anything still missing renders as a blank dotted line to fill by hand.
import { escapeHtml as esc } from './html.js';
import { displayGrNo } from './grNumber.js';
import { schoolForForms, dateWords, validDate, toMarathiValue } from './officialForms.js';
import { qrImage } from '../qr.js';
import { buildVerifyUrl } from './verifyQr.js';

const first = (...values) => values.find(v => String(v ?? '').trim()) ?? '';
const pick = (extras, ...keys) => first(...keys.map(k => extras?.[k]));
const nameOf = s => fixMarathiSurname(first(s.student_name_mr, s.name_mr, s.name));
const fatherOf = s => first(s.father_name_mr, s.fatherName);
const motherOf = s => first(s.mother_name_mr, s.motherName);
const classOf = s => [s.className, s.division].filter(Boolean).join(' / ');
const mobileOf = s => first(s.mobile, s.whatsapp, s.fatherMobile, s.motherMobile);
const dmy = value => validDate(String(value || '')) ? String(value).split('-').reverse().join('/') : (value || '');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const issueDate = extras => pick(extras, 'issue_date', 'issueDate') || today();
const mrDigits = value => String(value ?? '').replace(/\d/g, d => '०१२३४५६७८९'[d]);
const female = s => /^(f|female|girl|मुलगी|स्त्री|कुमारी)$/i.test(String(s.gender || '').trim());
const male = s => /^(m|male|boy|मुलगा|पुरुष|कुमार)$/i.test(String(s.gender || '').trim());
const safeImg = (data, alt, cls) => /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(data || '')
  ? `<img class="${cls}" src="${data}" alt="${esc(alt)}">` : '';

function ageParts(dob, on) {
  if (!validDate(String(dob || '')) || !validDate(String(on || '')) || dob > on) return { years: '', months: '' };
  const [y1, m1, d1] = dob.split('-').map(Number), [y2, m2, d2] = on.split('-').map(Number);
  let months = (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  return { years: String(Math.floor(months / 12)), months: String(months % 12) };
}
// Blank dotted fill-in; width classes sd-w1..sd-w5 (see CSS).
const fill = (value, w = 2) => `<b class="sd-fill sd-w${w}">${esc(value)}</b>`;
const line = (...items) => `<div class="sd-line">${items.join('')}</div>`;
const field = (label, value, w = 2) => `<span class="sd-f sd-g${w}"><span>${label}</span>${fill(value, w)}</span>`;

// QR verification block: scanning opens the public PerfectEdu verify page
// (www.perfectedu.co.in/verify) with the details as printed. The payload
// never carries Aadhaar/mobile/DOB (see verifyQr.js).
function qrBlock(url) {
  const img = safeImg(qrImage(url), 'पडताळणी QR', 'sd-qr');
  return img ? `<div class="sd-qrbox">${img}<small>पडताळणीसाठी<br>QR स्कॅन करा</small></div>` : '';
}
const studentQr = (school, doc, student, extras) => qrBlock(buildVerifyUrl({
  school, doc, student, name: nameOf(student),
  grPen: first(student.grNo, student.pen, student.admissionNo),
  date: issueDate(extras),
  serial: pick(extras, 'outward_no', 'outwardNo', 'serial_number', 'serial', 'certificate_number', 'receipt_no'),
}));

// Trust + school + address header, as on the printed प्रवेश पत्रक / प्रवेश अर्ज.
function schoolHeader(school) {
  const trust = [school.trust ? `${school.trust} संचलित` : '', school.trustNote].filter(Boolean);
  return `<div class="sd-head">${safeImg(school.logo, 'School logo', 'sd-logo')}${trust.map(t => `<p>${esc(t)}</p>`).join('')}<h1>${esc(school.name)}</h1><p>${esc(school.address)}</p></div>`;
}
const photoBox = student => `<div class="sd-photo">${safeImg(student.photo, 'विद्यार्थ्याचा फोटो', 'sd-photo-img') || '<small>फोटो</small>'}</div>`;
const signRow = (...labels) => `<div class="sd-sign">${labels.map(l => `<span>${l}</span>`).join('')}</div>`;

// ---------------------------------------------------------------- जनरल रजिस्टर
export const generalRegisterHeaders = [
  'प्रवेश अनुक्रमांक',
  'विद्यार्थ्याचे संपूर्ण नाव आडनावासह',
  'वडिलांचे व आईचे नाव / वडील हयात नसल्यास पालकाचे नाव',
  'जात',
  'वडील / पालकांचा व्यवसाय',
  'मातृभाषा',
  'प्रवेश दिनांक',
  'जन्मदिनांक अंकांत',
  'जन्मदिनांक अक्षरांत',
  'जन्म स्थळ तालुका व जिल्हा',
  'प्रवेशाच्या वेळचा वर्ग',
  'पूर्वीच्या शाळेचे नाव',
  'इयत्ता',
  'प्रवेश देणाऱ्या अधिकाऱ्याची सही',
  'निर्गमाच्या वेळचा वर्ग',
  'निर्गम दिनांक',
  'शाळा सोडल्याचे कारण',
  'ओळखचिन्हे (विद्यार्थ्याची दोन ओळखचिन्हे थोडक्यात नोंदवावीत)',
  'निर्गमाच्या वेळी निर्गमाची नोंद घेणाऱ्या अधिकाऱ्याची सही',
  'मुख्याध्यापकाची स्वाक्षरी',
  'विवरण',
];

function grRow(student, index) {
  const parent = [fatherOf(student), motherOf(student)].filter(Boolean).join(' व ') || student.guardianName || '';
  const cells = [
    displayGrNo(student) === '-' ? String(index + 1) : displayGrNo(student),
    nameOf(student),
    parent,
    [student.caste, student.subcaste].filter(Boolean).join(' / '),
    first(student.fatherOccupation, student.guardianOccupation, student.occupation),
    toMarathiValue(student.motherTongue),
    dmy(student.admissionDate),
    dmy(student.dob),
    dateWords(student.dob),
    [student.birthPlace, student.birthTaluka, student.birthDistrict].filter(Boolean).join(', '),
    first(student.admissionClass, student.className),
    student.previousSchool,
    student.previousClass,
    '', // प्रवेश देणाऱ्या अधिकाऱ्याची सही — by hand
    student.leavingClass,
    dmy(student.leavingDate),
    first(student.leavingReason, student.reason),
    first(student.identificationMarks, student.identificationMark),
    '', // निर्गम नोंद घेणाऱ्या अधिकाऱ्याची सही — by hand
    '', // मुख्याध्यापकाची स्वाक्षरी — by hand
    first(student.remarks, student.remark),
  ];
  return `<tr>${cells.map((c, i) => `<td${i === 1 ? ' class="sd-left"' : [6, 7, 15].includes(i) ? ' class="sd-nowrap"' : ''}>${esc(c)}</td>`).join('')}</tr>`;
}

/** विद्यार्थी प्रवेश निर्गम प्रमाणे नोंदणी रजिस्टर — A4 landscape, 21 columns.
 * options: { className, division, academicYear, taluka, district, page_no, place, issue_date } */
export function renderGeneralRegister(students = [], settings = {}, options = {}) {
  const school = schoolForForms(settings), list = Array.isArray(students) ? students : [];
  const className = first(options.className, list[0]?.className), division = first(options.division, list[0]?.division);
  const year = first(options.academicYear, options.academic_year, settings.academicYear, list[0]?.academicYear);
  const date = issueDate(options);
  const qr = qrBlock(buildVerifyUrl({
    school, doc: 'विद्यार्थी प्रवेश निर्गम प्रमाणे नोंदणी रजिस्टर',
    className, division, date,
    extra: [year && `वर्ष: ${year}`, `विद्यार्थी संख्या: ${list.length}`].filter(Boolean).join(' · '),
  }));
  const rows = list.length ? list.map(grRow).join('') : Array.from({ length: 15 }, (_, i) => grRow({}, i)).join('');
  return `<div class="sd-doc sd-gr"><div class="sd-gr-top"><div><h1>विद्यार्थी प्रवेश निर्गम प्रमाणे नोंदणी रजिस्टर</h1>`
    + line(field('शाळेचे नाव :', school.name, 4), field('तालुका :', pick(options, 'taluka') || settings.taluka, 2),
      field('जिल्हा :', pick(options, 'district') || settings.district, 2), field('पान नं.', pick(options, 'page_no', 'pageNo'), 1))
    + line(field('इयत्ता :', className, 1), field('तुकडी :', division, 1), field('शैक्षणिक वर्ष :', year, 2), field('विद्यार्थी संख्या :', String(list.length), 1))
    + `</div>${qr}</div>`
    + `<table><thead><tr>${generalRegisterHeaders.map(h => `<th class="sd-v"><span>${esc(h)}</span></th>`).join('')}</tr>`
    + `<tr>${generalRegisterHeaders.map((_, i) => `<th class="sd-num"><span>${mrDigits(i + 1)}</span></th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`
    + `<div class="sd-gr-foot"><div><p>दिनांक : ${esc(dmy(date))}</p><p>स्थळ : ${esc(pick(options, 'place') || '')}</p></div>`
    + `<span class="sd-stamp">शाळेचा<br>शिक्का</span><span>मुख्याध्यापकाची स्वाक्षरी</span></div></div>`;
}

// ---------------------------------------------------------- उपस्थिती प्रमाणपत्र
/** present/working as a percentage string ('' when not computable). */
export function attendancePercentage(workingDays, presentDays) {
  const w = Number(workingDays), p = Number(presentDays);
  if (!Number.isFinite(w) || !Number.isFinite(p) || w <= 0 || p < 0) return '';
  return `${Number(Math.min(100, (p / w) * 100).toFixed(2))}%`;
}

/** Working/present days for one student from the attendance register
 * ({ 'YYYY-MM-DD': { studentId: status } }) for an academic year
 * 'YYYY-YY' — 1 June of the first year to 31 May of the next.
 * Present includes Late (and उपस्थित/उशिरा). */
export function attendanceSummary(attendance = {}, studentId, academicYear = '') {
  const startYear = Number(String(academicYear).match(/\d{4}/)?.[0]);
  const from = startYear ? `${startYear}-06-01` : '', to = startYear ? `${startYear + 1}-05-31` : '';
  const marked = Object.entries(attendance || {}).filter(([date, record]) =>
    record && record[studentId] && (!from || (date >= from && date <= to)));
  return {
    workingDays: marked.length,
    presentDays: marked.filter(([, record]) => /^(present|p|late|l|उपस्थित|उशिरा)$/i.test(String(record[studentId]).trim())).length,
  };
}

/** उपस्थिती प्रमाणपत्र. extras: { outward_no, issue_date, from_year, to_year, kendra/centre,
 * taluka, district, rows:[{working_days,present_days,remark}] } — or a single
 * working_days / present_days / remark pair. Percentage is calculated automatically. */
export function renderAttendanceCertificate(student = {}, settings = {}, extras = {}) {
  const school = schoolForForms(settings);
  const year = first(pick(extras, 'academic_year', 'academicYear'), student.academicYear, settings.academicYear);
  const [y1, y2] = String(year).match(/\d{4}|\d{2}/g) || [];
  const fromYear = pick(extras, 'from_year', 'fromYear') || (y1 ? mrDigits(y1) : '');
  const toYear = pick(extras, 'to_year', 'toYear') || (y2 ? mrDigits(y2.length === 2 && y1 ? y1.slice(0, 2) + y2 : y2) : '');
  const given = Array.isArray(extras.rows) && extras.rows.length ? extras.rows
    : [{ working_days: pick(extras, 'working_days', 'workingDays'), present_days: pick(extras, 'present_days', 'presentDays'), remark: pick(extras, 'remark', 'remarks') }];
  const rows = [...given, ...Array.from({ length: Math.max(0, 2 - given.length) }, () => ({}))];
  const ha = male(student) ? 'हा' : female(student) ? 'ही' : 'हा / ही';
  const tyachi = male(student) ? 'त्याची' : female(student) ? 'तिची' : 'त्याची / तिची';
  return `<div class="sd-doc sd-att">`
    + line(`<span class="sd-f"><span>शाळेचे नाव:-</span>${fill(school.name, 5)}</span>`)
    + (school.address ? `<p class="sd-addr">${esc(school.address)}</p>` : '')
    + `<div class="sd-line sd-between"><span>जा.क्र. ${fill(pick(extras, 'outward_no', 'outwardNo', 'serial_number'), 2)}</span><span>दि.: ${fill(dmy(issueDate(extras)), 2)}</span></div>`
    + `<div class="sd-with-photo"><h2 class="sd-title sd-grow">उपस्थिती प्रमाणपत्र</h2>${photoBox(student)}</div>`
    + `<p class="sd-body">प्रमाणित करण्यात येते की, (विद्यार्थ्याचे संपूर्ण नाव) ${fill(nameOf(student), 4)} ${ha}, जून ${fill(fromYear, 1)} ते ${fill(toYear, 1)} या वर्षी वर्ग ${fill(first(pick(extras, 'class_name', 'className'), classOf(student)), 2)} या वर्गात केंद्र ${fill(pick(extras, 'kendra', 'centre', 'center'), 2)} ता. ${fill(pick(extras, 'taluka') || settings.taluka, 2)} जि. ${fill(pick(extras, 'district') || settings.district, 2)} या शाळेत शिकत आहे. ${tyachi} उपस्थिती खालीलप्रमाणे आहे.</p>`
    + `<table><thead><tr><th>अ.क्र.</th><th>कामाचे एकूण दिवस</th><th>विद्यार्थ्याची उपस्थिती दिवस</th><th>शेकडेवारी %</th><th>शेरा</th></tr></thead><tbody>`
    + rows.map((r, i) => {
      const w = first(r.working_days, r.workingDays), p = first(r.present_days, r.presentDays);
      return `<tr><td>${mrDigits(i + 1)}</td><td>${esc(w)}</td><td>${esc(p)}</td><td>${esc(first(r.percentage, attendancePercentage(w, p)))}</td><td>${esc(first(r.remark, r.remarks))}</td></tr>`;
    }).join('')
    + `</tbody></table><div class="sd-foot">${studentQr(school, 'उपस्थिती प्रमाणपत्र', student, extras)}`
    + signRow('वर्गशिक्षकाची स्वाक्षरी', 'लिपिक', Number(student.className) >= 11 ? 'प्राचार्य स्वाक्षरी / शिक्का' : 'मुख्याध्यापक स्वाक्षरी / शिक्का') + `</div><p class="sd-note">हे प्रमाणपत्र संगणकाद्वारे तयार करण्यात आले आहे, त्यामुळे प्रत्यक्ष सहीची आवश्यकता नाही.</p></div>`;
}

// ----------------------------------------------------------------- प्रवेश पत्रक
/** प्रवेश पत्रक. extras: { academic_year, admission_no, father_occupation, annual_income,
 * bank_account, previous_class, previous_tc, relation, issue_date } */
export function renderAdmissionForm(student = {}, settings = {}, extras = {}) {
  const school = schoolForForms(settings);
  const year = first(pick(extras, 'academic_year', 'academicYear'), student.academicYear, settings.academicYear);
  const age = ageParts(student.dob, first(student.admissionDate, issueDate(extras)));
  const relation = pick(extras, 'relation') || (male(student) ? 'मुलगा' : female(student) ? 'मुलगी' : '');
  const tyache = male(student) ? 'त्याचे' : female(student) ? 'तिचे' : 'त्याचे / तिचे';
  return `<div class="sd-doc sd-form"><div class="sd-box">${schoolHeader(school)}`
    + `<div class="sd-line sd-between"><span>शैक्षणिक वर्ष ${fill(year, 2)}</span><h2 class="sd-title">प्रवेश पत्रक</h2><span>प्रवेश क्रमांक - ${fill(first(pick(extras, 'admission_no', 'admissionNo'), student.admissionNo, student.grNo), 2)}</span></div>`
    + `<div class="sd-with-photo"><div class="sd-grow">`
    + line(field('विद्यार्थ्याचे संपूर्ण नाव (आडनाव प्रथम)', nameOf(student), 5))
    + line(field('जन्मतारीख', dmy(student.dob), 2), field('वय', age.years, 1), field('जन्मस्थळ', [student.birthPlace, student.birthTaluka, student.birthDistrict].filter(Boolean).join(', '), 3))
    + line(field('वडिलांचे / पालकाचे संपूर्ण नाव', first(fatherOf(student), student.guardianName), 5))
    + `</div>${photoBox(student)}</div>`
    + line(field('आईचे नाव', motherOf(student), 3), field('वडिलांचा / पालकांचा व्यवसाय', pick(extras, 'father_occupation', 'fatherOccupation', 'occupation') || student.fatherOccupation, 3))
    + line(field('राष्ट्रीयत्व', toMarathiValue(student.nationality), 2), field('जात', [student.caste, student.subcaste].filter(Boolean).join(' / '), 2), field('धर्म', toMarathiValue(student.religion), 2))
    + line(field('वार्षिक उत्पन्न', pick(extras, 'annual_income', 'annualIncome'), 3), field('मातृभाषा', toMarathiValue(student.motherTongue), 2))
    + line(field('विद्यार्थ्याचा संपूर्ण पत्ता', first(student.address_mr, student.address), 5))
    + line(field('मोबाईल नं.', mobileOf(student), 2), field('आधार कार्ड नं.', student.aadhaar, 3), field('बँक खाते नं.', pick(extras, 'bank_account', 'bankAccount'), 3))
    + line(field('यापूर्वी शिकत असलेल्या शाळेचे नाव', student.previousSchool, 4), field('वर्ग', pick(extras, 'previous_class', 'previousClass') || student.previousClass, 1))
    + line(field('यापूर्वीच्या शाळेचा दाखला नंबर व तारीख', pick(extras, 'previous_tc', 'previousTc', 'previous_certificate'), 4))
    + `<h2 class="sd-sub">वडिलांचे / पालकाचे प्रतिज्ञापत्र</h2>`
    + `<p class="sd-body">हा अर्जदार ${fill(nameOf(student), 4)} माझा / माझी ${fill(relation, 2)} आहे आणि याची / हिची जन्मतारीख मी वर लिहिली आहे ती अगदी खरी आहे. त्याप्रमाणे ${tyache} वय ${fill(age.years, 1)} वर्षे ${fill(age.months, 1)} महिने आहे. त्यात कोणत्याही प्रकारचा बदल करण्याची विनंती करणार नाही.</p>`
    + signRow('', 'वडिलांची / पालकांची स्वाक्षरी')
    + `<h2 class="sd-sub">मुख्याध्यापकाची अनुमती</h2>`
    + `<p class="sd-body">सदरील विद्यार्थ्यास / विद्यार्थिनीस ${fill(classOf(student), 2)} वर्गात प्रवेश दिला जात असून त्याचा प्रवेश दिनांक ${fill(dmy(student.admissionDate), 2)} असून हजेरी पटावर ${fill(student.rollNo, 2)} हा क्रमांक आहे.</p>`
    + signRow('', 'मुख्याध्यापकाची स्वाक्षरी')
    + `<div class="sd-inner-box"><p class="sd-body">कुमार / कुमारी ${fill(nameOf(student), 4)} या विद्यार्थ्यास / विद्यार्थिनीस इयत्ता ${fill(classOf(student), 2)} वर्गात दाखल केले.</p>`
    + `<div class="sd-foot">${studentQr(school, 'प्रवेश पत्रक', student, extras)}${signRow('वर्गशिक्षकांची स्वाक्षरी', 'लिपिकाची स्वाक्षरी')}</div></div>`
    + `</div></div>`;
}

// ------------------------------------------------------------------- प्रवेश अर्ज
/** प्रवेश अर्ज (विद्याशाखा कला). extras: { academic_year, stream, compulsory_subjects:[],
 * optional_subjects:[], office_class, ebc, receipt_no, scholarship, marital_status,
 * birth_pin, local_address, local_mobile, previous_exams:[{exam,name,year,subject,marks,percentage,grade}], issue_date } */
export function renderAdmissionApplication(student = {}, settings = {}, extras = {}) {
  const school = schoolForForms(settings);
  const year = first(pick(extras, 'academic_year', 'academicYear'), student.academicYear, settings.academicYear);
  const stream = pick(extras, 'stream', 'faculty') || 'कला';
  const compulsory = extras.compulsory_subjects || extras.compulsorySubjects || ['इंग्रजी', 'हिंदी'];
  const optional = extras.optional_subjects || extras.optionalSubjects || ['इतिहास', 'भूगोल', 'समाजशास्त्र', 'राज्यशास्त्र'];
  const age = ageParts(student.dob, issueDate(extras));
  const exams = Array.isArray(extras.previous_exams || extras.previousExams) ? (extras.previous_exams || extras.previousExams) : [];
  const examRows = [...exams, ...Array.from({ length: Math.max(0, 4 - exams.length) }, () => ({}))];
  const subjects = (title, list) => `<div class="sd-subjects"><p><b>${title}</b></p>${list.map((s, i) => `<p>${mrDigits(i + 1)}) ${esc(s)}</p>`).join('')}</div>`;
  return `<div class="sd-doc sd-app">${schoolHeader(school)}`
    + `<p class="sd-center">विद्याशाखा ${esc(stream)}</p><h2 class="sd-boxed">◆ प्रवेश अर्ज ◆</h2>`
    + `<p class="sd-center">${fill(year, 2)}</p>`
    + `<div class="sd-with-photo"><div class="sd-grow"><p><b>फक्त कार्यालयीन उपयोगाकरिता</b></p>`
    + `<p>${mrDigits(1)}) वर्ग ${fill(pick(extras, 'office_class', 'officeClass') || classOf(student), 2)}</p>`
    + `<p>${mrDigits(2)}) इ.बी.सी. धारक / पूर्ण फी देणारा ${fill(pick(extras, 'ebc'), 2)}</p>`
    + `<p>${mrDigits(3)}) पावती क्रमांक ${fill(pick(extras, 'receipt_no', 'receiptNo'), 2)}</p>`
    + `<p>${mrDigits(4)}) शिष्यवृत्ती धारक ${fill(pick(extras, 'scholarship'), 2)}</p>`
    + `<p>प्रवेश निर्गम रजि. क्र. ${fill(displayGrNo(student), 2)}</p></div>${photoBox(student)}</div>`
    + `<div class="sd-rule"></div><p>प्रती,</p><p>प्राचार्य</p><p>${esc(school.name)},</p><p>${esc(school.address)}.</p>`
    + `<p class="sd-body">महोदय,<br>श्री. / कुमारी / श्रीमती ${fill(nameOf(student), 5)}<br><small class="sd-captions"><span>(आडनाव)</span><span>(स्वतःचे नाव)</span><span>(वडिलांचे नाव)</span><span>(आईचे नाव)</span></small></p>`
    + `<h2 class="sd-boxed">◆ ज्या वर्गात प्रवेश घेऊ इच्छितो त्याचा तपशील ◆</h2>`
    + `<div class="sd-subject-row"><div class="sd-subjects"><p>विद्याशाखा - ${esc(stream)}</p></div>${subjects('विषय : आवश्यक विषय', compulsory)}${subjects('ऐच्छिक विषय', optional)}</div>`
    + `<h2 class="sd-boxed">◆ प्रवेशाबाबत तपशील ◆</h2>`
    + `<p class="sd-captions"><span>(आडनाव)</span><span>(स्वतःचे नाव)</span><span>(वडिलांचे नाव)</span></p>`
    + line(field(`${mrDigits(1)}) विद्यार्थी / विद्यार्थिनीचे नाव`, nameOf(student), 5))
    + line(field(`${mrDigits(2)}) मातृभाषा`, toMarathiValue(student.motherTongue), 2), field(`${mrDigits(3)}) पुरुष / स्त्री`, male(student) ? 'पुरुष' : female(student) ? 'स्त्री' : student.gender, 2), field(`${mrDigits(4)}) विवाहित / अविवाहित`, pick(extras, 'marital_status', 'maritalStatus'), 2))
    + line(field(`${mrDigits(5)}) जन्मतारीख`, dmy(student.dob), 2), field('अक्षरी', dateWords(student.dob), 4), field(`${mrDigits(6)}) वय`, age.years, 1))
    + line(field(`${mrDigits(7)}) जन्मस्थळ`, student.birthPlace, 2), field('तालुका', student.birthTaluka, 2), field('जिल्हा', student.birthDistrict, 2))
    + line(field('पिन', pick(extras, 'birth_pin', 'birthPin', 'pin'), 1), field('राज्य', student.birthState, 2))
    + line(field(`${mrDigits(8)}) जात`, [student.caste, student.subcaste].filter(Boolean).join(' / '), 3), field('प्रवर्ग', student.category, 2), field('धर्म', toMarathiValue(student.religion), 2))
    + `<p><small>(अनुसूचित जाती / अनुसूचित जमाती, अ. भटक्या जमाती ब, भटक्या जमाती क, इतर मागासवर्गीय, विशेष मागास प्रवर्ग, खुला प्रवर्ग.)</small></p>`
    + line(field(`${mrDigits(9)}) कायमचा पत्ता`, first(student.address_mr, student.address), 5), field('फोन / मोबाईल', mobileOf(student), 2))
    + line(field(`${mrDigits(10)}) स्थानिक पत्ता`, pick(extras, 'local_address', 'localAddress') || first(student.address_mr, student.address), 5), field('फोन / मोबाईल', pick(extras, 'local_mobile', 'localMobile') || mobileOf(student), 2))
    + `<div class="sd-line sd-between"><span></span><h2 class="sd-boxed">◆ मागील परीक्षा उत्तीर्ण झाल्याचा तपशील ◆</h2><span>विद्यार्थ्याची स्वाक्षरी</span></div>`
    + `<table><thead><tr><th>अ.क्र.</th><th>परीक्षा</th><th>विद्यार्थ्याचे नाव</th><th>शैक्षणिक वर्ष</th><th>विषय</th><th>मिळालेले गुण</th><th>टक्केवारी</th><th>श्रेणी</th></tr></thead><tbody>`
    + examRows.map((r, i) => {
      const filled = [r.exam, r.year, r.subject, r.marks, r.percentage, r.grade].some(v => String(v ?? '').trim());
      return `<tr><td>${mrDigits(i + 1)}</td><td>${esc(r.exam)}</td><td>${esc(filled ? first(r.name, nameOf(student)) : '')}</td><td>${esc(r.year)}</td><td>${esc(r.subject)}</td><td>${esc(r.marks)}</td><td>${esc(r.percentage)}</td><td>${esc(r.grade)}</td></tr>`;
    }).join('')
    + `</tbody></table><div class="sd-foot">${studentQr(school, 'प्रवेश अर्ज', student, extras)}`
    + signRow('पालकांची स्वाक्षरी व नाव', 'लिपिक', 'प्राचार्य') + `</div></div>`;
}

// Extra fields the UI should offer per document (snake_case keys above).
export const schoolDocumentFields = {
  generalRegister: ['className', 'division', 'academicYear', 'taluka', 'district', 'page_no', 'place', 'issue_date'],
  attendanceCertificate: ['outward_no', 'issue_date', 'from_year', 'to_year', 'kendra', 'taluka', 'district', 'working_days', 'present_days', 'remark'],
  admissionForm: ['academic_year', 'admission_no', 'father_occupation', 'annual_income', 'bank_account', 'previous_class', 'previous_tc', 'relation', 'issue_date'],
  admissionApplication: ['academic_year', 'stream', 'office_class', 'ebc', 'receipt_no', 'scholarship', 'marital_status', 'birth_pin', 'local_address', 'local_mobile', 'issue_date'],
};

// GR column widths (%) — name/parent/DOB-in-words/birth-place/previous-school wider.
const grWidths = [3, 8, 7, 4, 5, 4, 5, 5, 6, 6, 4, 6, 3, 4, 4, 5, 4, 5, 4, 4, 4];
export const schoolDocumentsCss = `@page sd-a4{size:A4 portrait;margin:10mm}@page sd-gr{size:A4 landscape;margin:8mm}`
  + `.sd-doc{background:#fff;color:#111;font-family:"Nirmala UI","Noto Sans Devanagari",Mangal,FreeSans,sans-serif;position:relative;break-after:page;page:sd-a4;width:190mm;font-size:11pt;line-height:1.45}`
  + `.sd-doc *{box-sizing:border-box}.sd-doc p{margin:0 0 1.2mm}.document{break-after:page;page-break-after:always}.document:last-child{break-after:auto;page-break-after:auto}.document .sd-doc{break-after:auto;page-break-after:auto}`
  + `.sd-head{text-align:center;position:relative}.sd-head h1{font-size:16pt;line-height:1.35;margin:0}.sd-head p{margin:0}`
  + `.sd-logo{position:absolute;left:0;top:0;width:18mm;height:19mm;object-fit:contain}`
  + `.sd-title{text-align:center;font-size:15pt;margin:2mm 0;text-decoration:underline;text-underline-offset:5px;line-height:1.4}`
  + `.sd-sub{text-align:center;font-size:12.5pt;margin:4mm 0 2mm;text-decoration:underline;text-underline-offset:4px;line-height:1.4}`
  + `.sd-boxed{display:table;margin:3mm auto 1mm;padding:.6mm 4mm;border:1.6px solid #111;font-size:12pt;line-height:1.4;text-align:center}`
  + `.sd-center{text-align:center}.sd-addr{text-align:center;font-size:10pt}`
  + `.sd-line{display:flex;gap:3mm;align-items:flex-end;margin-top:2.2mm}.sd-between{justify-content:space-between;align-items:center}`
  + `.sd-f{display:flex;gap:1.5mm;align-items:flex-end;flex:1 1 0;min-width:0}.sd-f span{white-space:nowrap}.sd-f .sd-fill{white-space:normal}.sd-g1{flex-grow:1}.sd-g2{flex-grow:2}.sd-g3{flex-grow:3}.sd-g4{flex-grow:4}.sd-g5{flex-grow:5}`
  + `.sd-fill{display:inline-block;flex:1;border-bottom:1px dotted #333;text-align:center;font-weight:600;padding:0 2mm;min-height:1.4em;line-height:1.35;overflow-wrap:anywhere}`
  + `.sd-w1{min-width:14mm}.sd-w2{min-width:28mm}.sd-w3{min-width:44mm}.sd-w4{min-width:66mm}.sd-w5{min-width:96mm}.sd-f .sd-fill{min-width:0}.sd-fill{max-width:100%}`
  + `p .sd-fill{flex:none}.sd-body{line-height:1.9;margin-top:2mm}`
  + `.sd-box{border:1.8px solid #111;padding:4mm 5mm}.sd-inner-box{border-top:1.4px solid #111;margin-top:4mm;padding-top:3mm}`
  + `.sd-rule{border-top:1.4px solid #111;margin:3mm 0}`
  + `.sd-with-photo{display:flex;gap:4mm;align-items:flex-start}.sd-grow{flex:1;min-width:0}`
  + `.sd-photo{width:30mm;height:38mm;border:1.4px solid #111;display:flex;align-items:center;justify-content:center;flex:none;overflow:hidden}`
  + `.sd-photo-img{width:100%;height:100%;object-fit:cover;object-position:center 68%}`
  + `.sd-doc table{border-collapse:collapse;width:100%;margin-top:3mm}.sd-doc thead{display:table-header-group}.sd-doc tr{break-inside:avoid;page-break-inside:avoid}`
  + `.sd-doc th,.sd-doc td{border:1px solid #333;padding:1.4mm 2mm;text-align:center;font-variant-numeric:tabular-nums}`
  + `.sd-att td{height:9mm}.sd-app td{height:4.8mm}.sd-app th,.sd-app td{padding:1mm 1.4mm}.sd-left{text-align:left!important}.sd-nowrap{white-space:nowrap}`
  + `.sd-form{font-size:10.5pt}.sd-app{font-size:9.5pt;line-height:1.3}.sd-app p{margin:0 0 .6mm}.sd-app .sd-rule{margin:2mm 0}.sd-app .sd-head h1{font-size:14.5pt}.sd-app .sd-logo{width:15mm;height:16mm}.sd-app .sd-line{margin-top:1.1mm}.sd-app .sd-boxed{margin:1.2mm auto .4mm;padding:.4mm 3mm;font-size:10.5pt}.sd-app .sd-photo{width:25mm;height:28mm}.sd-app .sd-body{line-height:1.5}.sd-app .sd-captions{font-size:8.5pt}.sd-app table{margin-top:2mm}.sd-app .sd-sign{margin-top:5mm}.sd-app .sd-foot .sd-sign{margin-top:5mm}.sd-form .sd-sign{margin-top:8mm}`
  + `.sd-sign{display:flex;justify-content:space-between;gap:6mm;flex:1;margin-top:12mm;font-weight:600}`
  + `.sd-note{font-size:7.5pt;color:#555;margin-top:2mm}.sd-foot{display:flex;align-items:flex-end;gap:6mm}.sd-foot .sd-sign{margin-top:12mm}`
  + `.sd-qrbox{display:flex;align-items:center;gap:2mm;flex:none}.sd-qr{width:20mm;height:20mm;background:#fff}.sd-qrbox small{font-size:7.5pt;line-height:1.3;color:#333}`
  + `.sd-captions{display:flex;gap:8mm;justify-content:center;font-size:9pt}.sd-captions span{min-width:26mm;text-align:center}`
  + `.sd-subject-row{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4mm;align-items:start;margin-top:1.5mm}.sd-subjects{min-width:0}.sd-subjects p{margin:0 0 .6mm}`
  + `.sd-gr{page:sd-gr;width:281mm;font-size:7.5pt;line-height:1.22}`
  + `.sd-gr h1{font-size:15pt;text-align:center;margin:0 0 1mm;line-height:1.35}`
  + `.sd-gr-top{display:flex;gap:5mm;align-items:flex-start}.sd-gr-top div{flex:1;min-width:0}.sd-gr .sd-line{margin-top:1.4mm}.sd-gr .sd-f{min-width:0}`
  + `.sd-gr table{table-layout:fixed;margin-top:2.5mm}.sd-gr th,.sd-gr td{padding:.55mm .6mm;overflow-wrap:anywhere;vertical-align:top}`
  + `.sd-gr td{height:5mm}.sd-gr .sd-v{height:34mm;vertical-align:bottom;background:#f3f3f3;-webkit-print-color-adjust:exact;print-color-adjust:exact}`
  + `.sd-gr .sd-v span{writing-mode:vertical-rl;transform:rotate(180deg);max-height:32mm;line-height:1.2;text-align:left}`
  + `.sd-gr .sd-num{background:#f3f3f3;-webkit-print-color-adjust:exact;print-color-adjust:exact;padding:.5mm}`
  + `.sd-gr thead{display:table-header-group}.sd-gr .sd-qr{width:18mm;height:18mm}`
  + grWidths.map((w, i) => `.sd-gr th:nth-child(${i + 1}){width:${w}%}`).join('')
  + `.sd-gr-foot{display:flex;justify-content:space-between;align-items:center;gap:10mm;margin-top:6mm;font-size:9.5pt}.sd-gr-foot .sd-sign-name{padding:0 6mm 2mm 0}`
  + `.sd-stamp{border:1.4px dashed #555;border-radius:50%;width:22mm;height:22mm;flex:none;margin:0 4mm;display:flex;align-items:center;justify-content:center;text-align:center;font-size:8.5pt;line-height:1.3}`
  + `@media screen{.sd-doc{padding:8mm;margin:0 auto 6mm;box-shadow:0 1px 6px #0003}}@media print{.sd-doc{box-shadow:none}}`;
