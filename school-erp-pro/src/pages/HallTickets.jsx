import {classText} from '../services/standards';
import { useMemo, useRef, useState } from "react";
import { readStored, writeStored } from "../storage";
import { PageHeading, EmptyState } from "../design/SchoolUI";
import { useLanguage } from "../design/language";
import { notify } from "../components/Feedback";
import { resolveSchoolSettings } from "../services/schoolIdentity";
import { fallbackClassTeacher, fallbackHeadmaster } from "../services/staffFallback";
import { currentAcademicYear, normalizeYear } from "../services/academicYears";
import { documentHtml, downloadDocument, sanitizeFormatHtml } from "../services/templates";
import {
  renderHallTicketSheet, hallTicketCss, selectHallTicketStudents,
  assignSeatNumbers, hallTicketWarnings, normalizeSubjects,
} from "../services/hallTicket";
import ExamReminders from "../components/ExamReminders";
import ExamNameSelect from "../components/ExamNameSelect";
import { useSharedRecords } from "../backend/useSharedRecords";
import { renderHallTicket } from "../services/hallTicket";
import { htmlToPdf } from "../services/htmlPdf";
import { sharePdf, downloadFile } from "../services/pdf";
import { sendAutomatically, summary as autoSummary } from "../services/autoMessages";
import { renderExamLists, examListsCss } from "../services/examLists";

// Exam hall tickets: enter the exam name + subject schedule once, pick
// class/division, and tickets are generated automatically from the
// current student list (new admissions included, left/archived excluded)
// with auto seat numbers. The exam setup is saved (erp_pro_exam_halltickets)
// so it can be edited and reused for the next exam / class.
const SETUP_KEY = "erp_pro_exam_halltickets";
const blankSubject = () => ({ subject: "", date: "", startTime: "", endTime: "" });
const defaultSetup = () => ({
  examName: "",
  academicYear: currentAcademicYear(),
  classKey: "",
  seatPrefix: "",
  seatMode: "sequential",
  seatStart: 1,
  layout: "two",
  instructions: "",
  subjects: ["मराठी", "हिंदी", "इंग्रजी", "गणित", "विज्ञान व तंत्रज्ञान", "समाजशास्त्र"]
    .map(subject => ({ ...blankSubject(), subject })),
});

