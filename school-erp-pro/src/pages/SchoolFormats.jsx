import ShareToParent from "../components/ShareToParent";
import { fixMarathiSurname } from '../services/bilingualStudent';
import { htmlToPdf } from "../services/htmlPdf";
import { sharePdf } from "../services/pdf";
import { uiText } from "../design/marathiUi";
import {schoolStorage} from '../backend/demoClient';
import {academicSnapshot} from '../services/studentLifecycle';
import { useLanguage } from "../design/language";
import StudentLookup from "../components/StudentLookup";
import { useEffect, useRef, useState } from "react";
import { readStored, localDate, commitStoredBatch } from "../storage";
import {useSharedRecords} from '../backend/useSharedRecords';
import {sharedOperationalEnabled} from '../backend/sharedReadCache';
import {schoolFirebase} from '../backend/firebaseClient';
import {createFirebaseRepository} from '../backend/firebaseRepository';
import { formatTypes, formatFields, groupFormats, placeholders, defaultFormat, templateContext, renderFormat, documentHtml, downloadDocument, sanitizeFormatHtml, safeCss, escapeHtml } from "../services/templates";
import { OFFICIAL_LAYOUT, officialCss, fieldLabels, fieldChoices, studentOnlyFields, leavingValues, leavingProblems, serialProblem, nextSerial, renderLeaving, renderLeavingCopies, renderBonafide } from "../services/officialForms";
import { aggregateResults } from "../services/results";
import { renderMarksheetHtml, marksheetCss } from "../services/marksheetHtml";
import { fallbackClassTeacher, fallbackClerk, fallbackHeadmaster } from "../services/staffFallback";
import { renderGeneralRegister, renderAttendanceCertificate, renderAdmissionForm, renderAdmissionApplication, schoolDocumentsCss, attendanceSummary } from "../services/schoolDocuments";
import { renderIdCard, renderIdCardSheet, idCardCss } from "../services/idCard";
import { normalizeDate } from "../services/studentImport";
import {resolveSchoolSettings} from '../services/schoolIdentity';
import { PageHeading, EmptyState } from "../design/SchoolUI";
import { notify } from "../components/Feedback";

