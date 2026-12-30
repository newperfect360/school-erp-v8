import test from "node:test";
import assert from "node:assert/strict";
import { GBS_UDISE_PROFILE, mergeSchoolProfile, parseProfileImport, profileForSettings, settingsFromProfile } from "../school-erp-pro/src/services/schoolProfile.js";

test("UDISE profile data present", () => {
  assert.equal(GBS_UDISE_PROFILE.udise, "27190113523");
  assert.equal(GBS_UDISE_PROFILE.academicYear, "2026-27");
  assert.match(GBS_UDISE_PROFILE.sections.digital.desktops, /11/);
  assert.match(GBS_UDISE_PROFILE.sections.safety.cctv, /8 cameras/);
  assert.match(GBS_UDISE_PROFILE.sections.governance.smcConstituted, /Yes/);
});

test("merge fills blanks only, never overwrites owner edits", () => {
  const current = { sections: { basic: { pinCode: "999999" } } };
  const merged = mergeSchoolProfile(current, GBS_UDISE_PROFILE);
  assert.equal(merged.sections.basic.pinCode, "999999");
  assert.equal(merged.sections.basic.district, "CHHATRAPATI SAMBHAJINAGAR");
});

test("settingsFromProfile fills blank top-level settings only", () => {
  const out = settingsFromProfile({ email: "owner@example.com", tenantId: "gbs-school" }, GBS_UDISE_PROFILE);
  assert.equal(out.email, "owner@example.com");
  assert.equal(out.udise, "27190113523");
  assert.equal(out.pinCode, "431008");
  assert.equal(out.udiseProfile.sections.facilities.buildingStatus, "Rented");
});

test("profileForSettings prefills gbs, not other tenants", () => {
  assert.equal(profileForSettings({ tenantId: "gbs-school" }).udise, "27190113523");
  assert.deepEqual(profileForSettings({ tenantId: "other-school", udise: "123" }), {});
});

test("parseProfileImport validates", () => {
  assert.equal(parseProfileImport(JSON.stringify(GBS_UDISE_PROFILE)).udise, "27190113523");
  assert.throws(() => parseProfileImport("{}"));
});