export default function HallTickets({ settings = {} }) {
  const { t } = useLanguage();
  const students = readStored("erp_pro_students", []);
  const [staff] = useSharedRecords('teachers', "erp_pro_teachers");
  const [sending, setSending] = useState(false);
  const frame = useRef(null);
  const [setup, setSetup] = useState(() => {
    const saved = readStored(SETUP_KEY, defaultSetup());
    return {
      ...defaultSetup(), ...saved,
      subjects: Array.isArray(saved.subjects) && saved.subjects.length
        ? saved.subjects.map(row => ({ ...blankSubject(), ...row }))
        : defaultSetup().subjects,
    };
  });
  const patch = changes => setSetup(old => ({ ...old, ...changes }));
  const validYear = normalizeYear(setup.academicYear);

  const eligible = useMemo(() => selectHallTicketStudents(students), [students]);
  const classOptions = useMemo(() => {
    const seen = new Map();
    for (const s of eligible) {
      const key = `${s.className || ""}|${s.division || ""}`;
      if (s.className && !seen.has(key)) seen.set(key, s);
    }
    return [...seen.entries()].sort((a, b) =>
      (Number(a[1].className) - Number(b[1].className)) ||
      String(a[1].division || "").localeCompare(String(b[1].division || "")));
  }, [eligible]);
  const activeClassKey = classOptions.some(([key]) => key === setup.classKey)
    ? setup.classKey : (classOptions[0]?.[0] || "");
  const [className = "", division = ""] = activeClassKey.split("|");

  const members = useMemo(
    () => selectHallTicketStudents(students, { className, division }),
    [students, className, division],
  );
  const exam = useMemo(() => ({
    examName: setup.examName.trim(),
    academicYear: validYear || setup.academicYear,
    subjects: setup.subjects,
    instructions: setup.instructions,
    seatPrefix: setup.seatPrefix,
    seatMode: setup.seatMode,
    seatStart: Number(setup.seatStart) || 1,
  }), [setup, validYear]);
  const seated = useMemo(() => assignSeatNumbers(members, exam), [members, exam]);
  const warnings = useMemo(() => hallTicketWarnings(members, setup.layout), [members, setup.layout]);
  const scheduled = useMemo(() => normalizeSubjects(setup.subjects), [setup.subjects]);

  const [output, setOutput] = useState("tickets");
  const preview = useMemo(() => {
    if (!members.length || !validYear) return "";
    const base = resolveSchoolSettings(settings);
    const ct = staff.find(r => String(r.classTeacher||'').replace(/\s/g,'') === `${className}/${division||'A'}` || String(r.classTeacher||'').trim() === String(className));
    const head = staff.find(r => /head|principal|मुख्याध्यापक|प्राचार्य/i.test(r.designation||''));
    const schoolSettings = { ...base, classTeacherSignature: ct?.signature || base.classTeacherSignature || '', classTeacherName: ct?.name || base.classTeacherName || fallbackClassTeacher(base, className), headmasterSignature: head?.signature || base.headmasterSignature || '', headmasterName: head?.name || base.headmasterName || fallbackHeadmaster(base) };
    if (output !== "tickets") {
      const listExam = { name: exam.examName, academicYear: exam.academicYear, className, division, subjects: scheduled };
      return documentHtml(sanitizeFormatHtml(renderExamLists(seated, listExam, schoolSettings, output)), examListsCss);
    }
    return documentHtml(
      sanitizeFormatHtml(renderHallTicketSheet(members, exam, schoolSettings, { layout: setup.layout })),
      hallTicketCss,
    );
  }, [members, seated, exam, settings, setup.layout, validYear, output, className, division, scheduled, staff]);

  const warningLabel = s => `${s.student_name_mr || s.name} · ${t("Class", "इयत्ता")} ${s.className}${s.division ? `/${s.division}` : ""}${s.rollNo ? ` · Roll ${s.rollNo}` : ""}`;

  const setSubject = (index, field, value) => patch({
    subjects: setup.subjects.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
  });
  const saveSetup = () => {
    if (writeStored(SETUP_KEY, { ...setup, classKey: activeClassKey })) {
      notify(t("Exam setup saved. It will reopen exactly like this next time.",
               "परीक्षा माहिती जतन झाली. पुढच्या वेळी अशीच उघडेल."));
    }
  };
  const print = () => {
    if (!preview) return notify(t("Choose a class and a valid academic year first.", "आधी वर्ग व बरोबर शैक्षणिक वर्ष निवडा."));
    frame.current?.contentWindow?.print();
  };


  const ticketSettings = () => {
    const base = resolveSchoolSettings(settings);
    const ct = staff.find(r => String(r.classTeacher||'').replace(/\s/g,'') === `${className}/${division||'A'}` || String(r.classTeacher||'').trim() === String(className));
    const head = staff.find(r => /head|principal|मुख्याध्यापक|प्राचार्य/i.test(r.designation||''));
    return { ...base, classTeacherSignature: ct?.signature || base.classTeacherSignature || '', classTeacherName: ct?.name || base.classTeacherName || fallbackClassTeacher(base, className), headmasterSignature: head?.signature || base.headmasterSignature || '', headmasterName: head?.name || base.headmasterName || fallbackHeadmaster(base) };
  };
  const oneTicketPdf = async s => htmlToPdf(documentHtml(sanitizeFormatHtml(renderHallTicket(s, exam, ticketSettings(), { seatNo: s.seatNo, layout: "one" })), hallTicketCss));
  const schoolName = () => ticketSettings().schoolName || "शाळा";
  const shareOne = async s => {
    try {
      const text = `${schoolName()} — आदरणीय पालक, ${s.student_name_mr || s.name} (${classText(className)}${division ? "/" + division : ""}) यांचे ${exam.examName || "परीक्षा"} हॉल तिकीट सोबत पाठवले आहे. आसन क्रमांक: ${s.seatNo}`;
      const how = await sharePdf(await oneTicketPdf(s), `hall-ticket-${s.seatNo}.pdf`, { mobile: s.whatsapp || s.mobile || "", text });
      if (how === "download") window.open(`https://wa.me/${String(s.whatsapp || s.mobile || "").replace(/\D/g, "")}?text=${encodeURIComponent(text + " PDF डाउनलोड झाली आहे, ती जोडून पाठवा.")}`, "_blank");
    } catch (e) { notify(e.message); }
  };
  const downloadAll = async () => {
    try { downloadFile(await htmlToPdf(preview), `hall-tickets-${className}${division}-${validYear}.pdf`); }
    catch (e) { notify(e.message); }
  };
  const bulkWhatsApp = async () => {
    if (!seated.length || sending) return;
    setSending(true);
    try {
      const items = seated.map(s => ({
        studentId: s.id, exam: exam.examName || "परीक्षा", year: exam.academicYear,
        filename: `hall-ticket-${s.seatNo}.pdf`,
        text: `${exam.examName || "परीक्षा"} हॉल तिकीट — आसन क्रमांक ${s.seatNo}. PDF सोबत जोडली आहे.`,
        prepare: async () => { const bytes = new Uint8Array(await (await oneTicketPdf(s)).arrayBuffer()); let bin = ""; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192)); return { pdf: btoa(bin) }; },
      }));
      const results = await sendAutomatically({ kind: "HallTicket", date: new Date().toISOString().slice(0, 10), items, schoolName: schoolName(), onProgress: (done, total) => notify(`हॉल तिकीटे WhatsApp: ${done}/${total}`) });
      notify(autoSummary(results) || "हॉल तिकीटे रांगेत ठेवली.");
    } catch (e) { notify(e.message); } finally { setSending(false); }
  };
  return <div className="core-page">
    <PageHeading
      eyebrow="EXAMINATIONS"
      title={t("Hall tickets", "हॉल तिकीट")}
      description={t(
        "Enter the exam and subject schedule once, choose the class, and hall tickets with auto seat numbers are generated from the current student list — new admissions are included, students who left are not.",
        "परीक्षा व विषय वेळापत्रक एकदा भरा, वर्ग निवडा — सध्याच्या विद्यार्थी यादीतून आसन क्रमांकासह हॉल तिकीटे आपोआप तयार होतील. नवीन प्रवेश येतील, शाळा सोडलेले येणार नाहीत.",
      )}
    />
    <section className="school-panel workflow-panel">
      <div className="form-grid">
        <ExamNameSelect value={setup.examName} onChange={v => patch({ examName: v })} />
        <label>{t("Academic year", "शैक्षणिक वर्ष")}
          <input aria-label="Hall ticket academic year" value={setup.academicYear} placeholder="2026-27"
            onChange={e => patch({ academicYear: e.target.value })} />
        </label>
        <label>{t("Class / division", "इयत्ता / तुकडी")}
          <select aria-label="Hall ticket class" value={activeClassKey} onChange={e => patch({ classKey: e.target.value })}>
            {classOptions.map(([key, s]) => <option key={key} value={key}>
              {classText(s.className)}{s.division ? ` / ${s.division}` : ""} ({eligible.filter(x => `${x.className || ""}|${x.division || ""}` === key).length})
            </option>)}
          </select>
        </label>
        <label>{t("Layout", "मांडणी")}
          <select aria-label="Hall ticket layout" value={setup.layout} onChange={e => patch({ layout: e.target.value })}>
            <option value="two">{t("2 per A4 page (cut in half)", "एका A4 पानावर २ (मधून कापा)")}</option>
            <option value="one">{t("1 per A4 page", "एका A4 पानावर १")}</option>
          </select>
        </label>
        <label>{t("Seat number type", "आसन क्रमांक प्रकार")}
          <select aria-label="Seat number type" value={setup.seatMode} onChange={e => patch({ seatMode: e.target.value })}>
            <option value="sequential">{t("Sequential (001, 002, …)", "क्रमाने (001, 002, …)")}</option>
            <option value="class-roll">{t("Class + roll (e.g. 9A-07)", "इयत्ता + हजेरी क्रमांक (उदा. 9A-07)")}</option>
          </select>
        </label>
        <label>{t("Seat prefix (optional)", "आसन क्रमांकापुढील अक्षरे (ऐच्छिक)")}
          <input aria-label="Seat prefix" value={setup.seatPrefix} placeholder={t("e.g. 9A- or HT-", "उदा. 9A- किंवा HT-")}
            onChange={e => patch({ seatPrefix: e.target.value })} />
        </label>
        {setup.seatMode === "sequential" && <label>{t("Seat numbers start from", "आसन क्रमांक सुरुवात")}
          <input aria-label="Seat start" type="number" min="1" value={setup.seatStart}
            onChange={e => patch({ seatStart: e.target.value })} />
        </label>}
      </div>
      {!validYear && <p role="alert">{t("Enter a valid academic year, for example 2026-27.", "बरोबर शैक्षणिक वर्ष लिहा, उदा. 2026-27.")}</p>}

      <h3>{t("Subject schedule", "विषय वेळापत्रक")}</h3>
      {setup.subjects.map((row, index) => <div className="form-grid" key={index}>
        <label>{t("Subject", "विषय")}
          <input aria-label={`Subject ${index + 1}`} value={row.subject}
            onChange={e => setSubject(index, "subject", e.target.value)} />
        </label>
        <label>{t("Date", "दिनांक")}
          <input aria-label={`Subject ${index + 1} date`} type="date" value={row.date}
            onChange={e => setSubject(index, "date", e.target.value)} />
        </label>
        <label>{t("Start time", "सुरू होण्याची वेळ")}
          <input aria-label={`Subject ${index + 1} start time`} type="time" value={row.startTime}
            onChange={e => setSubject(index, "startTime", e.target.value)} />
        </label>
        <label>{t("End time", "संपण्याची वेळ")}
          <input aria-label={`Subject ${index + 1} end time`} type="time" value={row.endTime}
            onChange={e => setSubject(index, "endTime", e.target.value)} />
        </label>
        <button type="button" className="school-button secondary" disabled={setup.subjects.length <= 1}
          onClick={() => patch({ subjects: setup.subjects.filter((_, i) => i !== index) })}>
          {t("Remove", "काढा")}
        </button>
      </div>)}
      <div className="import-actions">
        <button type="button" className="school-button secondary"
          onClick={() => patch({ subjects: [...setup.subjects, blankSubject()] })}>
          {t("Add subject", "विषय जोडा")}
        </button>
      </div>

      <label>{t("Instructions (one per line; blank = standard instructions)", "सूचना (प्रत्येक ओळीत एक; रिकामे = नेहमीच्या सूचना)")}
        <textarea aria-label="Hall ticket instructions" rows={3} value={setup.instructions}
          onChange={e => patch({ instructions: e.target.value })} />
      </label>

      <p>
        <b>{warnings.total}</b> {t("hall tickets", "हॉल तिकीटे")} · <b>{warnings.pages}</b> {t("A4 pages", "A4 पाने")}
        {" "}({warnings.perPage} {t("per page", "प्रति पान")})
        {seated.length > 0 && <> · {t("Seat numbers", "आसन क्रमांक")}: <b>{seated[0].seatNo} – {seated[seated.length - 1].seatNo}</b></>}
        {" "}· {t("Subjects in schedule", "वेळापत्रकातील विषय")}: <b>{scheduled.length}</b>
      </p>
      {!setup.examName.trim() && <p role="alert">⚠ {t("Exam name is blank — it will not print on the ticket.", "परीक्षेचे नाव रिकामे आहे — हॉल तिकिटावर छापले जाणार नाही.")}</p>}
      {scheduled.length === 0 && <p role="alert">⚠ {t("No subjects in the schedule yet.", "वेळापत्रकात अजून विषय नाहीत.")}</p>}
      {scheduled.some(row => !row.date) && <p role="alert">⚠ {t("Some subjects have no date.", "काही विषयांचा दिनांक भरलेला नाही.")}</p>}
      {warnings.missingPhotoCount > 0 && <>
        <p role="alert">
          ⚠ {warnings.missingPhotoCount} {t("students have no photo", "विद्यार्थ्यांचा फोटो नाही")}.{" "}
          {t("Tickets will still print with a blank PHOTO box — fix the records first if possible.",
             "तरीही हॉल तिकीटे छापली जातील (फोटोची रिकामी चौकट) — शक्य असल्यास आधी नोंदी दुरुस्त करा.")}
        </p>
        <details>
          <summary>{t("Missing photo", "फोटो नाही")} ({warnings.missingPhotoCount})</summary>
          {warnings.missingPhoto.map(s => <p key={s.id}>{warningLabel(s)}</p>)}
        </details>
      </>}
      {warnings.missingRollCount > 0 && <p role="alert">
        ⚠ {warnings.missingRollCount} {t("students have no roll number.", "विद्यार्थ्यांचा हजेरी क्रमांक नाही.")}
      </p>}

      <p className="share-note">
        <b>{t("Printing:", "छपाई:")}</b>{" "}
        {t("Choose Actual size / 100%, not Fit to page.",`छपाईच्या खिडकीत "Actual size / 100%" निवडा, "Fit to page" नको.`)}
        {setup.layout === "two" && <> {t("Cut each A4 page on the dashed line.", "प्रत्येक A4 पान ठिपक्यांच्या रेषेवर कापा.")}</>}
      </p>

      <div className="import-actions" role="group" aria-label="Output type">
        {[["tickets", t("Hall tickets", "हॉल तिकीटे")], ["attendance", t("Presenty lists (subject-wise)", "उपस्थिती याद्या (विषयनिहाय)")], ["marks", t("Marks lists (subject-wise)", "गुण याद्या (विषयनिहाय)")]].map(([key, label]) =>
          <button key={key} type="button" className={`school-button${output === key ? "" : " secondary"}`} onClick={() => setOutput(key)}>{label}</button>)}
      </div>
      <div className="import-actions">
        <button className="school-button" disabled={!preview} onClick={print}>
          {t("Print / Save as PDF", "छापा / PDF जतन करा")} ({warnings.total})
        </button>
        <button className="school-button secondary" onClick={saveSetup}>
          {t("Save exam setup", "परीक्षा माहिती जतन करा")}
        </button>
        <button className="school-button secondary" disabled={!preview}
          onClick={() => downloadDocument(preview, `hall-tickets-${className}${division}-${validYear}.html`)}>
          {t("Download HTML", "HTML डाउनलोड करा")}
        </button>
        <button className="school-button secondary" disabled={!preview} onClick={downloadAll}>
          {t("Download all PDFs", "सर्व हॉल तिकीटे PDF डाउनलोड करा")}
        </button>
        <button className="school-button" disabled={!seated.length || sending} onClick={bulkWhatsApp}>
          {sending ? "पाठवत आहे…" : t("Send all to parents on WhatsApp", "सर्व पालकांना WhatsApp वर पाठवा")}
        </button>
      </div>
    </section>

    {seated.length > 0 && <section className="school-panel workflow-panel">
      <h3>{t("Per student WhatsApp", "विद्यार्थीनिहाय WhatsApp")}</h3>
      {seated.map(s => <p key={s.id}>{s.rollNo} — {s.student_name_mr || s.name} · {t("Seat", "आसन")} {s.seatNo}{" "}
        <button className="school-button secondary" onClick={() => shareOne(s)}>PDF WhatsApp वर पाठवा</button></p>)}
    </section>}
    <ExamReminders
      exam={{ name: setup.examName, className, division, subjects: scheduled }}
      students={students}
      settings={resolveSchoolSettings(settings)}
    />

    {preview
      ? <><div className="doc-print-bar"><span>{t("Hall ticket","हॉल तिकीट")}</span><button onClick={print}>{t("Print","प्रिंट करा")} ({warnings.total})</button></div><iframe ref={frame} title="Hall ticket preview" className="format-preview" sandbox="allow-same-origin allow-modals" srcDoc={preview} /></>
      : <EmptyState icon="badge" title={t("No hall tickets to show", "दाखवण्यासाठी हॉल तिकीटे नाहीत")}
          description={t("Choose a class with students and check the academic year.",
                         "विद्यार्थी असलेला वर्ग निवडा व शैक्षणिक वर्ष तपासा.")} />}
  </div>;
}
