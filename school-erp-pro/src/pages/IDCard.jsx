import {classText} from '../services/standards';
import { useMemo, useRef, useState } from "react";
import { fixMarathiSurname } from '../services/bilingualStudent';
import { readStored } from "../storage";
import { PageHeading, EmptyState } from "../design/SchoolUI";
import { useLanguage } from "../design/language";
import { notify } from "../components/Feedback";
import { resolveSchoolSettings } from "../services/schoolIdentity";
import { currentAcademicYear, normalizeYear } from "../services/academicYears";
import { documentHtml, downloadDocument, sanitizeFormatHtml } from "../services/templates";
import {
  renderIdCardSheet, idCardCss, selectIdCardStudents, idCardWarnings,
  ID_CARD_WIDTH_MM, ID_CARD_HEIGHT_MM, ID_CARDS_PER_PAGE,
} from "../services/idCard";

// Dedicated ID-card page: actual small card size (50x80mm), printed
// 9 per A4 sheet (3x3) for cutting. Cards are generated automatically
// from the current student list, so new admissions are included and
// next year's promoted class shows without any manual list. The
// academic year printed on the card is editable here before printing.
export default function IDCard({ settings = {}, studentId: initialStudent }) {
  const { t } = useLanguage();
  const students = readStored("erp_pro_students", []);
  const frame = useRef(null);

  const [audience, setAudience] = useState(initialStudent ? "student" : "school");
  const [classKey, setClassKey] = useState("");
  const [studentId, setStudentId] = useState(initialStudent || "");
  // Default to the current academic year; editable for next year's cards.
  const [year, setYear] = useState(() => currentAcademicYear());
  const validYear = normalizeYear(year);

  const eligible = useMemo(() => selectIdCardStudents(students, { audience: "school" }), [students]);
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
  const activeClassKey = classOptions.some(([key]) => key === classKey) ? classKey : (classOptions[0]?.[0] || "");
  const [className = "", division = ""] = activeClassKey.split("|");

  const members = useMemo(
    () => selectIdCardStudents(students, { audience, className, division, studentId }),
    [students, audience, className, division, studentId],
  );
  const warnings = useMemo(() => idCardWarnings(members), [members]);

  const preview = useMemo(() => {
    if (!members.length || !validYear) return "";
    const schoolSettings = { ...resolveSchoolSettings(settings), academicYear: validYear };
    return documentHtml(sanitizeFormatHtml(renderIdCardSheet(members, schoolSettings)), idCardCss);
  }, [members, settings, validYear]);

  const studentLabel = s =>
    `${s.rollNo ? `${s.rollNo} — ` : ""}${fixMarathiSurname(s.student_name_mr || s.name)} (${classText(s.className)}${s.division ? `/${s.division}` : ""})`;
  const warningLabel = s => `${s.name} · ${t("Class", "इयत्ता")} ${s.className}${s.division ? `/${s.division}` : ""}${s.rollNo ? ` · Roll ${s.rollNo}` : ""}`;

  const print = () => {
    if (!preview) return notify(t("Choose students and a valid academic year first.", "आधी विद्यार्थी व बरोबर शैक्षणिक वर्ष निवडा."));
    frame.current?.contentWindow?.print();
  };

  return <div className="core-page">
    <PageHeading
      eyebrow="STUDENT IDENTITY"
      title={t("Student ID cards", "विद्यार्थी ओळखपत्रे")}
      description={t(
        `Actual ID-card size ${ID_CARD_WIDTH_MM}×${ID_CARD_HEIGHT_MM}mm, ${ID_CARDS_PER_PAGE} cards per A4 sheet for cutting. Generated automatically from the current student list — new admissions and next year's promoted class are included.`,
        `खरे ओळखपत्र आकार ${ID_CARD_WIDTH_MM}×${ID_CARD_HEIGHT_MM}mm, एका A4 शीटवर ${ID_CARDS_PER_PAGE} ओळखपत्रे (कापण्यासाठी). सध्याच्या विद्यार्थी यादीतून आपोआप तयार होतात — नवीन प्रवेश व पुढील वर्षीचा वाढलेला वर्ग आपोआप येतो.`,
      )}
    />
    <section className="school-panel workflow-panel">
      <div className="form-grid">
        <label>{t("Generate for", "कोणासाठी तयार करायचे")}
          <select aria-label="ID card audience" value={audience} onChange={e => setAudience(e.target.value)}>
            <option value="school">{t(`Whole school — all students (${eligible.length})`, `संपूर्ण शाळा — सर्व विद्यार्थी (${eligible.length})`)}</option>
            <option value="class">{t("Class-wise", "वर्गनिहाय")}</option>
            <option value="student">{t("Single student", "एक विद्यार्थी")}</option>
          </select>
        </label>
        {audience === "class" && <label>{t("Class", "वर्ग")}
          <select aria-label="ID card class" value={activeClassKey} onChange={e => setClassKey(e.target.value)}>
            {classOptions.map(([key, s]) => <option key={key} value={key}>
              {classText(s.className)}{s.division ? ` / ${s.division}` : ""} ({eligible.filter(x => `${x.className || ""}|${x.division || ""}` === key).length})
            </option>)}
          </select>
        </label>}
        {audience === "student" && <label>{t("Student", "विद्यार्थी")}
          <select aria-label="ID card student" value={studentId} onChange={e => setStudentId(e.target.value)}>
            <option value="">{t("Select student", "विद्यार्थी निवडा")}</option>
            {eligible.map(s => <option key={s.id} value={s.id}>{studentLabel(s)}</option>)}
          </select>
        </label>}
        <label>{t("Academic year on card", "ओळखपत्रावरील शैक्षणिक वर्ष")}
          <input aria-label="ID card academic year" value={year} placeholder="2026-27"
            onChange={e => setYear(e.target.value)} />
        </label>
      </div>
      {!validYear && <p role="alert">{t("Enter a valid academic year, for example 2026-27.", "बरोबर शैक्षणिक वर्ष लिहा, उदा. 2026-27.")}</p>}

      <p>
        <b>{warnings.total}</b> {t("ID cards", "ओळखपत्रे")} · <b>{warnings.pages}</b> {t("A4 sheets", "A4 शीट")}
        {" "}({ID_CARDS_PER_PAGE} {t("per sheet", "प्रति शीट")}) · {t("Academic year", "शैक्षणिक वर्ष")}: <b>{validYear || "—"}</b>
      </p>
      {(warnings.missingPhotoCount > 0 || warnings.missingMobileCount > 0) && <>
        <p role="alert">
          ⚠ {warnings.missingPhotoCount} {t("students have no photo", "विद्यार्थ्यांचा फोटो नाही")} ·{" "}
          {warnings.missingMobileCount} {t("students have no mobile number", "विद्यार्थ्यांचा मोबाईल नंबर नाही")}.{" "}
          {t("Cards will still print with a blank PHOTO box / blank mobile — fix the records first if possible.",
             "तरीही ओळखपत्रे छापली जातील (फोटोची रिकामी चौकट / रिकामा मोबाईल) — शक्य असल्यास आधी नोंदी दुरुस्त करा.")}
        </p>
        {warnings.missingPhotoCount > 0 && <details>
          <summary>{t("Missing photo", "फोटो नाही")} ({warnings.missingPhotoCount})</summary>
          {warnings.missingPhoto.map(s => <p key={s.id}>{warningLabel(s)}</p>)}
        </details>}
        {warnings.missingMobileCount > 0 && <details>
          <summary>{t("Missing mobile number", "मोबाईल नंबर नाही")} ({warnings.missingMobileCount})</summary>
          {warnings.missingMobile.map(s => <p key={s.id}>{warningLabel(s)}</p>)}
        </details>}
      </>}

      <p className="share-note">
        <b>{t("Printing:", "छपाई:")}</b>{" "}
        {t("Choose Actual size / 100%, not Fit to page.",`छपाईच्या खिडकीत "Actual size / 100%" निवडा. "Fit to page" निवडल्यास ओळखपत्राचा आकार बदलतो.`)}{" "}{t(`${ID_CARDS_PER_PAGE} cards of ${ID_CARD_WIDTH_MM}×${ID_CARD_HEIGHT_MM} mm per A4 sheet; cut on the dashed lines.`,`एका A4 पानावर ${ID_CARD_WIDTH_MM}×${ID_CARD_HEIGHT_MM} मि.मी. ची ${ID_CARDS_PER_PAGE} ओळखपत्रे येतात; ठिपक्यांच्या रेषेवर कापा.`)}
      </p>

      <div className="import-actions">
        <button className="school-button" disabled={!preview} onClick={print}>
          {t("Print / Save as PDF", "छापा / PDF जतन करा")} ({warnings.total})
        </button>
        <button className="school-button secondary" disabled={!preview}
          onClick={() => downloadDocument(preview, `id-cards-${validYear}.html`)}>
          {t("Download HTML", "HTML डाउनलोड करा")}
        </button>
      </div>
    </section>

    {preview
      ? <><div className="doc-print-bar"><span>{t("ID card","ओळखपत्र")}</span><button onClick={print}>{t("Print","प्रिंट करा")} ({warnings.total})</button></div><iframe ref={frame} title="ID card preview" className="format-preview" sandbox="allow-same-origin allow-modals" srcDoc={preview} /></>
      : <EmptyState icon="badge" title={t("No ID cards to show", "दाखवण्यासाठी ओळखपत्रे नाहीत")}
          description={t("Choose the whole school, a class, or a student, and check the academic year.",
                         "संपूर्ण शाळा, वर्ग किंवा विद्यार्थी निवडा व शैक्षणिक वर्ष तपासा.")} />}
  </div>;
}
