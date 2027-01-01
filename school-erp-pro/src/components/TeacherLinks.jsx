import { useState } from 'react';
import { useLanguage } from '../design/language';
import { classTeachersByClass, schoolClasses } from '../services/classTeachers';
import { communicationLink } from '../services/absenceCommunication';
import { teacherLink } from '../services/teacherLink';

const types = [['absent', 'अनुपस्थित', 'अनुपस्थित विद्यार्थ्यांच्या पालकांना संदेश'], ['result', 'निकाल पत्रक (PDF)', 'निकाल पत्रकाची PDF'], ['document', 'बोनाफाईड व इतर दाखले (PDF)', 'आज दिलेल्या दाखल्यांची PDF'], ['homework', 'गृहपाठ', 'आजचा गृहपाठ'], ['notice', 'सूचना', 'पालकांना सूचना']];

// For the office: sends each class teacher a link to the class's own message list.
export default function TeacherLinks({ schoolName }) {
  const { t } = useLanguage(), [note, setNote] = useState(''), [type, setType] = useState('absent');
  const classes = schoolClasses(), teachers = classTeachersByClass(classes);
  const text = group => `${schoolName ? schoolName + '\n' : ''}इयत्ता ${group}: ${types.find(([id]) => id === type)[2]} पाठवण्यासाठी ही लिंक उघडा आणि तुमच्या खात्याने लॉगिन करा.\n${teacherLink(location.origin, group, type)}`;
  const copy = async group => { try { await navigator.clipboard.writeText(teacherLink(location.origin, group, type)); setNote(`इयत्ता ${group} ची लिंक कॉपी झाली.`); } catch { setNote(teacherLink(location.origin, group, type)); } };
  return <details className="school-panel workflow-panel teacher-links"><summary><strong>{t('Send a link to class teachers', 'वर्गशिक्षकांना लिंक पाठवा')}</strong></summary>
    <p>{t('The teacher signs in from the link and sends messages from their own phone.', 'शिक्षक या लिंकवरून लॉगिन करून स्वतःच्या मोबाईलवरील WhatsApp किंवा SMS ने पालकांना संदेश पाठवतात.')}</p>
    <label>{t('What will the teacher send?', 'शिक्षक काय पाठवणार?')}<select aria-label="Teacher link type" value={type} onChange={e => { setType(e.target.value); setNote(''); }}>{types.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
    {type === 'document' && <p>दाखले पाहण्याची परवानगी असलेल्या खात्यालाच ही यादी दिसते. इतर वेळी दाखला कार्यालयातून थेट पाठवा.</p>}
    <ul className="teacher-link-list">{classes.map(group => { const teacher = teachers[group], href = teacher?.mobile && communicationLink('whatsapp', teacher.mobile, text(group)); return <li key={group}><span><strong>{group}</strong> · {teacher?.name || t('No class teacher', 'वर्गशिक्षक भरलेले नाहीत')}</span><div className="message-actions">{href ? <a className="message-link" href={href} target="_blank" rel="noopener noreferrer">{t('Send link', 'लिंक पाठवा')}</a> : teacher && <small>{t('No mobile number', 'मोबाईल नंबर नाही')}</small>}<button onClick={() => copy(group)}>{t('Copy link', 'लिंक कॉपी करा')}</button></div></li>; })}</ul>
    <p role="status" style={{ overflowWrap: 'anywhere' }}>{note}</p></details>;
}
