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
  ACTIVITY_CLASSES, MAX_ACTIVITY_PHOTOS, activityCaption, activityStatus, activityStatusLabel,
  audienceLabel, normalizeAudience, selectRecipients, showDate, validateActivityInput,
} from '../../../shared/activityPhotos.js';
import './Activities.css';

// Daily program/activity photos. Flow: fill title/date/caption, choose the
// audience (whole school or classes 8-12), then upload JPG photos — as soon
// as the upload completes the photos go to those parents automatically.
// There is deliberately no separate Send button; only a retry for
// queued/failed messages in the history below.
export default function Activities({ settings = {} }) {
  const { t, language } = useLanguage();
  const actor = useContext(CommunicationSession);
  const admin = ['Super Admin', 'Admin'].includes(actor?.role);
  const [students] = useSharedRecords('students', 'erp_pro_students');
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
  const preview = useMemo(() => selectRecipients(students, audience), [students, audience]);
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

  async function dispatch(activity, recipientIds) {
    // Automatic dispatch right after upload (and for manual retry). When
    // WhatsApp is not configured the server queues every message with a
    // clear reason; in local/demo mode nothing leaves this device.
    if (!recipientIds.length) return { counts: { sent: 0, queued: 0, failed: 0, already: 0, skipped: 0, unconfirmed: 0, sending: 0, total: 0 }, mode: 'none', queueReason: t('No parent numbers for this audience yet.', 'या गटासाठी पालकांचे क्रमांक अजून नाहीत.') };
    if (!activitySendAvailable) {
      const counts = { sent: 0, queued: recipientIds.length * activity.photoCount, failed: 0, already: 0, skipped: 0, unconfirmed: 0, sending: 0, total: recipientIds.length * activity.photoCount };
      return { counts, mode: 'queued', queueReason: t('Demo/local mode — WhatsApp is not connected here.', 'Demo/local mode — येथे WhatsApp जोडलेले नाही.') };
    }
    return sendActivityPhotos({
      activityId: activity.id, photoCount: activity.photoCount, studentIds: recipientIds, schoolName,
      onProgress: p => setProgress({ activityId: activity.id, stage: p.mode === 'queued' ? 'queueing' : 'sending', done: p.done, total: p.total, counts: p.counts }),
    });
  }

  async function finishDispatch(activity, recipientIds) {
    try {
      const { counts, mode, queueReason } = await dispatch(activity, recipientIds);
      const status = activityStatus(counts);
      const saved = await updateActivity(activity.id, { status, sendCounts: counts, sendMode: mode, sendNote: queueReason || '', recipientCount: recipientIds.length, lastAttemptAt: new Date().toISOString() });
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
    const ask = language === 'mr'
      ? `${files.length} फोटो अपलोड झाल्यावर आपोआप ${audienceLabel(audience, 'mr')}च्या ${preview.recipientCount} पालकांना जातील (एकूण ${messages} फोटो संदेश).${queuedNote}\nअपलोड करू का?`
      : `After upload, ${files.length} photo(s) will automatically go to ${preview.recipientCount} parents (${audienceLabel(audience, 'en')}, ${messages} photo messages).${queuedNote}\nUpload now?`;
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
        recipientCount: preview.recipientCount, audienceStudentCount: preview.audienceStudents, withoutNumberCount: preview.withoutNumberCount,
        status: 'sending', sendCounts: { sent: 0, queued: 0, failed: 0, already: 0, skipped: 0, unconfirmed: 0, sending: messages, total: messages },
        createdAt: new Date().toISOString(), createdBy: actor?.uid || 'local-review',
      };
      if (!await saveActivitiesRef.current([...activitiesRef.current, activity])) {
        await savePhotosRef.current(photosRef.current.filter(p => !photoRows.some(row => row.id === p.id))).catch(() => false);
        throw Error(t('Activity could not be saved. Check the internet and try again.', 'उपक्रम जतन झाला नाही. इंटरनेट तपासून पुन्हा प्रयत्न करा.'));
      }
      setForm({ title: '', date: localDate(), description: '' });
      // Upload complete -> send/queue automatically, no extra button.
      setProgress({ activityId, stage: whatsapp?.activityReady ? 'sending' : 'queueing', done: 0, total: preview.recipientCount });
      await finishDispatch(activity, preview.recipients.map(r => r.studentId));
    } catch (error) {
      setProgress(null);
      notify(error.message);
    } finally { setBusy(''); }
  }

  async function retry(activity) {
    if (busy) return;
    const current = selectRecipients(students, activity);
    if (!current.recipientCount) return notify(t('No parent numbers for this audience yet. Add mobile/WhatsApp numbers in Student Master.', 'या गटासाठी पालकांचे क्रमांक नाहीत. विद्यार्थी मास्टरमध्ये मोबाइल/WhatsApp क्रमांक भरा.'));
    setBusy(activity.id);
    setProgress({ activityId: activity.id, stage: 'sending', done: 0, total: current.recipientCount });
    try { await finishDispatch(activity, current.recipients.map(r => r.studentId)); }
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
    sending: t(`Sending to parents automatically… ${p.done ?? 0}/${p.total ?? ''}`, `पालकांना आपोआप पाठवत आहे… ${p.done ?? 0}/${p.total ?? ''}`),
    queueing: t(`Queueing for parents… ${p.done ?? 0}/${p.total ?? ''}`, `पालकांसाठी रांगेत ठेवत आहे… ${p.done ?? 0}/${p.total ?? ''}`),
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
      title={t('Activity photos for parents', 'पालकांसाठी उपक्रम फोटो')}
      description={t('Upload daily program photos; they go to the chosen parents on WhatsApp automatically after upload.', 'रोजच्या कार्यक्रमाचे फोटो अपलोड करा; अपलोड झाल्यावर ते निवडलेल्या पालकांना WhatsApp वर आपोआप जातील.')}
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
        <legend>{t('Send photos to', 'फोटो कोणाला पाठवायचे')}</legend>
        <label><input type="radio" name="activity-audience" checked={wholeSchool} onChange={() => setWholeSchool(true)} disabled={!!busy} />{t('Whole school', 'संपूर्ण शाळा')}</label>
        <label><input type="radio" name="activity-audience" checked={!wholeSchool} onChange={() => setWholeSchool(false)} disabled={!!busy} />{t('Selected classes', 'निवडक इयत्ता')}</label>
        <div className="activity-classes">
          {ACTIVITY_CLASSES.map(c => <label key={c}><input type="checkbox" checked={!wholeSchool && classes.includes(c)} disabled={wholeSchool || !!busy} onChange={() => toggleClass(c)} />{t(`Class ${c}`, `इयत्ता ${c}`)}</label>)}
        </div>
      </fieldset>

      <div className="activity-preview" role="status">
        <p><strong>{t('Parents who will receive photos', 'फोटो मिळणारे पालक')}: {preview.recipientCount}</strong>
          {' · '}{t('Students in audience', 'गटातील विद्यार्थी')}: {preview.audienceStudents}
          {preview.withoutNumberCount > 0 && <> · <b className="no-number">{t('Without a valid parent number', 'वैध पालक क्रमांक नाही')}: {preview.withoutNumberCount}</b></>}
          {preview.sharedNumberStudents > 0 && <> · {t('Siblings on one number (sent once)', 'एकाच क्रमांकावर भावंडे (एकदाच जाईल)')}: {preview.sharedNumberStudents}</>}
        </p>
        <p className="message-sample"><b>{t('Caption preview', 'मजकूर पूर्वावलोकन')}:</b> {activityCaption({ schoolName, title: form.title || t('Program title', 'कार्यक्रमाचे शीर्षक'), date: form.date, description: form.description })}</p>
        <p className="activity-auto-note"><Icon name="spark" size={15} /> {t('After upload, photos go to parents automatically — no separate Send button.', 'Upload झाल्यावर फोटो आपोआप पालकांना जातील — वेगळे Send बटण नाही.')}</p>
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
        const canRetry = admin && !busy && (counts.queued > 0 || counts.failed > 0 || ['queued', 'partial', 'failed'].includes(status));
        return <article key={activity.id} className="activity-card">
          <div className="activity-thumbs">
            {(activity.photoIds || []).slice(0, 4).map(id => photosById.get(id)?.src
              ? <img key={id} src={photosById.get(id).src} alt={activity.title} />
              : <span key={id} className="activity-thumb-missing"><Icon name="eye" size={18} /></span>)}
            {activity.photoCount > 4 && <span className="activity-thumb-more">+{activity.photoCount - 4}</span>}
          </div>
          <div className="activity-card-body">
            <strong>{activity.title}</strong>
            <p>{showDate(activity.date)} · {audienceLabel(activity, language)} · {activity.photoCount} {t('photos', 'फोटो')} · {activity.recipientCount ?? 0} {t('parents', 'पालक')}
              {activity.withoutNumberCount > 0 && <> · {t('without number', 'क्रमांक नाही')}: {activity.withoutNumberCount}</>}</p>
            {activity.description && <p>{activity.description}</p>}
            <p><span className={`school-status activity-status-${status}`}>{activityStatusLabel(status, language)}</span>{countsLine(counts) && <> · {countsLine(counts)}</>}</p>
            {activity.sendNote && status !== 'sent' && <p className="activity-note">{activity.sendNote}</p>}
            {admin && <div className="import-actions">
              {canRetry && <button onClick={() => retry(activity)}>{t('Retry pending/failed only', 'फक्त राहिलेले/अयशस्वी पुन्हा प्रयत्न करा')}</button>}
              <button onClick={() => remove(activity)} disabled={!!busy}>{t('Delete', 'काढा')}</button>
            </div>}
          </div>
        </article>;
      })}</div> : <EmptyState icon="spark" title={t('No activities yet', 'अद्याप उपक्रम नाहीत')} description={t('Upload the first program photos above; they will reach parents automatically.', 'वर पहिल्या कार्यक्रमाचे फोटो अपलोड करा; ते पालकांना आपोआप जातील.')} />}
    </section>
  </div>;
}
