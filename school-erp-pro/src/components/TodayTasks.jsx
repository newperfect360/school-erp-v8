import { useContext } from 'react';
import { CommunicationSession } from '../backend/CommunicationSession';
import { studentDisplayName, useLanguage } from '../design/language';
import { communicationKeys, communicationLink } from '../services/absenceCommunication';
import { daySchedule } from '../services/attendanceAutomation';
import { configForAttendance } from '../services/attendanceAutomationStore';
import { classTeachersByClass } from '../services/classTeachers';
import { calendarEvent } from '../services/schoolOverview';
import { teacherLink } from '../services/teacherLink';
import { todayTasks } from '../services/todayTasks';
import { localDate, readStored } from '../storage';

// The morning list for the office: what is still open today, with the next step beside it.
export default function TodayTasks({ onNavigate, allowed, schoolName = '' }) {
  const { t, language } = useLanguage(), actor = useContext(CommunicationSession);
  if (!allowed('Attendance') || !allowed('Communications') || !['Super Admin', 'Admin', 'Headmaster'].includes(actor?.role)) return null;
  const today = localDate(), next = new Date(`${today}T12:00:00Z`); next.setUTCDate(next.getUTCDate() + 1);
  const tomorrow = next.toISOString().slice(0, 10), holiday = !!daySchedule(today, configForAttendance()).closed;
  const { pending, untold, long } = todayTasks({ students: readStored('erp_pro_students', []), attendance: readStored('erp_pro_attendance', {}), history: readStored(communicationKeys.history, []), today, holiday });
  const teachers = classTeachersByClass(pending.map(p => p.group)), exams = readStored('erp_pro_calendar', []).map(calendarEvent).filter(e => e.date === tomorrow && /exam|परीक्षा/i.test(`${e.type} ${e.title}`));
  const remind = group => `${schoolName ? schoolName + '\n' : ''}इयत्ता ${group} ची आजची उपस्थिती अजून पूर्ण भरलेली नाही. कृपया ही लिंक उघडून उपस्थिती सादर करा.\n${teacherLink(location.origin, group, 'attendance')}`;
  const open = group => { const [initialClass, initialDivision] = group.split('/'); onNavigate('Attendance', { initialClass, initialDivision }); };
  const clear = !pending.length && !untold.length && !long.length && !exams.length;
  return <section className="home-block today-tasks"><h2>{t('To do today', 'आजची कामे')}</h2>
    {clear && <p>{holiday ? t('Today is a holiday.', 'आज सुट्टी आहे.') : t('Nothing is pending.', 'सर्व कामे पूर्ण आहेत.')}</p>}
    {pending.length > 0 && <details open><summary><b>{pending.length}</b> {t('classes: attendance is not complete', 'वर्गांची उपस्थिती बाकी')}</summary><ul>{pending.map(({ group, left }) => { const teacher = teachers[group], href = teacher?.mobile && communicationLink('whatsapp', teacher.mobile, remind(group)); return <li key={group}><span><strong>{group}</strong> · {left} {t('left', 'विद्यार्थी बाकी')}<small>{teacher?.name || t('No class teacher', 'वर्गशिक्षक भरलेले नाहीत')}</small></span><div>{href && <a href={href} target="_blank" rel="noopener noreferrer">{t('Remind', 'आठवण पाठवा')}</a>}<button onClick={() => open(group)}>{t('Open', 'उघडा')}</button></div></li>; })}</ul></details>}
    {untold.length > 0 && <div className="today-row"><span><b>{untold.length}</b> {t('absent: parents not messaged yet', 'अनुपस्थित: पालकांना संदेश बाकी')}</span><button onClick={() => onNavigate('Communications', { view: 'send', initialKind: 'Absent', initialStudentIds: untold.map(s => s.id) })}>{t('Send messages', 'संदेश पाठवा')}</button></div>}
    {long.length > 0 && <details><summary><b>{long.length}</b> {t('absent 3 days or more', 'विद्यार्थी ३ किंवा जास्त दिवस सलग गैरहजर')}</summary><ul>{long.slice(0, 10).map(({ student, days }) => <li key={student.id}><span><strong>{studentDisplayName(student, language)}</strong><small>{student.className}/{student.division || '—'} · {days} {t('days', 'दिवस')}</small></span></li>)}</ul>{allowed('LongAbsence') && <button onClick={() => onNavigate('LongAbsence', { initialMinimum: 3 })}>{t('Message these parents', 'या पालकांना संदेश पाठवा')}</button>}</details>}
    {exams.map(e => <div className="today-row" key={e.id || e.title}><span>{t('Tomorrow', 'उद्या')}: <b>{e.title}</b></span><button onClick={() => onNavigate('Communications', { view: 'send', initialKind: 'Notice' })}>{t('Send notice', 'सूचना पाठवा')}</button></div>)}
  </section>;
}
