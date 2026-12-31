import { notify } from "../components/Feedback";
import {lazy,Suspense} from 'react';
const StaffRegister=lazy(()=>import('../components/StaffRegister'));
import { useRef, useState } from "react";
import {useSharedRecords} from "../backend/useSharedRecords";
import {exportRows} from '../services/excel';
import {parseStaffFile,mergeStaff} from '../services/staffImport';
import { useLanguage } from "../design/language";
import { withStaffFallback } from "../services/staffFallback";
import { normalizeMobile, staffContactOf } from "../../../shared/activityPhotos.js";

const blankForm={name:'',designation:'',subject:'',classTeacher:'',qualification:'',degree:'',professionalQualification:'',joiningDate:'',appointmentDate:'',dateOfBirth:'',salary:'',udiseTeacherCode:'',staffType:'Teaching',mobile:'',whatsapp:'',email:'',address:'',photo:'',signature:''};
// Activity photos go to every staff member on WhatsApp, so mobile/WhatsApp
// must be real 10-digit Indian numbers (UDISE imports only have masked ones).
const tenDigit = value => normalizeMobile(value) ? normalizeMobile(value).slice(3) : '';

export default function Teachers() {
  const { t } = useLanguage();
  const formRef = useRef(null);
  const [imageLoading, setImageLoading] = useState(false);
  const photoInput = useRef(null);
  const [teachers, setTeachers, connection] = useSharedRecords("teachers","erp_pro_teachers");
  const [query,setQuery]=useState('');
  const [typeFilter,setTypeFilter]=useState('All');
  const [form, setForm] = useState(blankForm);
  const [importPreview, setImportPreview] = useState(null);
  const [importStatus, setImportStatus] = useState('');

  const handleChange = (e) => {
    const { name, value, files } = e.target;

    if (name === "photo" || name === "signature") {
      if (!files?.[0]) return;
      if (!files[0].type.startsWith("image/") || files[0].size > 2 * 1024 * 1024) { notify("2 MB पेक्षा लहान image निवडा"); return; }
      setImageLoading(true);
      const reader = new FileReader();
      reader.onerror = () => { setImageLoading(false); notify("फोटो वाचता आला नाही. पुन्हा निवडा."); };
      reader.onload = () => { setForm(current => ({ ...current, [name]: reader.result })); setImageLoading(false); };
      reader.readAsDataURL(files[0]);
    } else {
      setForm({ ...form, [name]: value });
    }
  };

  const saveTeacher = async () => {
    if (imageLoading) { notify("फोटो तयार होत आहे. क्षणभर थांबा."); return; }
    if (!form.name.trim()) { notify("शिक्षक नाव भरा"); return; }
    if (form.mobile && !tenDigit(form.mobile)) { notify("मोबाईल नंबर 10 अंकांचा असावा (6-9 ने सुरू होणारा)"); return; }
    if (form.whatsapp && !tenDigit(form.whatsapp)) { notify("WhatsApp नंबर 10 अंकांचा असावा (6-9 ने सुरू होणारा)"); return; }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) { notify("Email चुकीचा आहे"); return; }
    const record = { ...form, mobile: tenDigit(form.mobile), whatsapp: tenDigit(form.whatsapp) };
    if (!await setTeachers(form.id ? teachers.map(row=>row.id===form.id?{...row,...record}:row) : [...teachers, { ...record, id: crypto.randomUUID() }])) return;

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

  const displayTeachers = teachers.map(withStaffFallback);
  const visibleTeachers = displayTeachers.filter(row=>(typeFilter==='All'||(row.staffType||'Teaching')===typeFilter)&&Object.values(row).join(' ').toLowerCase().includes(query.toLowerCase()));
  const missingNumberCount = displayTeachers.filter(row=>!staffContactOf(row)).length;

  return (
    <div className="page module-page">
      <div className="module-heading"><div><span className="eyebrow">TEACHER DIRECTORY</span><h2>कर्मचारी माहिती</h2><p>शिक्षक व शिक्षकेतर कर्मचाऱ्यांची पूर्ण माहिती — मोबाईल, Email, फोटो, सही, वर्गशिक्षक</p></div><div className="module-count">{teachers.length}<span>एकूण नोंदी</span></div></div>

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
          <label>नेमणूक तारीख<input type="date" name="appointmentDate" value={form.appointmentDate||''} onChange={handleChange} /></label>
          <label>जन्म तारीख<input type="date" name="dateOfBirth" value={form.dateOfBirth||''} onChange={handleChange} /></label>
          <label>पगार<input name="salary" value={form.salary||''} onChange={handleChange} /></label>

          <label>{t("UDISE Teacher Code", "UDISE शिक्षक कोड")}<input name="udiseTeacherCode" value={form.udiseTeacherCode||''} onChange={handleChange} /></label>

          <label>मोबाईल<input type="tel" inputMode="numeric" name="mobile" value={form.mobile||''} onChange={handleChange} placeholder="10 अंकी क्रमांक" /></label>

          <label>WhatsApp<input type="tel" inputMode="numeric" name="whatsapp" value={form.whatsapp||''} onChange={handleChange} placeholder={t("10-digit; activity photos go here", "10 अंकी; उपक्रम फोटो यावर जातील")} /></label>

          <label>Email<input type="email" name="email" value={form.email} onChange={handleChange} /></label>

          <label>पत्ता<input name="address" value={form.address} onChange={handleChange} /></label>

          <label>कर्मचारी फोटो जोडा / बदला<input ref={photoInput} type="file" name="photo" accept="image/*" onChange={handleChange} /></label>{form.photo && <img src={form.photo} width="70" height="84" alt="कर्मचारी फोटो" />}
          <label>{t("Signature image (for bonafide/TC)", "सहीचा फोटो (बोनाफाईड/TC साठी)")}<input type="file" name="signature" accept="image/png,image/jpeg,image/webp" onChange={handleChange} /></label>{form.signature && <img src={form.signature} width="140" alt={t("Signature", "सही")} />}

      </div></section>


      <button disabled={imageLoading||connection.busy} onClick={saveTeacher}>Save Teacher</button>
      {form.id && <button onClick={()=>setForm(blankForm)}>{t("Cancel edit", "बदल रद्द करा")}</button>}
      <label>{t("Staff type","कर्मचारी प्रकार")}<select aria-label="Staff type filter" value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}><option value="All">{t("All staff","सर्व कर्मचारी")}</option><option value="Teaching">{t("Teaching","शिक्षक")}</option><option value="Non-teaching">{t("Non-teaching","शिक्षकेतर")}</option></select></label><label>Search teachers<input aria-label="Search teachers" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <label className="file-action">{t("Excel Import", "Excel आयात")}<input type="file" accept=".xlsx,.xls,.csv,text/csv" onChange={importStaff} /></label>
      {importStatus && <p role="alert">{importStatus}</p>}
      {importPreview && <section className="workflow-panel" aria-label="Staff import preview">
        <div className="panel-title"><h3>{t("Import Preview", "आयात पूर्वदृश्य")}</h3><span>{importPreview.fileName}</span></div>
        <p>{importPreview.total} नोंदी: {importPreview.added} नवीन, {importPreview.updated} update, {importPreview.skipped} वगळल्या. Import करायचे का?</p>
        <button disabled={connection.busy} onClick={confirmImport}>हो, Import करा</button>
        <button onClick={()=>{setImportPreview(null);setImportStatus('Import रद्द केला.');}}>रद्द करा</button>
      </section>}
      <button onClick={()=>exportRows(teachers.filter(row=>Object.values(row).join(' ').toLowerCase().includes(query.toLowerCase())).map(({photo:_photo,signature:_sig,...row})=>row),'teachers.xlsx')}>Export Excel</button>


      <p role="status">{connection.status}</p>
      {missingNumberCount > 0 && <p role="alert">{t(`${missingNumberCount} staff have no mobile/WhatsApp number yet — activity photos cannot reach them. Edit each record and fill the 10-digit number.`, `${missingNumberCount} कर्मचाऱ्यांचा मोबाईल/WhatsApp क्रमांक अजून भरलेला नाही — उपक्रम फोटो त्यांना जाणार नाहीत. प्रत्येक नोंद Edit करून 10 अंकी क्रमांक भरा.`)}</p>}
      <Suspense fallback={null}><StaffRegister staff={displayTeachers}/></Suspense>
      <h3 className="list-heading">जतन केलेल्या नोंदी <span>{teachers.length}</span></h3>{teachers.length === 0 ? <div className="empty-state"><strong>अद्याप नोंदी नाहीत</strong><span>वरील form वापरून पहिली नोंद तयार करा.</span></div> : !visibleTeachers.length && <div className="empty-state"><strong>{t("No staff match your search", "शोधाशी जुळणाऱ्या नोंदी नाहीत")}</strong><span>{t("Clear the search to see every record.", "सर्व नोंदी पाहण्यासाठी शोध काढा.")}</span><button onClick={()=>setQuery('')}>{t("Clear search", "शोध काढा")}</button></div>}

      {!!visibleTeachers.length && <div className="table-scroll"><table>
        <thead>
          <tr>
            <th>फोटो</th>
            <th>नाव</th>
            <th>पद</th>
            <th>विषय</th>
            <th>वर्गशिक्षक</th>
            <th>प्रकार</th>
            <th>पात्रता</th>
            <th>पदवी</th>
            <th>व्यावसायिक पात्रता</th>
            <th>रुजू दिनांक</th>
            <th>UDISE कोड</th>
            <th>पत्ता</th>
            <th>सही</th>
            <th>मोबाईल</th>
            <th>WhatsApp</th>
            <th>Email</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          {visibleTeachers.map((row) => (
            <tr key={row.id}>
              <td>
                {row.photo ? <img src={row.photo} alt={row.name} width="50" height="60" /> : <button onClick={()=>{setForm({...blankForm,...row});formRef.current?.scrollIntoView({behavior:'smooth'});setTimeout(()=>photoInput.current?.click(),400);}}>फोटो जोडा</button>}
              </td>
              <td>{row.name}</td>
              <td>{row.designation}</td>
              <td>{row.subject}</td>
              <td>{row.classTeacher||'-'}</td>
              <td>{(row.staffType||'Teaching')==='Non-teaching'?t('Non-teaching','शिक्षकेतर'):t('Teaching','शिक्षक')}</td>
              <td>{row.qualification||'-'}</td>
              <td>{row.degree||'-'}</td>
              <td>{row.professionalQualification||'-'}</td>
              <td>{row.joiningDate||'-'}</td>
              <td>{row.udiseTeacherCode||'-'}</td>
              <td>{row.address||'-'}</td>
              <td>{row.signature?<img src={row.signature} alt={t('Signature','सही')} width="70"/>:'-'}</td>
              <td>{row.mobile || (row.mobileMasked ? `${row.mobileMasked} (${t("masked", "झाकलेला")})` : '-')}</td>
              <td>{row.whatsapp || (staffContactOf(row) ? '-' : <b className="no-number">{t("Number missing", "क्रमांक नाही")}</b>)}</td>
              <td>{row.email}</td>
              <td><button onClick={()=>{setForm({...blankForm,...row});formRef.current?.scrollIntoView({behavior:"smooth",block:"start"});}}>Edit</button><button onClick={async()=>{if(window.confirm(`Delete teacher ${row.name}? Related historical records will be retained.`)){if(await setTeachers(teachers.filter(other=>other.id!==row.id)) && form.id===row.id)setForm(blankForm);}}}>Delete</button></td>
            </tr>
          ))}
        </tbody>
      </table></div>}
    </div>
  );
}
