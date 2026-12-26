import { useContext, useEffect, useState } from 'react';
import { CommunicationSession } from '../backend/CommunicationSession';
import { sharedOperationalEnabled } from '../backend/sharedReadCache';
import { saveSharedCommunication } from '../backend/sharedCommunication';
import { useSharedRecords } from '../backend/useSharedRecords';
import Icon from '../components/Icon';
import { notify } from '../components/Feedback';
import { PageHeading } from '../design/SchoolUI';
import { studentDisplayName, useLanguage } from '../design/language';
import { communicationKeys, communicationLink, communicationRecord, normalizeParentMobile, parentContacts } from '../services/absenceCommunication';
import { defaultWorkflow, messageTemplates } from '../services/messageWorkflow';
import { autoAvailable, autoKinds, autoReady, saveAutoKinds, sendAutomatically, summary } from '../services/autoMessages';
import { pdfFromJpegs, sharePdf } from '../services/pdf';
import { canvasJpeg, drawResultCard, examNames, examRows, resultFileName, resultSummary } from '../services/resultCard';
import { lifecycleActive } from '../services/studentLifecycle';
import { localDate, readStored, writeStored } from '../storage';

const kinds = [['Absent', 'अनुपस्थित'], ['Present', 'उपस्थित'], ['Late', 'उशिरा'], ['Notice', 'सूचना'], ['Result', 'निकाल पत्रक']];
const resultText = ['Result sheet of [Student Name], Class [Class], [Exam]: [Marks] ([Percentage]%), [Result]. - [School]', '[Student Name], इयत्ता [Class] यांचे [Exam] निकाल पत्रक. एकूण गुण: [Marks] ([Percentage]%), निकाल: [Result]. - [School]'];
const showDate = value => value.split('-').reverse().join('/');

