import { useState } from 'react';
import { classTeacherNames, schoolClasses } from '../services/classTeachers';

// One WhatsApp number per class (up to 20). The number belongs to the class;
// the class teacher's name comes from the yearly assignment and signs the message.
// Only display/mapping details are stored here. Actual sending uses the Meta
// WhatsApp Business numbers configured by the admin on the server
// (WHATSAPP_PHONE_NUMBER_IDS); keys/tokens are never entered in this form.
const MAX = 20;
const blank = () => ({ label: '', phoneNumber: '', phoneNumberId: '', classes: '' });
const toRow = s => ({ ...blank(), ...s, classes: Array.isArray(s?.classes) ? s.classes.join(', ') : (s?.classes || '') });
const toEntry = r => ({ label: r.label.trim(), phoneNumber: r.phoneNumber.trim(), phoneNumberId: r.phoneNumberId.trim(), classes: r.classes.split(',').map(c => c.trim()).filter(Boolean) });

export default function WhatsAppSenders({ rows = [], onSave }) {
  const [form, setForm] = useState(blank), [message, setMessage] = useState('');
  const entries = rows.slice(0, MAX), classes = schoolClasses(), teachers = classTeacherNames(classes);
  const listOf = r => Array.isArray(r?.classes) ? r.classes : [];
  const numberFor = group => entries.find(r => listOf(r).includes(group)) || entries.find(r => listOf(r).includes(group.split('/')[0]));
  const save = async () => {
    const entry = toEntry(form);
    if (!entry.label) return setMessage('नंबरचे नाव लिहा (उदा. इयत्ता 9/A).');
    if (entry.phoneNumberId && !/^\d+$/.test(entry.phoneNumberId)) return setMessage('Phone Number ID फक्त अंकांत असावा (Meta WhatsApp Manager मधील ID).');
    if (entry.phoneNumber && !/^\+?[\d\s-]{10,16}$/.test(entry.phoneNumber)) return setMessage('वैध WhatsApp नंबर लिहा.');
    const next = form.id ? entries.map(r => r.id === form.id ? { ...entry, id: form.id } : toEntry(r)) : [...entries.map(toEntry), entry];
    if (next.length > MAX) return setMessage(`जास्तीत जास्त ${MAX} sender नंबर ठेवता येतात.`);
    if (await onSave(next.map((r, i) => ({ ...r, id: entries[i]?.id || crypto.randomUUID() })))) { setForm(blank()); setMessage('नंबर जतन झाला.'); }
  };
  return <section className="school-panel workflow-panel">
    <h2>प्रत्येक वर्गाचा WhatsApp नंबर</h2>
    <p>प्रत्येक वर्गाला स्वतंत्र नंबर देता येतो (जास्तीत जास्त २०). नंबर वर्गाचा राहतो; दरवर्षी वर्गशिक्षक बदलला की उपस्थिती → वर्गशिक्षक सेटिंग मध्ये नाव बदला. पुढील संदेशांत नवे नाव आपोआप येते.</p>
    <div className="table-scroll"><table><thead><tr><th>इयत्ता</th><th>वर्गशिक्षक</th><th>नंबर</th><th></th></tr></thead><tbody>{classes.map(group => { const row = numberFor(group); return <tr key={group}><td>{group}</td><td>{teachers[group] || 'नाव भरलेले नाही'}</td><td>{row ? row.phoneNumber || row.label : 'अजून नाही'}</td><td><button style={{ whiteSpace: 'nowrap' }} onClick={() => { setMessage(''); setForm(row ? { ...toRow(row), id: row.id } : { ...blank(), label: `इयत्ता ${group}`, classes: group }); document.getElementById('whatsapp-sender-form')?.scrollIntoView({ block: 'center' }); }}>{row ? 'बदला' : 'जोडा'}</button></td></tr>; })}</tbody></table></div>
    <p><strong>नोंद:</strong> प्रत्यक्ष message Meta WhatsApp Business च्या अधिकृत नंबरवरून जातात. ते नंबर admin ने सर्व्हरवर सेट करायचे असतात (WHATSAPP_PHONE_NUMBER_IDS). येथे कोणतीही key किंवा token टाकू नका — येथे फक्त नाव, नंबर आणि वर्गांची जुळणी जतन होते.</p>
    <div className="form-grid" id="whatsapp-sender-form">
      <label>नंबरचे नाव (वर्ग)<input aria-label="WhatsApp sender label" value={form.label} placeholder="उदा. इयत्ता 9/A" onChange={e => setForm({ ...form, label: e.target.value })} /></label>
      <label>WhatsApp नंबर (दाखवण्यासाठी)<input aria-label="WhatsApp sender phone number" value={form.phoneNumber} placeholder="98XXXXXXXX" onChange={e => setForm({ ...form, phoneNumber: e.target.value })} /></label>
      <label>Phone Number ID (Meta)<input aria-label="WhatsApp phone number id" value={form.phoneNumberId} placeholder="Meta WhatsApp Manager मधील ID" onChange={e => setForm({ ...form, phoneNumberId: e.target.value })} /></label>
      <label>नेमलेले वर्ग (स्वल्पविरामाने; शाळेच्या मुख्य नंबरसाठी रिकामे ठेवा)<input aria-label="WhatsApp sender classes" value={form.classes} placeholder="उदा. 8, 9/A, 10" onChange={e => setForm({ ...form, classes: e.target.value })} /></label>
    </div>
    <button disabled={!form.id && entries.length >= MAX} onClick={save}>{form.id ? 'नंबर बदला' : 'नंबर जोडा'} ({entries.length}/{MAX})</button>
    {form.id && <button onClick={() => setForm(blank())}>रद्द करा</button>}
    {entries.map((row, i) => <article key={row.id || i}>
      <p><strong>{i + 1}. {row.label}</strong>{row.phoneNumber ? ` · ${row.phoneNumber}` : ''}{(Array.isArray(row.classes) ? row.classes : []).length ? ` · वर्ग: ${row.classes.join(', ')}` : ''}</p>
      <button onClick={() => setForm({ ...toRow(row), id: row.id })}>बदला</button>
      <button onClick={async () => { if (window.confirm('हा sender नंबर काढायचा का?')) await onSave(entries.filter((_, j) => j !== i).map(toEntry)); }}>काढा</button>
    </article>)}
    {!entries.length && <p>अजून sender नंबर जोडलेला नाही. पहिला नंबर जोडा.</p>}
    <p role="status">{message}</p>
  </section>;
}
