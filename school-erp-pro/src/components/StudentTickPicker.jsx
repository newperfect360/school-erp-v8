import { useState } from "react";
import { fixMarathiSurname } from '../services/bilingualStudent';
import { groupByClass } from "../services/games";

// Reusable tick picker: वर्ग निवडा, हजेरी क्रमांकानुसार खूण करा, नाव type करायची गरज नाही.
export default function StudentTickPicker({ students, selected, onChange, label = "वर्गनिहाय विद्यार्थी निवडा (खूण करा)" }) {
  const groups = groupByClass(students);
  const [cls, setCls] = useState("");
  const activeCls = cls && groups.some(([k]) => k === cls) ? cls : (groups[0]?.[0] || "");
  const rows = groups.find(([k]) => k === activeCls)?.[1] || [];
  const toggle = (id, on) => onChange(on ? [...new Set([...selected, id])] : selected.filter(x => x !== id));
  const allOn = rows.length > 0 && rows.every(s => selected.includes(s.id));
  return <div>
    <p><strong>{label}</strong> · निवडलेले: {selected.length}</p>
    <div className="domain-toolbar" role="tablist" aria-label="वर्ग निवडा">
      {groups.map(([key, r]) => <button type="button" key={key} aria-pressed={key === activeCls}
        style={key === activeCls ? { fontWeight: 700, textDecoration: "underline" } : undefined}
        onClick={() => setCls(key)}>इयत्ता {key} ({r.filter(s => selected.includes(s.id)).length}/{r.length})</button>)}
    </div>
    {rows.length > 0 && <label><input type="checkbox" checked={allOn} onChange={e =>
      onChange(e.target.checked ? [...new Set([...selected, ...rows.map(s => s.id)])]
        : selected.filter(id => !rows.some(s => s.id === id)))} /> इयत्ता {activeCls} सर्व निवडा</label>}
    <div className="check-grid">
      {rows.map(s => <label key={s.id}><input type="checkbox" checked={selected.includes(s.id)}
        onChange={e => toggle(s.id, e.target.checked)} />
        {s.rollNo ? `${s.rollNo}. ` : ""}{fixMarathiSurname(s.nameMr || s.student_name_mr || s.name)} · GR {s.grNo || "-"}</label>)}
    </div>
    {!students.length && <p>विद्यार्थी नाहीत — आधी विद्यार्थी नोंदणीमध्ये विद्यार्थी भरा.</p>}
  </div>;
}