export default function ParentMessages({ settings = {}, initialKind = 'Absent', initialClass = '', initialDivision = '', initialDate, initialExam, initialYear, initialStudentIds, onNavigate }) {
  const { t, language } = useLanguage(), actor = useContext(CommunicationSession);
  const [auto, setAuto] = useState(false), [kindsOn, setKindsOn] = useState(autoKinds), [autoNote, setAutoNote] = useState(''), [marks] = useSharedRecords('attendance', 'erp_pro_attendance_records');
  useEffect(() => { let live = true; autoReady().then(value => live && setAuto(value)); return () => { live = false; }; }, []);
  const [students] = useSharedRecords('students', 'erp_pro_students'), [results] = useSharedRecords('results', 'erp_pro_results');
  const workflow = readStored('erp_pro_message_settings', defaultWorkflow), mr = language === 'mr' ? 1 : 0;
  const template = kind => workflow.templates?.[kind]?.[mr ? 'mr' : 'en'] || (kind === 'Result' ? resultText[mr] : kind === 'Notice' ? '' : messageTemplates[kind][mr]);
  const [kind, setKind] = useState(initialKind), [message, setMessage] = useState(template(initialKind)), [className, setClass] = useState(initialClass), [division, setDivision] = useState(initialDivision);
  const [date, setDate] = useState(initialDate || localDate()), [onlyIds, setOnlyIds] = useState(initialStudentIds), [history, setHistory] = useState(() => readStored(communicationKeys.history, [])), [testMobile, setTestMobile] = useState(''), [busy, setBusy] = useState('');
  const year = initialYear || settings.academicYear || '2026-27', exams = [...new Set(results.filter(r => !r.archivedAt).map(r => r.exam))], [exam, setExam] = useState(initialExam || exams[0] || 'Unit Test');
  const enabled = channel => (workflow.channels || defaultWorkflow.channels).some(c => c.id === channel && c.enabled);
  const active = students.filter(lifecycleActive), attendance = readStored('erp_pro_attendance', {})[date] || {}, schoolName = settings.schoolName || '';
  const people = active.filter(s => (!className || s.className === className) && (!division || s.division === division) && (!onlyIds || onlyIds.includes(s.id)) && (kind === 'Notice' || (kind === 'Result' ? examRows(results, s, exam, year).length : attendance[s.id] === kind)));
  const textFor = s => {
    const values = { 'Student Name': mr ? s.student_name_mr || s.name : s.name, Class: [s.className, s.division].filter(Boolean).join('/'), Date: showDate(date), School: schoolName, Exam: mr ? examNames[exam] || exam : exam };
    if (kind === 'Result') { const r = resultSummary(examRows(results, s, exam, year)); Object.assign(values, { Marks: `${r.total}/${r.max}`, Percentage: r.percentage, Result: mr ? r.resultMr : r.pass ? 'Pass' : 'Fail' }); }
    return message.replace(/\[([^\]]+)\]/g, (all, key) => String(values[key] ?? all));
  };
  // The demo never contacts the made-up numbers: it needs the tester's own number.
  const demo = !!actor?.development, contactOf = s => { const contact = parentContacts(s, s.primaryNotificationContact || 'father').find(c => c.mobile); return demo && contact ? { ...contact, mobile: normalizeParentMobile(testMobile) } : contact; };
  const keyOf = s => ['parent-send', kind, kind === 'Result' ? `${year}|${exam}` : date, kind === 'Notice' ? message.trim() : '', s.id].join('|'), done = s => history.find(h => h.bulkKey === keyOf(s));
  const next = people.find(s => !done(s) && contactOf(s)?.mobile);
  const problem = !message.trim() ? t('Write the message first.', 'आधी संदेश लिहा.') : demo && !normalizeParentMobile(testMobile) ? t('Enter your own mobile number for the demo.', 'Demo साठी आधी तुमचा स्वतःचा मोबाइल क्रमांक टाका.') : '';
  const log = (s, channel, status) => {
    const contact = contactOf(s), record = communicationRecord(s, contact, date, channel, actor?.uid || 'local-review', { message: textFor(s), source: 'Parent messages', bulkKey: keyOf(s), status, failureReason: 'Device action; sending and delivery are not confirmed' });
    if (sharedOperationalEnabled) saveSharedCommunication(record).catch(() => notify('संदेश उघडला, पण नोंद जतन झाली नाही. इंटरनेट तपासा.'));
    else if (!writeStored(communicationKeys.history, [...readStored(communicationKeys.history, []), record])) return false;
    setHistory(rows => [...rows, record]); return true;
  };
  const open = (event, s, channel) => { if (problem || !contactOf(s)?.mobile || !log(s, channel, 'Composer requested')) { event.preventDefault(); notify(problem || 'पालकांचा वैध क्रमांक नाही.'); } };
  const sendPdf = async s => {
    if (problem) return notify(problem); setBusy(s.id);
    try {
      const canvas = await drawResultCard({ student: s, settings, rows: examRows(results, s, exam, year), exam, year }), how = await sharePdf(pdfFromJpegs([await canvasJpeg(canvas)]), resultFileName(s, exam), { mobile: contactOf(s).mobile, text: textFor(s) });
      if (how) log(s, 'pdf', how === 'download' ? 'PDF downloaded for manual attachment' : 'PDF share requested');
      if (how === 'download') notify('PDF डाउनलोड झाली. WhatsApp मध्ये पालकाच्या chat ला ती जोडा.');
      if (how === 'share') notify('WhatsApp मध्ये योग्य पालक निवडला आहे याची खात्री करा.');
    } catch (error) { notify(error.message); } finally { setBusy(''); }
  };
  const admin = ['Super Admin', 'Admin'].includes(actor?.role), waiting = people.filter(s => !done(s));
  const sendAll = async () => {
    if (problem) return notify(problem); if (!window.confirm(`${waiting.length} पालकांना WhatsApp संदेश लगेच पाठवायचे? पाठवल्यावर परत घेता येणार नाहीत.`)) return;
    setBusy('all'); setAutoNote('पाठवत आहे…');
    const items = waiting.map(s => { const base = { studentId: s.id, key: keyOf(s) }; if (kind === 'Result') { const rows = examRows(results, s, exam, year), r = resultSummary(rows); return { ...base, exam: examNames[exam] || exam, year, marks: `${r.total}/${r.max} (${r.percentage}%)`, result: r.resultMr, filename: resultFileName(s, exam), prepare: async () => { const bytes = new Uint8Array(await pdfFromJpegs([await canvasJpeg(await drawResultCard({ student: s, settings, rows, exam, year }))]).arrayBuffer()); let text = ''; for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192)); return { pdf: btoa(text) }; } }; } return kind === 'Notice' ? base : { ...base, attendanceId: marks.find(m => m.studentId === s.id && m.date === date && m.submittedAt)?.id }; });
    try { setAutoNote(summary(await sendAutomatically({ kind, date: kind === 'Result' ? localDate() : date, items, text: textForNotice(), schoolName, onProgress: (a, b) => setAutoNote(`${a} / ${b} झाले…`) }))); }
    catch (error) { setAutoNote(`${error.results?.length ? summary(error.results) + '. ' : ''}${error.message} पुन्हा दाबल्यास आधी गेलेले संदेश दोनदा जाणार नाहीत.`); }
    finally { setBusy(''); setHistory(readStored(communicationKeys.history, [])); }
  };
  const textForNotice = () => message.replaceAll('[Date]', showDate(date)).replaceAll('[School]', schoolName);
  const toggle = async id => { const old = kindsOn, next = old.includes(id) ? old.filter(k => k !== id) : [...old, id]; setKindsOn(next); try { await saveAutoKinds(next); notify('सेटिंग जतन झाली.'); } catch (error) { setKindsOn(old); notify(error.message); } };
  const link = (s, channel, className, children) => <a className={className} href={communicationLink(channel, contactOf(s)?.mobile, textFor(s), navigator.userAgent) || undefined} target={channel === 'whatsapp' ? '_blank' : undefined} rel="noopener noreferrer" onClick={e => open(e, s, channel)}>{children}</a>;
  const main = kind === 'Result' ? 'pdf' : enabled('whatsapp') ? 'whatsapp' : 'sms', sent = people.filter(done).length, classes = [...new Set(active.map(s => s.className))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return <div className="core-page parent-messages">
    <PageHeading eyebrow={t('PARENTS', 'पालक')} title={t('Message parents', 'पालकांना संदेश')} description={t('Choose what to send. WhatsApp or SMS opens with the message ready for each parent; you press Send.', 'काय पाठवायचे ते निवडा. प्रत्येक पालकासाठी WhatsApp किंवा SMS संदेशासह उघडते; तिथे Send दाबा.')} />
    <div className="message-kinds" role="group" aria-label="Message type">{kinds.map(([id, label]) => <button key={id} aria-pressed={kind === id} onClick={() => { setKind(id); setMessage(template(id)); setOnlyIds(undefined); }}>{t(id, label)}</button>)}</div>
    <section className="school-panel workflow-panel"><div className="form-grid">
      <label>{t('Class', 'इयत्ता')}<select aria-label="Message class" value={className} onChange={e => { setClass(e.target.value); setDivision(''); }}><option value="">{t('All classes', 'सर्व वर्ग')}</option>{classes.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>{t('Division', 'तुकडी')}<select aria-label="Message division" value={division} onChange={e => setDivision(e.target.value)}><option value="">{t('All divisions', 'सर्व तुकड्या')}</option>{[...new Set(active.filter(s => !className || s.className === className).map(s => s.division).filter(Boolean))].map(d => <option key={d}>{d}</option>)}</select></label>
      {kind === 'Result' ? <label>{t('Exam', 'परीक्षा')}<select aria-label="Message exam" value={exam} onChange={e => setExam(e.target.value)}>{exams.map(v => <option key={v} value={v}>{mr ? examNames[v] || v : v}</option>)}</select></label> : <label>{t('Date', 'दिनांक')}<input aria-label="Message date" type="date" value={date} onChange={e => setDate(e.target.value || localDate())} /></label>}
      {demo && <label>{t('Your mobile (demo)', 'तुमचा मोबाइल (demo साठी)')}<input aria-label="Demo mobile" inputMode="tel" placeholder="98XXXXXXXX" value={testMobile} onChange={e => setTestMobile(e.target.value)} /></label>}
    </div><label className="message-text">{t('Message', 'संदेश')}<textarea aria-label="Message text" rows={4} value={message} placeholder={kind === 'Notice' ? t('Type the notice here', 'सूचना येथे लिहा. उदा. उद्या शाळेला सुट्टी आहे.') : ''} onChange={e => setMessage(e.target.value)} /></label>
      {people[0] && message.trim() && <p className="message-sample"><b>{t('Example', 'उदाहरण')}:</b> {textFor(people[0])}</p>}</section>
    <section className={`school-panel auto-panel ${auto ? 'is-on' : ''}`}><h2>{t('Automatic WhatsApp', 'आपोआप WhatsApp')} <span>{auto ? t('On', 'चालू') : t('Not set up', 'सेट केलेले नाही')}</span></h2>
      {auto ? <><p>{t('After Final Submit of today’s attendance, these messages go by themselves:', 'आजची उपस्थिती अंतिम सबमिट झाली की हे संदेश आपोआप जातात:')}</p><div className="auto-kinds">{kinds.slice(0, 3).map(([id, label]) => <label key={id}><input type="checkbox" disabled={!admin} checked={kindsOn.includes(id)} onChange={() => toggle(id)} />{t(id, label)}</label>)}</div><button className="school-button" disabled={!!busy || !waiting.length} onClick={sendAll}>{t('Send all now', 'सर्वांना आत्ता पाठवा')} ({waiting.length})</button></> : <p>{autoAvailable ? t('The school’s WhatsApp Business API keys are not on the server yet. Until then use the list below.', 'शाळेच्या WhatsApp Business API ची माहिती server वर भरलेली नाही. तोपर्यंत खालील यादीतून संदेश पाठवा.') : t('This demo never sends messages by itself.', 'Demo मधून आपोआप संदेश जात नाहीत.')}</p>}
      {autoNote && <p role="status" className="auto-note">{autoNote}</p>}</section>
    {onlyIds && <button className="message-all" onClick={() => setOnlyIds(undefined)}>{t('Show all students', 'सर्व विद्यार्थी दाखवा')}</button>}
    {people.length ? <section className="school-panel message-list"><header><div><h2>{t('Parents', 'पालक')}: {people.length}</h2><p>{t('Opened', 'उघडलेले संदेश')}: {sent} / {people.length}</p></div>
      {next ? main === 'pdf' ? <button className="school-button" disabled={!!busy} onClick={() => sendPdf(next)}>{busy ? t('Preparing…', 'तयार होत आहे…') : `${t('Next PDF', 'पुढील PDF')}: ${studentDisplayName(next, language)}`}</button> : link(next, main, 'school-button', `${t('Next', 'पुढील')} ${main === 'sms' ? 'SMS' : 'WhatsApp'}: ${studentDisplayName(next, language)}`) : <strong className="message-finished">{sent ? t('All opened', 'सर्व संदेश उघडले') : problem || t('No valid parent numbers', 'पालकांचे वैध क्रमांक नाहीत')}</strong>}</header>
      <ul>{people.map(s => { const contact = contactOf(s); return <li key={s.id} className={done(s) ? 'is-done' : ''}><div><strong>{studentDisplayName(s, language)}</strong><p>{s.className}/{s.division || '—'} · {contact ? `${{ father: t('Father', 'वडील'), mother: t('Mother', 'आई') }[contact.id] || contact.label} ${contact.mobile || ''}` : <b className="no-number">{t('No valid number', 'वैध क्रमांक नाही')}</b>}</p></div>{done(s) && <span className="school-status success"><Icon name="check" size={14} />{t('Opened', 'उघडला')}</span>}
        {contact ? <div className="message-actions">{kind === 'Result' && <button disabled={!!busy} onClick={() => sendPdf(s)}>{busy === s.id ? '…' : 'PDF'}</button>}{enabled('whatsapp') && link(s, 'whatsapp', 'message-link', 'WhatsApp')}{enabled('sms') && link(s, 'sms', 'message-link', 'SMS')}</div> : <button onClick={() => onNavigate('Students', { studentId: s.id })}>{t('Add number', 'क्रमांक जोडा')}</button>}</li>; })}</ul></section>
      : <section className="school-panel message-empty"><Icon name="message" size={28} /><p>{kind === 'Result' ? t('No saved marks for this exam and class.', 'या परीक्षेचे गुण अजून जतन केलेले नाहीत.') : kind === 'Notice' ? t('No students in this class.', 'या वर्गात विद्यार्थी नाहीत.') : t('No student has this attendance status on this date. Final-submit attendance first.', 'या दिनांकाला अशी अंतिम उपस्थिती नोंद नाही. आधी उपस्थिती अंतिम सबमिट करा.')}</p><button onClick={() => onNavigate(kind === 'Result' ? 'Results' : 'Attendance')}>{kind === 'Result' ? t('Enter marks', 'गुण नोंदवा') : t('Open attendance', 'उपस्थिती उघडा')}</button></section>}
    <p className="message-note">{t('“Opened” means the message was opened on this device. Delivery is not confirmed.', '“उघडला” म्हणजे संदेश या फोनवर उघडला. तो पोहोचल्याची खात्री WhatsApp किंवा SMS मध्येच दिसते.')}</p>
  </div>;
}
