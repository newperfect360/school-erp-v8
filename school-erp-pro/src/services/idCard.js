import { qrImage } from '../qr.js';
import { escapeHtml } from './html.js';

// Student ID card matching id-card-design-spec.md: portrait 50x80mm
// (actual small ID-card size, NOT A4), 9 per A4 sheet (3x3 grid with
// 5mm cut gaps) for printing and cutting. HTML uses only sanitize-safe
// tags (div, span, b, img, small, p) and class attributes; all styling
// lives in idCardCss. Include idCardCss once wherever cards are printed.
// Print at Actual size / 100% so the mm sizes stay exact on paper.

export const ID_CARD_WIDTH_MM = 50;
export const ID_CARD_HEIGHT_MM = 80;
export const ID_CARDS_PER_PAGE = 9;
export const ID_CARD_GAP_MM = 5;
// 3*50 + 2*5 = 160mm wide, 3*80 + 2*5 = 250mm tall on an A4 sheet.
export const ID_CARD_SHEET_WIDTH_MM = 160;
export const ID_CARD_SHEET_HEIGHT_MM = 250;

const DEFAULTS = {
  trustLine: 'Late Amanulla Motiwala Shikshan Prasarak Mandal, Aurangabad (Minority Trust)',
  schoolLine: 'LATE GURUBAKSHSING SABARWAL',
  schoolSubLine: 'SEC & HIGHER SEC SCHOOL',
  footerLine1: 'Naigaon (Bhikapur)',
  footerLine2: 'Tq. & Dist. Chhatrapati Sambhajinagar',
};

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export function romanClass(className) {
  const text = String(className ?? '').trim();
  const number = Number((text.match(/\d+/) || [])[0]);
  if (number >= 1 && number <= 12) return ROMAN[number];
  const upper = text.toUpperCase().replace(/^CLASS\s*/, '');
  return ROMAN.includes(upper) ? upper : text;
}

function formatDob(dob) {
  const text = String(dob ?? '').trim();
  let match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) return `${match[3].padStart(2, '0')}-${match[2].padStart(2, '0')}-${match[1]}`;
  match = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (match) return `${match[1].padStart(2, '0')}-${match[2].padStart(2, '0')}-${match[3]}`;
  return text;
}

const MOBILE_FIELDS = ['mobile', 'whatsapp', 'fatherMobile', 'motherMobile', 'guardianMobile', 'emergencyContact'];

export function idCardMobile(student = {}) {
  for (const field of MOBILE_FIELDS) {
    const digits = String(student[field] || '').replace(/\D/g, '');
    if (digits.length >= 10) return digits.slice(-10);
  }
  return '';
}

function formatMobile(student) {
  return idCardMobile(student);
}

const PHOTO_PATTERN = /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i;
export const hasIdCardPhoto = (student = {}) => PHOTO_PATTERN.test(student.photo || '');

// Students who have left / passed out / been archived get no new card;
// everyone currently enrolled (including new admissions) is included
// automatically from the live student list — no manual list to maintain.
const INACTIVE_STATUSES = ['Passed Out', 'School Completed', 'School Left', 'Transferred', 'TC/LC Issued', 'Suspended', 'Archived', 'Inactive', 'Transfer', 'Leaving', 'Exit'];
export const idCardEligible = (student = {}) => !student.archivedAt && !INACTIVE_STATUSES.includes(student.status);

const classNumber = student => Number(String(student.className ?? '').match(/\d+/)?.[0]) || 999;

// Bulk audience selection. audience: 'school' (all classes), 'class'
// (one className, optional division), or 'student' (single studentId).
// Sorted class -> division -> roll -> name so sheets print class-wise.
// Class comes from the current student record, so after year-end
// promotion next year's cards automatically show the new class.
export function selectIdCardStudents(students = [], { audience = 'school', className = '', division = '', studentId = '' } = {}) {
  return (Array.isArray(students) ? students : [])
    .filter(student => student && idCardEligible(student))
    .filter(student => {
      if (audience === 'student') return String(student.id) === String(studentId);
      if (audience === 'class') {
        return String(student.className ?? '').trim() === String(className).trim()
          && (!division || String(student.division ?? '').trim() === String(division).trim());
      }
      return true;
    })
    .sort((a, b) => classNumber(a) - classNumber(b)
      || String(a.division || '').localeCompare(String(b.division || ''))
      || (Number(a.rollNo) || 999) - (Number(b.rollNo) || 999)
      || String(a.name || '').localeCompare(String(b.name || '')));
}

// Missing photo / mobile warnings for the selected audience, so the
// office can fix records before printing instead of finding blanks after.
export function idCardWarnings(students = []) {
  const list = Array.isArray(students) ? students : [];
  const missingPhoto = list.filter(student => !hasIdCardPhoto(student));
  const missingMobile = list.filter(student => !idCardMobile(student));
  return {
    total: list.length,
    pages: Math.ceil(list.length / ID_CARDS_PER_PAGE),
    missingPhoto,
    missingMobile,
    missingPhotoCount: missingPhoto.length,
    missingMobileCount: missingMobile.length,
  };
}

