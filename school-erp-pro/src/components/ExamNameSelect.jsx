import { useState } from "react";
import { useLanguage } from "../design/language";

// परीक्षेचे नाव dropdown — owner-specified list plus custom entry.
export const EXAM_NAMES = [
  "प्रथम सत्र परीक्षा",
  "द्वितीय सत्र परीक्षा",
  "घटक चाचणी प्रथम",
  "घटक चाचणी द्वितीय",
  "सराव परीक्षा",
];
export default function ExamNameSelect({ value, onChange, label, ariaLabel = "Exam name", extraOptions = [] }) {
  const { t } = useLanguage();
  const options = [...new Set([...EXAM_NAMES, ...extraOptions.filter(Boolean)])];
  const [custom, setCustom] = useState(() => !!value && !options.includes(value));
  const selectValue = custom ? "__custom__" : (value || "");
  return <label>{label || t("Exam name", "परीक्षेचे नाव")}
    <select aria-label={ariaLabel} value={selectValue} onChange={e => {
      if (e.target.value === "__custom__") { setCustom(true); onChange(""); }
      else { setCustom(false); onChange(e.target.value); }
    }}>
      <option value="">{t("Select exam", "परीक्षा निवडा")}</option>
      {options.map(name => <option key={name} value={name}>{name}</option>)}
      <option value="__custom__">{t("Other (type name)", "इतर (नाव लिहा)")}</option>
    </select>
    {custom && <input aria-label={`${ariaLabel} custom`} value={value || ""} autoFocus
      placeholder={t("Type exam name", "परीक्षेचे नाव लिहा")}
      onChange={e => onChange(e.target.value)} />}
  </label>;
}
