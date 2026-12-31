// निकाल पत्रक: one drawing used for the preview, printing and the PDF sent to parents.
import { qrImage } from '../qr.js';
import { displayGrNo } from './grNumber.js';
import { buildVerifyUrl } from './verifyQr.js';
import { aggregateResults, gradeFor } from './results.js';
import { resolveSchoolSettings } from './schoolIdentity.js';
import { schoolLogoFor } from './schoolLogo.js';
import { fixMarathiSurname } from './bilingualStudent.js';
import { dateWords } from './officialForms.js';

export const examNames = { 'Unit Test': 'घटक चाचणी', 'Unit Test 1': 'घटक चाचणी १', 'Unit Test 2': 'घटक चाचणी २', Semester: 'सत्र परीक्षा', 'Annual Exam': 'वार्षिक परीक्षा' };
const parts = { Practical: 'प्रात्यक्षिक', Internal: 'अंतर्गत' };
export const examRows = (results, student, exam, year) => results.filter(r => !r.archivedAt && r.exam === exam && (!r.academicYear || r.academicYear === year) && (r.studentId ? String(r.studentId) === String(student.id) : r.grNo && r.grNo === student.grNo));
export function resultSummary(rows) { const s = aggregateResults(rows); return { ...s, resultMr: s.pass ? 'उत्तीर्ण' : 'अनुत्तीर्ण' }; }
// Scanning opens the public PerfectEdu verify page with the result as
// printed. No DOB/mobile/Aadhaar in the payload (see verifyQr.js).
export function qrText({ school, student, exam, year, summary, date }) {
  return buildVerifyUrl({
    school: school.schoolNameEn || school.schoolName,
    doc: 'निकाल पत्रक',
    student, name: student.student_name_en || student.name, date,
    extra: [`${exam} ${year}`, `Marks: ${summary.total}/${summary.max} (${summary.percentage}%)`,
      `Result: ${summary.pass ? 'Pass' : 'Fail'}`,
      school.udise && `UDISE: ${school.udise}`].filter(Boolean).join(' · '),
  });
}

