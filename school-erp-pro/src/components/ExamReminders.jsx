import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { notify } from './Feedback';
import { useLanguage } from '../design/language';
import { autoAvailable, sendAutomatically } from '../services/autoMessages';
import {
  buildExamReminders, loadExamReminders, mergeExamReminders, processDueReminders,
  saveExamReminders, showPaperDate, summarizeExamReminders,
} from '../services/examReminders';

// Exam paper reminders to parents — a section the Hall Tickets / exam page
// can drop in later: <ExamReminders exam={exam} students={students} settings={settings} />
// exam: { id?, name, className?, division?, subjects: [{ subject, date, startTime }] }
//
// Each paper gets two reminders (day before 18:00 IST, paper day 06:00 IST).
// There is no server cron in this stack, so queued jobs live on this device
// (localStorage erp_pro_exam_reminders) and are processed while the app is
// open — on mount and every minute — through /api/parent-messages kind
// 'Exam'. Until WhatsApp keys and the approved perfectedu_exam template
// (WHATSAPP_EXAM_TEMPLATE) are set, due reminders stay honestly 'queued',
// never shown as sent. The server log dedupes per paper+slot+student, so
// processing twice cannot double-send.
const statusLabel = (status, t) => ({
  scheduled: t('Scheduled', 'नियोजित'),
  queued: t('Queued (not sent yet)', 'रांगेत (अजून पाठवले नाही)'),
  sent: t('Sent', 'पाठवले'),
  failed: t('Failed', 'अयशस्वी'),
}[status] || status);

const showSendAt = sendAt => new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric',
  hour: 'numeric', minute: '2-digit', hour12: true,
}).format(new Date(sendAt));

