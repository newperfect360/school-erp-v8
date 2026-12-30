import { useState } from "react";
import { notify } from "./Feedback";
import { GBS_UDISE_PROFILE, PROFILE_SECTIONS, mergeSchoolProfile, parseProfileImport, profileForSettings, settingsFromProfile } from "../services/schoolProfile";

const label = key => key.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase());

export default function SchoolProfileSettings({ settings, onSave }) {
  const [profile, setProfile] = useState(() => profileForSettings(settings));
  const [open, setOpen] = useState(true);
  const [saving, setSaving] = useState(true);

  const change = (section, field, value) =>
    setProfile(p => ({ ...p, sections: { ...(p.sections || {}), [section]: { ...(p.sections?.[section] || {}), [field]: value } } }));

  const save = async nextProfile => {
    setSaving(true);
    const ok = await onSave(settingsFromProfile(settings, nextProfile));
    setSaving(false);
    if (ok) notify("School Profile Save झाले");
  };

  const importUdise = () => {
    const merged = mergeSchoolProfile(profile, GBS_UDISE_PROFILE);
    setProfile(merged);
    save(merged);
  };

  const importFile = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = parseProfileImport(await file.text());
      const merged = mergeSchoolProfile(profile, imported);
      setProfile(merged);
      save(merged);
    } catch (err) { notify(err.message); }
    e.target.value = "";
  };

  return (
    <div className="form-full">
      <h3>शाळा प्रोफाइल / School Profile (UDISE)</h3>
      <p>स्रोत / Source: {profile.source || "UDISE+ 2026-27"} · शैक्षणिक वर्ष: {profile.academicYear || "2026-27"} · UDISE: {profile.udise || ""}
        {profile.certificationStatus ? ` · Certification: ${profile.certificationStatus}` : ""}</p>
      <p><b>मान्यता:</b> {profile.sections?.management?.recognition || "-"} · <b>संलग्नता:</b> {profile.sections?.management?.affiliationSecondary || "-"} / {profile.sections?.management?.affiliationHigherSecondary || "-"} · <b>वर्गखोल्या:</b> {profile.sections?.facilities?.classroomsInstructional || "-"} · <b>ग्रंथालय:</b> {profile.sections?.toiletsWater?.libraryBooks || "-"}</p>
      <p>Import केल्यावर फक्त रिकाम्या जागा भरल्या जातात — तुम्ही बदललेली माहिती overwrite होत नाही. सर्व माहिती edit करता येते.</p>
      <div className="import-actions">
        <button type="button" onClick={() => setOpen(!open)}>{open ? "Profile लपवा" : "School Profile पहा / बदला"}</button>
        <button type="button" disabled={saving} onClick={importUdise}>UDISE 2026-27 माहिती भरा (फक्त रिकाम्या जागा)</button>
        <label>Profile JSON Import<input type="file" accept=".json,application/json" onChange={importFile} /></label>
        <button type="button" disabled={saving} onClick={() => save(profile)}>{saving ? "Save होत आहे…" : "School Profile Save करा"}</button>
      </div>
      {open && PROFILE_SECTIONS.map(([section, title]) => (
        <fieldset key={section} className="form-grid">
          <legend>{title}</legend>
          {Object.entries(profile.sections?.[section] || {}).map(([field, value]) => (
            <label key={field}>{label(field)}
              {section === "about" || String(value || "").length > 80
                ? <textarea rows={4} value={value || ""} onChange={e => change(section, field, e.target.value)} />
                : <input value={value || ""} onChange={e => change(section, field, e.target.value)} />}
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  );
}
