import * as XLSX from "xlsx";

// Staff/teacher import (UDISE Teacher Module exports prepared as CSV, or any
// sheet using these headers). Mobile numbers in UDISE exports are masked, so
// a blank mobile is accepted and can be filled later; masked values are kept
// separately in mobileMasked and never treated as a real number.
export const staffFields = [
  "employeeId", "udiseTeacherCode", "stateStaffCode", "staffType", "name", "designation",
  "subject", "appointedForSubject", "appointedLevel", "classTaught", "classTeacher",
  "gender", "dobYear", "category", "qualification", "degree", "professionalQualification",
  "mobile", "mobileMasked", "email", "natureOfAppointment", "joiningDate",
  "serviceJoiningDate", "languages", "address",
];

const aliases = {
  name: ["name", "staffname", "fullname", "teachername", "पूर्णनाव"],
  designation: ["designation", "post", "postname", "पद"],
  subject: ["subject", "subjects", "विषय"],
  mobile: ["mobile", "mobileno", "मोबाईल"],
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
  return staff;
}

export function mergeStaff(existing, rows, makeId = () => crypto.randomUUID()) {
  const result = [...existing];
  let added = 0, updated = 0, skipped = 0;
  for (const raw of rows) {
    const staff = normalizeStaffRow(raw);
    if (!staff.name) { skipped++; continue; }
    const match = result.findIndex((r) =>
      (staff.udiseTeacherCode && r.udiseTeacherCode === staff.udiseTeacherCode)
      || (staff.email && r.email && r.email.toLowerCase() === staff.email.toLowerCase())
      || r.name?.toLowerCase() === staff.name.toLowerCase());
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

export async function parseStaffFile(file) {
  if (!/\.(xlsx|xls|csv)$/i.test(file.name)) throw new Error("Choose an .xlsx, .xls or .csv file.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Maximum file size is 5 MB.");
  const csv = /\.csv$/i.test(file.name);
  const input = csv ? new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()) : await file.arrayBuffer();
  const workbook = XLSX.read(input, { type: csv ? "string" : "array", cellDates: true, raw: true, sheetRows: 1002 });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error("The workbook has no worksheet.");
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "", raw: false });
  if (!rows.length) throw new Error("No staff rows found in the file.");
  return rows;
}
