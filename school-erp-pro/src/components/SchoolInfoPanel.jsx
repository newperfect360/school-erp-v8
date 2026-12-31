import { readStored } from "../storage";
import { profileForSettings } from "../services/schoolProfile";

// शाळेची संपूर्ण माहिती — मुख्य पानावर दिसते (UDISE 2026-27 + editable defaults in Settings)
export default function SchoolInfoPanel({ settings = {}, onNavigate }) {
  const profile = profileForSettings({ ...readStored("schoolSettings", {}), ...settings });
  const s = profile.sections || {};
  const rows = [
    ["संस्था / मंडळ", "स्व. अमानउल्ला मोतीवाला शिक्षण प्रसारक मंडळ, औरंगाबाद (अल्पसंख्याक शैक्षणिक संस्था)"],
    ["शाळेबद्दल माहिती", s.about?.aboutSchool],
    ["शाळेची उद्दिष्टे", s.about?.objectives],
    ["मुख्याध्यापकांचे मनोगत", s.about?.headMessage],
    ["व्यवस्थापन माहिती", [s.management?.managementGroup, s.management?.managementCode, s.management?.minorityManaged].filter(Boolean).join(" · ")],
    ["मान्यता", s.management?.recognition],
    ["संलग्नता", [s.management?.affiliationSecondary, s.management?.affiliationHigherSecondary].filter(Boolean).join(" / ")],
    ["पायाभूत सुविधा", [s.facilities?.classroomsInstructional, s.facilities?.buildingStatus && `इमारत: ${s.facilities.buildingStatus}`, s.toiletsWater?.libraryBooks, s.digital?.desktops && `संगणक: ${s.digital.desktops}`, s.safety?.cctv && `CCTV: ${s.safety.cctv}`].filter(Boolean).join(" · ")],
    ["संकुल रचना", [s.basic?.cluster && `Cluster: ${s.basic.cluster}`, s.governance?.schoolComplex && `शालेय संकुल: ${s.governance.schoolComplex}`, s.facilities?.buildingBlocks && `इमारत ब्लॉक: ${s.facilities.buildingBlocks}`, s.basic?.category || s.management?.category].filter(Boolean).join(" · ")],
    ["UDISE कोड", profile.udise],
  ].filter(([, v]) => v);
  return <details className="home-block school-info-panel" aria-label="शाळेची माहिती">
    <summary><span>शाळेची माहिती (UDISE)</span><small>UDISE: {profile.udise || "—"} · पाहण्यासाठी स्पर्श करा</small></summary>
    <div className="school-info-rows">
      {rows.map(([label, value]) => <p key={label}><b>{label}:</b> {value}</p>)}
      {onNavigate && <button className="school-link" onClick={() => onNavigate("Settings")}>सेटिंग्जमध्ये बदला</button>}
    </div>
  </details>;
}
