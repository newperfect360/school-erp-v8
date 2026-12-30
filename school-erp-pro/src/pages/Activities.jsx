import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CommunicationSession } from '../backend/CommunicationSession';
import { useSharedRecords } from '../backend/useSharedRecords';
import { notify } from '../components/Feedback';
import Icon from '../components/Icon';
import { PageHeading, EmptyState } from '../design/SchoolUI';
import { useLanguage } from '../design/language';
import { localDate } from '../storage';
import { smallImage } from '../services/smallImage';
import { activitySendAvailable, activitySummary, activityWhatsAppStatus, sendActivityPhotos } from '../services/activitySend';
import {
  ACTIVITY_CLASSES, MAX_ACTIVITY_PHOTOS, activityCaption, activityNeedsRetry, activityStatus, activityStatusLabel,
  audienceLabel, normalizeAudience, selectActivityRecipients, showDate, validateActivityInput,
} from '../../../shared/activityPhotos.js';
import './Activities.css';

// Daily program/activity photos. Flow: fill title/date/caption, choose the
// parent audience (whole school or classes 8-12), then upload JPG photos —
// as soon as the upload completes the photos go automatically to those
// parents AND always to the Headmaster, all teachers and non-teaching staff
// (whatever the parent audience). There is deliberately no separate Send
// button; only a retry for queued/failed messages in the history below.
export default function Activities({ settings = {} }) {
  const { t, language } = useLanguage();
  const actor = useContext(CommunicationSession);
  const admin = ['Super Admin', 'Admin'].includes(actor?.role);
  const [students] = useSharedRecords('students', 'erp_pro_students');
  const [teachers] = useSharedRecords('teachers', 'erp_pro_teachers');
  const [staffRegister] = useSharedRecords('teachers', 'erp_pro_staff', { kind: 'staff' });
  const [activities, saveActivities, activitiesConnection] = useSharedRecords('settings', 'erp_pro_activities', { kind: 'activity' });
  const [photos, savePhotos] = useSharedRecords('settings', 'erp_pro_activity_photos', { kind: 'activity_photo' });
  const [form, setForm] = useState({ title: '', date: localDate(), description: '' });
  const [wholeSchool, setWholeSchool] = useState(true);
  const [classes, setClasses] = useState([]);
  const [whatsapp, setWhatsapp] = useState(null);
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState(null);
  const activitiesRef = useRef(activities), saveActivitiesRef = useRef(saveActivities);
  activitiesRef.current = activities; saveActivitiesRef.current = saveActivities;
  const photosRef = useRef(photos), savePhotosRef = useRef(savePhotos);
  photosRef.current = photos; savePhotosRef.current = savePhotos;

  useEffect(() => { let live = true; activityWhatsAppStatus().then(value => live && setWhatsapp(value)); return () => { live = false; }; }, []);

  const audience = useMemo(() => normalizeAudience({ wholeSchool, classes }), [wholeSchool, classes]);
  const staffRows = useMemo(() => [...teachers, ...staffRegister], [teachers, staffRegister]);
  const preview = useMemo(() => selectActivityRecipients(students, staffRows, audience), [students, staffRows, audience]);
  const schoolName = settings.schoolName || '';
  const photosById = useMemo(() => new Map(photos.map(p => [p.id, p])), [photos]);
  const history = [...activities].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 30);

  const toggleClass = value => setClasses(old => old.includes(value) ? old.filter(c => c !== value) : [...old, value]);

  async function updateActivity(id, patch) {
    // The shared watch may lag a moment behind a just-saved activity.
    for (let i = 0; i < 20 && !activitiesRef.current.some(a => a.id === id); i++) await new Promise(r => setTimeout(r, 250));
    const rows = activitiesRef.current;
    if (!rows.some(a => a.id === id)) return false;
    return saveActivitiesRef.current(rows.map(a => a.id === id ? { ...a, ...patch } : a));
  }

  async function dispatch(activity, plan) {
    // Automatic dispatch right after upload (and for manual retry). Parents
    // of the audience plus all staff. When WhatsApp is not configured the
    // server queues every message with a clear reason; in local/demo mode
    // nothing leaves this device.
    if (!plan.totalRecipients) return { counts: { sent: 0, queued: 0, failed: 0, already: 0, skipped: 0, unconfirmed: 0, sending: 0, total: 0 }, mode: 'none', queueReason: t('No parent or staff numbers yet.', 'पालक किंवा कर्मचाऱ्यांचे क्रमांक अजून नाहीत.') };
    if (!activitySendAvailable) {
      const counts = { sent: 0, queued: plan.totalRecipients * activity.photoCount, failed: 0, already: 0, skipped: 0, unconfirmed: 0, sending: 0, total: plan.totalRecipients * activity.photoCount };
      return { counts, mode: 'queued', queueReason: t('Demo/local mode — WhatsApp is not connected here.', 'Demo/local mode — येथे WhatsApp जोडलेले नाही.') };
    }
    return sendActivityPhotos({
      activityId: activity.id, photoCount: activity.photoCount, studentIds: plan.studentIds, staffCount: plan.staffCount, schoolName,
      onProgress: p => setProgress({ activityId: activity.id, stage: p.mode === 'queued' ? 'queueing' : 'sending', done: p.done, total: p.total, counts: p.counts }),
    });
  }

  const planOf = selection => ({
    studentIds: selection.parents.recipients.map(r => r.studentId),
    staffCount: selection.staffCount,
    totalRecipients: selection.recipientCount,
  });

  async function finishDispatch(activity, plan) {
    try {
      const { counts, mode, queueReason } = await dispatch(activity, plan);
      const status = activityStatus(counts);
      const saved = await updateActivity(activity.id, { status, sendCounts: counts, sendMode: mode, sendNote: queueReason || '', recipientCount: plan.totalRecipients, parentRecipientCount: plan.studentIds.length, staffRecipientCount: plan.staffCount, lastAttemptAt: new Date().toISOString() });
      setProgress({ activityId: activity.id, stage: 'done', counts, mode });
      notify(activitySummary(counts, mode) + (saved ? '' : ' ' + t('Counts could not be saved to history; per-parent logs are saved.', 'संख्या इतिहासात जतन झाली नाही; पालकनिहाय नोंदी जतन आहेत.')));
      return true;
    } catch (error) {
      const counts = error.counts || activity.sendCounts || { sent: 0, queued: 0, failed: 0, already: 0, skipped: 0, unconfirmed: 0, sending: 0, total: 0 };
      await updateActivity(activity.id, { status: activityStatus(counts) === 'draft' ? 'partial' : activityStatus(counts), sendCounts: counts, sendNote: error.message, lastAttemptAt: new Date().toISOString() }).catch(() => false);
      setProgress({ activityId: activity.id, stage: 'error', counts });
      notify(`${error.message} ${t('Photos are saved; use Retry in the history below. Already-sent photos will not go twice.', 'फोटो जतन झाले आहेत; खालील इतिहासातून पुन्हा प्रयत्न करा. गेलेले फोटो दोनदा जाणार नाहीत.')}`);
      return false;
    }
  }

  async function upload(event) {
    const files = [...(event.target.files || [])];
    event.target.value = '';
    if (!files.length || busy) return;
    const invalid = validateActivityInput({ ...form, ...audience, photoCount: files.length });
    if (invalid) return notify(invalid);
    const bad = files.find(f => !(f.type === 'image/jpeg' || /\.jpe?g$/i.test(f.name)) || f.size > 15e6);
    if (bad) return notify(t('Choose JPG photos under 15 MB each.', 'प्रत्येकी 15 MB पेक्षा लहान JPG फोटो निवडा.'));
    const messages = preview.recipientCount * files.length;
    const queuedNote = whatsapp?.activityReady ? '' : `\n${t('WhatsApp is not set up yet, so messages will stay queued (not sent) until it is configured.', 'WhatsApp अजून सेट नाही, त्यामुळे संदेश रांगेत राहतील (पाठवले जाणार नाहीत). सेट झाल्यावर पुन्हा प्रयत्न करा.')}`;
    const missingNote = preview.staffMissingCount
      ? `\n${t(`Staff without a number (will not receive): ${preview.staffMissing.map(s => s.name).join(', ')}. Fill numbers on the Teachers page.`, `क्रमांक नसलेले कर्मचारी (फोटो जाणार नाहीत): ${preview.staffMissing.map(s => s.name).join(', ')}. शिक्षक पानावर क्रमांक भरा.`)}`
      : '';
    const ask = language === 'mr'
      ? `${files.length} फोटो अपलोड झाल्यावर आपोआप ${audienceLabel(audience, 'mr')}च्या ${preview.parentCount} पालकांना आणि मुख्याध्यापक व सर्व ${preview.staffCount} कर्मचाऱ्यांना जातील (एकूण ${messages} फोटो संदेश).${missingNote}${queuedNote}\nअपलोड करू का?`
      : `After upload, ${files.length} photo(s) will automatically go to ${preview.parentCount} parents (${audienceLabel(audience, 'en')}) and to the Headmaster and all ${preview.staffCount} staff (${messages} photo messages).${missingNote}${queuedNote}\nUpload now?`;
    if (!window.confirm(ask)) return;

    setBusy('upload');
    const activityId = crypto.randomUUID();
    try {
      const photoRows = [];
      for (const [index, file] of files.entries()) {
        setProgress({ activityId, stage: 'compressing', done: index, total: files.length });
        const src = await smallImage(file, 1280, 200000);
        photoRows.push({ id: crypto.randomUUID(), activityId, src, name: file.name, order: index, createdAt: new Date().toISOString() });
      }
      setProgress({ activityId, stage: 'saving', done: files.length, total: files.length });
      if (!await savePhotosRef.current([...photosRef.current, ...photoRows])) throw Error(t('Photos could not be saved. Check the internet and try again.', 'फोटो जतन झाले नाहीत. इंटरनेट तपासून पुन्हा प्रयत्न करा.'));
      const activity = {
        id: activityId, title: form.title.trim(), date: form.date, description: form.description.trim(),
        wholeSchool: audience.wholeSchool, classes: audience.classes,
        photoIds: photoRows.map(p => p.id), photoCount: photoRows.length,
        recipientCount: preview.recipientCount, parentRecipientCount: preview.parentCount, staffRecipientCount: preview.staffCount,
        staffMissingCount: preview.staffMissingCount, staffMissingNames: preview.staffMissing.map(s => s.name).filter(Boolean),
        audienceStudentCount: preview.audienceStudents, withoutNumberCount: preview.withoutNumberCount,
        status: 'sending', sendCounts: { sent: 0, queued: 0, failed: 0, already: 0, skipped: 0, unconfirmed: 0, sending: messages, total: messages },
        createdAt: new Date().toISOString(), createdBy: actor?.uid || 'local-review',
      };
      if (!await saveActivitiesRef.current([...activitiesRef.current, activity])) {
        await savePhotosRef.current(photosRef.current.filter(p => !photoRows.some(row => row.id === p.id))).catch(() => false);
        throw Error(t('Activity could not be saved. Check the internet and try again.', 'उपक्रम जतन झाला नाही. इंटरनेट तपासून पुन्हा प्रयत्न करा.'));
      }
      setForm({ title: '', date: localDate(), description: '' });
      // Upload complete -> send/queue automatically, no extra button.
      setProgress({ activityId, stage: whatsapp?.activityReady ? 'sending' : 'queueing', done: 0, total: preview.parentCount + preview.staffCount });
      await finishDispatch(activity, planOf(preview));
    } catch (error) {
      setProgress(null);
      notify(error.message);
    } finally { setBusy(''); }
  }

  async function retry(activity) {
    if (busy) return;
    const current = selectActivityRecipients(students, staffRows, activity);
    if (!current.recipientCount) return notify(t('No parent or staff numbers yet. Add mobile/WhatsApp numbers in Student Master and on the Teachers page.', 'पालक किंवा कर्मचाऱ्यांचे क्रमांक नाहीत. विद्यार्थी मास्टरमध्ये व शिक्षक पानावर मोबाइल/WhatsApp क्रमांक भरा.'));
    setBusy(activity.id);
    setProgress({ activityId: activity.id, stage: 'sending', done: 0, total: current.parentCount + current.staffCount });
    try { await finishDispatch(activity, planOf(current)); }
    finally { setBusy(''); }
  }

  async function remove(activity) {
    if (busy || !window.confirm(t('Delete this activity and its photos? Messages already sent stay sent.', 'हा उपक्रम व त्याचे फोटो काढायचे? आधी गेलेले संदेश तसेच राहतील.'))) return;
    setBusy(activity.id);
    try {
      if (await saveActivitiesRef.current(activitiesRef.current.filter(a => a.id !== activity.id))) {
        await savePhotosRef.current(photosRef.current.filter(p => p.activityId !== activity.id));
        notify(t('Activity deleted.', 'उपक्रम काढला.'));
      }
    } finally { setBusy(''); }
  }

  const stageText = p => ({
    compressing: t(`Preparing photos… ${p.done}/${p.total}`, `फोटो तयार होत आहेत… ${p.done}/${p.total}`),
    saving: t('Saving photos…', 'फोटो जतन होत आहेत…'),
    sending: t(`Sending to parents & staff automatically… ${p.done ?? 0}/${p.total ?? ''}`, `पालक व कर्मचाऱ्यांना आपोआप पाठवत आहे… ${p.done ?? 0}/${p.total ?? ''}`),
    queueing: t(`Queueing for parents & staff… ${p.done ?? 0}/${p.total ?? ''}`, `पालक व कर्मचाऱ्यांसाठी रांगेत ठेवत आहे… ${p.done ?? 0}/${p.total ?? ''}`),
    done: activitySummary(p.counts || {}, p.mode),
    error: t('Sending stopped midway. Use Retry below.', 'पाठवणे मध्येच थांबले. खाली पुन्हा प्रयत्न करा.'),
  })[p.stage] || '';

  const countsLine = c => c ? [
    c.sent && `${t('Sent', 'पाठवले')}: ${c.sent}`,
    c.already && `${t('Already sent', 'आधीच गेलेले')}: ${c.already}`,
    c.queued && `${t('Queued', 'रांगेत')}: ${c.queued}`,
    c.failed && `${t('Failed', 'अयशस्वी')}: ${c.failed}`,
    c.unconfirmed && `${t('Unconfirmed', 'खात्री नाही')}: ${c.unconfirmed}`,
    c.skipped && `${t('Skipped', 'वगळले')}: ${c.skipped}`,
  ].filter(Boolean).join(' · ') : '';

  return <div className="core-page activities-page">
    <PageHeading
      eyebrow={t('SCHOOL LIFE', 'शालेय जीवन')}
      title={t('Activity photos for parents & staff', 'पालक व कर्मचाऱ्यांसाठी उपक्रम फोटो')}
      description={t('Upload daily program photos; after upload they go on WhatsApp automatically to the chosen parents and always to the Headmaster, all teachers and non-teaching staff.', 'रोजच्या कार्यक्रमाचे फोटो अपलोड करा; अपलोड झाल्यावर ते निवडलेल्या पालकांना आणि नेहमी मुख्याध्यापक, सर्व शिक्षक व शिक्षकेतर कर्मचाऱ्यांना WhatsApp वर आपोआप जातील.')}
    />

    <section className={`school-panel auto-panel ${whatsapp?.activityReady ? 'is-on' : ''}`}>
      <h2>{t('Automatic WhatsApp', 'आपोआप WhatsApp')} <span>{!whatsapp ? t('Checking…', 'तपासत आहे…') : whatsapp.activityReady ? t('On', 'चालू') : t('Not set up yet', 'अजून सेट नाही')}</span></h2>
      <p>{!whatsapp ? t('Checking the WhatsApp connection…', 'WhatsApp जोडणी तपासत आहे…')
        : whatsapp.activityReady ? t('Photos will be sent as JPG images with the school name first in the caption.', 'फोटो JPG म्हणून जातील; मजकुराची सुरुवात शाळेच्या नावाने होईल.')
        : whatsapp.local ? t('Demo/local mode: photos are saved here only; nothing is sent.', 'Demo/local mode: फोटो येथेच जतन होतील; काहीही पाठवले जाणार नाही.')
        : whatsapp.ready ? t('WhatsApp keys are set, but the approved activity-photo template (image header) is not configured yet. Uploaded photos will stay queued — not sent — until it is approved and set.', 'WhatsApp माहिती भरलेली आहे, पण फोटोसाठीचा मंजूर template (image header) अजून सेट नाही. तो मंजूर होईपर्यंत फोटो रांगेत राहतील — पाठवले जाणार नाहीत.')
        : t('WhatsApp API keys are not on the server yet. Uploaded photos will stay queued — not sent — until WhatsApp is set up; then use Retry.', 'WhatsApp API ची माहिती server वर भरलेली नाही. तोपर्यंत फोटो रांगेत राहतील — पाठवले जाणार नाहीत. सेट झाल्यावर पुन्हा प्रयत्न करा.')}</p>
    </section>

    {admin ? <section className="school-panel workflow-panel">
      <h2>{t('New activity', 'नवीन उपक्रम')}</h2>
      <div className="form-grid">
        <label>{t('Program title', 'कार्यक्रमाचे शीर्षक')}<input aria-label="Activity title" value={form.title} placeholder={t('e.g. Science exhibition', 'उदा. विज्ञान प्रदर्शन')} onChange={e => setForm({ ...form, title: e.target.value })} disabled={!!busy} /></label>
        <label>{t('Date', 'दिनांक')}<input aria-label="Activity date" type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value || localDate() })} disabled={!!busy} /></label>
      </div>
      <label className="message-text">{t('Description / caption', 'वर्णन / मजकूर')}<textarea aria-label="Activity description" rows={3} value={form.description} placeholder={t('What happened in the program?', 'कार्यक्रमात काय झाले?')} onChange={e => setForm({ ...form, description: e.target.value })} disabled={!!busy} /></label>

      <fieldset className="activity-audience">
        <legend>{t('Parent audience (Headmaster and all staff always receive photos too)', 'पालकांचा गट (मुख्याध्यापक व सर्व कर्मचाऱ्यांना फोटो नेहमी जातील)')}</legend>
        <label><input type="radio" name="activity-audience" checked={wholeSchool} onChange={() => setWholeSchool(true)} disabled={!!busy} />{t('Whole school', 'संपूर्ण शाळा')}</label>
        <label><input type="radio" name="activity-audience" checked={!wholeSchool} onChange={() => setWholeSchool(false)} disabled={!!busy} />{t('Selected classes', 'निवडक इयत्ता')}</label>
        <div className="activity-classes">
          {ACTIVITY_CLASSES.map(c => <label key={c}><input type="checkbox" checked={!wholeSchool && classes.includes(c)} disabled={wholeSchool || !!busy} onChange={() => toggleClass(c)} />{t(`Class ${c}`, `इयत्ता ${c}`)}</label>)}
        </div>
      </fieldset>

      <div className="activity-preview" role="status">
        <p><strong>{t('Parents who will receive photos', 'फोटो मिळणारे पालक')}: {preview.parentCount}</strong>
          {' · '}<strong>{t('Staff who will receive photos (Headmaster, teachers, non-teaching — always)', 'फोटो मिळणारे कर्मचारी (मुख्याध्यापक, शिक्षक, शिक्षकेतर — नेहमी)')}: {preview.staffCount}</strong>
          {' · '}{t('Students in audience', 'गटातील विद्यार्थी')}: {preview.audienceStudents}
          {preview.withoutNumberCount > 0 && <> · <b className="no-number">{t('Without a valid parent number', 'वैध पालक क्रमांक नाही')}: {preview.withoutNumberCount}</b></>}
          {preview.sharedNumberStudents > 0 && <> · {t('Siblings on one number (sent once)', 'एकाच क्रमांकावर भावंडे (एकदाच जाईल)')}: {preview.sharedNumberStudents}</>}
          {preview.sharedParentStaff > 0 && <> · {t('Staff who are also parents here (sent once)', 'पालकही असलेले कर्मचारी (एकदाच जाईल)')}: {preview.sharedParentStaff}</>}
        </p>
        {preview.staffMissingCount > 0 && <p className="activity-staff-missing"><b className="no-number">{t('Staff without a mobile/WhatsApp number — photos will not reach them', 'मोबाईल/WhatsApp क्रमांक नसलेले कर्मचारी — फोटो त्यांना जाणार नाहीत')} ({preview.staffMissingCount}):</b>{' '}
          {preview.staffMissing.map(s => s.designation ? `${s.name} (${s.designation})` : s.name).join(', ')}
          {' — '}{t('fill their numbers on the Teachers page, then use Retry.', 'शिक्षक पानावर त्यांचे क्रमांक भरा, मग पुन्हा प्रयत्न करा.')}</p>}
        <p className="message-sample"><b>{t('Caption preview', 'मजकूर पूर्वावलोकन')}:</b> {activityCaption({ schoolName, title: form.title || t('Program title', 'कार्यक्रमाचे शीर्षक'), date: form.date, description: form.description })}</p>
        <p className="activity-auto-note"><Icon name="spark" size={15} /> {t('After upload, photos go to parents and all staff automatically — no separate Send button.', 'Upload झाल्यावर फोटो आपोआप पालक व सर्व कर्मचाऱ्यांना जातील — वेगळे Send बटण नाही.')}</p>
      </div>

      <label className="school-button activity-upload">
        <Icon name="upload" size={16} /> {busy === 'upload' ? t('Uploading…', 'अपलोड होत आहे…') : t(`Upload JPG photos (max ${MAX_ACTIVITY_PHOTOS})`, `JPG फोटो अपलोड करा (जास्तीत जास्त ${MAX_ACTIVITY_PHOTOS})`)}
        <input aria-label="Upload activity JPG photos" type="file" accept="image/jpeg,.jpg,.jpeg" multiple disabled={!!busy} onChange={upload} />
      </label>
      {progress && <div className="activity-progress" role="status">
        <p>{stageText(progress)}</p>
        {progress.total > 0 && ['compressing', 'sending', 'queueing'].includes(progress.stage) && <progress value={progress.done || 0} max={progress.total} />}
        {progress.counts && <p>{countsLine(progress.counts)}</p>}
      </div>}
      <p role="status">{activitiesConnection.status}</p>
    </section> : <section className="school-panel workflow-panel"><p>{t('Only Admin accounts can upload activity photos. You can see the history below.', 'फोटो अपलोड फक्त Admin खात्यावरून करता येतो. खाली इतिहास पाहता येईल.')}</p></section>}

    <section className="school-panel workflow-panel">
      <h2>{t('Activity history', 'उपक्रम इतिहास')}</h2>
      {history.length ? <div className="activity-history">{history.map(activity => {
        const counts = activity.sendCounts || {};
        const status = progress?.activityId === activity.id && ['sending', 'queueing', 'compressing', 'saving'].includes(progress.stage) ? 'sending' : activity.status || activityStatus(counts);
        // Retry stays visible while anything is owed — including parents/
        // staff currently missing a number (fill it, then retry) and
        // skipped/unconfirmed/sending remainders, even if the rest sent.
        const current = selectActivityRecipients(students, staffRows, activity);
        const missingNow = current.withoutNumberCount + current.staffMissingCount;
        const canRetry = admin && !busy && activityNeedsRetry(counts, status, missingNow);
        return <article key={activity.id} className="activity-card">
          <div className="activity-thumbs">
            {(activity.photoIds || []).slice(0, 4).map(id => photosById.get(id)?.src
              ? <img key={id} src={photosById.get(id).src} alt={activity.title} />
              : <span key={id} className="activity-thumb-missing"><Icon name="eye" size={18} /></span>)}
            {activity.photoCount > 4 && <span className="activity-thumb-more">+{activity.photoCount - 4}</span>}
          </div>
          <div className="activity-card-body">
            <strong>{activity.title}</strong>
            <p>{showDate(activity.date)} · {audienceLabel(activity, language)} · {activity.photoCount} {t('photos', 'फोटो')}
              {activity.parentRecipientCount != null
                ? <> · {activity.parentRecipientCount} {t('parents', 'पालक')} · {activity.staffRecipientCount ?? 0} {t('staff', 'कर्मचारी')}</>
                : <> · {activity.recipientCount ?? 0} {t('parents', 'पालक')}</>}
              {activity.withoutNumberCount > 0 && <> · {t('parents without number', 'क्रमांक नसलेले पालक')}: {activity.withoutNumberCount}</>}
              {activity.staffMissingCount > 0 && <> · {t('staff without number', 'क्रमांक नसलेले कर्मचारी')}: {(activity.staffMissingNames || []).join(', ') || activity.staffMissingCount}</>}</p>
            {activity.description && <p>{activity.description}</p>}
            <p><span className={`school-status activity-status-${status}`}>{activityStatusLabel(status, language)}</span>{countsLine(counts) && <> · {countsLine(counts)}</>}</p>
            {activity.sendNote && status !== 'sent' && <p className="activity-note">{activity.sendNote}</p>}
            {admin && <div className="import-actions">
              {canRetry && <button onClick={() => retry(activity)}>{t('Retry pending/failed only', 'फक्त राहिलेले/अयशस्वी पुन्हा प्रयत्न करा')}</button>}
              <button onClick={() => remove(activity)} disabled={!!busy}>{t('Delete', 'काढा')}</button>
            </div>}
          </div>
        </article>;
      })}</div> : <EmptyState icon="spark" title={t('No activities yet', 'अद्याप उपक्रम नाहीत')} description={t('Upload the first program photos above; they will reach parents and staff automatically.', 'वर पहिल्या कार्यक्रमाचे फोटो अपलोड करा; ते पालक व कर्मचाऱ्यांना आपोआप जातील.')} />}
    </section>
  </div>;
}
