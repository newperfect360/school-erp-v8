import {useSharedRecords} from "../backend/useSharedRecords";
import { notify } from "../components/Feedback";
import { useRef, useState } from "react";
import { useLanguage } from "../design/language";
import { localDate } from "../storage";
import { exportRows } from "../services/excel";

const definitions = {
  Sports: { eyebrow: "STUDENT WELLBEING", title: "क्रीडा व्यवस्थापन", key: "erp_pro_sports", fields: ["विद्यार्थी नाव", "खेळाचे नाव", "स्पर्धा स्तर", "स्पर्धा दिनांक", "निकाल / पदक"], prompt: "क्रीडा नोंद" },
  Scholarships: { eyebrow: "STUDENT SUPPORT", title: "शिष्यवृत्ती", key: "erp_pro_scholarships", fields: ["शिष्यवृत्तीचे नाव", "पात्र इयत्ता", "अंतिम दिनांक", "आवश्यक कागदपत्रे", "स्थिती"], prompt: "शिष्यवृत्ती नोंद" },
  Fees: { eyebrow: "OFFICE FINANCE", title: "शुल्क व्यवस्थापन", key: "erp_pro_fees", fields: ["विद्यार्थी / GR", "शुल्क प्रकार", "एकूण रक्कम", "भरलेली रक्कम", "पावती क्रमांक"], prompt: "शुल्क नोंद" },
  Notices: { eyebrow: "SCHOOL COMMUNICATION", title: "सूचना केंद्र", key: "erp_pro_notices", fields: ["सूचना शीर्षक", "लक्ष्य वर्ग / गट", "दिनांक", "संदेश", "चॅनेल"], prompt: "सूचना" },
  Meetings: { eyebrow: "FAMILY ENGAGEMENT", title: "पालक सभा", key: "erp_pro_meetings", fields: ["विद्यार्थी नाव / GR", "पालक नाव", "सभा दिनांक", "चर्चेचा विषय", "पुढील भेट"], prompt: "पालक सभा नोंद" },
  Transport: { eyebrow: "SAFE ARRIVAL", title: "शालेय वाहतूक", key: "erp_pro_transport", fields: ["वाहन क्रमांक", "चालक नाव", "मार्ग", "थांबे", "आपत्कालीन संपर्क"], prompt: "वाहतूक नोंद" },
  Automation: { eyebrow: "CONTROLLED WORKFLOWS", title: "स्वयंचलित नियम", key: "erp_pro_automation", fields: ["घटना", "पालक सूचना", "WhatsApp", "SMS", "स्थिती"], prompt: "नियम" },
  Communications: { eyebrow: "AUDITABLE CONTACT", title: "संवाद नोंद", key: "erp_pro_communications", fields: ["विद्यार्थी / पालक", "प्रकार", "संदेश", "दिनांक", "स्थिती"], prompt: "संवाद" },
};

