import { useContext, useState } from 'react';
import { CommunicationSession } from '../backend/CommunicationSession';
import { useLanguage } from '../design/language';
import { uiText } from '../design/marathiUi';
import { readAllSheets } from '../services/excel';
import { applyMobiles, reviewMobiles } from '../services/mobileImport';

const problems = [['check', 'GR किंवा नाव जुळत नाही, किंवा एकाच विद्यार्थ्याचे दोन नंबर आहेत'], ['missing', 'हा विद्यार्थी सॉफ्टवेअरमध्ये सापडला नाही'], ['invalid', 'नंबर चुकीचा आहे'], ['blank', 'Excel मध्ये नंबर रिकामा आहे']];

// Fills parent numbers from the school's own class list: preview first, save after.
export default function ParentMobileImport({ students, save, busy }) {
  const { t } = useLanguage(), actor = useContext(CommunicationSession);
  const [file, setFile] = useState(null), [replace, setReplace] = useState(false), [note, setNote] = useState(''), [saving, setSaving] = useState(false);
  if (!['Super Admin', 'SUPER_ADMIN', 'Admin', 'ADMIN'].includes(actor?.role)) return null;
  const review = file && reviewMobiles(file.sheets, students), fresh = review?.count('new') || 0, changes = review?.count('change') || 0, total = fresh + (replace ? changes : 0);
  const choose = async event => {
    const picked = event.target.files?.[0]; event.target.value = ''; if (!picked) return;
    setNote(''); setReplace(false); setFile(null);
    try { setFile({ name: picked.name, sheets: await readAllSheets(picked) }); } catch (error) { setNote(uiText(error.message)); }
  };
  const confirm = async () => {
    const result = applyMobiles(students, review.rows, { replace });
    setSaving(true); setNote('जतन होत आहे… पान बंद करू नका.');
    try { if (await save(result.students)) { setFile(null); setNote(`${result.changed} विद्यार्थ्यांच्या पालकांचे नंबर जतन झाले.`); } else setNote('सर्व नंबर जतन झाले नाहीत. तीच फाइल पुन्हा निवडा; जतन झालेले नंबर पुन्हा भरले जाणार नाहीत.'); }
    finally { setSaving(false); }
  };
  return <section className="school-panel workflow-panel parent-mobile-import"><h2>{t('Fill parent mobile numbers from Excel', 'Excel मधून पालकांचे मोबाईल नंबर भरा')}</h2>
    <p>{t('Use your own class list. All sheets are read. Nothing is saved before you confirm.', 'तुमची वर्गयादी जशीच्या तशी निवडा. सर्व पाने वाचली जातात. खात्री केल्याशिवाय काहीही जतन होत नाही.')}</p>
    <label>{t('Choose Excel', 'Excel निवडा')}<input type="file" aria-label="Parent mobile Excel" accept=".xlsx,.xls,.csv" disabled={saving || busy} onChange={choose} /></label>
    {review && <><p><strong>{file.name}</strong>: {review.rows.length} विद्यार्थी</p>
      <ul><li><strong>{fresh}</strong> नवीन नंबर भरले जातील</li><li><strong>{review.count('same')}</strong> आधीच बरोबर आहेत</li>{changes > 0 && <li><strong>{changes}</strong> ठिकाणी आधी वेगळा नंबर आहे</li>}{problems.map(([state, label]) => review.count(state) > 0 && <li key={state}><strong>{review.count(state)}</strong> वगळले: {label}</li>)}</ul>
      {changes > 0 && <label className="review-ack"><input type="checkbox" checked={replace} onChange={e => setReplace(e.target.checked)} /> आधीचे {changes} नंबर Excel मधील नंबरने बदला</label>}
      {review.skippedSheets.length > 0 && <p role="alert">या पानांवर नाव व मोबाईल ही शीर्षके सापडली नाहीत: {review.skippedSheets.join(', ')}</p>}
      <details><summary>वगळलेले व वेगळे नंबर असलेले विद्यार्थी पाहा</summary><div className="table-scroll"><table><thead><tr><th>पान</th><th>GR</th><th>विद्यार्थी</th><th>कारण</th></tr></thead><tbody>{review.rows.filter(r => !['new', 'same'].includes(r.state)).map(r => <tr key={r.sheet + r.line}><td>{r.sheet} / {r.line}</td><td>{r.grNo || '—'}</td><td>{r.name}</td><td>{r.state === 'change' ? `आधी ${r.old}, Excel मध्ये ${r.mobile}` : problems.find(([s]) => s === r.state)?.[1]}</td></tr>)}</tbody></table></div></details>
      <button className="school-button" disabled={!total || saving || busy} onClick={confirm}>{total} नंबर जतन करा</button> <button disabled={saving} onClick={() => setFile(null)}>रद्द करा</button></>}
    <p role="status">{note}</p></section>;
}
