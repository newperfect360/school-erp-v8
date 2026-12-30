import {exportRows} from '../services/excel';
import { notify } from "../components/Feedback";
import { useState } from "react";
import {useSharedRecords} from "../backend/useSharedRecords";
import { useLanguage } from "../design/language";
import { PageHeading } from "../design/SchoolUI";
import { useRef } from "react";

export default function Classwork() {
  const { t } = useLanguage();
  const formRef = useRef(null);
  const [query,setQuery]=useState("");
  const [items, setItems] = useSharedRecords("homework","erp_pro_classwork",{kind:"classwork"});
  const [form, setForm] = useState({ date: "", className: "", division: "", subject: "", teacher: "", classwork: "", mobile: "" });

  const save = async () => {
    if (!form.date || !form.division.trim() || !form.className.trim() || !form.subject.trim() || !form.classwork.trim()) {
      notify(t("Date, class, division, subject and classwork are required.", "दिनांक, इयत्ता, तुकडी, विषय आणि वर्गपाठ भरा."));
      return;
    }
    if (!await setItems(form.id?items.map(row=>row.id===form.id?form:row):[...items, { ...form, id: crypto.randomUUID() }])) return;
    setForm({ date: "", className: "", division: "", subject: "", teacher: "", classwork: "", mobile: "" });
  };

  const sendWhatsApp = (c) => {
    const msg = `वर्गपाठ सूचना\nदिनांक: ${c.date}\nइयत्ता: ${c.className}\nविषय: ${c.subject}\nवर्गात शिकवले: ${c.classwork}\n- शिक्षक: ${c.teacher}`;
    if (!/^(?:\+?91)?\d{10}$/.test(c.mobile.trim())) { notify("वैध 10 अंकी मोबाईल नंबर भरा"); return; }
    window.open(`https://wa.me/91${c.mobile.slice(-10)}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  const visible = items.filter(row=>Object.values(row).join(" ").toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="core-page">
      <PageHeading eyebrow={t("SCHOOL WORKSPACE", "शालेय कार्यस्थान")} title={t("Classwork", "वर्गपाठ")} description={t("Records of what was taught in class.", "वर्गात शिकवलेल्या विषयांच्या नोंदी")} />
      <section className="school-panel workflow-panel" ref={formRef}><div className="form-grid">
        <label>{t("Date", "दिनांक")}<input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
        <label>इयत्ता<input placeholder="इयत्ता" value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} /></label>
        <label>विषय<input placeholder="विषय" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label>
        <label>शिक्षक नाव<input placeholder="शिक्षक नाव" value={form.teacher} onChange={(e) => setForm({ ...form, teacher: e.target.value })} /></label>
        <label>{t("Division", "तुकडी")}<input value={form.division} onChange={e=>setForm({...form,division:e.target.value})}/></label><label>{t("WhatsApp Mobile", "WhatsApp मोबाईल")}<input type="tel" inputMode="numeric" placeholder="98XXXXXXXX" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></label>
        <label>वर्गपाठ<textarea placeholder="वर्गपाठ" value={form.classwork} onChange={(e) => setForm({ ...form, classwork: e.target.value })}></textarea></label>
      </div>
      <button className="school-button" onClick={save}>{form.id ? t("Save changes", "बदल जतन करा") : t("Save Classwork", "वर्गपाठ जतन करा")}</button>
      {form.id && <button onClick={() => setForm({ date: "", className: "", division: "", subject: "", teacher: "", classwork: "", mobile: "" })}>{t("Cancel edit", "बदल रद्द करा")}</button>}</section>

      <div className="domain-toolbar"><label>{t("Search classwork", "वर्गपाठ शोधा")}<input value={query} onChange={e=>setQuery(e.target.value)}/></label><button onClick={()=>exportRows(items.filter(row=>Object.values(row).join(" ").toLowerCase().includes(query.toLowerCase())),"classwork.xlsx")}>{t("Export Classwork", "वर्गपाठ Excel")}</button></div>{visible.length ? <div className="table-scroll"><table>
        <thead>
          <tr><th>दिनांक</th><th>इयत्ता</th><th>विषय</th><th>वर्गपाठ</th><th>WhatsApp</th></tr>
        </thead>
        <tbody>
          {visible.map((c) => (
            <tr key={c.id}>
              <td>{c.date}</td><td>{c.className}</td><td>{c.subject}</td><td>{c.classwork}</td>
              <td><button onClick={()=>{setForm({...c});formRef.current?.scrollIntoView({behavior:"smooth",block:"start"});}}>{t("Edit Classwork", "वर्गपाठ बदला")}</button><button onClick={async()=>{if(confirm(t("Archive this classwork?", "हा वर्गपाठ संग्रहित करायचा का?")))await setItems(items.filter(row=>row.id!==c.id));}}>{t("Archive Classwork", "वर्गपाठ संग्रहित करा")}</button><button onClick={() => sendWhatsApp(c)}>WhatsApp पाठवा</button></td>
            </tr>
          ))}
        </tbody>
      </table></div> : <div className="empty-state"><strong>{items.length ? t("No classwork matches your search", "शोधाशी जुळणारा वर्गपाठ नाही") : t("No classwork recorded yet", "अद्याप वर्गपाठ नोंदवलेला नाही")}</strong><span>{items.length ? t("Clear the search to see every record.", "सर्व नोंदी पाहण्यासाठी शोध काढा.") : t("Add a lesson above to build the class learning register.", "वरील अर्जात आजचा पाठ नोंदवा.")}</span>{!!items.length && <button onClick={() => setQuery("")}>{t("Clear search", "शोध काढा")}</button>}</div>}
    </div>
  );
}

