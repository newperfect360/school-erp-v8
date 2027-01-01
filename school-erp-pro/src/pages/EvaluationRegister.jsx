import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import ExamNameSelect from '../components/ExamNameSelect';
import { CommunicationSession } from '../backend/CommunicationSession';
import { useSharedRecords } from '../backend/useSharedRecords';
import { schoolFirebase } from '../backend/firebaseClient';
import { createFirebaseRepository } from '../backend/firebaseRepository';
import { academicYears, currentAcademicYear, normalizeYear } from '../services/academicYears';
import { lifecycleActive } from '../services/studentLifecycle';
import { configForClass, attendanceMonths, GENERAL_NOTES, renderClass8ResultCards, renderConsolidated, renderCover, renderPaper, renderRegister, renderSummary, renderTest, mark } from '../services/evaluationRegister';
import { entryColumns, entryTotal, registerId, registerRules, reviewEntry, setCell, setNote, withRevision } from '../services/evaluationStore';
import { officialCss, schoolForForms } from '../services/officialForms';
import { resolveSchoolSettings } from '../services/schoolIdentity';
import { qrImage } from '../qr';
import { schoolLogoFor } from '../services/schoolLogo';
import { documentHtml } from '../services/templates';
import { PageHeading, EmptyState } from '../design/SchoolUI';
import { notify } from '../components/Feedback';
import { withStaffSignatures } from '../services/staffSignatures';
import { GENERAL_NOTE_BANK, tidyNote, NOTE_LEVELS, notesForSubject, loadCustomNotes, saveCustomNotes, addCustomNote, removeCustomNote } from '../services/descriptiveNotes';

// A Firestore transaction may read a limited number of linked documents under the
// security rules, so a class is saved in small, independently audited batches.
const BATCH = 5;
const rollOrder = (a, b) => String(a.rollNo || '').localeCompare(String(b.rollNo || ''), undefined, { numeric: true }) || String(a.studentName).localeCompare(String(b.studentName), 'mr');

