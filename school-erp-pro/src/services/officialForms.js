// शाळेने दिलेल्या छापील नमुन्यांप्रमाणे शाळा सोडल्याचे प्रमाणपत्र व बोनाफाईड.
// Output uses only tags/classes accepted by sanitizeFormatHtml, so saved issues reprint unchanged.
import { escapeHtml as esc } from './html.js';
import { displayGrNo } from './grNumber.js';
import { qrImage } from '../qr.js';
import { buildVerifyUrl } from './verifyQr.js';

export const OFFICIAL_LAYOUT = 'official-v1';
export const officialFields = {
  'Bonafide Certificate': ['reason', 'for_year'],
  'Leaving Certificate': ['copy_type', 'serial_number', 'first_name', 'father_name', 'surname', 'mother_name', 'nationality', 'mother_tongue', 'religion', 'caste', 'subcaste', 'birth_place', 'birth_taluka', 'birth_district', 'birth_state', 'birth_country', 'previous_school', 'admission_date', 'admission_class', 'progress', 'conduct', 'leaving_date', 'last_class', 'reason', 'remarks', 'print_aadhaar'],
};
// These belong to one student and must never carry over to another selection.
export const studentOnlyFields = officialFields['Leaving Certificate'].filter(key => !['copy_type', 'serial_number', 'progress', 'conduct', 'leaving_date', 'last_class', 'reason', 'remarks', 'print_aadhaar'].includes(key));
export const fieldChoices = { copy_type: [['original', 'मूळ प्रत'], ['duplicate', 'द्वितीय प्रत']], print_aadhaar: [['', 'नाही'], ['yes', 'होय']] };
export const fieldLabels = { copy_type: 'प्रत', serial_number: 'अनु.क्र.', first_name: 'विद्यार्थ्याचे नाव', father_name: 'वडिलांचे नाव', surname: 'आडनाव', mother_name: 'आईचे नाव', nationality: 'राष्ट्रीयत्व', mother_tongue: 'मातृभाषा', religion: 'धर्म', caste: 'जात', subcaste: 'पोटजात', birth_place: 'जन्मस्थळ (गाव/शहर)', birth_taluka: 'जन्म तालुका', birth_district: 'जन्म जिल्हा', birth_state: 'जन्म राज्य', birth_country: 'जन्म देश', previous_school: 'या पूर्वीची शाळा व इयत्ता', admission_date: 'प्रवेश दिनांक', admission_class: 'प्रवेश इयत्ता', leaving_date: 'शाळा सोडल्याचा दिनांक', print_aadhaar: 'आधार क्रमांक छापायचा', for_year: 'कोणत्या सनासाठी', working_days: 'कामाचे एकूण दिवस', present_days: 'उपस्थिती दिवस', remark: 'शेरा', remarks: 'शेरा', father_occupation: 'वडिलांचा व्यवसाय', annual_income: 'वार्षिक उत्पन्न', bank_account: 'बँक खाते नं.', previous_class: 'यापूर्वीचा वर्ग', previous_tc: 'यापूर्वीचा दाखला नंबर व तारीख', relation: 'नाते', stream: 'विद्याशाखा', documents: 'कागदपत्रे', progress: 'अभ्यासातील प्रगती', conduct: 'वर्तणूक', last_class: 'कोणत्या इयत्तेत व केव्हापासून', reason: 'कारण', issue_date: 'दाखला दिनांक', academic_year: 'शैक्षणिक वर्ष', exam: 'परीक्षा', month: 'महिना', title: 'शीर्षक', content: 'मजकूर', study_period: 'अभ्यासाचा कालावधी', trip_name: 'सहलीचे नाव', destination: 'ठिकाण', trip_date: 'सहलीचा दिनांक', teacher: 'शिक्षक', emergency_contact: 'तातडीचा संपर्क', medical_note: 'वैद्यकीय नोंद', sport: 'खेळ', competition: 'स्पर्धा', level: 'स्तर', achievement: 'यश / कामगिरी', scholarship: 'शिष्यवृत्ती', eligibility: 'पात्रता', deadline: 'अंतिम दिनांक', meeting_date: 'बैठकीचा दिनांक', discussion: 'चर्चा', followup_date: 'पुढील भेटीचा दिनांक', subject: 'विषय', due_date: 'जमा करण्याचा दिनांक', outward_no: 'जा.क्र.', from_year: 'पासून सन', to_year: 'पर्यंत सन', kendra: 'केंद्र', taluka: 'तालुका', district: 'जिल्हा', admission_no: 'प्रवेश क्रमांक', office_class: 'वर्ग (कार्यालयीन)', ebc: 'इ.बी.सी. धारक / पूर्ण फी', receipt_no: 'पावती क्रमांक', marital_status: 'विवाहित / अविवाहित', birth_pin: 'जन्मस्थळ पिन', local_address: 'स्थानिक पत्ता', local_mobile: 'स्थानिक मोबाईल', page_no: 'पान नं.', place: 'स्थळ' };
// Taken from the school's supplied printed forms. Other tenants use only their own settings.
const gbsDefaults = { recognitionNo: 'नमाशा/१००३/(३४९/२००३) माशि-१ दि.१७/०६/२००३', medium: 'मराठी', board: 'छत्रपती संभाजीनगर', affiliationNo: '56.09.25', udise: '27190113523', pinCode: '४३१००८', email: 'late.gbsschoolnaigaon03@gmail.com' };
// Header identity printed on the school's TC/bonafide forms; fills only missing
// settings, and only for the gbs-school tenant (never leaks to other schools).
const gbsIdentity = { trust: 'स्व. अमानउल्ला मोतीवाला शिक्षण प्रसारक मंडळ, औरंगाबाद', trustNote: '(अल्पसंख्याक शैक्षणिक संस्था)', name: 'स्व. गुरुबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय', address: 'नायगांव (भिकापूर), ता. जि. छत्रपती संभाजीनगर' };
export function schoolForForms(settings = {}) {
  const own = !settings.tenantId || settings.tenantId === 'gbs-school', get = key => settings[key] || (own ? gbsDefaults[key] : '') || '', fill = (value, key) => value || (own ? gbsIdentity[key] : '');
  const [trustLine = '', ...notes] = String(settings.sansthaName || '').split('\n');
  return { trust: fill(trustLine.replace(/\s*संचलित\s*$/, '').trim(), 'trust'), trustNote: fill(notes.join(' ').trim(), 'trustNote'), name: fill(settings.schoolName || '', 'name'), address: fill(String(settings.address||'').replace(/ता\.?\s*जि\.?\s*औरंगाबाद/g,'ता. जि. छत्रपती संभाजीनगर').replace(/औरंगाबाद(?=\s*$)/,'छत्रपती संभाजीनगर'), 'address'), logo: settings.logo || '', headmasterSignature: settings.headmasterSignature || '', headmasterName: settings.headmasterName || '', clerkSignature: settings.clerkSignature || '', clerkName: settings.clerkName || '', classTeacherSignature: settings.classTeacherSignature || '', classTeacherName: settings.classTeacherName || '', ...Object.fromEntries(Object.keys(gbsDefaults).map(key => [key, get(key)])) };
}
// ---- जन्मदिनांक अक्षरी ----
export const numberWords = 'शून्य एक दोन तीन चार पाच सहा सात आठ नऊ दहा अकरा बारा तेरा चौदा पंधरा सोळा सतरा अठरा एकोणीस वीस एकवीस बावीस तेवीस चोवीस पंचवीस सव्वीस सत्तावीस अठ्ठावीस एकोणतीस तीस एकतीस बत्तीस तेहेतीस चौतीस पस्तीस छत्तीस सदतीस अडतीस एकोणचाळीस चाळीस एक्केचाळीस बेचाळीस त्रेचाळीस चव्वेचाळीस पंचेचाळीस सेहेचाळीस सत्तेचाळीस अठ्ठेचाळीस एकोणपन्नास पन्नास एक्कावन्न बावन्न त्रेपन्न चोपन्न पंचावन्न छप्पन्न सत्तावन्न अठ्ठावन्न एकोणसाठ साठ एकसष्ट बासष्ट त्रेसष्ट चौसष्ट पासष्ट सहासष्ट सदुसष्ट अडुसष्ट एकोणसत्तर सत्तर एक्काहत्तर बाहत्तर त्र्याहत्तर चौऱ्याहत्तर पंच्याहत्तर शहात्तर सत्त्याहत्तर अठ्ठ्याहत्तर एकोणऐंशी ऐंशी एक्क्याऐंशी ब्याऐंशी त्र्याऐंशी चौऱ्याऐंशी पंच्याऐंशी शहाऐंशी सत्त्याऐंशी अठ्ठ्याऐंशी एकोणनव्वद नव्वद एक्क्याण्णव ब्याण्णव त्र्याण्णव चौऱ्याण्णव पंच्याण्णव शहाण्णव सत्त्याण्णव अठ्ठ्याण्णव नव्व्याण्णव'.split(' ');
const MONTH = 'जानेवारी फेब्रुवारी मार्च एप्रिल मे जून जुलै ऑगस्ट सप्टेंबर ऑक्टोबर नोव्हेंबर डिसेंबर'.split(' ');
export function validDate(s) { const d = new Date(s + 'T00:00:00Z'); return /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(+d) && d.toISOString().slice(0, 10) === s; }
export function dateWords(s) {
  if (!validDate(s)) return ''; const [y, m, d] = s.split('-').map(Number), r = y % 100;
  return `${numberWords[d]} ${MONTH[m - 1]} ${y >= 2000 ? 'दोन हजार' : 'एकोणीसशे'}${r ? ' ' + numberWords[r] : ''}`;
}
const dmy = value => validDate(value) ? value.split('-').reverse().join('/') : value || '';
const words = value => String(value || '').trim().split(/\s+/).filter(Boolean);
const mrDigits = value => String(value ?? '').replace(/\d/g, d => '०१२३४५६७८९'[d]);
const CLASS_WORDS = ['', 'पहिली', 'दुसरी', 'तिसरी', 'चौथी', 'पाचवी', 'सहावी', 'सातवी', 'आठवी', 'नववी', 'दहावी', 'अकरावी', 'बारावी'];
// "कोणत्या इयत्तेत शिकत होता व केंव्हापासून (अक्षरी व अंकी)" — class in words and
// digits plus since when (admission into this class, else June of the year).
export function lastClassText(student = {}) {
  const raw = String(student.className ?? '').trim(), n = Number((raw.match(/\d+/) || [])[0]);
  if (!raw) return '';
  if (!(n >= 1 && n <= 12)) return raw;
  const sameClassAdmission = validDate(student.admissionDate) && String(student.admissionClass ?? '').trim() === raw;
  const yearStart = String(student.academicYear || '').match(/\d{4}/)?.[0];
  const since = sameClassAdmission
    ? `${MONTH[Number(student.admissionDate.slice(5, 7)) - 1]} ${mrDigits(student.admissionDate.slice(0, 4))} पासून`
    : yearStart ? `जून ${mrDigits(yearStart)} पासून` : '';
  return `${CLASS_WORDS[n]} (${mrDigits(n)}वी)${since ? ' ' + since : ''}`;
}
// Values available from Student Master. Typed values always win.
// Marathi names are stored surname-first (आडनाव नाव वडिलांचे नाव), as in the
// attendance/GR registers. Only a 3-word Marathi name splits reliably; for
// 2/4-word (or missing) Marathi names fall back to the English name parts,
// and only then to a best-effort Marathi split so nothing prints blank.
export function leavingValues(student = {}) {
  const mr = words(student.student_name_mr || student.name_mr);
  const en = [student.firstName, student.middleName, student.lastName].map(v => String(v ?? '').trim());
  const enWords = words(student.name);
  const english = en.some(Boolean) ? en : enWords.length >= 2 ? [enWords[0], enWords.slice(1, -1).join(' '), enWords[enWords.length - 1]] : en;
  const three = mr.length === 3 ? mr : null; // [surname, first, father]
  const useEnglish = !three && english.some(Boolean);
  const surname = three ? three[0] : useEnglish ? english[2] : mr.length >= 2 ? mr[0] : '';
  const firstName = three ? three[1] : useEnglish ? english[0] : mr.length >= 2 ? mr[1] : mr[0] || '';
  // Father's Marathi name may be surname-first or first-first; drop the
  // surname word (whichever end it is on) and keep his own name.
  const fatherWords = words(student.father_name_mr);
  const fatherMr = fatherWords.length >= 2 && surname && fatherWords[0] === surname ? fatherWords[1]
    : fatherWords.length >= 2 && surname && fatherWords[fatherWords.length - 1] === surname ? fatherWords[0]
    : fatherWords[0] || '';
  const fatherName = fatherMr || (three ? three[2] : useEnglish ? english[1] || words(student.fatherName)[0] : mr.length >= 4 ? mr[2] : words(student.fatherName)[0]) || '';
  return { first_name: firstName || '', father_name: fatherName, surname: surname || '', mother_name: student.mother_name_mr || student.motherName || '', nationality: student.nationality || '', mother_tongue: student.motherTongue || '', religion: student.religion || '', caste: student.caste || '', subcaste: student.subcaste || '', birth_place: student.birthPlace || '', birth_taluka: student.birthTaluka || '', birth_district: student.birthDistrict || '', birth_state: student.birthState || '', birth_country: student.birthCountry || '', previous_school: student.previousSchool || '', admission_date: student.admissionDate || '', admission_class: student.admissionClass || '', leaving_date: student.leavingDate || '', last_class: lastClassText(student) };
}
const merge = (student, extras) => { const base = leavingValues(student); return { ...base, ...Object.fromEntries(Object.entries(extras).filter(([, v]) => String(v ?? '').trim())) }; };
const optional = ['copy_type', 'religion', 'caste', 'subcaste', 'previous_school', 'remarks', 'print_aadhaar'];
/** Problems that must be fixed before a school-approved (non-draft) certificate is issued. */
export function leavingProblems(student, extras) {
  const v = merge(student, extras), issue = extras.issue_date, out = officialFields['Leaving Certificate'].filter(k => !optional.includes(k) && !String(v[k] ?? '').trim()).map(k => `${fieldLabels[k] || k} भरा`);
  if (displayGrNo(student) === '-') out.push('जनरल रजि. क्र. भरा');
  if (!validDate(student.dob)) out.push('जन्मदिनांक Student Master मध्ये तपासा');
  if (v.admission_date && student.dob >= v.admission_date) out.push('प्रवेश दिनांक जन्मदिनांकानंतरचा हवा');
  if (v.leaving_date && v.admission_date > v.leaving_date) out.push('शाळा सोडल्याचा दिनांक प्रवेशानंतरचा हवा');
  if (v.leaving_date && issue && v.leaving_date > issue) out.push('दाखला दिनांक शाळा सोडल्यानंतरचा हवा');
  if (extras.print_aadhaar === 'yes' && !/^\d{12}$/.test(String(student.aadhaar || '').replace(/\s/g, ''))) out.push('Student Master मध्ये 12 अंकी आधार क्रमांक नाही');
  return out;
}
/** Serial and duplicate-copy checks against issued (non-draft) certificates. */
export function serialProblem(history, studentId, serial, copy) {
  const issued = history.filter(c => c.reason === 'Leaving Certificate' && !c.draft && c.details?.serial_number), mine = issued.filter(c => c.studentId === studentId);
  if (copy === 'duplicate') return !mine.length ? '' : mine.some(c => String(c.details.serial_number) === String(serial)) ? '' : 'द्वितीय प्रतीसाठी मूळ दाखल्याचाच अनु.क्र. वापरा.';
  if (mine.length) return 'या विद्यार्थ्याचा मूळ दाखला आधीच जारी आहे. द्वितीय प्रत निवडा.';
  return issued.some(c => String(c.details.serial_number) === String(serial)) ? `अनु.क्र. ${serial} आधीच वापरला आहे.` : '';
}
export function nextSerial(history) {
  const used = history.filter(c => c.reason === 'Leaving Certificate' && !c.draft).map(c => Number(c.details?.serial_number)).filter(Number.isInteger);
  return used.length ? String(Math.max(...used) + 1) : '';
}
const field = (label, value, grow = '') => `<div class="sf-f ${grow}"><span>${label}</span><b>${esc(value)}</b></div>`, line = (...items) => `<div class="sf-l">${items.join('')}</div>`;
const boxes = (value, count) => `<span class="sf-bx">${Array.from({ length: count }, (_, i) => `<i>${esc(String(value || '')[i] || '')}</i>`).join('')}</span>`;
const image = logo => /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(logo || '') ? `<img src="${logo}" alt="School logo">` : '';
const signImg = sig => /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(sig || '') ? `<img class="sf-sigimg" src="${sig}" alt="मुख्याध्यापक सही">` : '';
const sigBlock = (sig, label, name) => `<span class="sf-sig">${signImg(sig)}<span>${esc(label)}</span>${name ? `<small>${esc(name)}</small>` : ''}</span>`;
const studentPhoto = student => { const src = student.photo || student.photoUrl || ''; return /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(src) ? `<img class="sf-photo" src="${src}" alt="विद्यार्थ्याचा फोटो">` : '<span class="sf-photo sf-photo-empty">फोटो</span>'; };
const reference = () => `<p class="sf-ref">हे प्रमाणपत्र संगणकाद्वारे तयार करण्यात आले आहे, त्यामुळे भौतिक सहीची गरज नाही.</p>`;
// Verification QR: scanning opens the public PerfectEdu verify page
// (www.perfectedu.co.in/verify) showing the details as printed here.
// No Aadhaar/mobile/DOB ever goes into the payload (see verifyQr.js).
export function verificationText(school, type, student, { name = '', issueDate = '', serial = '', number = '' } = {}) {
  return buildVerifyUrl({ school, doc: type, student, name, date: issueDate, serial: serial || number, extra: serial && number ? `क्र.: ${number}` : '' });
}
const qrBlock = text => { const src = qrImage(text); return /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(src || '') ? `<span class="sf-qr"><img src="${src}" alt="पडताळणीसाठी QR"></span>` : ''; };
export function renderLeaving(student, settings, extras, { number = '', draft = true } = {}) {
  const s = schoolForForms(settings), v = merge(student, extras), dob = validDate(student.dob) ? student.dob.split('-') : ['', '', ''], id = String(student.saralId || '').replace(/\D/g, ''), uid = extras.print_aadhaar === 'yes' ? String(student.aadhaar || '').replace(/\D/g, '') : '';
  return `<div class="sf-tc${draft ? ' sf-draft' : ''}"><div class="sf-c">${v.copy_type === 'duplicate' ? 'द्वितीय प्रत' : 'मूळ प्रत'}</div><header>${image(s.logo)}<div class="sf-htext"><p>${esc(s.trust)}</p><p class="sf-s">${esc(s.trustNote)}</p><h1>${esc(s.name)},</h1><p>${esc(s.address)}${s.pinCode ? '. ' + esc(s.pinCode) : ''}</p><p>ई-मेल : ${esc(s.email)}</p></div><span class="sf-right">${qrBlock(verificationText(s, 'शाळा सोडल्याचे प्रमाणपत्र', student, { name: [v.first_name, v.father_name, v.surname].filter(Boolean).join(' '), issueDate: v.issue_date, serial: v.serial_number, number }))}${studentPhoto(student)}</span></header>
<div class="sf-r"><span>शाळा मान्यता क्र. ${esc(s.recognitionNo)}</span><span>माध्यम : ${esc(s.medium)}</span></div><div class="sf-r"><span>यु डायस क्र. ${esc(s.udise)}</span><span>बोर्ड : ${esc(s.board)}</span><span>संलग्नता क्र. ${esc(s.affiliationNo)}</span></div>
<div class="sf-r sf-m"><span>अनु.क्र. <b class="sf-no">${esc(v.serial_number)}</b></span><h2>शाळा सोडल्याचे प्रमाणपत्र</h2><span>जनरल रजि. क्र. <b>${esc(displayGrNo(student))}</b></span></div>
<div class="sf-id"><span>स्टुडंट्स आय डी :</span>${boxes(id, 19)}</div><div class="sf-id sf-end"><span>यु.आय डी.नं.(आधार कार्ड क्रमांक)</span>${boxes(uid, 12)}</div>
<div class="sf-l sf-name"><span class="sf-lab">विद्यार्थ्याचे संपूर्ण नाव :</span>${[['first_name', 'नाव'], ['father_name', 'वडिलांचे नाव'], ['surname', 'आडनाव']].map(([k, l]) => `<span class="sf-n"><b>${esc(v[k]) || '&nbsp;'}</b><small>(${l})</small></span>`).join('')}</div>
${line(field('आईचे नाव :', v.mother_name, 'sf-g'), field('राष्ट्रीयत्व :', v.nationality), field('मातृभाषा :', v.mother_tongue))}${line(field('धर्म', v.religion), field('जात', v.caste), field('पोटजात :', v.subcaste))}${line(field('जन्मस्थळ (गाव/शहर) :', v.birth_place, 'sf-g'), field('तालुका :', v.birth_taluka), field('जिल्हा :', v.birth_district))}${line(field('राज्य :', v.birth_state), field('देश :', v.birth_country))}
<div class="sf-id"><span>इ. सनाप्रमाणे जन्मदिनांक :</span>${boxes(dob[2], 2)}${boxes(dob[1], 2)}${boxes(dob[0], 4)}</div>${line(field('जन्म दिनांक अक्षरी', dateWords(student.dob)))}${line(field('या पूर्वीची शाळा व इयत्ता', v.previous_school))}${line(field('या शाळेत प्रवेश घेतल्याचा दिनांक', dmy(v.admission_date), 'sf-g'), field('इयत्ता :', v.admission_class))}${line(field('अभ्यासातील प्रगती :', v.progress), field('वर्तणूक :', v.conduct))}${line(field('शाळा सोडल्याचा दिनांक :', dmy(v.leaving_date)))}${line(field('कोणत्या इयत्तेत शिकत होता व केंव्हापासून (अक्षरी व अंकी)', v.last_class))}${line(field('शाळा सोडल्याचे कारण :', v.reason))}${line(field('शेरा :', v.remarks))}
<p class="sf-cert">दाखला देण्यात येतो की, वरील माहिती शाळेतील प्रवेश निर्गम प्रमाणे आहे.</p><p>दिनांक :- ${esc(dmy(v.issue_date))}</p><div class="sf-sign">${sigBlock(s.classTeacherSignature, 'वर्गशिक्षक', s.classTeacherName)}${sigBlock(s.clerkSignature, 'लेखनिक', s.clerkName)}${sigBlock(s.headmasterSignature, 'मुख्याध्यापक', s.headmasterName)}</div><p class="sf-tip">टीप :- १) शाळा सोडल्याचे दाखलामध्ये अनाधिकृतरित्या बदल केल्यास संबंधितांवर कायदेशीर कारवाई करण्यात येईल.</p>${reference(number, student)}</div>`;
}
const female = value => /^(f|female|girl|मुलगी|स्त्री|कुमारी)$/i.test(String(value || '').trim()), male = value => /^(m|male|boy|मुलगा|पुरुष|कुमार)$/i.test(String(value || '').trim());
export function renderBonafide(student, settings, extras, { number = '', draft = true } = {}) {
  const s = schoolForForms(settings), g = male(student.gender) ? ['कुमार', 'हा', 'त्याचा', 'त्याची'] : female(student.gender) ? ['कुमारी', 'ही', 'तिचा', 'तिची'] : ['कुमार/कुमारी', 'ही/हा', 'त्याचा', 'त्याची'], u = (value, size) => `<b class="sf-u sf-w${size}">${esc(value)}</b>`;
  return `<div class="sf-bona${draft ? ' sf-draft' : ''}"><header class="sf-bh">${image(s.logo)}<div class="sf-htext"><p>${esc(s.trust)}${s.trust ? ' संचलित' : ''}</p>${s.trustNote ? `<p class="sf-s">${esc(s.trustNote)}</p>` : ''}<h1>${esc(s.name)},</h1>\n<p>${esc(s.address)}</p></div><span class="sf-right">${qrBlock(verificationText(s, 'बोनाफाईड प्रमाणपत्र', student, { issueDate: extras.issue_date, number }))}${studentPhoto(student)}</span></header><div class="sf-bm"><span></span><span>दिनांक : ${esc(dmy(extras.issue_date))}</span></div><h2>बोनाफाईड प्रमाणपत्र</h2>
<p class="sf-bt">प्रमाणित करण्यात येते की, ${g[0]} ${u(student.student_name_mr || student.name_mr || student.name, 3)} ${g[1]} विद्यार्थी ${u(extras.academic_year || student.academicYear, 1)} या वर्षी इयत्ता ${u([student.className, student.division].filter(Boolean).join(' / '), 1)} वर्गात शिकत असून ${g[2]} हजेरी क्र. ${u(student.rollNo, 1)} हा आहे व ${g[3]} जन्मतारीख ${u(dmy(student.dob), 2)} (अक्षरी: दिनांक ${u(dateWords(student.dob), 3)}) ही आहेत.</p><p class="sf-bt">${u(extras.reason, 2)} करीता सन ${u(extras.for_year || extras.academic_year || student.academicYear, 2)} साठी बोनाफाईड प्रमाणपत्र देण्यात येत आहे.</p><div class="sf-sign">${sigBlock(s.classTeacherSignature, 'वर्गशिक्षक', s.classTeacherName)}${sigBlock(s.clerkSignature, 'लिपीक', s.clerkName)}${sigBlock(s.headmasterSignature, Number(student.className) >= 11 ? 'प्राचार्य' : 'मुख्याध्यापक', s.headmasterName)}</div>${reference(number, student)}</div>`;
}
export const officialCss = `@page tc{size:A4 portrait;margin:8mm 12mm}@page bona{size:A4 portrait;margin:12mm}@page reg{size:A4 landscape;margin:8mm}.sf-tc,.sf-bona,.sf-reg{background:#fff;color:#111;font-family:"Nirmala UI","Noto Sans Devanagari",Mangal,FreeSans,sans-serif;position:relative;break-after:page}.sf-tc *,.sf-bona *,.sf-reg *{box-sizing:border-box}.sf-tc p,.sf-bona p{margin:0}.sf-draft::after{content:"मसुदा";position:absolute;inset:38% 0 auto;text-align:center;font-size:80pt;line-height:1;color:#b0000020;transform:rotate(-25deg);pointer-events:none}.sf-tc{page:tc;width:186mm;font-size:10.8pt;line-height:1.32}.sf-c{text-align:center;font-size:11.5pt;line-height:1.3}.sf-tc header{display:flex;align-items:center;justify-content:center;gap:4mm;text-align:center}.sf-tc header img{width:18mm;height:18mm;object-fit:contain}.sf-tc h1{font-size:15pt;line-height:1.3;margin:0}.sf-tc .sf-s{font-size:10pt}.sf-r{display:flex;justify-content:space-between;gap:4mm;align-items:center;border-bottom:1.6px solid #111;padding:.9mm 1mm}.sf-m h2{font-size:14.5pt;margin:0;line-height:1.25}.sf-no{color:#b3261e;font-size:16pt;letter-spacing:1px;margin-left:3mm}.sf-id{display:flex;align-items:center;gap:4mm;margin-top:1.8mm}.sf-end{border-bottom:1.6px solid #111;padding-bottom:1.8mm}.sf-bx{display:inline-flex}.sf-bx i{font-style:normal;width:6.2mm;height:6.6mm;line-height:6.2mm;text-align:center;border:1px solid #111;margin-left:-1px}.sf-l{display:flex;gap:3mm;margin-top:2mm;align-items:flex-end}.sf-f{flex:1;display:flex;gap:2mm;min-width:0;align-items:flex-end}.sf-f span{white-space:nowrap}.sf-f b{flex:1;min-width:0;border-bottom:1px dashed #333;font-weight:600;min-height:1.35em;overflow-wrap:anywhere;padding:0 1mm}.sf-name{align-items:flex-start}.sf-lab{white-space:nowrap}.sf-n{flex:1;text-align:center}.sf-n b{display:block;border-bottom:1px dashed #333}.sf-n small{font-size:9.5pt}.sf-cert{margin-top:3.5mm!important}.sf-sig{display:inline-flex;flex-direction:column;align-items:center;gap:1mm}.sf-sigimg{height:13mm;max-width:38mm;object-fit:contain}.sf-sign{display:flex;justify-content:space-between;align-items:flex-end;margin-top:8mm;font-weight:600}.sf-qr{text-align:center;font-weight:400}.sf-qr img{width:20mm;height:20mm;display:block;background:#fff}.sf-qr small{display:block;font-size:7.5pt;line-height:1.3}.sf-tip{font-size:9.5pt;margin-top:2mm!important}.sf-bona{page:bona;width:186mm;text-align:center;font-size:13pt;line-height:1.45}.sf-bona h1{font-size:18pt;line-height:1.35;margin:0}.sf-bona h2{font-size:18pt;margin:1mm 0 3mm;text-decoration:underline;text-underline-offset:5px;line-height:1.5}.sf-bm{display:flex;justify-content:space-between;font-size:11pt;min-height:6mm}.sf-bt{text-align:left;line-height:1.7!important;margin-top:3mm!important}.sf-u{display:inline-block;border-bottom:1px solid #111;text-align:center;padding:0 2mm;line-height:1.35;min-height:1.35em}.sf-bona .sf-sign{margin:10mm 12mm 0}.sf-reg{page:reg;width:281mm;font-size:8.6pt;line-height:1.25}.sf-rt{display:flex;justify-content:space-between;align-items:center;gap:5mm}.sf-reg h2{font-size:13pt;margin:0 0 1.5mm;line-height:1.35}.sf-reg table{border-collapse:collapse;width:100%}.sf-reg th,.sf-reg td{border:1px solid #333;text-align:center;padding:.65mm .7mm;font-variant-numeric:tabular-nums}.sf-reg th{background:#f3c4bd;font-weight:600;-webkit-print-color-adjust:exact;print-color-adjust:exact}.sf-reg .sf-nm{text-align:left;min-width:45mm}.sf-reg tbody tr{height:5.15mm}.sf-v{height:31mm;vertical-align:bottom}.sf-v span{writing-mode:vertical-rl;transform:rotate(180deg);max-height:29mm;line-height:1.2}.sf-cover{font-size:12.5pt;padding:4mm 14mm}.sf-cover h1{text-align:center;font-size:24pt;line-height:1.4;margin:0}.sf-cover h2{text-align:center;font-size:15pt;margin-bottom:4mm}.sf-cover table{margin-top:7mm}.sf-cover th,.sf-cover td{padding:1.6mm 3mm}.sf-pct{font-size:15pt;text-align:right;margin:5mm 0 0}.sf-g{flex:1.6}.sf-w1{min-width:24mm}.sf-w2{min-width:36mm}.sf-w3{min-width:78mm}.sf-ref{font-size:7.5pt;color:#555;margin-top:2mm!important}.sf-bh{display:flex;align-items:flex-start;gap:4mm;text-align:center}.sf-bh img{width:16mm;height:16mm;object-fit:contain;flex:none;margin-top:1mm}.sf-htext{flex:1;min-width:0}.sf-bh .sf-qr,.sf-tc header .sf-qr{flex:none}.sf-right{display:flex;flex-direction:column;align-items:center;gap:2mm;flex:none}.sf-photo{width:25mm;height:30mm;object-fit:cover;object-position:center 68%;border:1px solid #333;background:#fff}.sf-photo-empty{display:flex;align-items:center;justify-content:center;color:#888;font-size:10pt}.sf-bh .sf-qr img,.sf-tc header .sf-qr img{width:17mm;height:17mm}.sf-tc header img{width:16mm;height:16mm}.sf-bona h1{font-size:16.5pt}.document{break-after:page;page-break-after:always}.document:last-child{break-after:auto;page-break-after:auto}.document .sf-tc,.document .sf-bona{break-after:auto;page-break-after:auto}.sf-reg:last-child{break-after:auto}.sf-bh img.sf-photo,.sf-tc header img.sf-photo{width:25mm;height:30mm;object-fit:cover;object-position:center 68%;margin-top:0}@media screen{body{margin:0;padding:12px;background:#eef1ee}.sf-tc,.sf-bona,.sf-reg{padding:8mm;margin:0 auto 6mm;box-sizing:content-box}}@media print{body{margin:0}}`;