export default function ExamReminders({ exam = {}, students = [], settings = {} }) {
  const { t } = useLanguage();
  const schoolName = settings.schoolName || settings.schoolNameMr || '';
  const schoolKey = settings.tenantId || settings.schoolId || '';
  const [stored, setStored] = useState(() => loadExamReminders({ schoolKey }));
  const [busy, setBusy] = useState(false);
  const processing = useRef(false);

  const plan = useMemo(
    () => buildExamReminders({ exam, students, schoolName }),
    [exam, students, schoolName],
  );
  const rows = useMemo(() => summarizeExamReminders(plan, stored), [plan, stored]);
  const storedForExam = stored.filter(job => job.examKey === plan.examKey);
  const counts = storedForExam.reduce((all, job) => ({ ...all, [job.status]: (all[job.status] || 0) + 1 }), {});

  const processDue = useCallback(async () => {
    if (processing.current) return;
    processing.current = true;
    try {
      const jobs = loadExamReminders({ schoolKey });
      if (!jobs.length) return;
      const { jobs: next, results } = await processDueReminders(jobs, {
        sendBatch: async (paperDate, batch) => {
          if (!autoAvailable) {
            return batch.map(() => ({ state: 'queued', reason: 'Demo/local mode — येथे WhatsApp जोडलेले नाही.' }));
          }
          return sendAutomatically({
            kind: 'Exam',
            date: paperDate,
            schoolName,
            items: batch.map(job => ({
              studentId: job.studentId,
              exam: job.examName,
              subject: job.subject,
              time: job.startTime || 'ठरलेल्या वेळेत',
              slot: job.slot,
              text: job.message,
              key: job.key,
            })),
          });
        },
      });
      if (results.length) {
        saveExamReminders(next, { schoolKey });
        setStored(next);
      }
    } catch {
      // A failed processing tick leaves jobs queued/scheduled for the next
      // tick; nothing is marked sent on error.
    } finally {
      processing.current = false;
    }
  }, [schoolKey, schoolName]);

  // Process on mount and every minute while this section is open. Jobs due
  // while the app was closed are picked up on the next open (or marked
  // failed once their उद्या/आज moment has passed — never sent late).
  useEffect(() => {
    processDue();
    const timer = setInterval(processDue, 60000);
    return () => clearInterval(timer);
  }, [processDue]);

  async function queueReminders() {
    if (!schoolName) { notify(t('Set the school name in Settings first.', 'आधी सेटिंग्जमध्ये शाळेचे नाव भरा.')); return; }
    if (!plan.jobs.length) { notify(t('No parents with a valid number for this exam yet.', 'या परीक्षेसाठी वैध क्रमांक असलेले पालक अजून नाहीत.')); return; }
    setBusy(true);
    try {
      const { jobs, added, updated } = mergeExamReminders(loadExamReminders({ schoolKey }), plan.jobs);
      if (!saveExamReminders(jobs, { schoolKey })) throw Error('save');
      setStored(jobs);
      notify(t(
        `Exam reminders queued: ${added} new, ${updated} updated. They go the day before at 6 pm and on the paper day at 6 am, while the app is open.`,
        `परीक्षा आठवणी रांगेत ठेवल्या: ${added} नवीन, ${updated} सुधारित. आदल्या दिवशी संध्याकाळी ६ व पेपरच्या दिवशी सकाळी ६ वाजता, ॲप उघडे असताना जातील.`,
      ));
      await processDue();
    } catch {
      notify(t('Could not save the reminders on this device. Nothing was queued.', 'या उपकरणावर आठवणी जतन झाल्या नाहीत. काहीही रांगेत ठेवले नाही.'));
    } finally {
      setBusy(false);
    }
  }

  const sample = plan.jobs[0]?.message;

  return <section className="school-panel workflow-panel">
    <h2>{t('Exam paper reminders to parents', 'पालकांना परीक्षा पेपर आठवणी')}</h2>
    <p>{t(
      'For every paper, parents get a WhatsApp reminder the day before at 6:00 pm and on the paper day at 6:00 am (IST), starting with the school name. Reminders are stored on this device and processed while the app is open — there is no server schedule yet. Until WhatsApp and the approved exam template are set up, due reminders stay queued, not sent.',
      'प्रत्येक पेपरसाठी पालकांना आदल्या दिवशी संध्याकाळी ६ व पेपरच्या दिवशी सकाळी ६ वाजता (IST) शाळेच्या नावाने सुरू होणारी WhatsApp आठवण जाईल. आठवणी या उपकरणावर जतन होतात व ॲप उघडे असताना पाठवल्या जातात — सर्व्हरवर वेळापत्रक अजून नाही. WhatsApp व मंजूर परीक्षा संदेश नमुना सेट होईपर्यंत आठवणी रांगेत राहतील, पाठवलेल्या नाहीत.',
    )}</p>
    {!schoolName && <p role="alert">{t('Set the school name in Settings first — every parent message starts with it.', 'आधी सेटिंग्जमध्ये शाळेचे नाव भरा — प्रत्येक पालक संदेश त्यानेच सुरू होतो.')}</p>}
    {plan.invalidPapers.length > 0 && <p role="alert">{t(
      `Papers without a valid date are skipped: ${plan.invalidPapers.map(p => p.subject || '?').join(', ')}`,
      `योग्य तारीख नसलेले पेपर वगळले: ${plan.invalidPapers.map(p => p.subject || '?').join(', ')}`,
    )}</p>}
    {rows.length ? <div style={{ overflowX: 'auto' }}>
      <table>
        <thead><tr>
          <th>{t('Paper', 'पेपर')}</th>
          <th>{t('Reminder', 'आठवण')}</th>
          <th>{t('Send time (IST)', 'पाठवण्याची वेळ (IST)')}</th>
          <th>{t('Parents', 'पालक')}</th>
          <th>{t('No number', 'क्रमांक नाही')}</th>
          <th>{t('Status', 'स्थिती')}</th>
        </tr></thead>
        <tbody>{rows.map(row => <tr key={`${row.subject}|${row.paperDate}|${row.slot}`}>
          <td>{row.subject} · {showPaperDate(row.paperDate)}{row.startTime ? ` · ${row.startTime}` : ''}</td>
          <td>{t(row.slotLabelEn, row.slotLabelMr)}</td>
          <td>{showSendAt(row.sendAt)}</td>
          <td>{row.recipientCount}</td>
          <td>{row.missingCount}</td>
          <td>{row.queued
            ? Object.entries(row.statusCounts).filter(([, n]) => n).map(([status, n]) => `${statusLabel(status, t)}: ${n}`).join(' · ')
            : t('Not queued yet', 'अजून रांगेत नाही')}</td>
        </tr>)}</tbody>
      </table>
    </div> : <p>{t('Add papers with dates to this exam to plan reminders.', 'आठवणींसाठी या परीक्षेत तारखांसह पेपर भरा.')}</p>}
    {plan.missing.length > 0 && <p role="status"><b>{t('Students without a valid parent number', 'वैध पालक क्रमांक नसलेले विद्यार्थी')} ({plan.missing.length}):</b>{' '}
      {plan.missing.map(s => s.studentName).join(', ')} — {t('fill their numbers in the student record, then queue again.', 'विद्यार्थी नोंदीत क्रमांक भरा, मग पुन्हा रांगेत ठेवा.')}</p>}
    {sample && <p><b>{t('Message preview', 'संदेश पूर्वावलोकन')}:</b> {sample}</p>}
    {storedForExam.length > 0 && <p role="status">{Object.entries(counts).map(([status, n]) => `${statusLabel(status, t)}: ${n}`).join(' · ')}</p>}
    <div className="import-actions">
      <button className="school-button" onClick={queueReminders} disabled={busy || !plan.jobs.length}>
        {busy ? t('Queueing…', 'रांगेत ठेवत आहे…') : t('Queue exam reminders', 'परीक्षा आठवणी रांगेत ठेवा')}
      </button>
      <button className="school-button secondary" onClick={processDue} disabled={busy}>
        {t('Process due reminders now', 'वेळ झालेल्या आठवणी आता पाठवा / तपासा')}
      </button>
    </div>
  </section>;
}
