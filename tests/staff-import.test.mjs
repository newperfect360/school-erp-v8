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