const ONES=['ZERO','ONE','TWO','THREE','FOUR','FIVE','SIX','SEVEN','EIGHT','NINE','TEN','ELEVEN','TWELVE','THIRTEEN','FOURTEEN','FIFTEEN','SIXTEEN','SEVENTEEN','EIGHTEEN','NINETEEN'];
const TENS=['','','TWENTY','THIRTY','FORTY','FIFTY','SIXTY','SEVENTY','EIGHTY','NINETY'];
export function marksInWords(value){const n=Math.round(Number(value));if(!Number.isFinite(n)||n<0)return String(value??'');if(n<20)return ONES[n];if(n<100)return TENS[Math.floor(n/10)]+(n%10?' '+ONES[n%10]:'');if(n<1000)return ONES[Math.floor(n/100)]+' HUNDRED'+(n%100?' AND '+marksInWords(n%100):'');return String(n);}
const SUBJECT_CODES=[[/marathi|मराठी/i,'01'],[/hindi|हिंदी/i,'15'],[/english|इंग्रजी/i,'17'],[/math|गणित/i,'71'],[/science|विज्ञान/i,'72'],[/social|history|geography|समाज|इतिहास|भूगोल/i,'73'],[/physical|शारीरिक/i,'P1'],[/defence|संरक्षण/i,'P4'],[/water|जल/i,'R8'],[/sanskrit|संस्कृत/i,'33'],[/urdu|उर्दू/i,'16']];
export const subjectCode=name=>SUBJECT_CODES.find(([re])=>re.test(name||''))?.[1]||'—';
const SUBJECT_NAMES=[[/marathi|मराठी/i,'MARATHI (1ST LANG)'],[/hindi|हिंदी/i,'HINDI (2/3 LANG)'],[/english|इंग्रजी/i,'ENGLISH (2/3 LANG)'],[/math|गणित/i,'MATHEMATICS'],[/science|विज्ञान/i,'SCIENCE & TECHNOLOGY'],[/social|समाज/i,'SOCIAL SCIENCES'],[/history|इतिहास/i,'HISTORY & POLITICAL SCIENCE'],[/geography|भूगोल/i,'GEOGRAPHY'],[/physical|शारीरिक/i,'HEALTH & PHYSICAL EDUCATION'],[/defence|संरक्षण/i,'DEFENCE STUDIES'],[/water|जल/i,'WATER SECURITY'],[/sanskrit|संस्कृत/i,'SANSKRIT'],[/urdu|उर्दू/i,'URDU']];
export const subjectDisplayName=name=>SUBJECT_NAMES.find(([re])=>re.test(name||''))?.[1]||String(name||'').toUpperCase();
export const schoolIndexNo=student=>Number(student?.className)>=11?'56.01.091':'56.09.025';
const MONTHS=['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
export function dobInWords(dob){const m=String(dob||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m)return '';const year=Number(m[1]);const yearWords=year>=2000?'TWO THOUSAND'+(year%100?' '+marksInWords(year%100):''):marksInWords(year);return `${marksInWords(Number(m[3]))} ${MONTHS[Number(m[2])-1]} ${yearWords}`;}
export const resultGrade=p=>p>=75?'DISTINCTION / विशेष प्रावीण्य':p>=60?'FIRST / प्रथम श्रेणी':p>=45?'SECOND / द्वितीय श्रेणी':p>=35?'PASS / उत्तीर्ण':'—';
const load = src => new Promise(resolve => { if (!/^data:image\//.test(src || '')) return resolve(null); const image = new Image(); image.onload = () => resolve(image); image.onerror = () => resolve(null); image.src = src; });
const today = () => new Date().toLocaleDateString('en-GB');

export async function drawResultCard({ student, settings, rows, exam, year, issueDate = today(), rank, reopenDate }) {
  const school = resolveSchoolSettings(settings), summary = resultSummary(rows);
  const [logo, photo, qr, classTeacherSig, headmasterSig] = await Promise.all([load(schoolLogoFor(school)), load(student.photo), load(qrImage(qrText({ school, student, exam, year, summary, date: issueDate }))), load(school.classTeacherSignature), load(school.headmasterSignature)]);
  const W = 1240, H = 1754, scale = 1.5, canvas = document.createElement('canvas'); canvas.width = W * scale; canvas.height = H * scale;
  const c = canvas.getContext('2d'); c.scale(scale, scale); c.fillStyle = '#fffdf4'; c.fillRect(0, 0, W, H);
  const navy = '#123a6d', maroon = '#8c1d2f', ink = '#1b2b3c', soft = '#51606f', line = '#7d8aa0', gold = '#b59960', font = '"Noto Sans Devanagari","Nirmala UI",Mangal,Roboto,Arial,sans-serif';
  const text = (value, x, y, { size = 26, weight = 400, color = ink, align = 'left', max } = {}) => {
    const string = String(value ?? ''); let s = size; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
    do { c.font = `${weight} ${s}px ${font}`; if (!max || c.measureText(string).width <= max) break; s -= 1; } while (s > 12);
    c.fillText(string, x, y, max);
  };
  const rect = (x, y, w, h, fill, stroke, width = 1.5) => { if (fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.strokeRect(x, y, w, h); } };
  const picture = (image, x, y, w, h, cover) => { const r = (cover ? Math.max : Math.min)(w / image.width, h / image.height), iw = image.width * r, ih = image.height * r; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.drawImage(image, x + (w - iw) / 2, cover ? y : y + (h - ih) / 2, iw, ih); c.restore(); };
  // decorative school border (own design, not board seal/hologram)
  rect(28, 28, W - 56, H - 56, null, navy, 6); rect(44, 44, W - 88, H - 88, null, gold, 2.5); rect(56, 56, W - 112, H - 112, null, maroon, 1.5);
  if (logo) { c.save(); c.globalAlpha = 0.07; picture(logo, W/2 - 300, 620, 600, 600); c.restore(); }
  // header: trust on top, school name, logo left, photo right
  rect(56, 56, W - 112, 330, '#fdf3d8');
  if (logo) picture(logo, 76, 76, 190, 200);
  const trustLines = String(school.sansthaName || 'स्व. अमानउल्ला मोतीवाला शिक्षण प्रसारक मंडळ, औरंगाबाद\n(अल्पसंख्याक शैक्षणिक संस्था)').split('\n');
  text(trustLines[0], W/2, 104, { size: 30, weight: 700, color: maroon, align: 'center', max: 760 });
  if (trustLines[1]) text(trustLines[1], W/2, 140, { size: 24, weight: 600, color: maroon, align: 'center', max: 760 });
  text(school.schoolName, W/2, 196, { size: 40, weight: 700, color: navy, align: 'center', max: 790 });
  text('Late Gurubakshasing Sabarwal Secondary & Higher Secondary School, Naigaon', W/2, 232, { size: 22, weight: 600, color: ink, align: 'center', max: 790 });
  text([school.address, school.udise && `UDISE: ${school.udise}`].filter(Boolean).join(' · '), W/2, 264, { size: 21, color: soft, align: 'center', max: 790 });
  text('गुणपत्रक तथा प्रमाणपत्र', W/2, 314, { size: 34, weight: 700, color: maroon, align: 'center' });
  text('STATEMENT OF MARKS CUM CERTIFICATE', W/2, 350, { size: 24, weight: 700, color: navy, align: 'center', max: 790 });
  text(`${examNames[exam] || exam} · शैक्षणिक वर्ष / Academic Year ${year}`, W/2, 382, { size: 23, weight: 600, color: ink, align: 'center' });
  const px = W - 76 - 165; rect(px, 76, 165, 205, '#fff', line, 2);
  if (photo) picture(photo, px + 4, 80, 157, 197, true); else { text('विद्यार्थ्याचे', px + 82, 170, { size: 20, color: soft, align: 'center' }); text('छायाचित्र', px + 82, 200, { size: 20, color: soft, align: 'center' }); }
  // candidate
  const nameMr = fixMarathiSurname(student.student_name_mr || student.name_mr || ''), nameEn = student.student_name_en || student.name;
  const mother = [student.motherName || student.mother_name_en, fixMarathiSurname(student.mother_name_mr || '')].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(' / ');
  text('उमेदवाराचे संपूर्ण नाव / Candidate’s Full Name:', 84, 432, { size: 23, color: soft });
  text(nameEn || nameMr || '—', W/2, 472, { size: 36, weight: 700, color: ink, align: 'center', max: 1000 });
  if (nameMr && nameMr !== nameEn) text(nameMr, W/2, 506, { size: 26, weight: 600, color: navy, align: 'center', max: 1000 });
  text('आईचे नाव / Mother’s Name:', 84, 544, { size: 23, color: soft });
  text(mother || '—', 420, 544, { size: 27, weight: 600, max: 700 });
  // info strip
  const info = [['इयत्ता / तुकडी\nCLASS / DIVISION', `${student.className || '—'} / ${student.division || '—'}`],
    ['आसन क्रमांक\nSEAT NO.', student.seatNo || student.rollNo || '—'],
    ['केंद्र क्रमांक\nCENTRE', 'NAIGAON'],
    ['माध्य.शाळा सांकेतिकांक\nSCHOOL INDEX NO.', schoolIndexNo(student)],
    ['परीक्षा\nEXAM', `${examNames[exam] || exam} ${year}`],
    ['अनुक्रमांक / GR क्र.\nSERIAL NO.', displayGrNo(student)], ['PEN नंबर\nPEN (UDISE)', student.pen || '—']];
  const iw = (W - 168) / info.length, iy = 566;
  info.forEach(([label, value], i) => { const x = 84 + i * iw; rect(x, iy, iw, 92, i % 2 ? '#f7ecd2' : '#e8eef7', line);
    label.split('\n').forEach((l, j) => text(l, x + iw/2, iy + 28 + j * 24, { size: 17, weight: 700, color: soft, align: 'center', max: iw - 10 }));
    text(value, x + iw/2, iy + 82, { size: 23, weight: 700, align: 'center', max: iw - 10 }); });
  // marks table
  text('गुणपत्रक / STATEMENT OF MARKS', W/2, 700, { size: 27, weight: 700, color: maroon, align: 'center' });
  const cols = [84, 640, 790, 920, W - 84], top = 716;
  const rowH = Math.max(38, Math.min(48, Math.floor(420 / (rows.length + 1))));
  const head = ['विषयाचा सांकेतिक क्रमांक व विषयाचे नाव\nSubject Code No. and Name of the Subject', 'कमाल गुण\nMax. Marks', 'प्राप्त गुण किंवा श्रेणी / Marks or Grade Obtained\nअंकांत / In Figures', 'प्राप्त गुण किंवा श्रेणी\nअक्षरांत / In Words'];
  rect(84, top, W - 168, 64, '#d9e2ef', line);
  head.forEach((h, i) => h.split('\n').forEach((l, j) => text(l, i === 0 ? cols[i] + 14 : (cols[i] + cols[i+1]) / 2, top + 27 + j * 26, { size: 19, weight: 700, color: navy, align: i === 0 ? 'left' : 'center', max: cols[i+1] - cols[i] - 14 })));
  rows.forEach((r, i) => { const y = top + 64 + i * rowH, p = Number(r.maxMarks) ? Number(r.obtainedMarks) / Number(r.maxMarks) * 100 : 0;
    const gradeOnly = !Number(r.maxMarks) || /physical|शारीरिक|defence|water/i.test(r.subject || '') && Number(r.maxMarks) <= 0;
    if (i % 2) rect(84, y, W - 168, rowH, 'rgba(232,238,247,.55)');
    const subj = `${subjectCode(r.subject)}  ${subjectDisplayName(r.subject)}${parts[r.component] ? ` (${parts[r.component]})` : ''}`;
    text(subj, cols[0] + 14, y + rowH * .66, { size: 23, weight: 600, max: cols[1] - cols[0] - 24 });
    text(gradeOnly ? '—' : r.maxMarks, (cols[1] + cols[2]) / 2, y + rowH * .66, { size: 24, align: 'center' });
    text(gradeOnly ? gradeFor(p || 75) : String(r.obtainedMarks).padStart(3, '0'), (cols[2] + cols[3]) / 2, y + rowH * .66, { size: 24, weight: 700, align: 'center' });
    text(gradeOnly ? gradeFor(p || 75) : marksInWords(r.obtainedMarks), cols[3] + 16, y + rowH * .66, { size: 22, max: cols[4] - cols[3] - 24 });
  });
  const tableBottom = top + 64 + rows.length * rowH;
  c.strokeStyle = line; c.lineWidth = 1.5;
  for (let i = 0; i <= rows.length; i++) { const y = top + 64 + i * rowH; c.beginPath(); c.moveTo(84, y); c.lineTo(W - 84, y); c.stroke(); }
  cols.forEach(x => { c.beginPath(); c.moveTo(x, top); c.lineTo(x, tableBottom); c.stroke(); });
  rect(84, top, W - 168, tableBottom - top, null, line, 2);
  // totals / result / dob
  let y = tableBottom + 14;
  const strip = (label, value, yy, h = 44) => { rect(84, yy, W - 168, h, '#f7ecd2', line); text(label, 100, yy + h * .68, { size: 22, weight: 700, color: navy, max: 520 }); text(value, W - 100, yy + h * .68, { size: 24, weight: 700, align: 'right', max: 560 }); };
  strip('टक्केवारी / Percentage', `${Number(summary.percentage).toFixed(2)}    एकूण गुण / Total Marks: ${summary.max}  ${summary.total}  (${marksInWords(summary.total)})`, y); y += 50;
  strip('निकाल / Result', summary.pass ? 'PASS / उत्तीर्ण' : 'FAIL / अनुत्तीर्ण', y); y += 50;
  const dob = /^\d{4}-\d{2}-\d{2}$/.test(student.dob || '') ? student.dob.split('-').reverse().join('/') : (student.dob || '—');
  strip('जन्मदिनांक / Date of Birth', dobInWords(student.dob) ? `${dob} (दिनांक ${dateWords(student.dob)} / ${dobInWords(student.dob)})` : dob, y); y += 50;
  strip('जन्म ठिकाण / Place of Birth', String(student.birthPlace || '—').toUpperCase(), y); y += 58;
  // certificate statement
  rect(84, y, W - 168, 196, 'rgba(255,255,255,.72)', gold, 2);
  text('प्रमाणपत्र / CERTIFICATE', W/2, y + 38, { size: 25, weight: 700, color: maroon, align: 'center' });
  text('असे प्रमाणित करण्यात येते की,', W/2, y + 72, { size: 23, align: 'center' });
  text(nameEn || nameMr || '—', W/2, y + 106, { size: 28, weight: 700, align: 'center', max: 980 });
  text(summary.pass ? `वरील परीक्षेत ${resultGrade(summary.percentage)} श्रेणीमध्ये उत्तीर्ण झाला/झाली आहे.` : 'वरील परीक्षेत अनुत्तीर्ण झाला/झाली आहे.', W/2, y + 136, { size: 23, align: 'center', max: 980 });
  text('This is to certify that,', W/2, y + 166, { size: 22, align: 'center' });
  text(summary.pass ? `has passed the above examination in Grade ${resultGrade(summary.percentage).split(' /')[0]}.` : 'has not passed the above examination.', W/2, y + 192, { size: 22, weight: 600, align: 'center', max: 980 });
  // QR, date, signatures
  if (qr) { c.imageSmoothingEnabled = false; c.drawImage(qr, 84, H - 262, 190, 190); c.imageSmoothingEnabled = true; }
  text(`निकाल दिनांक / Result Date: ${issueDate} · टक्केवारी: ${Number(summary.percentage).toFixed(2)}% · गुणानुक्रमांक: ${rank ?? ''}`, 310, H - 286, { size: 20, max: 820 });
  text(`शाळा सुरू होण्याची दिनांक: ${reopenDate || school.reopenDate || '…………'} · हे शाळेचे स्वतःचे गुणपत्रक आहे.`, 310, H - 258, { size: 19, color: soft, max: 820 });
  [[classTeacherSig, 'वर्गशिक्षक / Class Teacher', school.classTeacherName, 560],
   [headmasterSig, Number(student.className) >= 11 ? 'प्राचार्य / Principal' : 'मुख्याध्यापक / Headmaster', school.headmasterName, 950]].forEach(([sig, label, name, x]) => {
    if (sig) picture(sig, x - 130, H - 232, 260, 76);
    c.beginPath(); c.moveTo(x - 150, H - 150); c.lineTo(x + 150, H - 150); c.strokeStyle = ink; c.lineWidth = 1.5; c.stroke();
    text(label, x, H - 116, { size: 22, weight: 600, align: 'center', max: 320 });
    text(name || 'सही व शिक्का', x, H - 86, { size: 18, color: soft, align: 'center', max: 320 });
  });
  return canvas;
}
export const canvasJpeg = canvas => new Promise((resolve, reject) => canvas.toBlob(async blob => blob ? resolve({ bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height }) : reject(Error('निकाल पत्रक तयार झाले नाही.')), 'image/jpeg', .9));
export const resultFileName = (student, exam) => `Result_${String(student.grNo || student.id).replace(/[^\w-]/g, '_')}_${exam.replace(/[^\w-]/g, '_')}.pdf`;
