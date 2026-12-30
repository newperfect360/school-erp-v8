import { notify } from "../components/Feedback";
import { useRef, useState } from "react";
import {useSharedRecords} from "../backend/useSharedRecords";
import {exportRows} from '../services/excel';
import {parseStaffFile,mergeStaff} from '../services/staffImport';
import { useLanguage } from "../design/language";

const blankForm={name:'',designation:'',subject:'',classTeacher:'',qualification:'',degree:'',professionalQualification:'',joiningDate:'',udiseTeacherCode:'',staffType:'Teaching',mobile:'',email:'',address:'',photo:''};

export default function Teachers() {
  const { t } = useLanguage();
  const formRef = useRef(null);
  const [imageLoading, setImageLoading] = useState(false);
  const photoInput = useRef(null);
  const [teachers, setTeachers, connection] = useSharedRecords("teachers","erp_pro_teachers");
  const [query,setQuery]=useState('');
  const [form, setForm] = useState(blankForm);
  const [importPreview, setImportPreview] = useState(null);
  const [importStatus, setImportStatus] = useState('');

  const handleChange = (e) => {
    const { name, value, files } = e.target;

    if (name === "photo") {
      if (!files?.[0]) return;
      if (!files[0].type.startsWith("image/") || files[0].size > 2 * 1024 * 1024) { notify("2 MB पेक्षा लहान image निवडा"); return; }
      setImageLoading(true);
      const reader = new FileReader();
      reader.onerror = () => { setImageLoading(false); notify("फोटो वाचता आला नाही. पुन्हा निवडा."); };
      reader.onload = () => { setForm(current => ({ ...current, photo: reader.result })); setImageLoading(false); };
      reader.readAsDataURL(files[0]);
    } else {
      setForm({ ...form, [name]: value });
    }
  };

  const saveTeacher = async () => {
    if (imageLoading) { notify("फोटो तयार होत आहे. क्षणभर थांबा."); return; }
    if (!form.name.trim()) { notify("शिक्षक नाव भरा"); return; }
    if (form.mobile && !/^\d{10}$/.test(form.mobile)) { notify("मोबाईल नंबर 10 अंकांचा असावा"); return; }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) { notify("Email चुकीचा आहे"); return; }
    if (!await setTeachers(form.id ? teachers.map(row=>row.id===form.id?{...row,...form}:row) : [...teachers, { ...form, id: crypto.randomUUID() }])) return;

    setForm(blankForm);

    notify("शिक्षक Save झाले");
  };

  // In-page preview instead of window.confirm: confirm dialogs are
  // suppressed in some in-app browsers/webviews, which made the import
  // silently do nothing. Status and errors are shown on the page itself.
  const importStaff = async (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    setImportPreview(null);
    setImportStatus(`फाइल वाचत आहे: ${file.name}`);
    try {
      const rows = await parseStaffFile(file);
      const { staff, added, updated, skipped } = mergeStaff(teachers, rows);
      if (!added && !updated) {
        setImportStatus(`Import अयशस्वी: ${rows.length} नोंदींपैकी एकही वापरता आली नाही (${skipped} वगळल्या). नावाचा column तपासा.`);
        return;
      }
      setImportPreview({ staff, added, updated, skipped, total: rows.length, fileName: file.name });
      setImportStatus('');
    } catch (err) {
      setImportStatus(`Import अयशस्वी: ${err.message || "फाइल वाचता आली नाही"}`);
      notify(err.message || "Import अयशस्वी");
    }
  };

  const confirmImport = async () => {
    if (!importPreview) return;
    setImportStatus('Staff import जतन करत आहे…');
    if (await setTeachers(importPreview.staff)) {
      setImportStatus(`Staff import झाला: ${importPreview.added} नवीन, ${importPreview.updated} update`);
      notify(`Staff import झाला: ${importPreview.added} नवीन, ${importPreview.updated} update`);
      setImportPreview(null);
    } else {
      setImportStatus(`Import जतन झाला नाही. ${connection.status || 'Connection तपासून पुन्हा प्रयत्न करा.'}`);
    }
  };

  const visibleTeachers = teachers.filter(row=>Object.values(row).join(' ').toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="page module-page">
      <div className="module-heading"><div><span className="eyebrow">TEACHER DIRECTORY</span><h2>शिक्षक व्यवस्थापन</h2><p>शिक्षकांची माहिती, विषय आणि संपर्क नोंदी</p></div><div className="module-count">{teachers.length}<span>एकूण नोंदी</span></div></div>

      <section className="workflow-panel" ref={formRef}><div className="panel-title"><h3>{form.id ? t("Edit record", "नोंद बदला") : "नवीन नोंद"}</h3><span>माहिती भरून खालील Save बटण वापरा</span></div><div className="form-grid">

          <label>शिक्षक पूर्ण नाव<input name="name" value={form.name} onChange={handleChange} /></label>

          <label>पद<input name="designation" value={form.designation} onChange={handleChange} /></label>

          <label>{t("Staff type", "कर्मचारी प्रकार")}<select name="staffType" value={form.staffType || "Teaching"} onChange={handleChange}><option value="Teaching">{t("Teaching", "शिक्षक")}</option><option value="Non-teaching">{t("Non-teaching", "शिक्षकेतर")}</option></select></label>

          <label>विषय<input name="subject" value={form.subject} onChange={handleChange} /></label>

          <label>वर्गशिक्षक (इयत्ता)<input name="classTeacher" value={form.classTeacher||''} onChange={handleChange} /></label>

          <label>शैक्षणिक पात्रता<input name="qualification" value={form.qualification||''} onChange={handleChange} /></label>

          <label>पदवी<input name="degree" value={form.degree||''} onChange={handleChange} /></label>

          <label>व्यावसायिक पात्रता<input name="professionalQualification" value={form.professionalQualification||''} onChange={handleChange} /></label>

          <label>शाळेत रुजू दिनांक<input type="date" name="joiningDate" value={form.joiningDate||''} onChange={handleChange} /></label>

          <label>{t("UDISE Teacher Code", "UDISE शिक्षक कोड")}<input name="udiseTeacherCode" value={form.udiseTeacherCode||''} onChange={handleChange} /></label>

          <label>मोबाईल<input type="tel" inputMode="numeric" name="mobile" value={form.mobile} onChange={handleChange} /></label>

          <label>Email<input type="email" name="email" value={form.email} onChange={handleChange} /></label>

          <label>पत्ता<input name="address" value={form.address} onChange={handleChange} /></label>

          <label>फोटो<input ref={photoInput} type="file" name="photo" accept="image/*" onChange={handleChange} /></label>

      </div></section>


      <button disabled={imageLoading||connection.busy} onClick={saveTeacher}>Save Teacher</button>
      {form.id && <button onClick={()=>setForm(blankForm)}>{t("Cancel edit", "बदल रद्द करा")}</button>}
      <label>Search teachers<input aria-label="Search teachers" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <label className="file-action">{t("Excel Import", "Excel आयात")}<input type="file" accept=".xlsx,.xls,.csv,text/csv" onChange={importStaff} /></label>
      {importStatus && <p role="alert">{importStatus}</p>}
      {importPreview && <section className="workflow-panel" aria-label="Staff import preview">
        <div className="panel-title"><h3>{t("Import Preview", "आयात पूर्वदृश्य")}</h3><span>{importPreview.fileName}</span></div>
        <p>{importPreview.total} नोंदी: {importPreview.added} नवीन, {importPreview.updated} update, {importPreview.skipped} वगळल्या. Import करायचे का?</p>
        <button disabled={connection.busy} onClick={confirmImport}>हो, Import करा</button>
        <button onClick={()=>{setImportPreview(null);setImportStatus('Import रद्द केला.');}}>रद्द करा</button>
      </section>}
      <button onClick={()=>exportRows(teachers.filter(row=>Object.values(row).join(' ').toLowerCase().includes(query.toLowerCase())).map(({photo:_photo,...row})=>row),'teachers.xlsx')}>Export Excel</button>


      <p role="status">{connection.status}</p><h3 className="list-heading">जतन केलेल्या नोंदी <span>{teachers.length}</span></h3>{teachers.length === 0 ? <div className="empty-state"><strong>अद्याप नोंदी नाहीत</strong><span>वरील form वापरून पहिली नोंद तयार करा.</span></div> : !visibleTeachers.length && <div className="empty-state"><strong>{t("No staff match your search", "शोधाशी जुळणाऱ्या नोंदी नाहीत")}</strong><span>{t("Clear the search to see every record.", "सर्व नोंदी पाहण्यासाठी शोध काढा.")}</span><button onClick={()=>setQuery('')}>{t("Clear search", "शोध काढा")}</button></div>}

      {!!visibleTeachers.length && <div className="table-scroll"><table>
        <thead>
          <tr>
            <th>फोटो</th>
            <th>नाव</th>
            <th>पद</th>
            <th>विषय</th>
            <th>वर्गशिक्षक</th>
            <th>पात्रता</th>
            <th>मोबाईल</th>
            <th>Email</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          {visibleTeachers.map((t) => (
            <tr key={t.id}>
              <td>
                {t.photo ? <img src={t.photo} alt={t.name} width="50" height="60" /> : "-"}
              </td>
              <td>{t.name}</td>
              <td>{t.designation}</td>
              <td>{t.subject}</td>
              <td>{t.classTeacher||'-'}</td>
              <td>{[t.qualification,t.degree,t.professionalQualification].filter(Boolean).join(' · ')}</td>
              <td>{t.mobile}</td>
              <td>{t.email}</td>
              <td><button onClick={()=>{setForm({...t});formRef.current?.scrollIntoView({behavior:"smooth",block:"start"});}}>Edit</button><button onClick={async()=>{if(window.confirm(`Delete teacher ${t.name}? Related historical records will be retained.`)){if(await setTeachers(teachers.filter(row=>row.id!==t.id)) && form.id===t.id)setForm(blankForm);}}}>Delete</button></td>
            </tr>
          ))}
        </tbody>
      </table></div>}
    </div>
  );
}
