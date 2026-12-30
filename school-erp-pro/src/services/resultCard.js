// निकाल पत्रक: one drawing used for the preview, printing and the PDF sent to parents.
import { qrImage } from '../qr.js';
import { buildVerifyUrl } from './verifyQr.js';
import { aggregateResults, gradeFor } from './results.js';
import { resolveSchoolSettings } from './schoolIdentity.js';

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
const load = src => new Promise(resolve => { if (!/^data:image\//.test(src || '')) return resolve(null); const image = new Image(); image.onload = () => resolve(image); image.onerror = () => resolve(null); image.src = src; });
const today = () => new Date().toLocaleDateString('en-GB');

export async function drawResultCard({ student, settings, rows, exam, year, issueDate = today() }) {
  const school = resolveSchoolSettings(settings), summary = resultSummary(rows);
  const [logo, photo, qr] = await Promise.all([load(school.logo), load(student.photo), load(qrImage(qrText({ school, student, exam, year, summary, date: issueDate })))]);
  const W = 1240, H = 1754, scale = 1.5, canvas = document.createElement('canvas'); canvas.width = W * scale; canvas.height = H * scale;
  const c = canvas.getContext('2d'); c.scale(scale, scale); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  const navy = '#102e50', ink = '#1b2b3c', soft = '#51606f', line = '#b9c5d1', font = '"Noto Sans Devanagari","Nirmala UI",Mangal,Roboto,Arial,sans-serif';
  const text = (value, x, y, { size = 26, weight = 400, color = ink, align = 'left', max } = {}) => {
    const string = String(value ?? ''); let s = size; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
    do { c.font = `${weight} ${s}px ${font}`; if (!max || c.measureText(string).width <= max) break; s -= 1; } while (s > 13);
    c.fillText(string, x, y, max);
  };
  const rect = (x, y, w, h, fill, stroke, width = 1.5) => { if (fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.strokeRect(x, y, w, h); } };
  const picture = (image, x, y, w, h, cover) => { const r = (cover ? Math.max : Math.min)(w / image.width, h / image.height), iw = image.width * r, ih = image.height * r; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.drawImage(image, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); c.restore(); };
  rect(36, 36, W - 72, H - 72, null, navy, 5); rect(48, 48, W - 96, H - 96, null, '#b59960', 2);
  // heading
  if (logo) picture(logo, 84, 84, 140, 150);
  const [trust = '', ...more] = String(school.sansthaName || '').split('\n');
  text(trust, 650, 112, { size: 25, color: soft, align: 'center', max: 820 });
  text(school.schoolName, 650, 168, { size: 41, weight: 700, color: navy, align: 'center', max: 820 });
  text(school.address, 650, 208, { size: 24, color: soft, align: 'center', max: 820 });
  text([more.join(' '), school.udise && `UDISE: ${school.udise}`].filter(Boolean).join(' · '), 650, 242, { size: 21, color: soft, align: 'center', max: 820 });
  rect(84, 270, W - 168, 66, navy); text('निकाल पत्रक', W / 2, 316, { size: 36, weight: 700, color: '#fff', align: 'center' });
  text(`${examNames[exam] || exam} · शैक्षणिक वर्ष ${year}`, W / 2, 380, { size: 27, weight: 600, color: navy, align: 'center' });
  // student
  const px = W - 84 - 190, py = 412; rect(px, py, 190, 232, '#f3f6f9', line);
  if (photo) picture(photo, px + 5, py + 5, 180, 222, true); else { text('विद्यार्थ्याचे', px + 95, py + 110, { size: 21, color: soft, align: 'center' }); text('छायाचित्र', px + 95, py + 140, { size: 21, color: soft, align: 'center' }); }
  const dob = /^\d{4}-\d{2}-\d{2}$/.test(student.dob || '') ? student.dob.split('-').reverse().join('/') : student.dob;
  const nameMr = student.student_name_mr || student.name_mr, nameEn = student.student_name_en || student.name;
  [['विद्यार्थ्याचे नाव', nameMr || nameEn], ['Name', nameEn], ['आईचे नाव', student.mother_name_mr || student.motherName], ['इयत्ता / तुकडी', `${student.className} / ${student.division || '—'}`, 'हजेरी क्र.', student.rollNo], ['GR क्र.', student.grNo, 'जन्म दिनांक', dob]].forEach(([label, value, label2, value2], i) => {
    const y = 442 + i * 48; text(label, 88, y, { size: 23, color: soft }); text(value || '—', 300, y, { size: 26, weight: 600, max: label2 ? 200 : 620 });
    if (label2) { text(label2, 520, y, { size: 23, color: soft }); text(value2 || '—', 680, y, { size: 26, weight: 600, max: 240 }); }
  });
  // marks
  const cols = [84, 160, 660, 800, 940, 1040, W - 84], head = ['अ.क्र.', 'विषय', 'कमाल गुण', 'प्राप्त गुण', 'श्रेणी', 'शेरा'], top = 684, rowH = Math.min(56, Math.floor(620 / (rows.length + 2)));
  const cell = (values, y, options = {}) => values.forEach((v, i) => text(v, i === 1 ? cols[i] + 14 : (cols[i] + cols[i + 1]) / 2, y + rowH * .67, { size: Math.min(25, rowH * .5), align: i === 1 ? 'left' : 'center', max: cols[i + 1] - cols[i] - 16, ...options }));
  rect(84, top, W - 168, rowH, '#e4ecf4'); cell(head, top, { weight: 700, color: navy });
  rows.forEach((r, i) => { const y = top + rowH * (i + 1), p = r.obtainedMarks / r.maxMarks * 100; if (i % 2) rect(84, y, W - 168, rowH, '#f8fafc'); cell([i + 1, r.subject + (parts[r.component] ? ` (${parts[r.component]})` : ''), r.maxMarks, r.obtainedMarks, gradeFor(p), p >= 35 ? '' : '35% पेक्षा कमी'], y); });
  const totalY = top + rowH * (rows.length + 1); rect(84, totalY, W - 168, rowH, '#e4ecf4'); cell(['', 'एकूण', summary.max, summary.total, summary.grade, ''], totalY, { weight: 700, color: navy });
  const bottom = totalY + rowH; c.strokeStyle = line; c.lineWidth = 1.5; for (let i = 0; i <= rows.length + 2; i++) { c.beginPath(); c.moveTo(84, top + i * rowH); c.lineTo(W - 84, top + i * rowH); c.stroke(); } cols.forEach(x => { c.beginPath(); c.moveTo(x, top); c.lineTo(x, bottom); c.stroke(); });
  // outcome
  const bw = (W - 168 - 40) / 3; [['टक्केवारी', `${summary.percentage}%`], ['श्रेणी', summary.grade], ['निकाल', summary.resultMr]].forEach(([label, value], i) => { const x = 84 + i * (bw + 20); rect(x, bottom + 24, bw, 104, '#f5f8fb', line); text(label, x + bw / 2, bottom + 60, { size: 22, color: soft, align: 'center' }); text(value, x + bw / 2, bottom + 106, { size: 36, weight: 700, color: i === 2 && !summary.pass ? '#8c2f1d' : navy, align: 'center' }); });
  text('उत्तीर्णतेसाठी प्रत्येक विषयात किमान 35% गुण आवश्यक.', 84, bottom + 164, { size: 20, color: soft });
  // QR and signatures
  if (qr) { c.imageSmoothingEnabled = false; c.drawImage(qr, 78, H - 334, 230, 230); c.imageSmoothingEnabled = true; } text('पडताळणीसाठी QR स्कॅन करा', 193, H - 84, { size: 19, color: soft, align: 'center' });
  text(`दिनांक: ${issueDate}`, 340, H - 250, { size: 23 });
  [['वर्गशिक्षक', 520], ['पालक', 780], ['मुख्याध्यापक', 1040]].forEach(([label, x]) => { c.beginPath(); c.moveTo(x - 105, H - 130); c.lineTo(x + 105, H - 130); c.strokeStyle = ink; c.stroke(); text(label, x, H - 98, { size: 23, align: 'center' }); });
  return canvas;
}
export const canvasJpeg = canvas => new Promise((resolve, reject) => canvas.toBlob(async blob => blob ? resolve({ bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height }) : reject(Error('निकाल पत्रक तयार झाले नाही.')), 'image/jpeg', .9));
export const resultFileName = (student, exam) => `Result_${String(student.grNo || student.id).replace(/[^\w-]/g, '_')}_${exam.replace(/[^\w-]/g, '_')}.pdf`;
