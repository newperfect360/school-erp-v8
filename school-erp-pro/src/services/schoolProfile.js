import gbsUdiseProfile from "../data/gbs-udise-profile-2026-27.json" with { type: "json" };

export const GBS_UDISE_PROFILE = gbsUdiseProfile;

export const SCHOOL_ABOUT_DEFAULTS = {
  aboutSchool: "स्व. गुरूबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय, नायगांव (भिकापूर) हे स्व. अमानउल्ला मोतीवाला शिक्षण प्रसारक मंडळ, औरंगाबाद (अल्पसंख्याक शैक्षणिक संस्था) संचालित विद्यालय असून इयत्ता ८वी ते १२वी (कला शाखा) पर्यंत मराठी माध्यमातून शिक्षण दिले जाते. ग्रामीण भागातील विद्यार्थ्यांना दर्जेदार शिक्षण, शिस्त, संस्कार व सर्वांगीण विकासाची संधी देणे हे विद्यालयाचे ध्येय आहे.",
  objectives: "१) प्रत्येक विद्यार्थ्याला दर्जेदार व मूल्याधारित शिक्षण देणे. २) गणित, विज्ञान व भाषा विषयांत पायाभूत संकल्पना दृढ करणे. ३) क्रीडा, सांस्कृतिक व शैक्षणिक उपक्रमांतून सर्वांगीण विकास साधणे. ४) पालक-शाळा संवाद वाढवून विद्यार्थ्यांच्या प्रगतीवर लक्ष ठेवणे. ५) डिजिटल साधनांचा वापर करून आधुनिक शिक्षण देणे.",
  headMessage: "आदरणीय पालक व प्रिय विद्यार्थी, आपल्या विद्यालयात प्रत्येक विद्यार्थ्याच्या प्रगतीसाठी शिक्षक व कर्मचारी मनापासून प्रयत्न करतात. नियमित उपस्थिती, अभ्यासातील सातत्य आणि पालकांचे सहकार्य यांतूनच विद्यार्थ्यांचे उज्ज्वल भविष्य घडेल, असा आमचा विश्वास आहे. — मुख्याध्यापक",
};
export const PROFILE_SECTIONS = [
  ["about", "शाळेबद्दल माहिती / About School"],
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
    medium: acad.medium, board: "छत्रपती संभाजीनगर",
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
  if (!isGbsSchool(settings)) return saved;
  const merged = mergeSchoolProfile(saved, GBS_UDISE_PROFILE);
  merged.sections = { ...(merged.sections || {}), about: { ...SCHOOL_ABOUT_DEFAULTS, ...(merged.sections?.about || {}) } };
  for (const k of Object.keys(SCHOOL_ABOUT_DEFAULTS)) if (!String(merged.sections.about[k] || "").trim()) merged.sections.about[k] = SCHOOL_ABOUT_DEFAULTS[k];
  return merged;
}

export function parseProfileImport(text) {
  const data = JSON.parse(text);
  const profile = data.udiseProfile || data;
  if (!profile || typeof profile !== "object" || !profile.sections || typeof profile.sections !== "object") {
    throw new Error("योग्य School Profile JSON नाही / Not a valid school profile JSON");
  }
  return profile;
}