export default function EvaluationRegister({ settings = {}, onNavigate }) {
  const actor = useContext(CommunicationSession);
  const [students] = useSharedRecords('students', 'erp_pro_students');
  const [saved, saveLocal, connection] = useSharedRecords('exams', 'erp_pro_evaluation_registers', { kind: 'evaluation_register' });
  const [attendanceRecords] = useSharedRecords('attendance', 'erp_pro_attendance_records');
  const [staff] = useSharedRecords('teachers', 'erp_pro_teachers');
  const classes = [...new Set(students.map(s => s.className).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const [year, setYear] = useState(currentAcademicYear), [className, setClassName] = useState(() => classes.find(c => /^(9|९)/.test(c)) || '9'), [division, setDivision] = useState(''), [teacher, setTeacher] = useState(''), [phone, setPhone] = useState('');
  const [customNotes, setCustomNotes] = useState(loadCustomNotes), [newNote, setNewNote] = useState(''), [resultDate, setResultDate] = useState(''), [reopenDate, setReopenDate] = useState(''), [paper, setPaper] = useState('mar'), [sem, setSem] = useState(0), [examName, setExamName] = useState('प्रथम सत्र परीक्षा'), [drafts, setDrafts] = useState({}), [reason, setReason] = useState(''), [busy, setBusy] = useState(false), [preview, setPreview] = useState('');
  const frame = useRef(null), rules = registerRules(settings), dirty = Object.keys(drafts).length > 0;
  useEffect(() => { if (preview) frame.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [preview]);
  const divisions = [...new Set(students.filter(s => s.className === className).map(s => s.division).filter(Boolean))].sort();
  const rows = useMemo(() => {
    const inYear = saved.filter(r => r.academicYear === year), used = new Set();
    const list = students.filter(s => lifecycleActive(s) && s.className === className && (!division || s.division === division) && (!normalizeYear(s.academicYear) || normalizeYear(s.academicYear) === year)).map(s => {
      const id = registerId(year, s.id), record = inYear.find(r => r.id === id); used.add(id);
      return { ...(record || { id, marks: {}, tests: [] }), studentId: s.id, studentName: s.student_name_mr || s.name, grNo: s.grNo || '', rollNo: s.rollNo || '', className: s.className, division: s.division || '', academicYear: year, editable: true };
    });
    // Records of students who were promoted or left stay printable, but are not editable here.
    return [...list, ...inYear.filter(r => !used.has(r.id) && r.className === className && (!division || r.division === division)).map(r => ({ ...r, editable: false }))].sort(rollOrder);
  }, [students, saved, year, className, division]);
  const config = configForClass(className), paperOptions = [...config.papers, ...config.graded].map(p => [p.id, p.name]), columns = entryColumns(paper, sem, config), current = row => drafts[row.id] || row, open = academicYears().some(y => y.id === year && y.status === 'Open');
  const change = (row, column, value) => { setDrafts(old => ({ ...old, [row.id]: setCell(old[row.id] || row, paper, column, value, config) })); setPreview(''); };
  const changeNote = (row, value, key = paper) => { setDrafts(old => ({ ...old, [row.id]: setNote(old[row.id] || row, sem, key, value) })); setPreview(''); };
  const genderOf = row => students.find(s => s.id === row.studentId)?.gender;
  const general = config.level === 8 && paper === 'general', showNotes = config.level === 8 && paper !== 'test' && !general;
  const bankNotes = showNotes ? notesForSubject(paper, customNotes) : [];
  const updateCustom = next => { setCustomNotes(next); saveCustomNotes(next); };
  const guard = action => value => { if (dirty && !window.confirm('जतन न केलेले गुण काढून टाकायचे का?')) return; setDrafts({}); setReason(''); setPreview(''); action(value); };
  const save = async () => {
    if (busy) return;
    const reviewed = rows.filter(row => drafts[row.id]).map(row => ({ row, draft: drafts[row.id], ...reviewEntry(row, drafts[row.id], paper, sem, config) }));
    const errors = reviewed.flatMap(r => r.errors), changed = reviewed.filter(r => r.changes.length);
    if (errors.length) return notify(errors.slice(0, 3).join(' | '));
    if (!changed.length) { setDrafts({}); return notify('कोणताही बदल नाही.'); }
    if (changed.some(r => r.corrections.length) && !reason.trim()) return notify('आधी जतन केलेले गुण बदलण्याचे कारण लिहा.');
    const at = new Date().toISOString(), records = changed.map(({ draft, corrections }) => { const { editable: _editable, ...record } = draft; return withRevision({ ...record, kind: 'evaluation_register' }, corrections, { reason, actor: actor?.uid, at }); });
    setBusy(true);
    try {
      if (connection.shared) {
        const repo = createFirebaseRepository(schoolFirebase()); await repo.membership();
        for (let i = 0; i < records.length; i += BATCH) {
          const part = records.slice(i, i + BATCH);
          await repo.mutateMany(part.map(({ __version, ...data }) => ({ collection: 'exams', id: data.id, classId: `${data.className}:${data.division}`, expectedVersion: __version || 0, mutationId: crypto.randomUUID(), data })));
          setDrafts(old => Object.fromEntries(Object.entries(old).filter(([id]) => !part.some(r => r.id === id))));
        }
      } else {
        const ids = new Set(records.map(r => r.id));
        if (!await saveLocal([...saved.filter(r => !ids.has(r.id)), ...records])) return;
      }
      setDrafts({}); setReason(''); notify(`${records.length} विद्यार्थ्यांचे गुण जतन झाले.`);
    } catch (error) { notify(error.message + ' जतन न झालेले गुण स्क्रीनवर ठेवले आहेत.'); } finally { setBusy(false); }
  };
  const show = kind => {
    if (dirty) return notify('आधी गुण जतन करा.');
    if (!rows.length) return notify('या वर्गात विद्यार्थी नाहीत.');
    if (config.level === 8 && (kind === 'resultcard' || kind === 'all') && (!resultDate || !reopenDate)) return notify('निकालपत्रकासाठी निकाल दिनांक व शाळा सुरू होण्याची दिनांक भरणे आवश्यक आहे.');
    const list = rows.map(r => ({ ...r, student: students.find(s => s.id === r.studentId), name: r.studentName, roll: r.rollNo, attendanceMonths: attendanceMonths(attendanceRecords, r.studentId, rows.map(x => x.studentId), year) })), base = schoolForForms(withStaffSignatures(resolveSchoolSettings(settings), staff, { className, division: division || 'A' })), school = { ...base, nameEn: resolveSchoolSettings(settings).schoolNameEn, logo: base.logo || schoolLogoFor(resolveSchoolSettings(settings)) }, cls = { qrImage, examName, resultDate, reopenDate, class: [className, division].filter(Boolean).join(' / '), year, teacher, phone };
    const body = { paper: () => paper === 'test' ? renderTest(list, sem, cls, rules) : renderPaper(paper, list, cls, rules), summary: () => renderSummary(list, cls, 'year', rules), consolidated: () => renderConsolidated(list, cls, rules), resultcard: () => renderClass8ResultCards(list, cls, school, rules), cover: () => renderCover(list, cls, school, rules), all: () => renderRegister(list, cls, school, rules) }[kind]();
    setPreview(documentHtml(body, officialCss));
  };
  return <div className="core-page"><PageHeading eyebrow="ACADEMIC PROGRESS" title={`मूल्यमापन गुणनोंदवही — ${config.label}`} description="वर्गाचे सत्रनिहाय गुण एकदाच भरा. एकूण, सरासरी, क्रमांक आणि संकलित आढावा आपोआप तयार होतो." />
    {config.level === 8 && <section className="school-panel workflow-panel"><div className="import-actions"><button className="school-button" onClick={() => show('resultcard')}>८वी निकालपत्रक पहा (प्रगतीपत्रक)</button></div><p>प्रथम सत्र: श्रेणी + वर्णनात्मक नोंदी. द्वितीय सत्र: किमान आवश्यक गुण 21, एकूण गुण (60 पैकी), शेरा (उत्तीर्ण/अनुत्तीर्ण).</p><p>विशेष प्रगती, आवड / छंद आणि सुधारणा आवश्यक या नोंदी भरण्यासाठी खाली <b>इयत्ता 8</b> निवडा आणि विषयाच्या यादीत <b>सर्वसाधारण नोंदी</b> निवडा.</p><div className="form-grid"><label>निकाल दिनांक<input type="date" value={resultDate} onChange={e => setResultDate(e.target.value)} /></label><label>शाळा सुरू होण्याची दिनांक<input type="date" value={reopenDate} onChange={e => setReopenDate(e.target.value)} /></label></div></section>}
    <section className="school-panel workflow-panel"><div className="form-grid">
      <ExamNameSelect value={examName} onChange={v => { setExamName(v); if (v.includes('द्वितीय')) setSem(1); else if (v.includes('प्रथम')) setSem(0); }} /><label>शैक्षणिक वर्ष<select aria-label="Register year" value={year} onChange={e => guard(setYear)(e.target.value)}>{[...new Set([year, ...academicYears().map(y => y.id)])].map(y => <option key={y}>{y}</option>)}</select></label>
      <label>इयत्ता<select aria-label="Register class" value={className} onChange={e => guard(v => { setClassName(v); setDivision(''); setPaper(configForClass(v).papers[0]?.id || 'mar'); })(e.target.value)}>{[...new Set(['8','9','10','11','12', className, ...classes])].map(c => <option key={c} value={c}>{c}</option>)}</select></label>
      <label>तुकडी<select aria-label="Register division" value={division} onChange={e => guard(setDivision)(e.target.value)}><option value="">सर्व</option>{divisions.map(d => <option key={d}>{d}</option>)}</select></label>
      <label>विषय<select aria-label="Register subject" value={paper} onChange={e => guard(setPaper)(e.target.value)}>{paperOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}{config.level === 8 && <option value="general">सर्वसाधारण नोंदी (विशेष प्रगती, आवड, सुधारणा)</option>}<option value="test">चाचणी परीक्षा</option></select></label>
      <label>{paper === 'test' ? 'चाचणी' : 'सत्र'}<select aria-label="Register semester" value={sem} onChange={e => guard(v => setSem(Number(v)))(e.target.value)}>{(paper === 'test' ? ['चाचणी १', 'चाचणी २'] : ['प्रथम सत्र', 'द्वितीय सत्र']).map((name, i) => <option key={i} value={i}>{name}</option>)}</select></label>
      <label>निकाल दिनांक (निकालपत्रकासाठी आवश्यक)<input type="date" value={resultDate} onChange={e => setResultDate(e.target.value)} /></label><label>शाळा सुरू होण्याची दिनांक (निकालपत्रकासाठी आवश्यक)<input type="date" value={reopenDate} onChange={e => setReopenDate(e.target.value)} /></label><label>वर्गशिक्षक (मुखपृष्ठासाठी)<input value={teacher} onChange={e => setTeacher(e.target.value)} /></label><label>संपर्क नं.<input value={phone} onChange={e => setPhone(e.target.value)} /></label>
    </div><p role="status">{connection.status}</p>{!open && <p>हे शैक्षणिक वर्ष बंद आहे. फक्त पाहता व छापता येईल.</p>}<p>अनुपस्थित असल्यास AB लिहा. रिकामी जागा म्हणजे गुण भरणे बाकी; ते शून्य धरले जात नाही.</p></section>
    {showNotes && <section className="school-panel workflow-panel"><b>वर्णनात्मक नोंदी बँक</b> — या विषयासाठी {bankNotes.length} तयार नोंदी. dropdown मधून निवडल्यावर नोंद चौकटीत येते व संपादन करता येते.<div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}><input style={{ flex: 1, minWidth: 240 }} maxLength={200} placeholder="स्वतःची नवीन नोंद लिहा…" aria-label="स्वतःची नवीन नोंद" value={newNote} onChange={e => setNewNote(e.target.value)} /><button className="school-button secondary" onClick={() => { if (!newNote.trim()) return notify('आधी नोंद लिहा.'); updateCustom(addCustomNote(customNotes, paper, newNote)); setNewNote(''); notify('नोंद बँकेत जोडली.'); }}>बँकेत जोडा</button></div>{(customNotes[paper] || []).map(note => <p key={note} style={{ margin: '6px 0' }}>{note} <button className="school-link" onClick={() => updateCustom(removeCustomNote(customNotes, paper, note))}>काढा</button></p>)}</section>}
    {rows.length ? <><div className="table-scroll"><table><thead><tr><th>हजेरी क्र.</th><th>विद्यार्थी</th>{columns.map(c => <th key={c.label}>{c.label} ({c.max})</th>)}{!general && <th>एकूण</th>}{general && GENERAL_NOTES.map(([key, label]) => <th key={key}>{label} ({sem ? 'द्वितीय' : 'प्रथम'} सत्र)</th>)}{showNotes && <th>वर्णनात्मक नोंद ({sem ? 'द्वितीय' : 'प्रथम'} सत्र)</th>}</tr></thead><tbody>{rows.map(row => { const record = current(row); return <tr key={row.id}><td>{row.rollNo}</td><td>{row.studentName}{!row.editable && ' (या वर्गातून गेलेले)'}{row.revisions?.length > 0 && <details><summary>बदलांचा इतिहास</summary>{row.revisions.map((v, i) => <p key={i}>{v.at.slice(0, 10)}: {v.reason} ({v.changes.map(c => `${c.label} ${c.before} → ${c.after || 'रिकामे'}`).join(', ')})</p>)}</details>}</td>{columns.map(c => { const value = c.get(record) ?? '', bad = mark(value, c.max).error; return <td key={c.label}><input style={{ width: 64, ...(bad ? { borderColor: '#a92e22', background: '#fdeceb' } : {}) }} aria-label={`${row.studentName} ${c.label}`} aria-invalid={!!bad} title={bad || undefined} disabled={!open || !row.editable || busy} value={value} onChange={e => change(row, c, e.target.value)} /></td>; })}{general ? GENERAL_NOTES.map(([key, label]) => <td key={key}><select style={{ width: 220, display: 'block', marginBottom: 4 }} aria-label={`${row.studentName} ${label} तयार नोंद`} disabled={!open || !row.editable || busy} value="" onChange={e => e.target.value && changeNote(row, tidyNote(e.target.value, genderOf(row)), key)}><option value="">तयार नोंद निवडा…</option>{GENERAL_NOTE_BANK[key].map(note => <option key={note}>{note}</option>)}</select><input style={{ width: 220 }} maxLength={200} placeholder="नोंद लिहा किंवा बदला…" aria-label={`${row.studentName} ${label}`} disabled={!open || !row.editable || busy} value={record.notes?.[sem]?.[key] ?? ''} onChange={e => changeNote(row, e.target.value, key)} /></td>) : <td><b>{entryTotal(record, paper, sem, rules, config) ?? ''}</b></td>}{showNotes && <td><select style={{ width: 220, display: 'block', marginBottom: 4 }} aria-label={`${row.studentName} तयार नोंद निवडा`} disabled={!open || !row.editable || busy} value="" onChange={e => e.target.value && changeNote(row, tidyNote(e.target.value, genderOf(row)))}><option value="">तयार नोंद निवडा…</option>{[...NOTE_LEVELS, 'स्वतःच्या नोंदी'].map(level => { const group = bankNotes.filter(n => n.level === level); return group.length ? <optgroup key={level} label={level}>{group.map((n, i) => <option key={i} value={n.note}>{n.skill ? `${n.skill}: ` : ''}{n.note}</option>)}</optgroup> : null; })}</select><input style={{ width: 220 }} maxLength={200} placeholder="नोंद लिहा किंवा बदला…" aria-label={`${row.studentName} वर्णनात्मक नोंद`} disabled={!open || !row.editable || busy} value={record.notes?.[sem]?.[paper] ?? ''} onChange={e => changeNote(row, e.target.value)} /></td>}</tr>; })}</tbody></table></div>
      <section className="school-panel workflow-panel">{rows.some(row => drafts[row.id] && reviewEntry(row, drafts[row.id], paper, sem, config).corrections.length) && <label>गुण बदलण्याचे कारण<input value={reason} onChange={e => setReason(e.target.value)} /></label>}<div className="import-actions"><button className="school-button" disabled={busy || !dirty} onClick={save}>{busy ? 'जतन होत आहे…' : 'गुण जतन करा'}</button>{!general && <button className="school-button secondary" onClick={() => show('paper')}>हे पान</button>}<button className="school-button secondary" onClick={() => show('summary')}>संकलित आढावा</button><button className="school-button secondary" onClick={() => show('consolidated')}>संकलन व श्रेणी नोंद</button>{config.level === 8 && <button className="school-button secondary" onClick={() => show('resultcard')}>८वी निकालपत्रक (वर्णनात्मक नोंदी)</button>}<button className="school-button secondary" onClick={() => show('cover')}>मुखपृष्ठ</button><button className="school-button secondary" onClick={() => show('all')}>पूर्ण वही</button>{preview && <button className="school-button" onClick={() => frame.current?.contentWindow?.print()}>प्रिंट / PDF</button>}<button className="school-link" onClick={() => guard(() => onNavigate('Results'))()}>परीक्षा व निकाल</button></div></section></> : <EmptyState icon="chart" title="या वर्गात विद्यार्थी सापडले नाहीत" description="इयत्ता, तुकडी आणि शैक्षणिक वर्ष तपासा." />}
    {preview && <iframe ref={frame} title="Evaluation register preview" className="format-preview" sandbox="allow-same-origin allow-modals" srcDoc={preview} />}
  </div>;
}
