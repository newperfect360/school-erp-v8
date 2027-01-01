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
import { feeDues, money } from '../services/campus';
import { currentAcademicYear } from '../services/academicYears';
import { receiptFile, receiptPdf } from '../services/receiptPdf';
import { htmlToPdf } from '../services/htmlPdf';
import { documentHtml, sanitizeFormatHtml } from '../services/templates';
import { unpackImages } from '../services/documentImages';
import { uiText } from '../design/marathiUi';
import NoticePicker from '../components/NoticePicker';
import TeacherLinks from '../components/TeacherLinks';
import StudentTickPicker from '../components/StudentTickPicker';
import { withStaffSignatures } from '../services/staffSignatures';

const kinds = [['Absent', 'अनुपस्थित'], ['Present', 'उपस्थित'], ['Late', 'उशिरा'], ['Notice', 'सूचना'], ['Result', 'निकाल पत्रक'], ['Receipt', 'शुल्क पावती'], ['Dues', 'शुल्क बाकी'], ['Homework', 'गृहपाठ'], ['Document', 'दाखले']];
const moreText = {
  Receipt: ['[Fee] [Amount] received for [Student Name]. Receipt [Receipt], [Date]. - [School]', '[Student Name], इयत्ता [Class] यांचे [Fee] [Amount] मिळाले. पावती क्र. [Receipt], दिनांक [Date]. - [School]'],
  Dues: ['Fee due for [Student Name], Class [Class]: [Due] ([Fee]). Please contact the school office. - [School]', '[Student Name], इयत्ता [Class] यांचे शुल्क बाकी [Due] आहे ([Fee]). कृपया शाळेच्या कार्यालयाशी संपर्क साधा. - [School]'],
  Homework: ['Homework for [Student Name], Class [Class], [Date]: [Homework] - [School]', '[Student Name], इयत्ता [Class] - [Date] चा गृहपाठ: [Homework] - [School]'],
  Document: ['[Document] of [Student Name], number [Receipt]. - [School]', '[Student Name] यांचे [Document] सोबत जोडले आहे. क्रमांक [Receipt]. - [School]'],
};
const pdfKinds = ['Result', 'Receipt', 'Document'];
const resultText = ['Result sheet of [Student Name], Class [Class], [Exam]: [Marks] ([Percentage]%), [Result]. - [School]', '[Student Name], इयत्ता [Class] यांचे [Exam] निकाल पत्रक. एकूण गुण: [Marks] ([Percentage]%), निकाल: [Result]. - [School]'];
const showDate = value => value.split('-').reverse().join('/');