const safeImage = (data, className, alt) =>
  /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(data || '')
    ? `<img class="${className}" src="${data}" alt="${escapeHtml(alt)}">`
    : '';

function field(label, value, valueClass = '') {
  return `<div class="idc-field"><span class="idc-label">${label}</span><span class="idc-value ${valueClass}">${escapeHtml(value || '-')}</span></div>`;
}

export function renderIdCard(student = {}, settings = {}) {
  const trustLine = settings.trustLine || DEFAULTS.trustLine;
  const schoolLine = settings.idCardSchoolLine || DEFAULTS.schoolLine;
  const schoolSubLine = settings.idCardSchoolSubLine || DEFAULTS.schoolSubLine;
  const footerLine1 = settings.idCardFooterLine1 || DEFAULTS.footerLine1;
  const footerLine2 = settings.idCardFooterLine2 || DEFAULTS.footerLine2;

  const name = String(student.name || '').trim();
  const classRoman = romanClass(student.className);
  const classText = student.division ? `${classRoman} - ${student.division}` : classRoman;
  const grNo = student.grNo || student.admissionNo || student.pen || '';
  // The year chosen in the UI (settings.academicYear) wins over the year
  // stored on the student record, so cards can be regenerated for a new
  // academic year before/without editing every student.
  const year = settings.academicYear || student.academicYear || '';

  const qrText = [
    `${schoolLine} ${schoolSubLine}`,
    `Name: ${name}`,
    `Class: ${classText}`,
    grNo ? `GR No: ${grNo}` : '',
    student.pen && String(student.pen) !== String(grNo) ? `PEN: ${student.pen}` : '',
    year ? `Academic Year: ${year}` : '',
  ].filter(Boolean).join('\n');
  const qr = safeImage(qrImage(qrText), 'idc-qr', 'Student QR code');

  const photo = safeImage(student.photo, 'idc-photo', 'Student photo')
    || '<div class="idc-photo idc-photo-empty"><span>PHOTO</span></div>';
  const emblem = safeImage(settings.logo, 'idc-emblem', 'School emblem')
    || '<div class="idc-emblem idc-emblem-empty"></div>';

  return `<div class="idc-card">
  <div class="idc-header">
    <p class="idc-trust">${escapeHtml(trustLine)}</p>
    <p class="idc-school-pill"><b>${escapeHtml(schoolLine)}</b></p>
    <p class="idc-school-sub"><b>${escapeHtml(schoolSubLine)}</b></p>
  </div>
  <div class="idc-body">
    <div class="idc-ribbon idc-ribbon-left"></div>
    <div class="idc-ribbon idc-ribbon-right"></div>
    <div class="idc-top-row">
      <div class="idc-gr"><span class="idc-gr-label">GR No</span><b class="idc-gr-value">${escapeHtml(grNo || '-')}</b></div>
      ${photo}
      ${emblem}
    </div>
    <div class="idc-fields">
      ${field('NAME', name.toUpperCase(), 'idc-name')}
      ${field('MOTHER', String(student.motherName || '').toUpperCase())}
      ${field('CLASS', classText)}
      ${field('D.O.B.', formatDob(student.dob))}
      ${field('MOB NO.', formatMobile(student))}
      ${field('ADDRESS', String(student.address || '').toUpperCase(), 'idc-address')}
    </div>
    <div class="idc-bottom-row">
      <div class="idc-sign"><span class="idc-sign-space"></span><span class="idc-sign-text">Head Master Sign</span>${year ? `<small class="idc-year">Valid: ${escapeHtml(year)}</small>` : ''}</div>
      ${qr}
    </div>
  </div>
  <div class="idc-footer">
    <p><b>${escapeHtml(footerLine1)}</b></p>
    <p>${escapeHtml(footerLine2)}</p>
  </div>
</div>`;
}

export function renderIdCardSheet(students = [], settings = {}) {
  const pages = [];
  for (let i = 0; i < students.length; i += ID_CARDS_PER_PAGE) {
    const cards = students.slice(i, i + ID_CARDS_PER_PAGE).map(student => renderIdCard(student, settings)).join('\n');
    pages.push(`<div class="idc-page">\n${cards}\n</div>`);
  }
  return pages.join('\n');
}

