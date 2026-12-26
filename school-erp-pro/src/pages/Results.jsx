import {schoolStorage} from '../backend/demoClient';
import {useSharedRecords} from "../backend/useSharedRecords";
import {CommunicationSession} from "../backend/CommunicationSession";
import { useLanguage } from "../design/language";
import StudentLookup from "../components/StudentLookup";
import {queueMessages} from "../services/messageStore";
import {renderMessage,defaultWorkflow} from "../services/messageWorkflow";
import { useContext, useRef, useState } from "react";
import { readStored, writeStored, commitStoredBatch } from "../storage";
import { exportRows, parseStudentFile } from "../services/excel";
import { aggregateResults, calculatedResult, marksColumns, matchingResults, reviewMarks, validateMarks } from "../services/results";
import { defaultFormat, documentHtml, escapeHtml, renderFormat, templateContext } from "../services/templates";
import EvaluationRegister from "./EvaluationRegister";
import { PageHeading, EmptyState } from "../design/SchoolUI";
import { notify } from "../components/Feedback";

export default function Results(props) { return props.view === "register" ? <EvaluationRegister {...props} /> : <ExamResults {...props} />; }

function ExamResults({ settings = {}, onNavigate }) {
  const { t } = useLanguage();
  const [students] = useSharedRecords("students","erp_pro_students");
  const [results, saveResults, connection, reload] = useSharedRecords("results","erp_pro_results");
  const [form, setForm] = useState({ studentId: "", subject: "", maxMarks: "100", obtainedMarks: "" });
  const [exam, setExam] = useState("Unit Test"), [component, setComponent] = useState("Theory"), [year, setYear] = useState(settings.academicYear || "2026-27");
  const [query, setQuery] = useState(""), [upload, setUpload] = useState(null), [review, setReview] = useState(null), [replace, setReplace] = useState(false), [preview, setPreview] = useState("");
  const frame = useRef(null);
  const actor=useContext(CommunicationSession),[editing,setEditing]=useState(null),[correction,setCorrection]=useState({}),[reason,setReason]=useState('');
  const revise=async(archive=false)=>{
    if(!reason.trim())return notify('A marks correction/archive reason is required.');
    const latest=(connection.shared?results:readStored('erp_pro_results',[])).find(row=>row.id===editing.id);
    if(JSON.stringify(latest)!==JSON.stringify(editing))return notify('Marks changed. Reopen the edit form.');
    const input={...editing,...correction};const error=validateMarks(input);if(error)return notify(error);const row=calculatedResult(input);
    if(archive&&!window.confirm('Archive these marks? Original values and revision history will be retained.'))return;
    const {revisions:oldRevisions,...before}=editing;const at=new Date().toISOString();
    const next={...row,archivedAt:archive?at:null,updatedAt:at,revisions:[...(oldRevisions||[]),{before,reason:reason.trim(),actor:actor?.uid,at,action:archive?'Archive':'Correction'}]};
    if(await saveResults(results.map(r=>r.id===editing.id?next:r))){setEditing(null);setPreview('');notify('Marks saved with revision history.');}
  };
  const selection = students.find(s => s.id === form.studentId);
  const changeExam = (setter, value) => { setter(value); setReview(null); setReplace(false); setPreview(""); };
  const save = async () => {
    const row = { ...form, studentName: selection?.name, grNo: selection?.grNo, className: selection?.className, division: selection?.division, exam, component, academicYear: year };
    const error = validateMarks(row); if (error) return notify(error);
    if (matchingResults(row, results).length) return notify("This subject/component already exists. Use the reviewed Excel update workflow.");
    if (await saveResults([...results, { id: crypto.randomUUID(), ...calculatedResult(row), createdAt: new Date().toISOString() }])) { setForm({ ...form, subject: "", obtainedMarks: "" }); setPreview(""); notify("Result saved."); }
  };
  const load = async event => { const file = event.target.files?.[0]; event.target.value = ""; if (!file) return; setReview(null); setReplace(false); setUpload(null); try { const parsed = await parseStudentFile(file); if (marksColumns.some(h => !parsed.headers.includes(h))) throw new Error("Use the marks template headers."); setUpload(parsed); } catch (error) { notify(error.message); } };
  const validate = () => { const source = connection.shared?JSON.stringify(results):schoolStorage.getItem("erp_pro_results"); try { const existing = source ? JSON.parse(source) : []; if (!Array.isArray(existing)) throw new Error("Invalid result storage."); setReview({ source, existing, rows: reviewMarks(upload.rows, students, existing, exam, component, year) }); } catch (error) { notify(error.message); } };
  const confirm = async () => {
    if (!review || review.rows.some(r => r.errors.length) || (review.rows.some(r => r.existing) && !replace)) return;
    try {
      let next = [...review.existing];
      for (const item of review.rows) { const saved = { ...item.existing, ...calculatedResult(item.row), id: item.existing?.id || crypto.randomUUID(), updatedAt: new Date().toISOString(), archivedAt:null }; if(item.existing){const {revisions:prior,...before}=item.existing;saved.revisions=[...(prior||[]),{before,reason:"Reviewed Excel import",actor:actor?.uid,at:saved.updatedAt,action:"Correction"}];} next = item.existing ? next.map(r => r.id === saved.id ? saved : r) : [...next, saved]; }
      if(connection.shared){if(JSON.stringify(results)!==review.source)throw Error("Marks changed after review. Validate again.");if(!await saveResults(next))return;}else commitStoredBatch({ erp_pro_results: next }, { erp_pro_results: review.source }); reload(); setUpload(null); setReview(null); setPreview(""); notify("Marks imported and results recalculated.");
    } catch (error) { notify(error.message); }
  };
  const visible = results.filter(r => !r.archivedAt && (!form.studentId || r.studentId === form.studentId || (!r.studentId && selection?.grNo === r.grNo)) && (!query || Object.values(r).join(" ").toLowerCase().includes(query.toLowerCase())));
  const marksheet = () => {
    if (!selection) return notify("Choose a student first.");
    const rows = visible.filter(r => r.exam === exam && (!r.academicYear || r.academicYear === year));
    if (!rows.length) return notify("No marks for this student, exam and year.");
    const summary = aggregateResults(rows), template = readStored("erp_pro_document_templates", []).find(t => t.type === "Marksheet") || defaultFormat("Marksheet");
    const subject_marks = `<table><thead><tr><th>Subject</th><th>Component</th><th>Maximum</th><th>Obtained</th></tr></thead><tbody>${rows.map(r => `<tr><td>${escapeHtml(r.subject)}</td><td>${escapeHtml(r.component || "Theory")}</td><td>${Number(r.maxMarks)}</td><td>${Number(r.obtainedMarks)}</td></tr>`).join("")}</tbody></table>`;
    setPreview(documentHtml(renderFormat(template, templateContext(selection, settings, { subject_marks, issue_date: new Date().toISOString().slice(0, 10), certificate_number: `${exam} / ${year}`, total: `${summary.total}/${summary.max}`, percentage: `${summary.percentage}%`, grade: summary.grade, result: summary.pass ? "Pass" : "Fail", remarks: "Pass requires at least 35% in each combined subject. Incomplete subject coverage must be reviewed by the school." })), template.css));
  };
  return <div className="core-page"><PageHeading eyebrow="ACADEMIC PROGRESS" title="Exams & results" description="Student-linked marks, reviewed Excel import and printable progress. No name-only matching." />
    <div className="import-actions"><button className="school-button secondary" onClick={() => onNavigate("Results", { view: "register" })}>इ. ९ वी मूल्यमापन गुणनोंद वही</button></div>
    <StudentLookup students={students} onSelect={s => { setForm({ ...form, studentId: s.id }); setPreview(""); }} /><section className="school-panel workflow-panel"><div className="form-grid"><label>{t("Student")}<select aria-label="Student" value={form.studentId} onChange={e => { setForm({ ...form, studentId: e.target.value }); setPreview(""); }}><option value="">Choose student / all results</option>{students.map(s => <option key={s.id} value={s.id}>{s.name} · GR {s.grNo}</option>)}</select></label><label>{t("Exam")}<select aria-label="Exam" value={exam} onChange={e => changeExam(setExam, e.target.value)}>{["Unit Test", "Semester", "Annual Exam"].map(v => <option key={v}>{v}</option>)}</select></label><label>{t("Component")}<select aria-label="Component" value={component} onChange={e => changeExam(setComponent, e.target.value)}>{["Theory", "Practical", "Internal"].map(v => <option key={v}>{v}</option>)}</select></label><label>{t("Academic Year")}<input value={year} onChange={e => changeExam(setYear, e.target.value)} /></label>{[["Subject", "subject"], ["Maximum Marks", "maxMarks"], ["Obtained Marks", "obtainedMarks"]].map(([label, field]) => <label key={field}>{t(label)}<input type={field === "subject" ? "text" : "number"} value={form[field]} onChange={e => setForm({ ...form, [field]: e.target.value })} /></label>)}</div><p role="status">{connection.status}</p><button className="school-button" disabled={connection.busy} onClick={save}>{t("Save marks")}</button><button onClick={marksheet}>{t("Preview marksheet")}</button><button disabled={!selection} onClick={async()=>{if(!results.some(r=>!r.archivedAt&&r.studentId===selection.id&&r.exam===exam))return notify("Save marks for this student/exam first.");if(!window.confirm("Publish this result locally after checking the marks?"))return;const id=crypto.randomUUID(),publication={id,studentId:selection.id,exam,year,at:new Date().toISOString()};if(connection.shared){if(!await saveResults(results.map(r=>r.studentId===selection.id&&r.exam===exam&&r.academicYear===year?{...r,publishedAt:publication.at}:r)))return;}else if(!writeStored("erp_pro_result_publications",[...readStored("erp_pro_result_publications",[]),publication]))return;try{if(!connection.shared)queueMessages([{type:"Result",studentId:selection.id,key:`result:${id}`,details:{Exam:exam}}])}catch(e){notify(e.message)}onNavigate("Communications",{initialStudentIds:[selection.id],initialMessage:renderMessage("Result",selection,{Exam:exam},readStored("erp_pro_message_settings",defaultWorkflow))})}}>Publish result & prepare notification</button></section>
    <section className="school-panel workflow-panel"><h3>Marks Excel Import</h3><div className="import-actions"><button onClick={() => exportRows([], "marks-import-template.xlsx", marksColumns)}>{t("Download Marks Template")}</button><label>{t("Upload marks")}<input aria-label="Upload marks" type="file" accept=".xlsx,.xls,.csv" onChange={load} /></label></div>{upload && <><p>{upload.rows.length} rows uploaded. Exam: {exam} · {component} · {year}</p><button onClick={validate}>{t("Validate marks")}</button><div className="table-scroll"><table><thead><tr>{marksColumns.map(h => <th key={h}>{h}</th>)}<th>Validation / previous marks</th></tr></thead><tbody>{upload.rows.slice(0, 100).map((row, i) => <tr key={i}>{marksColumns.map(h => <td key={h}>{row[h]}</td>)}<td>{review?.rows[i].errors.join("; ") || (review ? "Valid" : "Not validated")}{review?.rows[i].existing && ` · Previous ${review.rows[i].existing.obtainedMarks}/${review.rows[i].existing.maxMarks} → ${row["Obtained Marks"]}/${row["Maximum Marks"]}`}</td></tr>)}</tbody></table></div>{upload.rows.length > 100 && <p>First 100 shown. Download validation report to review every row before confirming.</p>}<button disabled={!review} onClick={() => exportRows(review.rows.map(r => ({ ...upload.rows[r.index], Errors: r.errors.join("; "), "Previous marks": r.existing ? `${r.existing.obtainedMarks}/${r.existing.maxMarks}` : "New" })), "marks-validation.xlsx")}>Download marks validation</button><label className="review-ack"><input type="checkbox" checked={replace} onChange={e => setReplace(e.target.checked)} />I reviewed all uploaded marks and any replacements.</label><button disabled={!review || !replace || review.rows.some(r => r.errors.length)} onClick={confirm}>{t("Confirm Marks Import")}</button></>}</section>
    <div className="domain-toolbar"><label>Search results<input value={query} onChange={e => setQuery(e.target.value)} /></label><button onClick={() => exportRows(visible, "results.xlsx")}>Export Results Excel</button><button onClick={() => exportRows(visible, "results.csv")}>Export Results CSV</button></div>
    {visible.length ? <div className="table-scroll"><table><thead><tr><th>Student / GR</th><th>{t("Exam")}</th><th>{t("Subject")}</th><th>Marks</th><th>Grade</th><th>Result</th><th>Actions</th></tr></thead><tbody>{visible.map(r => <tr key={r.id}><td>{r.studentName} · {r.grNo}</td><td>{r.exam} · {r.component || "Theory"}</td><td>{r.subject}</td><td>{r.obtainedMarks}/{r.maxMarks} ({r.percentage}%)</td><td>{r.grade}</td><td>{r.pass ? "Pass" : "Fail"}</td><td><button onClick={()=>{setEditing(r);setCorrection({maxMarks:String(r.maxMarks),obtainedMarks:String(r.obtainedMarks)});setReason("")}}>Edit / Archive marks</button>{r.revisions?.length>0&&<details><summary>Marks history</summary>{r.revisions.map((v,i)=><p key={i}>{v.at} ? {v.reason} ? Previous: {v.before.obtainedMarks}/{v.before.maxMarks}</p>)}</details>}</td></tr>)}</tbody></table></div> : <EmptyState icon="chart" title="A clear picture of progress" description="Add subject marks or import the class marks sheet to begin." />}
    {editing&&<section className="school-panel workflow-panel" role="dialog" aria-label="Correct marks"><h3>{editing.studentName} ? {editing.subject}</h3><label>Corrected maximum marks<input type="number" value={correction.maxMarks} onChange={e=>setCorrection({...correction,maxMarks:e.target.value})}/></label><label>Corrected obtained marks<input type="number" value={correction.obtainedMarks} onChange={e=>setCorrection({...correction,obtainedMarks:e.target.value})}/></label><label>Marks correction reason<input value={reason} onChange={e=>setReason(e.target.value)}/></label><button onClick={()=>revise(false)}>Save marks correction</button><button onClick={()=>revise(true)}>Archive marks</button><button onClick={()=>setEditing(null)}>Cancel marks correction</button></section>}
    {preview && <><button onClick={() => frame.current?.contentWindow?.print()}>Print marksheet / Save as PDF</button><iframe ref={frame} title="Marksheet preview" sandbox="allow-same-origin allow-modals" srcDoc={preview} className="format-preview" /></>}
  </div>;
}
