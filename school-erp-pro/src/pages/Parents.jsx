import { useMemo, useState } from "react";
import { useSharedRecords } from "../backend/useSharedRecords";
import { lifecycleActive } from "../services/studentLifecycle";
import { PageHeading, EmptyState } from "../design/SchoolUI";
import { useLanguage } from "../design/language";
import ParentMobileImport from "../components/ParentMobileImport";
import { displayGrNo } from "../services/grNumber";

// पालक माहिती: every student's father / mother / guardian with mobile,
// WhatsApp and address in one place, class-wise, with missing numbers
// clearly marked so they can be filled.
const digits = v => String(v || "").replace(/\D/g, "").slice(-10);
export function parentContacts(student = {}) {
  const rows = [
    { relation: "वडील", name: student.fatherName || student.father || "", mobile: digits(student.fatherMobile || student.mobile), whatsapp: digits(student.fatherWhatsapp || student.whatsapp) },
    { relation: "आई", name: student.motherName || student.mother || "", mobile: digits(student.motherMobile), whatsapp: digits(student.motherWhatsapp) },
    { relation: "पालक", name: student.guardianName || student.parentName || "", mobile: digits(student.guardianMobile || student.alternateMobile || (student.fatherMobile ? student.mobile : "")), whatsapp: "" },
    { relation: "आपत्कालीन", name: student.emergencyName || student.emergencyRelation || "", mobile: digits(student.emergencyContact || student.emergencyMobile), whatsapp: "" },
  ].filter(r => r.name || r.mobile);
  return rows;
}
export default function Parents({ onNavigate }) {
  const { t } = useLanguage();
  const [rows, saveRows, connection] = useSharedRecords("students", "erp_pro_students");
  const students = rows.filter(lifecycleActive);
  const [cls, setCls] = useState(""), [query, setQuery] = useState(""), [onlyMissing, setOnlyMissing] = useState(false);
  const classes = [...new Set(students.map(s => `${s.className}/${s.division || "A"}`))].sort((a,b)=>parseInt(a)-parseInt(b)||a.localeCompare(b));
  const shown = useMemo(() => students
    .filter(s => !cls || `${s.className}/${s.division || "A"}` === cls)
    .filter(s => !onlyMissing || !parentContacts(s).some(r => r.mobile.length === 10 || r.whatsapp.length === 10))
    .filter(s => !query || `${s.name} ${s.name_mr||""} ${s.fatherName||""} ${s.motherName||""}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a,b)=>parseInt(a.className)-parseInt(b.className)||(Number(a.rollNo)||999)-(Number(b.rollNo)||999)), [students, cls, query, onlyMissing]);
  const missing = students.filter(s => !parentContacts(s).some(r => r.mobile.length === 10 || r.whatsapp.length === 10)).length;
  return <div>
    <PageHeading eyebrow={t("PARENTS", "पालक")} title={t("Parent Information", "पालकांची माहिती")}
      description={t("Father, mother and guardian contacts class-wise. Students without a parent mobile are marked.", "वर्गनिहाय वडील, आई व पालक यांचे संपर्क. पालक मोबाईल नसलेले विद्यार्थी वेगळे दिसतात.")}>
      <button className="school-button" onClick={() => onNavigate?.("Communications", { view: "send" })}>{t("Message Parents", "पालकांना संदेश पाठवा")}</button>
    </PageHeading>
    <p role="status">{t("Total students", "एकूण विद्यार्थी")}: {students.length} · {t("Parent mobile missing", "पालक मोबाईल नाही")}: <strong>{missing}</strong></p>
    <ParentMobileImport students={rows} save={saveRows} busy={connection?.busy} />
    <div className="form-grid">
      <label>{t("Class", "वर्ग")}<select value={cls} onChange={e => setCls(e.target.value)}><option value="">{t("All classes", "सर्व वर्ग")}</option>{classes.map(c => <option key={c} value={c}>{c}</option>)}</select></label>
      <label>{t("Search", "शोधा")}<input value={query} onChange={e => setQuery(e.target.value)} placeholder={t("Student / parent name", "विद्यार्थी / पालक नाव")} /></label>
      <label><input type="checkbox" checked={onlyMissing} onChange={e => setOnlyMissing(e.target.checked)} /> {t("Only missing mobile", "फक्त मोबाईल नसलेले")}</label>
    </div>
    {shown.length ? <div className="table-scroll"><table><thead><tr>
      <th>{t("Class", "वर्ग")}</th><th>{t("Roll", "हजेरी क्र.")}</th><th>{t("Student", "विद्यार्थी")}</th><th>GR</th>
      <th>{t("Father", "वडील")}</th><th>{t("Mother", "आई")}</th><th>{t("Guardian", "पालक")}</th><th>{t("Emergency", "आपत्कालीन")}</th><th>{t("Address", "पत्ता")}</th>
    </tr></thead><tbody>{shown.map(s => { const c = parentContacts(s); const by = r => c.find(x => x.relation === r);
      const cell = r => { const x = by(r); if (!x) return "—"; const num = x.whatsapp || x.mobile;
        return <>{x.name || "—"}{num ? <><br /><a href={`tel:${num}`}>{num}</a>{x.whatsapp && <> · <a href={`https://wa.me/91${x.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp</a></>}</> : <><br /><span className="school-status neutral">{t("Mobile missing", "मोबाईल नाही")}</span></>}</>; };
      return <tr key={s.id}><td>{s.className}/{s.division || "A"}</td><td>{s.rollNo || "—"}</td>
        <td><strong>{s.name_mr || s.student_name_mr || s.name}</strong>{s.name && s.name_mr ? <><br />{s.name}</> : null}</td>
        <td>{displayGrNo(s)}</td><td>{cell("वडील")}</td><td>{cell("आई")}</td><td>{cell("पालक")}</td><td>{cell("आपत्कालीन")}</td>
        <td>{s.address || s.village || "—"}</td></tr>; })}
    </tbody></table></div>
    : <EmptyState icon="users" title={t("No parents match", "पालक माहिती सापडली नाही")} description={t("Change class or search.", "वर्ग किंवा शोध बदला.")} />}
  </div>;
}
