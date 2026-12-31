import test from "node:test";
import assert from "node:assert/strict";
import { normalizeStaffRow, mergeStaff } from "../school-erp-pro/src/services/staffImport.js";

test("masked UDISE mobile is not stored as a real number", () => {
  const row = normalizeStaffRow({ name: "Dilip Manaji Pawar", mobile: "94******64", udiseTeacherCode: "TP58296115" });
  assert.equal(row.mobile, "");
  assert.equal(row.mobileMasked, "94******64");
});

test("merge adds new staff and updates by UDISE code without erasing data", () => {
  const existing = [{ id: "1", name: "Dilip Manaji Pawar", udiseTeacherCode: "TP58296115", mobile: "9421310664", classTeacher: "9" }];
  const { staff, added, updated, skipped } = mergeStaff(existing, [
    { name: "DILIP MANAJI PAWAR", udiseTeacherCode: "TP58296115", subject: "Mathematics", mobile: "", classTeacher: "" },
    { name: "New Teacher", designation: "Teacher", subject: "English" },
    { name: "" },
  ], () => "new-id");
  assert.equal(added, 1); assert.equal(updated, 1); assert.equal(skipped, 1);
  assert.equal(staff[0].mobile, "9421310664");
  assert.equal(staff[0].classTeacher, "9");
  assert.equal(staff[0].subject, "Mathematics");
});

test("parses the UDISE staff CSV structure (quoted commas, masked mobile)", async () => {
  const { parseStaffCsvText } = await import("../school-erp-pro/src/services/staffImport.js");
  const csv = "\uFEFFemployeeId,udiseTeacherCode,stateStaffCode,staffType,name,gender,dobYear,category,qualification,degree,professionalQualification,mobile,mobileMasked,email,natureOfAppointment,joiningDate,serviceJoiningDate,classTeacher,address,designation,subject,appointedForSubject,appointedLevel,classTaught,languages\n"
    + "TP1,TP1,04X,Teaching,Test Teacher,Male,1989,General,Post Graduate,M.Sc,B.Ed. or equivalent,,94******64,t@example.com,Regular,2013-06-18,2013-06-18,,,Teacher,\"Mathematics, Health & Physical Education\",Mathematics,PGT,Secondary,\"Marathi, Hindi\"\n"
    + "TP2,TP2,04Y,Non-Teaching,Test Clerk,Female,1990,OBC,Graduate,B.A,,,98******10,c@example.com,Regular,2015-01-01,2015-01-01,,,Clerk,,,\"\",\"\",\"\"\n";
  const rows = parseStaffCsvText(csv);
  assert.equal(rows.length, 2);
  const { staff, added, skipped } = mergeStaff([], rows, () => "id-" + Math.random());
  assert.equal(added, 2); assert.equal(skipped, 0);
  assert.equal(staff[0].subject, "Mathematics, Health & Physical Education");
  assert.equal(staff[0].mobileMasked, "94******64");
  assert.throws(() => parseStaffCsvText("foo,bar\n1,2\n"), /नावाचा रकाना/);
});

test('a contact list without UDISE codes updates the one staff member of that name',()=>{
  const old=[{id:'1',name:'Test Teacher',udiseTeacherCode:'T1'},{id:'2',name:'Same Name',udiseTeacherCode:'T2'},{id:'3',name:'Same Name',udiseTeacherCode:'T3'}];
  const r=mergeStaff(old,[{name:'test teacher',mobile:'9000000001'},{name:'Same Name',mobile:'9000000002'}],()=>'n');
  assert.equal(r.updated,1);assert.equal(r.staff[0].mobile,'9000000001');assert.equal(r.staff[0].udiseTeacherCode,'T1');
  assert.equal(r.added,1);assert.ok(!r.staff[1].mobile&&!r.staff[2].mobile);
});