export default function SchoolFormats({ initialType = "Bonafide Certificate", settings = {}, studentId: initialStudent }) {
  const { t } = useLanguage();
  const students = readStored("erp_pro_students", []);
  const [templates, saveTemplates] = useSharedRecords('settings',"erp_pro_document_templates",{kind:'document_template'});
  const [history, , , reloadHistory] = useSharedRecords('certificates',"erp_pro_certificates");
  const [staff] = useSharedRecords('teachers',"erp_pro_teachers");
  const [generating,setGenerating]=useState(false);
  const [type, setType] = useState(initialType), [selected, setSelected] = useState(initialStudent ? [initialStudent] : []);
  const classKeyOf = s => `${s.className || ""}|${s.division || ""}`;
  const classOptions = [...new Map(students.filter(s => s.className).map(s => [classKeyOf(s), s])).values()].sort((a, b) => (Number(a.className) - Number(b.className)) || String(a.division || "").localeCompare(String(b.division || "")));
  const [classKey, setClassKey] = useState(() => { const init = students.find(s => s.id === initialStudent); return init ? classKeyOf(init) : ""; });
  const activeClassKey = classOptions.some(s => classKeyOf(s) === classKey) ? classKey : (classOptions[0] ? classKeyOf(classOptions[0]) : "");
  const classStudents = students.filter(s => classKeyOf(s) === activeClassKey).sort((a, b) => (Number(a.rollNo) || 999) - (Number(b.rollNo) || 999) || String(a.name || "").localeCompare(String(b.name || "")));
  const studentLabel = s => `${s.rollNo ? `${s.rollNo} — ` : ""}${fixMarathiSurname(s.student_name_mr || s.name)} (${s.className}वी${s.division ? `/${s.division}` : ""})`;
  const [extras, setExtras] = useState({ issue_date: localDate(), academic_year: settings.academicYear || "2026-27", exam: "Annual Exam", month: localDate().slice(0, 7), reason: "", last_class: "", progress: "", conduct: "", content: "", remarks: "" });
  const [editor, setEditor] = useState(null), [preview, setPreview] = useState(""), [issued, setIssued] = useState(null);
  const [confirmExit,setConfirmExit]=useState(false);
  const [previewSource, setPreviewSource] = useState(null);
  const frame = useRef(null);
  useEffect(() => { setType(initialType); setPreview(""); setIssued(null); setEditor(null); }, [initialType]);
  const savedTemplate = templates.find(item => item.type === type);
  const forcedType = ["Bonafide Certificate","Leaving Certificate","Marksheet","Annual Result","Progress Card","Student ID Card","General Register Extract","Attendance Certificate","Admission Form","Admission Application"].includes(type);
  const template = forcedType ? { ...defaultFormat(type), approved: true } : (savedTemplate || defaultFormat(type));
  const official = ["Bonafide Certificate","Leaving Certificate"].includes(type), marksheet = ["Marksheet","Annual Result","Progress Card"].includes(type), leaving = official && type === "Leaving Certificate", schoolDoc = ["General Register Extract", "Attendance Certificate", "Admission Form", "Admission Application"].includes(type), idCards = type === "Student ID Card", css = official ? officialCss : marksheet ? marksheetCss : schoolDoc ? schoolDocumentsCss : idCards ? idCardCss : template.css;
  const only = selected.length === 1 ? students.find(s => s.id === selected[0]) : null, known = leaving && only ? leavingValues(only) : {};
  const choose = ids => { setSelected(ids); setConfirmExit(false); setExtras(old => ({ ...old, ...Object.fromEntries([...studentOnlyFields, "serial_number"].map(key => [key, ""])) })); };
  const targets = () => groupFormats.includes(type) ? [{ name: "School group", groupIds: selected }] : students.filter(s => selected.includes(s.id));
  const sourceSnapshot = () => JSON.stringify(["erp_pro_students", "erp_pro_results", "erp_pro_attendance", "erp_pro_document_templates", "schoolSettings"].map(key => readStored(key,null)));
  const build = (student, number = "PREVIEW") => {
    const baseSettings = resolveSchoolSettings(settings);
    const ct = staff.find(r => String(r.classTeacher||'').replace(/\s/g,'') === `${student.className}/${student.division||'A'}` || String(r.classTeacher||'').trim() === String(student.className));
    const clerk = staff.find(r => /clerk|लिप[िी]क/i.test(r.designation||''));
    const head = staff.find(r => /head|principal|मुख्याध्यापक|प्राचार्य/i.test(r.designation||''));
    const schoolSettings = { ...baseSettings,
      classTeacherSignature: ct?.signature || baseSettings.classTeacherSignature || '', classTeacherName: ct?.name || baseSettings.classTeacherName || fallbackClassTeacher(baseSettings, student.className),
      clerkSignature: clerk?.signature || baseSettings.clerkSignature || '', clerkName: clerk?.name || baseSettings.clerkName || fallbackClerk(baseSettings),
      headmasterSignature: head?.signature || baseSettings.headmasterSignature || '', headmasterName: head?.name || baseSettings.headmasterName || fallbackHeadmaster(baseSettings) };
    if (type === "General Register Extract") { const members = selected.length ? classStudents.filter(s => selected.includes(s.id)) : classStudents; return sanitizeFormatHtml(renderGeneralRegister(members, schoolSettings, { className: members[0]?.className, division: members[0]?.division, academicYear: extras.academic_year, issue_date: extras.issue_date })); }
    if (idCards) { const members = selected.length ? students.filter(s => selected.includes(s.id)) : classStudents; return sanitizeFormatHtml(members.length > 1 ? renderIdCardSheet(members, schoolSettings) : renderIdCard(members[0] || student, schoolSettings)); }
    if (type === "Attendance Certificate") { let wd = extras.working_days, pd = extras.present_days; if (!wd || !pd) { const summary = attendanceSummary(readStored("erp_pro_attendance", {}), student.id, extras.academic_year); if (summary.workingDays) { wd = wd || summary.workingDays; pd = pd || summary.presentDays; } } return sanitizeFormatHtml(renderAttendanceCertificate(student, schoolSettings, { ...extras, working_days: wd, present_days: pd })); }
    if (type === "Admission Form") return sanitizeFormatHtml(renderAdmissionForm(student, schoolSettings, extras));
    if (type === "Admission Application") return sanitizeFormatHtml(renderAdmissionApplication(student, schoolSettings, extras));
    if (marksheet) { const rows = readStored("erp_pro_results", []).filter(r => (r.studentId === student.id || (!r.studentId && r.grNo === student.grNo)) && r.exam === extras.exam && (!r.academicYear || r.academicYear === extras.academic_year)); return sanitizeFormatHtml(renderMarksheetHtml(student, schoolSettings, rows, extras)); }
    if (official) return sanitizeFormatHtml(leaving ? (extras.copy_type === 'all3' || !extras.copy_type ? renderLeavingCopies(student, schoolSettings, extras, { number, draft: !template.approved }) : renderLeaving(student, schoolSettings, extras, { number, draft: !template.approved })) : renderBonafide(student, schoolSettings, extras, { number, draft: !template.approved }));
    const values = { ...extras, document_type: type, certificate_number: number, last_class: extras.last_class || student.className, previous_school: extras.previous_school || student.previousSchool, admission_date: extras.admission_date || student.admissionDate, emergency_contact: extras.emergency_contact || student.emergencyContact || student.mobile, medical_note: extras.medical_note || student.healthNotes };
    if (["Trip Student List", "Attendance Register"].includes(type)) {
      const members = students.filter(s => selected.includes(s.id)); if (!members.length) throw new Error("Choose students in Bulk Generate for this register.");
      const attendance = readStored("erp_pro_attendance", {}), days = Object.keys(attendance).filter(date => date.startsWith(extras.month || "")).sort();
      const headings = type === "Attendance Register" ? days : ["Emergency contact", "Medical note"];
      values.roster_table = `<table><tr><th>Student</th><th>GR</th><th>Class</th>${headings.map(h => `<th>${escapeHtml(h)}</th>`).join("")}</tr>${members.map(s => `<tr><td>${escapeHtml(s.name)}</td><td>${escapeHtml(s.grNo)}</td><td>${escapeHtml(`${s.className}/${s.division || ""}`)}</td>${(type === "Attendance Register" ? days.map(day => attendance[day][s.id] || "Unmarked") : [s.emergencyContact || s.mobile, s.healthNotes]).map(v => `<td>${escapeHtml(v)}</td>`).join("")}</tr>`).join("")}</table>`;
    }
    return renderFormat(template, templateContext(student, settings, values));
  };
  const renderSelected = () => {
    if (!selected.length && !groupFormats.includes(type)) return notify("Select a student first.");
    if (!normalizeDate(extras.issue_date)) return notify("Choose a valid issue date.");
    try { setPreview(documentHtml(targets().map(s => `<section class="document">${build(s)}</section>`).join(""), css)); setPreviewSource(sourceSnapshot()); setIssued(null); } catch (error) { notify(error.message); }
  };
  const generate = async () => {
    if(generating)return;
    if (!preview || (!selected.length && !groupFormats.includes(type))) return notify("Preview your selection before generating.");
    if (previewSource !== sourceSnapshot()) return notify("School records changed. Preview again before generating.");
    if (type === "Leaving Certificate" && ["reason", "last_class", "progress", "conduct"].some(k => !extras[k].trim())) return notify("Leaving reason, last class, progress and conduct are required.");
    const exitConfirmed = type === "Leaving Certificate" && template.approved && confirmExit && selected.length === 1;
    if (leaving && template.approved) {
      if (selected.length !== 1) return notify("जारी करण्यासाठी एकावेळी एकच विद्यार्थी निवडा.");
      const problems = leavingProblems(only, extras), serial = serialProblem(history, only.id, extras.serial_number, extras.copy_type);
      if (problems.length || serial) return notify([...problems, serial].filter(Boolean).join(", "));
    }
    setGenerating(true);
    try {
      const source = schoolStorage.getItem("erp_pro_certificates");
      const current = sharedOperationalEnabled ? history : source === null ? [] : JSON.parse(source);
      const batch = targets().map(student => {
        const id = crypto.randomUUID(), certificateNo = `${type === "Leaving Certificate" ? "LC" : "DOC"}-${extras.issue_date.replaceAll("-", "")}-${id.replaceAll("-", "").slice(0, 12).toUpperCase()}`;
        return { id, studentId: student.id || null, studentIds: student.groupIds, name: student.name, grNo: student.grNo, className: student.className, reason: type, certificateNo, issueDate: extras.issue_date, details: extras, templateVersion: template.version, draft: !template.approved, html: build(student, certificateNo), css };
      });
      const entries={erp_pro_certificates:[...current,...batch]},expected={erp_pro_certificates:source};
      if(exitConfirmed){
        if(extras.issue_date>localDate())throw Error('LC issue date cannot be in the future.');
        const master=readStored('erp_pro_students',[]),movements=readStored('erp_pro_student_movements',[]);
        expected.erp_pro_students=schoolStorage.getItem('erp_pro_students');expected.erp_pro_student_movements=schoolStorage.getItem('erp_pro_student_movements');
        entries.erp_pro_students=master.map(s=>{const cert=batch.find(c=>c.studentId===s.id);return cert?{...s,status:'TC/LC Issued',lcNumber:cert.certificateNo,lcIssueDate:cert.issueDate,leavingDate:s.leavingDate||cert.issueDate,leavingReason:s.leavingReason||extras.reason}:s});
        entries.erp_pro_academic_history=[...readStored('erp_pro_academic_history',[]),...master.filter(s=>batch.some(c=>c.studentId===s.id)).map(s=>({id:crypto.randomUUID(),...academicSnapshot(s,readStored('erp_pro_results',[]),readStored('erp_pro_attendance',{}),'LC Issued',extras.issue_date)}))];
        entries.erp_pro_student_movements=[...movements,...batch.map(c=>({id:crypto.randomUUID(),studentId:c.studentId,studentName:c.name,action:'LC Issued',type:'LC Issued',oldValue:{status:master.find(s=>s.id===c.studentId)?.status||'Active'},newValue:{status:'TC/LC Issued',lcNumber:c.certificateNo},actor:'local-review',createdAt:new Date().toISOString(),reason:extras.reason}))];
      }
      if(sharedOperationalEnabled){
        const client=schoolFirebase(),repo=createFirebaseRepository(client);await repo.membership();
        const mutations=batch.map(item=>{const student=students.find(s=>s.id===item.studentId);return {collection:'certificates',id:item.id,classId:student?`${student.className}:${student.division}`:'',expectedVersion:0,mutationId:crypto.randomUUID(),data:JSON.parse(JSON.stringify(item))};});
        if(exitConfirmed){
          for(const cert of batch){const original=students.find(s=>s.id===cert.studentId),{__version,...student}=entries.erp_pro_students.find(s=>s.id===cert.studentId);
            student.movements=[...(original.movements||[]),...entries.erp_pro_student_movements.filter(m=>m.studentId===student.id&&!original.movements?.some(old=>old.id===m.id)).map(m=>({...m,actor:client.auth.currentUser.uid}))];
            student.enrollmentHistory=[...(original.enrollmentHistory||[]),...entries.erp_pro_academic_history.filter(h=>h.studentId===student.id&&!original.enrollmentHistory?.some(old=>old.id===h.id))];
            mutations.push({collection:'students',id:student.id,classId:`${student.className}:${student.division}`,expectedVersion:__version,mutationId:crypto.randomUUID(),data:JSON.parse(JSON.stringify(student))});
          }
        }
        await repo.mutateMany(mutations);
      }else commitStoredBatch(entries,expected);
      reloadHistory(); setIssued(batch); setPreview(documentHtml(batch.map(item => `<section class="document">${item.html}</section>`).join(""), css)); notify(`${batch.length} document records saved${template.approved ? "" : " as drafts"}.`);
    } catch (error) { notify(error.message); }finally{setGenerating(false);}
  };
  const saveTemplate = async () => {
    try { safeCss(editor.css); const { layout, ...custom } = editor, unchanged = layout && editor.html === template.html && editor.css === template.css;
      const saved = { ...custom, ...(unchanged ? { layout } : {}), id:editor.id||crypto.randomUUID(), html: sanitizeFormatHtml(editor.html), version: (template.version || 1) + 1 }; if (await saveTemplates([...templates.filter(t => t.type !== type), saved])) { setEditor(null); setPreview(""); notify("Template saved. Preview it before generating."); } } catch (error) { notify(error.message); }
  };
  const docStudent = item => readStored("erp_pro_students", []).find(s => s.id === item.studentId);
  const docText = item => `${item.name} यांचे "${uiText(item.reason)}" सोबत जोडले आहे. क्रमांक ${item.certificateNo}. - ${readStored("schoolSettings", {}).schoolName || "शाळा"}`;
  const firstCopyPdf = item => { const st = docStudent(item); if (!st || item.reason !== "Leaving Certificate") return null; const savedExtras = item.details || extras; return htmlToPdf(documentHtml(`<section class="document">${sanitizeFormatHtml(renderLeaving(st, { ...resolveSchoolSettings(settings), classTeacherName: fallbackClassTeacher(settings, st.className), clerkName: fallbackClerk(settings), headmasterName: fallbackHeadmaster(settings) }, { ...savedExtras, copy_type: 'first' }, { draft: false }))}</section>`, officialCss)); };
  const sharePreview = async () => { try { await sharePdf(await htmlToPdf(preview), `${type.replace(/[^\w]+/g, "_")}.pdf`); } catch (error) { notify(error.message); } };
  const whatsappPreview = async () => { try { const waHtml = leaving && only ? documentHtml(`<section class="document">${sanitizeFormatHtml(renderLeaving(only, { ...settings, classTeacherName: fallbackClassTeacher(settings, only.className), clerkName: fallbackClerk(settings), headmasterName: fallbackHeadmaster(settings) }, { ...extras, copy_type: 'first' }, { draft: !template.approved }))}</section>`, css) : preview; const how = await sharePdf(await htmlToPdf(waHtml), `${type.replace(/[^\w]+/g, "_")}.pdf`, { text: `${type} — PDF सोबत जोडली आहे.` }); if (how === "download") window.open(`https://wa.me/?text=${encodeURIComponent(type + " PDF डाउनलोड झाली आहे, ती WhatsApp मध्ये जोडून पाठवा.")}`, "_blank"); } catch (error) { notify(error.message); } };
  const invalidate = () => { setPreview(""); setIssued(null); };
  return <div className="core-page"><PageHeading eyebrow="SCHOOL DOCUMENT STUDIO" title="Formats & certificates" description="One Student Master. Reusable school formats. Preview every document before issuing." />
    <StudentLookup students={students} onSelect={s => { setClassKey(classKeyOf(s)); choose([s.id]); invalidate(); }} /><section className="school-panel workflow-panel"><span className="audit-badge">{idCards ? t("School ID card — approved design","शाळेचे ओळखपत्र — मंजूर नमुना") : template.approved ? "School-approved template" : official ? t("School printed format — headmaster review pending","शाळेचा छापील नमुना — मुख्याध्यापकांची तपासणी बाकी") : "NEEDS MY FORMAT — editable draft layout"}</span><div className="form-grid"><label>{t("Format")}<select aria-label="Format" value={type} onChange={e => { setType(e.target.value); setEditor(null); setConfirmExit(false); invalidate(); }}>{formatTypes.map(name => <option key={name}>{name}</option>)}</select></label><label>{t("Class", "वर्ग")}<select aria-label="Document class" value={activeClassKey} onChange={e => { setClassKey(e.target.value); choose([]); invalidate(); }}>{classOptions.map(s => <option key={classKeyOf(s)} value={classKeyOf(s)}>{s.className}वी{s.division ? ` / ${s.division}` : ""} ({students.filter(x => classKeyOf(x) === classKeyOf(s)).length})</option>)}</select></label><label>{t("Student", "विद्यार्थी")}<select aria-label="Document student" value={selected.length === 1 ? selected[0] : ""} onChange={e => { choose(e.target.value ? [e.target.value] : []); invalidate(); }}><option value="">{t("Select student / use bulk selection", "विद्यार्थी निवडा")}</option>{classStudents.map(s => <option key={s.id} value={s.id}>{studentLabel(s)}</option>)}</select></label>{["issue_date", "academic_year", ...(formatFields[type] || [])].filter(key => official || !fieldLabels[key] || !["Leaving Certificate","Bonafide Certificate"].includes(type)).map(key => <label key={key}>{t(key.replaceAll("_", " "), fieldLabels[key])}{fieldChoices[key] ? <select value={extras[key] || ""} onChange={e => { setExtras({ ...extras, [key]: e.target.value }); invalidate(); }}>{key === "copy_type" && !extras[key] && <option value="">तिन्ही प्रती (मूळ + प्रथम + द्वितीय)</option>}{fieldChoices[key].filter(([value]) => key !== "copy_type" || extras[key] || value !== "all3").map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select> : <input disabled={leaving && selected.length > 1 && studentOnlyFields.includes(key)} type={key === "month" ? "month" : key.endsWith("_date") || key === "deadline" ? "date" : "text"} placeholder={known[key] || (key === "serial_number" ? nextSerial(history) : undefined)} value={extras[key] || (key.endsWith("_date") ? known[key] : "") || ""} onChange={e => { setExtras({ ...extras, [key]: e.target.value }); invalidate(); }} />}</label>)}</div>{leaving && <p>फिकट दिसणारी माहिती विद्यार्थी नोंदणीमधून येते; बदल हवा असल्यासच लिहा. अनु.क्र. शाळेच्या दाखला पुस्तकाप्रमाणे स्वतः भरा.</p>}
    <details><summary>Bulk Generate — select students ({selected.length})</summary><div className="check-grid">{classStudents.map(s => <label key={s.id}><input type="checkbox" checked={selected.includes(s.id)} onChange={e => { choose(e.target.checked ? [...selected, s.id] : selected.filter(id => id !== s.id)); invalidate(); }} />{studentLabel(s)}</label>)}</div></details>
    {type==="Leaving Certificate"&&(template.approved?<label><input type="checkbox" checked={confirmExit} disabled={selected.length!==1} onChange={e=>setConfirmExit(e.target.checked)}/>Confirm actual LC issue and remove this student from active rolls (single student only).</label>:<p className="share-note">Draft LC only — generating it does not change enrollment. Approve the format first to issue an LC that removes the student from active rolls.</p>)}<div className="import-actions"><button className="school-button" onClick={renderSelected}>{t("Preview")}</button><button className="school-button secondary" onClick={generate} disabled={!preview || !!issued}>Generate {selected.length > 1 ? `${selected.length} documents` : type === "Bonafide Certificate" ? "Bonafide" : "document"}</button><button className="school-button secondary" disabled={!preview} onClick={() => frame.current?.contentWindow?.print()}>{t("Print / Save as PDF")}</button>{issued?.length === 1 && !issued[0].draft && issued[0].studentId && <ShareToParent className="school-button" student={docStudent(issued[0])} source={`Document: ${issued[0].reason}`} name={`${issued[0].certificateNo}.pdf`} make={() => firstCopyPdf(issued[0]) || htmlToPdf(preview)} text={docText(issued[0])} />}<button className="school-button secondary" disabled={!preview} onClick={sharePreview}>PDF फाइल</button><button className="school-button secondary" disabled={!preview} onClick={() => downloadDocument(preview)}>{t("Download HTML")}</button><button className="school-link" onClick={() => setEditor({ ...template })}>{t("Customize school format")}</button></div>{!template.approved && !idCards && <p className="share-note">हा नमुना अजून मंजूर नाही, म्हणून कागदावर "मसुदा" येतो आणि तो पालकांना पाठवता येत नाही. मुख्याध्यापकांनी तपासल्यावर "शालेय नमुना बदला" मध्ये मंजुरीची खूण करून जतन करा.</p>}<p>PDF uses the browser’s Print → Save as PDF. Scanning the QR opens the public PerfectEdu verify page (www.perfectedu.co.in/verify) with the details as printed; it never contains Aadhaar, mobile or date of birth.</p></section>
    {editor && <section className="school-panel workflow-panel"><h3>Reusable HTML / CSS template</h3>{editor.layout && <p>सध्या शाळेचा छापील नमुना वापरात आहे. तो मंजूर करण्यासाठी फक्त खालील चौकट निवडून जतन करा. HTML किंवा CSS बदलल्यास छापील नमुन्याऐवजी तुमचा मजकूर वापरला जाईल.</p>}<p>{placeholders.map(p => `{{${p}}}`).join(" · ")}</p><label>HTML<textarea aria-label="Template HTML" className="format-editor" value={editor.html} onChange={e => setEditor({ ...editor, html: e.target.value })} /></label><label>CSS<textarea aria-label="Template CSS" className="format-editor" value={editor.css} onChange={e => setEditor({ ...editor, css: e.target.value })} /></label><label><input type="checkbox" checked={editor.approved} onChange={e => setEditor({ ...editor, approved: e.target.checked })} />I have reviewed this against the school’s official supplied format.</label><p>Scripts, remote resources and active HTML are removed. Use the supported placeholders for photos, logos and QR.</p><button onClick={saveTemplate}>{t("Save template")}</button><button onClick={() => setEditor(null)}>{t("Cancel")}</button></section>}
    {preview ? <><div className="doc-print-bar"><span>🖨️ {type}</span><button onClick={() => frame.current?.contentWindow?.print()}>Print / प्रिंट करा</button><button className="secondary" onClick={sharePreview}>PDF डाउनलोड</button><button className="secondary" onClick={whatsappPreview}>PDF WhatsApp वर पाठवा</button></div><iframe ref={frame} title="School document preview" className="format-preview" sandbox="allow-same-origin allow-modals" srcDoc={preview} /></> : <EmptyState icon="file" title="Your next school document starts here" description="Choose a format and student, then preview the auto-filled document." />}
    <section className="school-panel workflow-panel"><h3>Issue history · {history.length}</h3>{history.length ? <div className="table-scroll"><table><thead><tr><th>Number</th><th>{t("Student")}</th><th>{t("Format")}</th><th>{t("Date")}</th><th>Output</th></tr></thead><tbody>{history.slice().reverse().map(item => <tr key={item.id}><td>{item.certificateNo}</td><td>{item.name} · {item.grNo}</td><td>{item.reason}{item.draft ? " (draft)" : ""}</td><td>{item.issueDate}</td><td>{item.html ? <><button onClick={() => { setPreview(documentHtml(sanitizeFormatHtml(item.html), item.css)); setIssued([item]); }}>View saved issue</button>{!item.draft && item.studentId && <ShareToParent student={docStudent(item)} source={`Document: ${item.reason}`} name={`${item.certificateNo}.pdf`} make={() => firstCopyPdf(item) || htmlToPdf(documentHtml(`<section class="document">${sanitizeFormatHtml(item.html)}</section>`, item.css))} text={docText(item)} />}</> : "Legacy record — no saved output"}</td></tr>)}</tbody></table></div> : <p>No documents have been generated yet.</p>}</section>
  </div>;
}
