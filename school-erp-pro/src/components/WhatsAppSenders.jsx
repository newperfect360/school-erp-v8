import { useState } from 'react';

// Up to 5 WhatsApp sender numbers (e.g. one per class teacher / class group),
// so one restricted number does not stop all parent messages.
// Only display/mapping details are stored here. Actual sending uses the Meta
// WhatsApp Business numbers configured by the admin on the server
// (WHATSAPP_PHONE_NUMBER_IDS); keys/tokens are never entered in this form.
const MAX = 5;
const blank = () => ({ label: '', phoneNumber: '', phoneNumberId: '', classes: '' });
const toRow = s => ({ ...blank(), ...s, classes: Array.isArray(s?.classes) ? s.classes.join(', ') : (s?.classes || '') });
const toEntry = r => ({ label: r.label.trim(), phoneNumber: r.phoneNumber.trim(), phoneNumberId: r.phoneNumberId.trim(), classes: r.classes.split(',').map(c => c.trim()).filter(Boolean) });

export default function WhatsAppSenders({ rows = [], onSave }) {
  const [form, setForm] = useState(blank), [message, setMessage] = useState('');
  const entries = rows.slice(0, MAX);
  const save = async () => {
    const entry = toEntry(form);
    if (!entry.label) return setMessage('Sender चे नाव लिहा (उदा. वर्गशिक्षक नाव / वर्ग).');
    if (entry.phoneNumberId && !/^\d+$/.test(entry.phoneNumberId)) return setMessage('Phone Number ID फक्त अंकांत असावा (Meta WhatsApp Manager मधील ID).');
    if (entry.phoneNumber && !/^\+?[\d\s-]{10,16}$/.test(entry.phoneNumber)) return setMessage('वैध WhatsApp नंबर लिहा.');
    const next = form.id ? entries.map(r => r.id === form.id ? { ...entry, id: form.id } : toEntry(r)) : [...entries.map(toEntry), entry];
    if (next.length > MAX) return setMessage(`जास्तीत जास्त ${MAX} sender नंबर ठेवता येतात.`);
    if (await onSave(next.map((r, i) => ({ ...r, id: entries[i]?.id || crypto.randomUUID() })))) { setForm(blank()); setMessage('WhatsApp sender जतन झाला.'); }
  };
  return <section className="school-panel workflow-panel">
    <h2>WhatsApp Sender Numbers / WhatsApp पाठवणारे नंबर (जास्तीत जास्त ५)</h2>
    <p>प्रत्येक वर्गासाठी / वर्गशिक्षकासाठी वेगळा नंबर ठेवता येतो, म्हणजे एक नंबर बंद (block) झाला तरी इतर नंबरवरून पालकांना message जात राहतील. Message ची सुरुवात शाळेच्या नावानेच होईल, त्यापुढे वर्गशिक्षकाचे नाव दिसेल.</p>
    <p><strong>नोंद:</strong> प्रत्यक्ष message Meta WhatsApp Business च्या अधिकृत नंबरवरून जातात. ते नंबर admin ने server वर सेट करायचे असतात (WHATSAPP_PHONE_NUMBER_IDS). येथे कोणतीही key किंवा token टाकू नका — येथे फक्त नाव, नंबर आणि वर्गांची जुळणी जतन होते.</p>
    <div className="form-grid">
      <label>Sender नाव (वर्गशिक्षक / वर्ग)<input aria-label="WhatsApp sender label" value={form.label} placeholder="उदा. श्री. पवार सर — ९वी" onChange={e => setForm({ ...form, label: e.target.value })} /></label>
      <label>WhatsApp नंबर (दाखवण्यासाठी)<input aria-label="WhatsApp sender phone number" value={form.phoneNumber} placeholder="उदा. 94213 10664" onChange={e => setForm({ ...form, phoneNumber: e.target.value })} /></label>
      <label>Phone Number ID (Meta)<input aria-label="WhatsApp phone number id" value={form.phoneNumberId} placeholder="Meta WhatsApp Manager मधील ID" onChange={e => setForm({ ...form, phoneNumberId: e.target.value })} /></label>
      <label>नेमलेले वर्ग (स्वल्पविरामाने)<input aria-label="WhatsApp sender classes" value={form.classes} placeholder="उदा. 8, 9/A, 10" onChange={e => setForm({ ...form, classes: e.target.value })} /></label>
    </div>
    <button disabled={!form.id && entries.length >= MAX} onClick={save}>{form.id ? 'Sender बदला' : 'Sender जोडा'} ({entries.length}/{MAX})</button>
    {form.id && <button onClick={() => setForm(blank())}>रद्द करा</button>}
    {entries.map((row, i) => <article key={row.id || i}>
      <p><strong>{i + 1}. {row.label}</strong>{row.phoneNumber ? ` · ${row.phoneNumber}` : ''}{(Array.isArray(row.classes) ? row.classes : []).length ? ` · वर्ग: ${row.classes.join(', ')}` : ''}</p>
      <button onClick={() => setForm({ ...toRow(row), id: row.id })}>Edit sender</button>
      <button onClick={async () => { if (window.confirm('हा sender नंबर काढायचा का?')) await onSave(entries.filter((_, j) => j !== i).map(toEntry)); }}>Remove sender</button>
    </article>)}
    {!entries.length && <p>अजून sender नंबर जोडलेला नाही. पहिला नंबर जोडा.</p>}
    <p role="status">{message}</p>
  </section>;
}
