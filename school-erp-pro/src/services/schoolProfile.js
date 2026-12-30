import gbsUdiseProfile from "../data/gbs-udise-profile-2026-27.json" with { type: "json" };

export const GBS_UDISE_PROFILE = gbsUdiseProfile;

export const PROFILE_SECTIONS = [
  ["basic", "मूलभूत माहिती / Basic Profile"],
  ["management", "व्यवस्थापन व मान्यता / Management & Recognition"],
  ["academic", "शैक्षणिक / Academic"],
  ["governance", "SMC व प्रशासन / SMC & Governance"],
  ["safety", "सुरक्षा / Safety"],
  ["finance", "अनुदान व खर्च / Receipts & Expenditure"],
  ["facilities", "इमारत व सुविधा / Building & Facilities"],
  ["toiletsWater", "स्वच्छतागृह, पाणी व ग्रंथालय / Toilets, Water & Library"],
  ["digital", "संगणक व डिजिटल / Computers & Digital"],
  ["healthLabs", "आरोग्य व प्रयोगशाळा / Health & Laboratories"],
];

const empty = v => v === undefined || v === null || String(v).trim() === "";

// Fill only blank fields — owner-edited values are never overwritten.
export function mergeSchoolProfile(current = {}, imported = {}) {
  const out = { ...current, sections: { ...(current.sections || {}) } };
  for (const key of ["source", "academicYear", "udise", "certificationStatus", "completionStatus"]) {
    if (empty(out[key]) && !empty(imported[key])) out[key] = imported[key];
  }
  for (const [section, fields] of Object.entries(imported.sections || {})) {
    out.sections[section] = { ...(out.sections[section] || {}) };
    for (const [field, value] of Object.entries(fields || {})) {
      if (empty(out.sections[section][field]) && !empty(value)) out.sections[section][field] = value;
    }
  }
  return out;
}

// Top-level settings filled from profile only where blank.
export function settingsFromProfile(settings = {}, profile = {}) {
  const basic = profile.sections?.basic || {}, mgmt = profile.sections?.management || {}, acad = profile.sections?.academic || {};
  const fill = {
    udise: profile.udise, pinCode: basic.pinCode, email: basic.schoolEmail,
    contactNumber: basic.schoolMobile, principal: basic.headName,
    medium: acad.medium, board: "औरंगाबाद",
    affiliationNo: "56.09.25", academicYear: profile.academicYear,
  };
  const out = { ...settings };
  for (const [k, v] of Object.entries(fill)) if (empty(out[k]) && !empty(v)) out[k] = v;
  out.udiseProfile = mergeSchoolProfile(settings.udiseProfile || {}, profile);
  return out;
}

export function isGbsSchool(settings = {}) {
  return !settings.tenantId || settings.tenantId === "gbs-school" || String(settings.udise || "") === GBS_UDISE_PROFILE.udise;
}

// Prefill for display: saved profile, with UDISE 2026-27 defaults in blanks for gbs-school.
export function profileForSettings(settings = {}) {
  const saved = settings.udiseProfile || {};
  return isGbsSchool(settings) ? mergeSchoolProfile(saved, GBS_UDISE_PROFILE) : saved;
}

export function parseProfileImport(text) {
  const data = JSON.parse(text);
  const profile = data.udiseProfile || data;
  if (!profile || typeof profile !== "object" || !profile.sections || typeof profile.sections !== "object") {
    throw new Error("योग्य School Profile JSON नाही / Not a valid school profile JSON");
  }
  return profile;
}
