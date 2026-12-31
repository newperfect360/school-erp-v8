import {classText} from '../services/standards';
import { useState } from "react";
export const studentDisplayName = s => s?.nameMarathi || s?.student_name_mr || s?.name || "";
export const byRoll = (a, b) => (Number(a.rollNo) || 999) - (Number(b.rollNo) || 999);
// वर्ग आधी निवडा, मग त्या वर्गातील विद्यार्थी scroll-down मध्ये (हजेरी क्रमांकानुसार) + नाव शोध
export default function ClassFirstStudentSelect({ students = [], value = "", onChange, label = "विद्यार्थी" }) {
  const classes = [...new Set(students.map(s => String(s.className)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const selected = students.find(s => s.id === value);
  const [cls, setCls] = useState(selected ? String(selected.className) : classes[0] || "");
  const [query, setQuery] = useState("");
  const inClass = students.filter(s => String(s.className) === cls).sort(byRoll);
  const shown = query ? inClass.filter(s => [studentDisplayName(s), s.name, s.grNo, s.rollNo].join(" ").toLowerCase().includes(query.toLowerCase())) : inClass;
  return <>
    <label>इयत्ता<select aria-label="इयत्ता" value={cls} onChange={e => { setCls(e.target.value); onChange(""); }}>
      {classes.map(c => <option key={c} value={c}>{classText(c)} ({students.filter(s => String(s.className) === c).length})</option>)}
    </select></label>
    <label>विद्यार्थी शोधा<input list="class-first-students" value={query} onChange={e => setQuery(e.target.value)} placeholder="नाव लिहा" />
      <datalist id="class-first-students">{inClass.map(s => <option key={s.id} value={studentDisplayName(s)} />)}</datalist></label>
    <label>{label}<select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
      <option value="">विद्यार्थी निवडा ({shown.length})</option>
      {shown.map(s => <option key={s.id} value={s.id}>{s.rollNo || "-"} — {studentDisplayName(s)} ({classText(s.className)}/{s.division || "A"})</option>)}
    </select></label>
  </>;
}