export const idCardCss = `
/* A4 sheet; margins centre the 160x250mm grid ((210-160)/2=25mm sides,
   (297-250)/2=23.5mm top/bottom) with 0.5mm slack so rounding cannot
   spill a blank page. Print at Actual size / 100%. */
@page { size: A4 portrait; margin: 23mm 24.5mm; }
html, body { margin: 0; padding: 0; }
.document { margin: 0; padding: 0; }
.idc-page { box-sizing: border-box; width: 160mm; height: 250mm; margin: 0 auto 8mm; display: grid; grid-template-columns: repeat(3, 50mm); grid-template-rows: repeat(3, 80mm); gap: 5mm; justify-content: center; align-content: start; page-break-after: always; break-after: page; page-break-inside: avoid; break-inside: avoid; }
.idc-page:last-child { page-break-after: auto; break-after: auto; }
.idc-card, .idc-card * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.idc-card { width: 50mm; height: 80mm; min-width: 50mm; max-width: 50mm; min-height: 80mm; max-height: 80mm; flex: none; display: flex; flex-direction: column; overflow: hidden; border: 0.3mm solid #1b4fa0; border-radius: 2mm; outline: 0.2mm dashed #b9c4d6; outline-offset: 1.2mm; background: #fff8ec; font-family: Arial, Helvetica, sans-serif; color: #111; }
.idc-header { background: linear-gradient(180deg, #2456c8, #1b4fa0); text-align: center; padding: 1.6mm 2mm 1.8mm; }
.idc-trust { color: #fff; font-size: 5.4pt; line-height: 1.25; }
.idc-school-pill { background: #f6d9dc; border-radius: 999px; margin: 1.2mm 0 1mm; padding: 0.9mm 1mm; }
.idc-school-pill b { color: #1b4fa0; font-size: 9.6pt; letter-spacing: -0.2pt; white-space: nowrap; }
.idc-school-sub b { color: #fff; font-size: 9pt; letter-spacing: 0.2pt; white-space: nowrap; }
.idc-body { position: relative; flex: 1; display: flex; flex-direction: column; padding: 2mm 3mm 1.6mm; background: linear-gradient(160deg, #fff8ec 0%, #fdecec 100%); overflow: hidden; }
.idc-ribbon { position: absolute; width: 22mm; height: 4.5mm; border-radius: 999px; background: linear-gradient(90deg, #7b5ea7, #e58bb1); opacity: 0.75; }
.idc-ribbon-left { left: -9mm; top: 7mm; transform: rotate(-14deg); }
.idc-ribbon-right { right: -10mm; top: 24mm; transform: rotate(-14deg); }
.idc-top-row { position: relative; display: flex; align-items: flex-start; justify-content: space-between; gap: 1.5mm; }
.idc-gr { width: 11mm; padding-top: 9mm; text-align: center; }
.idc-gr-label { display: block; background: #2456c8; color: #fff; font-size: 6.5pt; font-weight: bold; border-radius: 1.2mm; padding: 0.7mm 0; }
.idc-gr-value { display: block; margin-top: 1mm; font-size: 8pt; color: #d32f2f; word-break: break-all; }
.idc-photo { width: 17mm; height: 22mm; object-fit: cover; border: 0.35mm solid #2456c8; background: #fff; flex: none; }
.idc-photo-empty { display: flex; align-items: center; justify-content: center; color: #888; font-size: 7pt; font-weight: bold; letter-spacing: 0.5pt; }
.idc-emblem { width: 13.5mm; height: 13.5mm; object-fit: contain; border-radius: 50%; flex: none; margin-top: 1mm; }
.idc-emblem-empty { visibility: hidden; }
.idc-fields { position: relative; margin-top: 2.2mm; display: flex; flex-direction: column; gap: 1.15mm; }
.idc-field { display: flex; align-items: baseline; gap: 1.5mm; }
.idc-label { width: 15.5mm; flex: none; font-size: 7.3pt; font-weight: bold; letter-spacing: 0.2pt; }
.idc-value { flex: 1; font-size: 7.3pt; font-weight: bold; line-height: 1.2; overflow: hidden; }
.idc-name { color: #d32f2f; font-size: 8.2pt; }
.idc-address { font-size: 6.8pt; max-height: 6mm; }
.idc-bottom-row { position: relative; margin-top: auto; display: flex; align-items: flex-end; justify-content: space-between; gap: 2mm; }
.idc-sign { display: flex; flex-direction: column; }
.idc-sign-space { display: block; height: 5mm; }
.idc-sign-text { color: #1b4fa0; font-size: 7pt; font-weight: bold; }
.idc-year { color: #555; font-size: 6pt; margin-top: 0.4mm; }
.idc-qr { width: 11mm; height: 11mm; flex: none; background: #fff; }
.idc-footer { background: linear-gradient(180deg, #2456c8, #1b4fa0); color: #fff; text-align: center; padding: 1.4mm 2mm 1.6mm; }
.idc-footer p { font-size: 7.6pt; line-height: 1.3; }
@media print {
  html, body { margin: 0; padding: 0; }
  .idc-page { margin: 0 auto; }
  .idc-card { page-break-inside: avoid; break-inside: avoid; }
}
`.trim();
