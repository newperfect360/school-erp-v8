import * as XLSX from "xlsx";

// Staff/teacher import (UDISE Teacher Module exports prepared as CSV, or any
// sheet using these headers). Mobile numbers in UDISE exports are masked, so
// a blank mobile is accepted and can be filled later; masked values are kept
// separately in mobileMasked and never treated as a real number.
export const staffFields = [
  "employeeId", "udiseTeacherCode", "stateStaffCode", "staffType", "name", "designation",
  "subject", "appointedForSubject", "appointedLevel", "classTaught", "classTeacher",
  "gender", "dobYear", "category", "qualification", "degree", "professionalQualification",
  "mobile", "whatsapp", "mobileMasked", "email", "natureOfAppointment", "joiningDate",
  "serviceJoiningDate", "languages", "address",
];

const aliases = {
  name: ["name", "staffname", "fullname", "teachername", "पूर्णनाव"],
  designation: ["designation", "post", "postname", "पद"],
  subject: ["subject", "subjects", "विषय"],
  mobile: ["mobile", "mobileno", "मोबाईल"],
  whatsapp: ["whatsapp", "whatsappno", "whatsappnumber"],
  email: ["email", "emailid"],
  joiningDate: ["joiningdate", "dojpresentschool"],
  udiseTeacherCode: ["udiseteachercode", "staffnationalcode"],
  employeeId: ["employeeid", "staffnationalcode"],
  classTeacher: ["classteacher", "वर्गशिक्षक"],
};

const clean = (v) => String(v ?? "").trim();
const key = (v) => clean(v).toLowerCase().replace(/[^a-z0-9\u0900-\u097F]+/g, "");

export function normalizeStaffRow(row) {
  const staff = {};
  for (const [header, value] of Object.entries(row)) {
    const normalized = key(header);
    const field = staffFields.find((f) => key(f) === normalized)
      || Object.entries(aliases).find(([, names]) => names.includes(normalized))?.[0];
    if (field && !staff[field]) staff[field] = clean(value).replace(/^'(?=[=+@-])/, "");
  }
  if (staff.mobile && !/^\d{10}$/.test(staff.mobile.replace(/\D/g, "").slice(-10))) {
    if (!staff.mobileMasked) staff.mobileMasked = staff.mobile;
    staff.mobile = "";
  } else if (staff.mobile) {
    staff.mobile = staff.mobile.replace(/\D/g, "").slice(-10);
  }
  if (staff.whatsapp) {
    const digits = staff.whatsapp.replace(/\D/g, "").slice(-10);
    staff.whatsapp = /^[6-9]\d{9}$/.test(digits) ? digits : "";
  }
  return staff;
}

export function mergeStaff(existing, rows, makeId = () => crypto.randomUUID()) {
  const result = [...existing];
  let added = 0, updated = 0, skipped = 0;
  for (const raw of rows) {
    const staff = normalizeStaffRow(raw);
    if (!staff.name) { skipped++; continue; }
    // Distinct UDISE codes are distinct people, even if an email was
    // copied wrongly in UDISE (seen: peon sharing the clerk's email).
    let match = result.findIndex((r) =>
      (staff.udiseTeacherCode && r.udiseTeacherCode === staff.udiseTeacherCode)
      || (!staff.udiseTeacherCode && !r.udiseTeacherCode && staff.email && r.email && r.email.toLowerCase() === staff.email.toLowerCase())
      || (!staff.udiseTeacherCode && !r.udiseTeacherCode && r.name?.toLowerCase() === staff.name.toLowerCase()));
    // A contact list has no UDISE codes: match by full name, only when that name is unique.
    if (match < 0 && !staff.udiseTeacherCode) {
      const same = result.map((r, i) => (r.name?.trim().toLowerCase() === staff.name.toLowerCase() ? i : -1)).filter((i) => i >= 0);
      if (same.length === 1) match = same[0];
    }
    if (match >= 0) {
      const merged = { ...result[match] };
      for (const [k, v] of Object.entries(staff)) if (v) merged[k] = v;
      result[match] = merged; updated++;
    } else {
      result.push({ ...staff, id: makeId() }); added++;
    }
  }
  return { staff: result, added, updated, skipped };
}

export function parseStaffCsvText(text) {
  const workbook = XLSX.read(String(text).replace(/^\uFEFF/, ""), { type: "string", cellDates: true, raw: true, sheetRows: 1002 });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error("The workbook has no worksheet.");
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "", raw: false });
  if (!rows.length) throw new Error("No staff rows found in the file.");
  if (!rows.some((row) => normalizeStaffRow(row).name)) {
    throw new Error("नावाचा रकाना सापडला नाही. फाइलमध्ये नावाचा रकाना आहे का ते तपासा.");
  }
  return rows;
}

export async function parseStaffFile(file) {
  if (!/\.(xlsx|xls|csv)$/i.test(file.name)) throw new Error("Choose an .xlsx, .xls or .csv file.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Maximum file size is 5 MB.");
  if (/\.csv$/i.test(file.name)) {
    let text;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()); }
    catch { text = new TextDecoder("windows-1252").decode(await file.arrayBuffer()); }
    return parseStaffCsvText(text);
  }
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true, raw: true, sheetRows: 1002 });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error("The workbook has no worksheet.");
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "", raw: false });
  if (!rows.length) throw new Error("No staff rows found in the file.");
  if (!rows.some((row) => normalizeStaffRow(row).name)) {
    throw new Error("नावाचा रकाना सापडला नाही. फाइलमध्ये नावाचा रकाना आहे का ते तपासा.");
  }
  return rows;
}
