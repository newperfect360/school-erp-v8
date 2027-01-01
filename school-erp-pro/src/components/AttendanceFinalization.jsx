import { useContext, useState } from 'react';
import { CommunicationSession } from '../backend/CommunicationSession';
import { studentDisplayName, useLanguage } from '../design/language';
import { readStored } from '../storage';
import { reviewAttendance, finalizeAttendance } from '../services/attendanceAutomationStore';
export default function AttendanceFinalization({ year, standard, division, date, onSaved }) {
  const { language, t } = useLanguage();
  const nameOf = row => studentDisplayName(readStored('erp_pro_students', []).find(s => String(s.id) === String(row.id)) || row, language);
  const actor = useContext(CommunicationSession), [review,setReview] = useState(null), [message,setMessage] = useState('');
  return <section className="school-panel workflow-panel"><h3>Draft → Review → Final Submit</h3><p>Ticks save drafts only. Final Submit commits the entire selected class/division and prepares configured dry-run messages once. Live sending is OFF.</p>
    <button onClick={() => { try { setReview(reviewAttendance(year, standard, division, date)); setMessage(''); } catch(error) { setReview(null); setMessage(error.message); } }}>Review attendance</button>
    {review && <><p>{review.year} · {review.standard}/{review.division} · {review.date}</p><ul>{review.rows.map(row => <li key={row.id}>{nameOf(row)} · {row.status} {row.arrivalTime} {row.reason}</li>)}</ul><button onClick={() => { try { if (year !== review.year || standard !== review.standard || division !== review.division || date !== review.date) throw Error('Selection changed. Review again.'); const result=finalizeAttendance(review,actor?.uid); setReview(null); setMessage(result.repeated ? t('Attendance was already submitted. Nothing was sent twice.', 'ही उपस्थिती आधीच अंतिम सादर झाली आहे. संदेश दोनदा जात नाही.') : t('Attendance submitted. Send messages to parents from "Send messages to parents".', 'उपस्थिती अंतिम सादर झाली. पालकांना संदेश "पालकांना संदेश पाठवा" येथून पाठवा.')); onSaved(); } catch(error) { setMessage(error.message); } }}>Final Submit attendance</button></>}
    <p role="status">{message}</p></section>;
}