export default function ParentMessages({ settings = {}, initialKind = 'Absent', initialClass = '', initialDivision = '', initialDate, initialExam, initialYear, initialStudentIds, onNavigate }) {
  const { t, language } = useLanguage(), actor = useContext(CommunicationSession);
  const [auto, setAuto] = useState(false), [kindsOn, setKindsOn] = useState(autoKinds), [autoNote, setAutoNote] = useState(''), [marks] = useSharedRecords('attendance', 'erp_pro_attendance_records');
  useEffect(() => { let live = true; autoReady().then(value => live && setAuto(value)); return () => { live = false; }; }, []);
  const [fees] = useSharedRecords('fees', 'erp_pro_fee_ledger'), [structure] = useSharedRecords('fees', 'erp_pro_fee_structure', { kind: 'fee_structure' }), [concessions] = useSharedRecords('fees', 'erp_pro_fee_concessions', { kind: 'fee_concession' }), [homework] = useSharedRecords('homework', 'erp_pro_homework', { kind: 'homework', aliases: { homework: 'details' } }), [documents] = useSharedRecords('certificates', 'erp_pro_certificates');
  const [students] = useSharedRecords('students', 'erp_pro_students'), [results] = useSharedRecords('results', 'erp_pro_results'), [staff] = useSharedRecords('teachers', 'erp_pro_teachers');
  const workflow = readStored('erp_pro_message_settings', defaultWorkflow), mr = language === 'mr' ? 1 : 0;
  const template = kind => (moreText[kind] && moreText[kind][mr]) || workflow.templates?.[kind]?.[mr ? 'mr' : 'en'] || (kind === 'Result' ? resultText[mr] : kind === 'Notice' ? '' : messageTemplates[kind][mr]);
  const [kind, setKind] = useState(initialKind), [message, setMessage] = useState(template(initialKind)), [className, setClass] = useState(initialClass), [division, setDivision] = useState(initialDivision);
  const [date, setDate] = useState(initialDate || localDate()), [onlyIds, setOnlyIds] = useState(initialStudentIds), [history, setHistory] = useState(() => readStored(communicationKeys.history, [])), [testMobile, setTestMobile] = useState(''), [busy, setBusy] = useState(''), [tickIds, setTickIds] = useState([]), [groupTicks, setGroupTicks] = useState(initialClass ? [`${initialClass}/${initialDivision}`] : []);
  const year = initialYear || settings.academicYear || '2026-27', exams = [...new Set(results.filter(r => !r.archivedAt).map(r => r.exam))], [exam, setExam] = useState(initialExam || exams[0] || 'Unit Test');
  const active = students.filter(lifecycleActive), attendance = readStored('erp_pro_attendance', {})[date] || {}, schoolName = settings.schoolName || '';
  // What this message is about for one student: a receipt or document of the chosen date, the homework, or the dues.
  const dues = kind === 'Dues' ? new Map(feeDues({ students: active, ledger: fees, structure, concessions, year: currentAcademicYear(), today: localDate() }).map(d => [d.student.id, d])) : null;
  const subjects = s => kind === 'Receipt' ? fees.filter(f => f.studentId === s.id && f.receipt && !f.voidedAt && f.date === date) : kind === 'Document' ? documents.filter(d => d.studentId === s.id && d.html && !d.draft && d.issueDate === date) : kind === 'Homework' ? homework.filter(h => !h.archivedAt && h.date === date && h.className === s.className && (!h.division || h.division === s.division)) : kind === 'Dues' ? (dues.get(s.id)?.due > 0 ? [dues.get(s.id)] : []) : [];
  const everyone = kind === 'Document' ? students.filter(s => !s.archivedAt || documents.some(d => d.studentId === s.id && d.issueDate === date)) : active;
  const groupOf = s => `${s.className}/${s.division || ''}`, groups = [...new Set(active.map(groupOf))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const people = everyone.filter(s => (kind !== 'Notice' || onlyIds || groupTicks.includes(groupOf(s))) && (!tickIds.length || tickIds.includes(s.id)) && (kind === 'Notice' || (!className || s.className === className) && (!division || s.division === division)) && (!onlyIds || onlyIds.includes(s.id)) && (kind === 'Notice' || (moreText[kind] ? subjects(s).length : kind === 'Result' ? examRows(results, s, exam, year).length : attendance[s.id] === kind)));
  const textFor = s => {
    const values = { 'Student Name': mr ? s.student_name_mr || s.name : s.name, Class: [s.className, s.division].filter(Boolean).join('/'), Date: showDate(date), School: schoolName, Exam: mr ? examNames[exam] || exam : exam };
    if (kind === 'Result') { const r = resultSummary(examRows(results, s, exam, year)); Object.assign(values, { Marks: `${r.total}/${r.max}`, Percentage: r.percentage, Result: mr ? r.resultMr : r.pass ? 'Pass' : 'Fail' }); }
    if (moreText[kind]) { const item = subjectOf(s); if (!item) return '';
      if (kind === 'Receipt') Object.assign(values, { Fee: item.type, Amount: money(item.paid), Receipt: item.receipt });
      if (kind === 'Document') Object.assign(values, { Document: uiText(item.reason), Receipt: item.certificateNo });
      if (kind === 'Dues') Object.assign(values, { Due: money(item.due), Fee: item.heads.filter(h => h.due > 0).map(h => h.type).join(', ') });
      if (kind === 'Homework') Object.assign(values, { Homework: subjects(s).map(h => `${h.subject}: ${h.homework}${h.dueDate ? ` (${showDate(h.dueDate)} पर्यंत)` : ''}`).join('; ') }); }
    return message.replace(/\[([^\]]+)\]/g, (all, key) => String(values[key] ?? all));
  };
  // The demo never contacts the made-up numbers: it needs the tester's own number.
  const demo = !!actor?.development, contactOf = s => { const contact = parentContacts(s, s.primaryNotificationContact || 'father').find(c => c.mobile); return demo && contact ? { ...contact, mobile: normalizeParentMobile(testMobile) } : contact; };
  const keyFor = (s, id) => ['parent-send', kind, kind === 'Result' ? `${year}|${exam}` : date, kind === 'Notice' ? message.trim() : id, s.id].join('|'), sentKey = key => history.find(h => h.bulkKey === key);
  // Two receipts on one day go one after the other.
  const subjectOf = s => { const list = subjects(s); return pdfKinds.includes(kind) ? list.find(item => !sentKey(keyFor(s, item.id))) || list.at(-1) : list[0]; };
  const keyOf = s => keyFor(s, pdfKinds.includes(kind) && moreText[kind] ? subjectOf(s)?.id || '' : ''), done = s => sentKey(keyOf(s));
  const next = people.find(s => !done(s) && contactOf(s)?.mobile);
  const problem = !message.trim() ? t('Write the message first.', 'आधी संदेश लिहा.') : demo && !normalizeParentMobile(testMobile) ? t('Enter your own mobile number for the demo.', 'डेमोसाठी आधी तुमचा स्वतःचा मोबाईल क्रमांक टाका.') : '';
  const log = (s, channel, status) => {
    const contact = contactOf(s), record = communicationRecord(s, contact, date, channel, actor?.uid || 'local-review', { message: textFor(s), source: 'Parent messages', bulkKey: keyOf(s), status, failureReason: 'Device action; sending and delivery are not confirmed' });
    if (sharedOperationalEnabled) saveSharedCommunication(record).catch(() => notify('संदेश उघडला, पण नोंद जतन झाली नाही. इंटरनेट तपासा.'));
    else if (!writeStored(communicationKeys.history, [...readStored(communicationKeys.history, []), record])) return false;
    setHistory(rows => [...rows, record]); return true;
  };
  const open = (event, s, channel) => { if (problem || !contactOf(s)?.mobile || !log(s, channel, 'Composer requested')) { event.preventDefault(); notify(problem || 'पालकांचा वैध क्रमांक नाही.'); } };
  const pdfFor = async (s, item) => kind === 'Receipt' ? receiptPdf(item, s, settings, fees) : kind === 'Document' ? htmlToPdf(documentHtml(`<section class="document">${sanitizeFormatHtml(unpackImages(item))}</section>`, item.css)) : pdfFromJpegs([await canvasJpeg(await drawResultCard({ student: s, settings: withStaffSignatures(settings, staff, s), rows: examRows(results, s, exam, year), exam, year }))]);
  const pdfName = (s, item) => kind === 'Receipt' ? receiptFile(item) : kind === 'Document' ? `${item.certificateNo}.pdf` : resultFileName(s, exam);
  const pdfText = async blob => { const bytes = new Uint8Array(await blob.arrayBuffer()); let text = ''; for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(text); };
  const sendPdf = async s => {
    if (problem) return notify(problem); setBusy(s.id);
    try {
      const item = subjectOf(s), blob = await pdfFor(s, item);
      const how = await sharePdf(blob, pdfName(s, item), { mobile: contactOf(s).mobile, text: textFor(s) });
      if (how) log(s, 'pdf', how === 'download' ? 'PDF downloaded for manual attachment' : 'PDF share requested');
      if (how === 'download') notify('PDF डाउनलोड झाली. WhatsApp मध्ये पालकाच्या chat ला ती जोडा.');
      if (how === 'share') notify('WhatsApp मध्ये योग्य पालक निवडला आहे याची खात्री करा.');
    } catch (error) { notify(error.message); } finally { setBusy(''); }
  };
  const admin = ['Super Admin', 'Admin'].includes(actor?.role), waiting = people.filter(s => !done(s));
  const sendAll = async () => {
    if (problem) return notify(problem); if (!window.confirm(`${waiting.length} पालकांना WhatsApp संदेश लगेच पाठवायचे? पाठवल्यावर परत घेता येणार नाहीत.`)) return;
    setBusy('all'); setAutoNote('पाठवत आहे…');
    const items = waiting.map(s => { const base = { studentId: s.id, key: keyOf(s) }; if (moreText[kind]) { const item = subjectOf(s), text = textFor(s); return pdfKinds.includes(kind) ? { ...base, text, recordId: item.id, filename: pdfName(s, item), prepare: async () => ({ pdf: await pdfText(await pdfFor(s, item)) }) } : { ...base, text }; } if (kind === 'Result') { const rows = examRows(results, s, exam, year), r = resultSummary(rows); return { ...base, exam: examNames[exam] || exam, year, marks: `${r.total}/${r.max} (${r.percentage}%)`, result: r.resultMr, filename: resultFileName(s, exam), prepare: async () => { const bytes = new Uint8Array(await pdfFromJpegs([await canvasJpeg(await drawResultCard({ student: s, settings: withStaffSignatures(settings, staff, s), rows, exam, year }))]).arrayBuffer()); let text = ''; for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192)); return { pdf: btoa(text) }; } }; } return kind === 'Notice' ? base : { ...base, attendanceId: marks.find(m => m.studentId === s.id && m.date === date && m.submittedAt)?.id }; });
    try { setAutoNote(summary(await sendAutomatically({ kind, date: kind === 'Result' || moreText[kind] ? localDate() : date, items, text: textForNotice(), schoolName, onProgress: (a, b) => setAutoNote(`${a} / ${b} झाले…`) }))); }
    catch (error) { setAutoNote(`${error.results?.length ? summary(error.results) + '. ' : ''}${error.message} पुन्हा दाबल्यास आधी गेलेले संदेश दोनदा जाणार नाहीत.`); }
    finally { setBusy(''); setHistory(readStored(communicationKeys.history, [])); }
  };
  const textForNotice = () => message.replaceAll('[Date]', showDate(date)).replaceAll('[School]', schoolName);
  const toggle = async id => { const old = kindsOn, next = old.includes(id) ? old.filter(k => k !== id) : [...old, id]; setKindsOn(next); try { await saveAutoKinds(next); notify('सेटिंग जतन झाली.'); } catch (error) { setKindsOn(old); notify(error.message); } };
  const link = (s, channel, className, children) => <a className={className} href={communicationLink(channel, contactOf(s)?.mobile, textFor(s), navigator.userAgent) || undefined} target={channel === 'whatsapp' ? '_blank' : undefined} rel="noopener noreferrer" onClick={e => open(e, s, channel)}>{children}</a>;
  const main = pdfKinds.includes(kind) ? 'pdf' : 'whatsapp', sent = people.filter(done).length, classes = [...new Set(active.map(s => s.className))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return <div className="core-page parent-messages">
    <PageHeading eyebrow={t('PARENTS', 'पालक')} title={t('Message parents', 'पालकांना संदेश')} description={t('Choose what to send. WhatsApp opens with the message ready for each parent; you press Send.', 'काय पाठवायचे ते निवडा. प्रत्येक पालकासाठी WhatsApp संदेशासह उघडते; तिथे Send दाबा.')} />
    <div className="message-kinds" role="group" aria-label={t('Message type', 'संदेश प्रकार')}>{kinds.filter(([id]) => ({ Receipt: ["Fees"], Dues: ["Fees"], Homework: ["Homework"], Document: ["Formats", "Certificates"] }[id] || [""]).some(page => !page || actor?.modules?.includes(page))).map(([id, label]) => <button key={id} aria-pressed={kind === id} onClick={() => { setKind(id); setMessage(template(id)); setOnlyIds(undefined); }}>{t(id, label)}</button>)}</div>
    {kind === 'Notice' && <NoticePicker schoolName={schoolName} groups={groups} groupTicks={groupTicks} setGroupTicks={setGroupTicks} onMessage={setMessage} />}
    <section className="school-panel workflow-panel">{kind === 'Notice' && <h2>{t('3. Check the message', '३. संदेश तपासा')}</h2>}<div className="form-grid">
      {kind !== 'Notice' && <><label>{t('Class', 'इयत्ता')}<select aria-label={t('Message class', 'इयत्ता')} value={className} onChange={e => { setClass(e.target.value); setDivision(''); }}><option value="">{t('All classes', 'सर्व वर्ग')}</option>{classes.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>{t('Division', 'तुकडी')}<select aria-label={t('Message division', 'तुकडी')} value={division} onChange={e => setDivision(e.target.value)}><option value="">{t('All divisions', 'सर्व तुकड्या')}</option>{[...new Set(active.filter(s => !className || s.className === className).map(s => s.division).filter(Boolean))].map(d => <option key={d}>{d}</option>)}</select></label></>}
      {kind === 'Result' ? <label>{t('Exam', 'परीक्षा')}<select aria-label={t('Message exam', 'परीक्षा')} value={exam} onChange={e => setExam(e.target.value)}>{exams.map(v => <option key={v} value={v}>{mr ? examNames[v] || v : v}</option>)}</select></label> : kind !== 'Notice' && <label>{t('Date', 'दिनांक')}<input aria-label={t('Message date', 'दिनांक')} type="date" value={date} onChange={e => setDate(e.target.value || localDate())} /></label>}
      {demo && <label>{t('Your mobile (demo)', 'तुमचा मोबाईल (डेमोसाठी)')}<input aria-label={t('Demo mobile', 'डेमो मोबाईल')} inputMode="tel" placeholder="98XXXXXXXX" value={testMobile} onChange={e => setTestMobile(e.target.value)} /></label>}
    </div><label className="message-text">{t('Message', 'संदेश')}<textarea aria-label={t('Message text', 'संदेश मजकूर')} rows={kind === 'Notice' ? 7 : 4} value={message} placeholder={kind === 'Notice' ? t('Type the notice here', 'वर सूचनेवर खूण करा किंवा स्वतःची सूचना येथे लिहा.') : ''} onChange={e => setMessage(e.target.value)} /></label>
      {people[0] && message.trim() && <p className="message-sample"><b>{t('Example', 'उदाहरण')}:</b> {textFor(people[0])}</p>}</section>
    {admin && <TeacherLinks schoolName={schoolName} />}
    {(!moreText[kind] || auto) && <section className={`school-panel auto-panel ${auto ? 'is-on' : ''}`}><h2>{t('Automatic WhatsApp', 'आपोआप WhatsApp')} <span>{auto ? t('On', 'चालू') : t('Not set up', 'सेट केलेले नाही')}</span></h2>
      {auto ? <><p>{t('After Final Submit of today’s attendance, these messages go by themselves:', 'आजची उपस्थिती अंतिम सादर झाली की हे संदेश आपोआप जातात:')}</p><div className="auto-kinds">{kinds.slice(0, 3).map(([id, label]) => <label key={id}><input type="checkbox" disabled={!admin} checked={kindsOn.includes(id)} onChange={() => toggle(id)} />{t(id, label)}</label>)}</div><button className="school-button" disabled={!!busy || !waiting.length} onClick={sendAll}>{t('Send all now', 'सर्वांना आत्ता पाठवा')} ({waiting.length})</button></> : <p>{autoAvailable ? t('The school’s WhatsApp Business API keys are not on the server yet. Until then use the list below.', 'शाळेच्या WhatsApp Business API ची माहिती सर्व्हरवर भरलेली नाही. तोपर्यंत खालील यादीतून संदेश पाठवा.') : t('This demo never sends messages by itself.', 'डेमोमधून आपोआप संदेश जात नाहीत.')}</p>}
      {autoNote && <p role="status" className="auto-note">{autoNote}</p>}</section>}
    <details className="school-panel workflow-panel teacher-links"><summary><strong>{t('Choose only some students', 'फक्त ठरावीक विद्यार्थी निवडा')}{tickIds.length ? ` (${tickIds.length})` : ''}</strong></summary><StudentTickPicker students={active.filter(s => kind === 'Notice' ? groupTicks.includes(groupOf(s)) : (!className || s.className === className) && (!division || s.division === division))} selected={tickIds} onChange={setTickIds} label="ठरावीक विद्यार्थ्यांवर खूण करा (रिकामे ठेवल्यास वरील वर्गाचे सर्व)" />{tickIds.length > 0 && <button onClick={() => setTickIds([])}>खुणा काढा — सर्वांना पाठवा</button>}</details>
    {onlyIds && <button className="message-all" onClick={() => setOnlyIds(undefined)}>{t('Show all students', 'सर्व विद्यार्थी दाखवा')}</button>}
    {kind === 'Notice' && message.trim() && groupTicks.length > 0 && <section className="school-panel workflow-panel"><h2>{t('Class WhatsApp group: one Send', 'वर्गाचा WhatsApp ग्रुप असेल तर एकदाच Send')}</h2><p>{t('WhatsApp opens; choose the class group and press Send once.', 'WhatsApp उघडेल. वर्गाचा ग्रुप निवडा आणि एकदाच Send दाबा. ग्रुप नसेल तर खालील यादीतून एकेक पालकाला पाठवा.')}</p><div className="message-actions"><a className="message-link" href={`https://wa.me/?text=${encodeURIComponent(textForNotice())}`} target="_blank" rel="noopener noreferrer">{t('Send to group', 'ग्रुपला पाठवा')}</a></div></section>}
    {people.length ? <section className="school-panel message-list"><header><div><h2>{t('Parents', 'पालक')}: {people.length}</h2><p>{t('Opened', 'उघडलेले संदेश')}: {sent} / {people.length}</p></div>
      {next ? main === 'pdf' ? <button className="school-button" disabled={!!busy} onClick={() => sendPdf(next)}>{busy ? t('Preparing…', 'तयार होत आहे…') : `${t('Next PDF', 'पुढील PDF')}: ${studentDisplayName(next, language)}`}</button> : link(next, main, 'school-button', `${t('Next', 'पुढील')} WhatsApp: ${studentDisplayName(next, language)}`) : <strong className="message-finished">{sent ? t('All opened', 'सर्व संदेश उघडले') : problem || t('No valid parent numbers', 'पालकांचे वैध क्रमांक नाहीत')}</strong>}</header>
      <ul>{people.map(s => { const contact = contactOf(s); return <li key={s.id} className={done(s) ? 'is-done' : ''}><div><strong>{studentDisplayName(s, language)}</strong><p>{s.className}/{s.division || '—'} · {contact ? `${{ father: t('Father', 'वडील'), mother: t('Mother', 'आई'), emergency: t('Emergency', 'आपत्कालीन'), guardian: t('Guardian', 'संरक्षक'), primary: t('Parent', 'पालक'), alternate: t('Alternate', 'पर्यायी'), whatsapp: 'WhatsApp' }[contact.id] || contact.label} ${contact.mobile || ''}` : <b className="no-number">{t('No valid number', 'वैध क्रमांक नाही')}</b>}</p></div>{done(s) && <span className="school-status success"><Icon name="check" size={14} />{t('Opened', 'उघडला')}</span>}
        {contact ? <div className="message-actions">{pdfKinds.includes(kind) && <button disabled={!!busy} onClick={() => sendPdf(s)}>{busy === s.id ? '…' : 'PDF'}</button>}{link(s, 'whatsapp', 'message-link', 'WhatsApp')}</div> : <button onClick={() => onNavigate('Students', { studentId: s.id })}>{t('Add number', 'क्रमांक जोडा')}</button>}</li>; })}</ul></section>
      : <section className="school-panel message-empty"><Icon name="message" size={28} /><p>{moreText[kind] ? { Receipt: 'या दिनांकाची पावती नाही. वर दुसरी तारीख निवडा.', Dues: 'या वर्गात शुल्क बाकी नाही. बाकी मोजण्यासाठी आधी शुल्क रचना भरा.', Homework: 'या दिनांकाचा गृहपाठ नोंदवलेला नाही.', Document: 'या दिनांकाला दिलेला मंजूर दाखला नाही.' }[kind] : kind === 'Result' ? t('No saved marks for this exam and class.', 'या परीक्षेचे गुण अजून जतन केलेले नाहीत.') : kind === 'Notice' ? groupTicks.length ? t('No students in this class.', 'या वर्गात विद्यार्थी नाहीत.') : t('Tick a class above.', 'वर वर्गावर खूण करा.') : t('No student has this attendance status on this date. Final-submit attendance first.', 'या दिनांकाला अशी अंतिम उपस्थिती नोंद नाही. आधी उपस्थिती अंतिम सादर करा.')}</p><button onClick={() => onNavigate(...({ Result: ['Results'], Receipt: ['Fees'], Dues: ['Campus', { view: 'feeStructure' }], Homework: ['Homework'], Document: ['Formats'], Notice: ['Students'] }[kind] || ['Attendance', { initialClass: className, initialDivision: division }]))}>{moreText[kind] ? { Receipt: 'शुल्क उघडा', Dues: 'शुल्क रचना', Homework: 'गृहपाठ उघडा', Document: 'दाखले उघडा' }[kind] : kind === 'Result' ? t('Enter marks', 'गुण नोंदवा') : kind === 'Notice' ? t('Open students', 'विद्यार्थी उघडा') : t('Open attendance', 'उपस्थिती उघडा')}</button></section>}
    <p className="message-note">{t('“Opened” means the message was opened on this device. Delivery is not confirmed.', '“उघडला” म्हणजे संदेश या फोनवर उघडला. तो पोहोचल्याची खात्री WhatsApp मध्येच दिसते.')}</p>
  </div>;
}