export default function OperationalModules({ module }) {
  const { t } = useLanguage();
  const formRef = useRef(null);
  const definition = definitions[module] || definitions.Notices;
  const aliases=module==="Notices"?Object.fromEntries(definition.fields.map((label,index)=>[label,["title","audience","date","text","channel"][index]])):{};
  const [items, setItems, connection] = useSharedRecords(module==="Notices"?"notifications":module==="Transport"?"settings":null,definition.key,{aliases,...(module==="Transport"?{kind:"transport"}:{})});
  const [form, setForm] = useState(() => Object.fromEntries(definition.fields.map((field) => [field, ""])));
  const [query, setQuery] = useState("");
  const save = async () => {
    if (definition.fields.slice(0, 2).some(field => !form[field]?.trim())) { notify("पहिल्या दोन आवश्यक रकान्यांत माहिती भरा / Complete the first two required fields."); return; }
    if (module === "Fees" && (!form["एकूण रक्कम"] || !form["भरलेली रक्कम"] || !Number.isFinite(Number(form["एकूण रक्कम"])) || !Number.isFinite(Number(form["भरलेली रक्कम"])) || Number(form["एकूण रक्कम"]) < 0 || Number(form["भरलेली रक्कम"]) < 0 || Number(form["भरलेली रक्कम"]) > Number(form["एकूण रक्कम"]))) return notify("Enter valid non-negative amounts; paid cannot exceed total.");
    const item={...form,id:form.id||crypto.randomUUID(),createdAt:form.createdAt||localDate()};
    if (!await setItems(form.id ? items.map(row=>row.id===form.id?item:row) : [...items,item])) return;
    setForm(Object.fromEntries(definition.fields.map((field) => [field, ""])));
  };
  const visibleItems = items.filter((item) => Object.values(item).join(" ").toLowerCase().includes(query.toLowerCase()));
  return <div className="page module-page"><div className="module-heading"><div><span className="eyebrow">{t(definition.eyebrow, { "STUDENT WELLBEING": "विद्यार्थी कल्याण", "STUDENT SUPPORT": "विद्यार्थी सहाय्य", "OFFICE FINANCE": "कार्यालयीन शुल्क", "SCHOOL COMMUNICATION": "शालेय संपर्क", "FAMILY ENGAGEMENT": "पालक सहभाग", "SAFE ARRIVAL": "सुरक्षित वाहतूक", "CONTROLLED WORKFLOWS": "नियंत्रित कामकाज", "AUDITABLE CONTACT": "नोंदवलेला संपर्क" }[definition.eyebrow])}</span><h2>{definition.title}</h2><p>{definition.prompt} तयार करा, शोधा आणि स्थानिक नोंद सुरक्षित ठेवा.</p></div><div className="module-count">{items.length}<span>एकूण नोंदी</span></div></div><section className="workflow-panel" ref={formRef}><div className="panel-title"><h3>{form.id ? t("Edit record", "नोंद बदला") : "नवीन नोंद"}</h3><span>API credentials येथे साठवले जात नाहीत</span></div><div className="form-grid">{definition.fields.map((field, index) => <label key={field}>{field}{index < 2 ? " *" : ""}{field.includes("संदेश") || field.includes("चर्चे") || field.includes("कागदपत्रे") ? <textarea aria-label={field} value={form[field] || ""} onChange={(event) => setForm({ ...form, [field]: event.target.value })} /> : <input type={field.includes("दिनांक") ? "date" : "text"} aria-label={field} value={form[field] || ""} onChange={(event) => setForm({ ...form, [field]: event.target.value })} />}</label>)}</div><p role="status">{connection.status}</p><button disabled={connection.busy} onClick={save}>नोंद जतन करा</button>{form.id && <button onClick={() => setForm(Object.fromEntries(definition.fields.map((field) => [field, ""])))}>{t("Cancel edit", "बदल रद्द करा")}</button>}</section><input className="module-search" aria-label="नोंदी शोधा" placeholder="या विभागातील नोंदी शोधा" value={query} onChange={(event) => setQuery(event.target.value)} /><div className="import-actions"><button onClick={() => exportRows(visibleItems, `${module}.xlsx`)}>Export Excel</button><button onClick={() => exportRows(visibleItems, `${module}.csv`)}>Export CSV</button></div>{module === "Automation" && <p className="inline-notice">{t("Rules here are planning records only. No automatic sender or background worker is connected.", "येथील नियम फक्त नियोजनासाठी आहेत. आपोआप संदेश पाठवणारी यंत्रणा जोडलेली नाही.")}</p>}<div className="record-grid">{visibleItems.map((item) => <article className="record-card text-record" key={item.id}><div className="record-card-body"><span className="record-kicker">{item.createdAt}</span><h3>{definition.fields.slice(0,2).map(field=>item[field]).filter(Boolean).join(" · ") || definition.prompt}</h3><p>{Object.entries(item).filter(([key]) => key !== "id" && key !== "createdAt" && key !== "__version" && key !== "kind").map(([key, value]) => `${key}: ${value}`).join(" · ")}</p><button onClick={()=>{setForm({...item});formRef.current?.scrollIntoView({behavior:"smooth",block:"start"});}}>Edit</button><button onClick={async()=>{if(window.confirm("Delete this record?")){if(await setItems(items.filter(row=>row.id!==item.id)) && form.id===item.id)setForm(Object.fromEntries(definition.fields.map(field=>[field,""])));}}}>Delete</button></div></article>)}</div>{visibleItems.length === 0 && <div className="empty-state"><strong>{items.length ? t("No records match your search", "शोधाशी जुळणाऱ्या नोंदी नाहीत") : "अद्याप नोंदी नाहीत"}</strong><span>{items.length ? t("Clear the search to see every record.", "सर्व नोंदी पाहण्यासाठी शोध काढा.") : "वरील अर्ज वापरून पहिली नोंद तयार करा."}</span>{!!items.length && <button onClick={() => setQuery("")}>{t("Clear search", "शोध काढा")}</button>}</div>}</div>;
}
