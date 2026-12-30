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
  ACTIVITY_CLASSES, ACTIVITY_FOLDER_PRESETS, MAX_ACTIVITY_PHOTOS, academicYearForDate, activityCaption, activityNeedsRetry, activityStatus, activityStatusLabel,
  audienceLabel, chunkPhotoIds, cleanFolderName, createZipBytes, dataUriToBytes, findActivityFolder, folderAcademicYear, folderMatchesYear,
  normalizeAcademicYear, normalizeAudience, selectActivityRecipients, showDate, validateActivityInput,
} from '../../../shared/activityPhotos.js';
import './Activities.css';
import StudentTickPicker from '../components/StudentTickPicker';
import { lifecycleActive } from '../services/studentLifecycle';
import { listText, printList } from '../services/games';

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
  const [folders, saveFolders] = useSharedRecords('settings', 'erp_pro_activity_folders', { kind: 'activity_folder' });
  const [cultural, saveCultural] = useSharedRecords('settings', 'erp_pro_cultural_programmes', { kind: 'cultural_programme' });
  const [prog, setProg] = useState({ name: '', date: localDate() });
  const [progSelected, setProgSelected] = useState([]);
  const [form, setForm] = useState({ title: '', date: localDate(), description: '' });
  const [mode, setMode] = useState('store');
  const currentYear = normalizeAcademicYear(settings.academicYear) || academicYearForDate();
  const [uploadYear, setUploadYear] = useState(currentYear);
  const [yearFilter, setYearFilter] = useState(currentYear);
  const [folderId, setFolderId] = useState('');
  const [newFolder, setNewFolder] = useState('');
  const [openFolderId, setOpenFolderId] = useState('');
  const [selectedPhotos, setSelectedPhotos] = useState([]);
  const [sendWhole, setSendWhole] = useState(true);
  const [sendClasses, setSendClasses] = useState([]);
  const [wholeSchool, setWholeSchool] = useState(true);
  const [classes, setClasses] = useState([]);
  const [whatsapp, setWhatsapp] = useState(null);
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState(null);
  const activitiesRef = useRef(activities), saveActivitiesRef = useRef(saveActivities);
  activitiesRef.current = activities; saveActivitiesRef.current = saveActivities;
  const photosRef = useRef(photos), savePhotosRef = useRef(savePhotos);
  photosRef.current = photos; savePhotosRef.current = savePhotos;
  const foldersRef = useRef(folders), saveFoldersRef = useRef(saveFolders);
  foldersRef.current = folders; saveFoldersRef.current = saveFolders;

  useEffect(() => { let live = true; activityWhatsAppStatus().then(value => live && setWhatsapp(value)); return () => { live = false; }; }, []);

  const audience = useMemo(() => normalizeAudience({ wholeSchool, classes }), [wholeSchool, classes]);
  const staffRows = useMemo(() => [...teachers, ...staffRegister], [teachers, staffRegister]);
  const preview = useMemo(() => selectActivityRecipients(students, staffRows, audience), [students, staffRows, audience]);
  const schoolName = settings.schoolName || '';
  const photosById = useMemo(() => new Map(photos.map(p => [p.id, p])), [photos]);
  const history = [...activities].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 30);
  // Only the original stored uploads list folder photos; dispatch records
  // created when sending from a folder reference the same photos.
  const storedActivities = activities.filter(a => a.folderId && (a.mode === 'store' || a.status === 'stored'));
  const yearOptions = [...new Set([currentYear, uploadYear, ...folders.map(folderAcademicYear), ...activities.map(a => normalizeAcademicYear(a.academicYear))].filter(Boolean))].sort().reverse();
  const visibleFolders = folders.filter(f => folderMatchesYear(f, yearFilter));
  const folderPhotos = fid => storedActivities.filter(a => a.folderId === fid).flatMap(a => (a.photoIds || []).map(id => photosById.get(id)).filter(Boolean).map(ph => ({ ...ph, activityId: a.id, title: a.title, date: a.date })));
  const openFolder = folders.find(f => f.id === openFolderId);
  const sendAudience = normalizeAudience({ wholeSchool: sendWhole, classes: sendClasses });
  const sendPreview = selectActivityRecipients(students, staffRows, sendAudience);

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
    const chosenFolder = folders.find(f => f.id === folderId);
    const folderName = cleanFolderName(newFolder) || chosenFolder?.name || '';
    const academicYear = folderAcademicYear(chosenFolder) || uploadYear;
    const invalid = validateActivityInput({ ...form, title: form.title.trim() || folderName, ...audience, photoCount: files.length, mode });
    if (mode === 'store' && !folderName) return notify(t('Choose or create a folder to store photos in.', 'फोटो साठवण्यासाठी फोल्डर निवडा किंवा नवीन बनवा.'));
    if (invalid) return notify(invalid);
    const bad = files.find(f => !(f.type === 'image/jpeg' || /\.jpe?g$/i.test(f.name)) || f.size > 15e6);
    if (bad) return notify(t('Choose JPG photos under 15 MB each.', 'प्रत्येकी 15 MB पेक्षा लहान JPG फोटो निवडा.'));
    const messages = preview.recipientCount * files.length;
    const queuedNote = whatsapp?.activityReady ? '' : `\n${t('WhatsApp is not set up yet, so messages will stay queued (not sent) until it is configured.', 'WhatsApp अजून सेट नाही, त्यामुळे संदेश रांगेत राहतील (पाठवले जाणार नाहीत). सेट झाल्यावर पुन्हा प्रयत्न करा.')}`;
    const missingNote = preview.staffMissingCount
      ? `\n${t(`Staff without a number (will not receive): ${preview.staffMissing.map(s => s.name).join(', ')}. Fill numbers on the Teachers page.`, `क्रमांक नसलेले कर्मचारी (फोटो जाणार नाहीत): ${preview.staffMissing.map(s => s.name).join(', ')}. शिक्षक पानावर क्रमांक भरा.`)}`
      : '';
    const ask = mode === 'store'
      ? (language === 'mr' ? `${files.length} फोटो “${folderName}” फोल्डरमध्ये फक्त साठवले जातील. पालकांना आत्ता काहीही जाणार नाही. नंतर फोल्डरमधून पाठवता येईल.\nसाठवू का?`
        : `${files.length} photo(s) will only be stored in the “${folderName}” folder. Nothing will go to parents now; you can send later from the folder.\nStore now?`)
      : language === 'mr'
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
        photoRows.push({ id: crypto.randomUUID(), activityId, src, name: file.name, order: index, academicYear, createdAt: new Date().toISOString() });
      }
      setProgress({ activityId, stage: 'saving', done: files.length, total: files.length });
      if (!await savePhotosRef.current([...photosRef.current, ...photoRows])) throw Error(t('Photos could not be saved. Check the internet and try again.', 'फोटो जतन झाले नाहीत. इंटरनेट तपासून पुन्हा प्रयत्न करा.'));
      let targetFolderId = folderId;
      if (mode === 'store' && cleanFolderName(newFolder)) {
        const existing = findActivityFolder(foldersRef.current, newFolder, academicYear);
        if (existing) targetFolderId = existing.id;
        else {
          targetFolderId = crypto.randomUUID();
          if (!await saveFoldersRef.current([...foldersRef.current, { id: targetFolderId, name: cleanFolderName(newFolder), academicYear, createdAt: new Date().toISOString() }])) throw Error(t('Folder could not be created.', 'फोल्डर बनवता आले नाही.'));
        }
      }
      const activity = {
        id: activityId, title: form.title.trim() || folderName, date: form.date, description: form.description.trim(),
        mode, academicYear, folderId: mode === 'store' ? targetFolderId : (folderId || ''), folderName: mode === 'store' ? folderName : '',
        wholeSchool: audience.wholeSchool, classes: audience.classes,
        photoIds: photoRows.map(p => p.id), photoCount: photoRows.length,
        recipientCount: preview.recipientCount, parentRecipientCount: preview.parentCount, staffRecipientCount: preview.staffCount,
        staffMissingCount: preview.staffMissingCount, staffMissingNames: preview.staffMissing.map(s => s.name).filter(Boolean),
        audienceStudentCount: preview.audienceStudents, withoutNumberCount: preview.withoutNumberCount,
        status: mode === 'store' ? 'stored' : 'sending', sendCounts: mode === 'store' ? { sent: 0, queued: 0, failed: 0, already: 0, skipped: 0, unconfirmed: 0, sending: 0, total: 0 } : { sent: 0, queued: 0, failed: 0, already: 0, skipped: 0, unconfirmed: 0, sending: messages, total: messages },
        createdAt: new Date().toISOString(), createdBy: actor?.uid || 'local-review',
      };
      if (!await saveActivitiesRef.current([...activitiesRef.current, activity])) {
        await savePhotosRef.current(photosRef.current.filter(p => !photoRows.some(row => row.id === p.id))).catch(() => false);
        throw Error(t('Activity could not be saved. Check the internet and try again.', 'उपक्रम जतन झाला नाही. इंटरनेट तपासून पुन्हा प्रयत्न करा.'));
      }
      setForm({ title: '', date: localDate(), description: '' }); setNewFolder('');
      if (mode === 'store') {
        setFolderId(targetFolderId); setOpenFolderId(targetFolderId); setYearFilter(academicYear); setProgress(null);
        notify(t(`Photos stored in “${folderName}” folder. Nothing sent to parents.`, `फोटो “${folderName}” फोल्डरमध्ये साठवले. पालकांना काहीही पाठवले नाही.`));
        return;
      }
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


  async function createFolder(name) {
    const clean = cleanFolderName(name);
    if (!clean || busy) return;
    const academicYear = yearFilter === 'all' ? uploadYear : yearFilter;
    const existing = findActivityFolder(foldersRef.current, clean, academicYear);
    if (existing) { setFolderId(existing.id); setOpenFolderId(existing.id); setUploadYear(academicYear); return; }
    const folder = { id: crypto.randomUUID(), name: clean, academicYear, createdAt: new Date().toISOString() };
    if (await saveFoldersRef.current([...foldersRef.current, folder])) { setFolderId(folder.id); setOpenFolderId(folder.id); setNewFolder(''); notify(t(`Folder “${clean}” created.`, `“${clean}” फोल्डर बनवले.`)); }
  }
  async function renameFolder(folder) {
    const name = cleanFolderName(window.prompt(t('Folder name', 'फोल्डरचे नाव'), folder.name) || '');
    if (!name || name === folder.name) return;
    if (foldersRef.current.some(f => f.id !== folder.id && cleanFolderName(f.name) === name && folderAcademicYear(f) === folderAcademicYear(folder))) return notify(t('A folder with this name already exists for this year.', 'या वर्षासाठी या नावाचे फोल्डर आधीच आहे.'));
    await saveFoldersRef.current(foldersRef.current.map(f => f.id === folder.id ? { ...f, name } : f));
    await saveActivitiesRef.current(activitiesRef.current.map(a => a.folderId === folder.id ? { ...a, folderName: name } : a));
  }
  async function deleteFolder(folder) {
    const count = folderPhotos(folder.id).length;
    if (busy || !window.confirm(t(`Delete folder “${folder.name}” and its ${count} stored photo(s)? Messages already sent stay sent.`, `“${folder.name}” फोल्डर व त्यातील ${count} साठवलेले फोटो काढायचे? आधी गेलेले संदेश तसेच राहतील.`))) return;
    setBusy(folder.id);
    try {
      const ids = new Set(storedActivities.filter(a => a.folderId === folder.id).map(a => a.id));
      await saveActivitiesRef.current(activitiesRef.current.filter(a => !ids.has(a.id)));
      await savePhotosRef.current(photosRef.current.filter(ph => !ids.has(ph.activityId)));
      await saveFoldersRef.current(foldersRef.current.filter(f => f.id !== folder.id));
      if (openFolderId === folder.id) setOpenFolderId('');
      notify(t('Folder deleted.', 'फोल्डर काढले.'));
    } finally { setBusy(''); }
  }
  async function deletePhoto(photo) {
    if (busy || !window.confirm(t('Delete this stored photo?', 'हा साठवलेला फोटो काढायचा?'))) return;
    await savePhotosRef.current(photosRef.current.filter(ph => ph.id !== photo.id));
    await saveActivitiesRef.current(activitiesRef.current.map(a => a.id === photo.activityId
      ? { ...a, photoIds: (a.photoIds || []).filter(id => id !== photo.id), photoCount: Math.max(0, (a.photoCount || 1) - 1) } : a));
    setSelectedPhotos(old => old.filter(id => id !== photo.id));
  }
  // Send stored folder photos on command: creates dispatch activity record(s)
  // (chunks of 10) referencing the stored photos, then uses the same
  // parents+staff WhatsApp queue as auto-send. History shows each dispatch.
  async function sendFromFolder(folder, photoRows) {
    if (busy || !photoRows.length) return;
    if (!sendAudience.wholeSchool && !sendAudience.classes.length) return notify(t('Choose whole school or at least one class.', 'संपूर्ण शाळा किंवा किमान एक इयत्ता निवडा.'));
    const messages = sendPreview.recipientCount * photoRows.length;
    const ask = language === 'mr'
      ? `“${folder.name}” मधील ${photoRows.length} फोटो आता ${audienceLabel(sendAudience, 'mr')}च्या ${sendPreview.parentCount} पालकांना आणि मुख्याध्यापक व सर्व ${sendPreview.staffCount} कर्मचाऱ्यांना जातील (एकूण ${messages} फोटो संदेश).${whatsapp?.activityReady ? '' : '\nWhatsApp अजून सेट नाही, संदेश रांगेत राहतील.'}\nपाठवू का?`
      : `Send ${photoRows.length} photo(s) from “${folder.name}” now to ${sendPreview.parentCount} parents (${audienceLabel(sendAudience, 'en')}) and Headmaster + ${sendPreview.staffCount} staff (${messages} photo messages)?${whatsapp?.activityReady ? '' : '\nWhatsApp is not set up yet; messages will stay queued.'}`;
    if (!window.confirm(ask)) return;
    setBusy('folder-send');
    try {
      const bySource = new Map();
      for (const ph of photoRows) { if (!bySource.has(ph.activityId)) bySource.set(ph.activityId, []); bySource.get(ph.activityId).push(ph); }
      for (const [sourceId, rows] of bySource) {
        const source = activitiesRef.current.find(a => a.id === sourceId) || {};
        for (const chunk of chunkPhotoIds(rows.map(r => r.id))) {
          const dispatchActivity = {
            id: crypto.randomUUID(), title: source.title || folder.name, date: source.date || localDate(), description: source.description || '',
            mode: 'send', academicYear: folderAcademicYear(folder) || normalizeAcademicYear(source.academicYear), dispatchOf: sourceId, sourceActivityId: sourceId, folderId: folder.id, folderName: folder.name,
            wholeSchool: sendAudience.wholeSchool, classes: sendAudience.classes,
            photoIds: chunk, photoCount: chunk.length,
            recipientCount: sendPreview.recipientCount, parentRecipientCount: sendPreview.parentCount, staffRecipientCount: sendPreview.staffCount,
            staffMissingCount: sendPreview.staffMissingCount, staffMissingNames: sendPreview.staffMissing.map(x => x.name).filter(Boolean),
            audienceStudentCount: sendPreview.audienceStudents, withoutNumberCount: sendPreview.withoutNumberCount,
            status: 'sending', sendCounts: { sent: 0, queued: 0, failed: 0, already: 0, skipped: 0, unconfirmed: 0, sending: sendPreview.recipientCount * chunk.length, total: sendPreview.recipientCount * chunk.length },
            createdAt: new Date().toISOString(), createdBy: actor?.uid || 'local-review',
          };
          if (!await saveActivitiesRef.current([...activitiesRef.current, dispatchActivity])) throw Error(t('Send could not be started. Check internet.', 'पाठवणे सुरू करता आले नाही. इंटरनेट तपासा.'));
          await finishDispatch(dispatchActivity, planOf(sendPreview));
        }
      }
      setSelectedPhotos([]);
    } catch (error) { notify(error.message); }
    finally { setBusy(''); }
  }

  // Backup: download stored photos as ZIP, grouped year/folder inside.
  function downloadZip(filename, folderList) {
    const entries = [];
    for (const folder of folderList) {
      folderPhotos(folder.id).forEach((ph, i) => {
        const data = dataUriToBytes(ph.src);
        if (data) entries.push({ name: `${folderAcademicYear(folder) || t('no-year', 'वर्ष-नाही')}/${folder.name}/${ph.date || ''}-${String(i + 1).padStart(3, '0')}.jpg`, data });
      });
    }
    if (!entries.length) return notify(t('No stored photos to back up.', 'Backup साठी साठवलेले फोटो नाहीत.'));
    const url = URL.createObjectURL(new Blob([createZipBytes(entries)], { type: 'application/zip' }));
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    notify(t(`ZIP backup downloaded (${entries.length} photos).`, `ZIP backup डाउनलोड झाला (${entries.length} फोटो).`));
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

    <section className="school-panel workflow-panel">
      <h2>सांस्कृतिक कार्यक्रम — सहभागी विद्यार्थी (tick करा)</h2>
      <div className="form-grid">
        <label>कार्यक्रमाचे नाव<input aria-label="सांस्कृतिक कार्यक्रम नाव" value={prog.name} placeholder="उदा. स्नेहसंमेलन, १५ ऑगस्ट" onChange={e => setProg({ ...prog, name: e.target.value })} /></label>
        <label>दिनांक<input aria-label="सांस्कृतिक कार्यक्रम दिनांक" type="date" value={prog.date} onChange={e => setProg({ ...prog, date: e.target.value || localDate() })} /></label>
      </div>
      <StudentTickPicker students={students.filter(lifecycleActive)} selected={progSelected} onChange={setProgSelected} label="वर्गवाईज सहभागी विद्यार्थी निवडा (हजेरी क्रमांकानुसार tick करा)" />
      <button className="school-button" onClick={async () => { if (!prog.name.trim()) return notify('कार्यक्रमाचे नाव लिहा.'); if (!progSelected.length) return notify('विद्यार्थी tick करा.'); if (await saveCultural([...cultural, { id: crypto.randomUUID(), name: prog.name.trim(), date: prog.date, studentIds: progSelected, createdAt: new Date().toISOString() }])) { notify('सहभागी यादी जतन झाली.'); setProg({ name: '', date: localDate() }); setProgSelected([]); } }}>सहभागी यादी जतन करा ({progSelected.length})</button>
      {cultural.length > 0 && <div>{[...cultural].sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(c => { const rows = (c.studentIds||[]).map(id => students.find(s=>s.id===id)).filter(Boolean); return <article key={c.id} className="school-panel"><h3>{c.name} — {c.date} ({rows.length} विद्यार्थी)</h3><p>{rows.map(s=>s.nameMr||s.name).join(', ')}</p><button onClick={() => printList(`सांस्कृतिक कार्यक्रम — ${c.name}`, rows)}>यादी प्रिंट करा</button> <a href={`https://wa.me/?text=${encodeURIComponent(listText(`सांस्कृतिक कार्यक्रम — ${c.name}`, rows))}`} target="_blank" rel="noreferrer"><button type="button">यादी WhatsApp वर पाठवा</button></a> <button onClick={async () => { if (window.confirm('ही यादी काढायची?')) await saveCultural(cultural.filter(x=>x.id!==c.id)); }}>काढा</button></article>; })}</div>}
    </section>

    {admin ? <section className="school-panel workflow-panel">
      <h2>{t('New activity', 'नवीन उपक्रम')}</h2>
      <div className="form-grid">
        <label>{t('Program title', 'कार्यक्रमाचे शीर्षक')}<input aria-label="Activity title" value={form.title} placeholder={t('e.g. Science exhibition', 'उदा. विज्ञान प्रदर्शन')} onChange={e => setForm({ ...form, title: e.target.value })} disabled={!!busy} /></label>
        <label>{t('Date', 'दिनांक')}<input aria-label="Activity date" type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value || localDate() })} disabled={!!busy} /></label>
      </div>
      <label className="message-text">{t('Description / caption', 'वर्णन / मजकूर')}<textarea aria-label="Activity description" rows={3} value={form.description} placeholder={t('What happened in the program?', 'कार्यक्रमात काय झाले?')} onChange={e => setForm({ ...form, description: e.target.value })} disabled={!!busy} /></label>

      <fieldset className="activity-audience">
        <legend>{t('What to do with these photos?', 'या फोटोंचे काय करायचे?')}</legend>
        <label><input type="radio" name="activity-mode" checked={mode === 'store'} onChange={() => setMode('store')} disabled={!!busy} />{t('Store only in folder (do not send now)', 'फक्त फोल्डरमध्ये साठवा (आत्ता पाठवू नका)')}</label>
        <label><input type="radio" name="activity-mode" checked={mode === 'send'} onChange={() => setMode('send')} disabled={!!busy} />{t('Send now to parents & staff', 'आत्ताच पालक व कर्मचाऱ्यांना पाठवा')}</label>
        {mode === 'store' && <div className="form-grid">
          <label>{t('Academic year', 'शैक्षणिक वर्ष')}<select aria-label="Photo academic year" value={uploadYear} onChange={e => { setUploadYear(e.target.value); setFolderId(''); }} disabled={!!busy}>
            {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
          </select></label>
          <label>{t('Folder', 'फोल्डर')}<select aria-label="Photo folder" value={folderId} onChange={e => { setFolderId(e.target.value); setNewFolder(''); const f = folders.find(x => x.id === e.target.value); if (folderAcademicYear(f)) setUploadYear(folderAcademicYear(f)); }} disabled={!!busy}>
            <option value="">{t('— Choose folder —', '— फोल्डर निवडा —')}</option>
            {folders.filter(f => folderMatchesYear(f, uploadYear)).map(f => <option key={f.id} value={f.id}>{f.name}{folderAcademicYear(f) ? ` (${folderAcademicYear(f)})` : ` (${t('old, no year', 'जुने, वर्ष नाही')})`} — {folderPhotos(f.id).length}</option>)}
          </select></label>
          <label>{t('Or new folder name', 'किंवा नवीन फोल्डरचे नाव')}<input aria-label="New folder name" value={newFolder} placeholder={t('e.g. Annual day', 'उदा. स्नेहसंमेलन')} onChange={e => setNewFolder(e.target.value)} disabled={!!busy} /></label>
        </div>}
        {mode === 'store' && <p className="activity-auto-note">{t('Stored photos are NOT sent to parents. Send them later from the folder below whenever you give the command.', 'साठवलेले फोटो पालकांना जात नाहीत. तुम्ही सांगाल तेव्हा खालील फोल्डरमधून नंतर पाठवता येतील.')}</p>}
      </fieldset>

      {mode === 'send' && <><fieldset className="activity-audience">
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

      </>}
      <label className="school-button activity-upload">
        <Icon name="upload" size={16} /> {busy === 'upload' ? t('Uploading…', 'अपलोड होत आहे…') : mode === 'store' ? t(`Store JPG photos in folder (max ${MAX_ACTIVITY_PHOTOS} at a time)`, `JPG फोटो फोल्डरमध्ये साठवा (एका वेळी जास्तीत जास्त ${MAX_ACTIVITY_PHOTOS})`) : t(`Upload JPG photos (max ${MAX_ACTIVITY_PHOTOS})`, `JPG फोटो अपलोड करा (जास्तीत जास्त ${MAX_ACTIVITY_PHOTOS})`)}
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
      <h2>{t('Photo folders (stored — not sent)', 'फोटो फोल्डर (साठवलेले — पाठवलेले नाहीत)')}</h2>
      <div className="form-grid">
        <label>{t('Academic year', 'शैक्षणिक वर्ष')}<select aria-label="Folder year filter" value={yearFilter} onChange={e => { setYearFilter(e.target.value); setOpenFolderId(''); setSelectedPhotos([]); }}>
          <option value="all">{t('All years', 'सर्व वर्षे')}</option>
          {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
        </select></label>
      </div>
      <p className="activity-auto-note">{t('Photos stay separate for each academic year — the same program next year gets its own folder. Download a ZIP backup per folder or for the whole year.', 'प्रत्येक शैक्षणिक वर्षाचे फोटो वेगळे राहतात — पुढच्या वर्षी त्याच कार्यक्रमाचे वेगळे फोल्डर होईल. फोल्डरचा किंवा संपूर्ण वर्षाचा ZIP backup डाउनलोड करा.')}</p>
      {admin && <div className="import-actions">
        {ACTIVITY_FOLDER_PRESETS.filter(name => !findActivityFolder(folders, name, yearFilter === 'all' ? uploadYear : yearFilter)).map(name =>
          <button key={name} onClick={() => createFolder(name)} disabled={!!busy}>+ {name}</button>)}
      </div>}
      <div className="import-actions">
        <button onClick={() => downloadZip(`perfectedu-photos-${yearFilter === 'all' ? 'all-years' : yearFilter}.zip`, visibleFolders)} disabled={!!busy}>
          {yearFilter === 'all' ? t('Download ZIP backup — all years', 'ZIP backup डाउनलोड — सर्व वर्षे') : t(`Download ZIP backup — ${yearFilter}`, `ZIP backup डाउनलोड — ${yearFilter}`)}
        </button>
      </div>
      {visibleFolders.length ? <div className="activity-history">{visibleFolders.map(folder => {
        const rows = folderPhotos(folder.id);
        const open = openFolderId === folder.id;
        return <article key={folder.id} className="activity-card"><div className="activity-card-body">
          <strong>📁 {folder.name}</strong>{' '}<span className="school-status">{folderAcademicYear(folder) || t('Old folder (no year)', 'जुने फोल्डर (वर्ष नाही)')}</span>
          <p>{rows.length} {t('photos stored', 'फोटो साठवलेले')}{folder.lastSentAt ? ` · ${t('last sent', 'शेवटचे पाठवले')} ${showDate(String(folder.lastSentAt).slice(0, 10))}` : ''}</p>
          <div className="import-actions">
            <button onClick={() => { setOpenFolderId(open ? '' : folder.id); setSelectedPhotos([]); }}>{open ? t('Close', 'बंद करा') : t('Open folder', 'फोल्डर उघडा')}</button>
            {admin && <button onClick={() => renameFolder(folder)} disabled={!!busy}>{t('Rename', 'नाव बदला')}</button>}
            <button onClick={() => downloadZip(`perfectedu-${folder.name}-${folderAcademicYear(folder) || 'photos'}.zip`, [folder])} disabled={!!busy || !rows.length}>{t('ZIP backup', 'ZIP backup')}</button>
            {admin && <button onClick={() => deleteFolder(folder)} disabled={!!busy}>{t('Delete folder', 'फोल्डर काढा')}</button>}
          </div>
          {open && <>
            {rows.length ? <div className="folder-photo-grid">{rows.map(ph => <figure key={ph.id} className={selectedPhotos.includes(ph.id) ? 'is-selected' : ''}>
              <img src={ph.src} alt={ph.title || folder.name} />
              <figcaption>
                {admin && <label><input type="checkbox" checked={selectedPhotos.includes(ph.id)} onChange={e => setSelectedPhotos(old => e.target.checked ? [...old, ph.id] : old.filter(id => id !== ph.id))} />{t('Select', 'निवडा')}</label>}
                <span>{showDate(ph.date)}</span>
                {admin && <button onClick={() => deletePhoto(ph)} disabled={!!busy}>{t('Delete', 'काढा')}</button>}
              </figcaption>
            </figure>)}</div> : <p>{t('No photos in this folder yet. Store photos using the form above.', 'या फोल्डरमध्ये अजून फोटो नाहीत. वरील फॉर्ममधून फोटो साठवा.')}</p>}
            {admin && rows.length > 0 && <div className="activity-preview">
              <p><strong>{t('Send from this folder on your command', 'तुमच्या सांगण्यावर या फोल्डरमधून पाठवा')}</strong></p>
              <label><input type="radio" name="folder-send-audience" checked={sendWhole} onChange={() => setSendWhole(true)} />{t('Whole school', 'संपूर्ण शाळा')}</label>{' '}
              <label><input type="radio" name="folder-send-audience" checked={!sendWhole} onChange={() => setSendWhole(false)} />{t('Selected classes', 'निवडक इयत्ता')}</label>
              <div className="activity-classes">{ACTIVITY_CLASSES.map(c => <label key={c}><input type="checkbox" checked={!sendWhole && sendClasses.includes(c)} disabled={sendWhole} onChange={() => setSendClasses(old => old.includes(c) ? old.filter(x => x !== c) : [...old, c])} />{t(`Class ${c}`, `इयत्ता ${c}`)}</label>)}</div>
              <p>{t('Parents', 'पालक')}: <strong>{sendPreview.parentCount}</strong> · {t('Staff (always)', 'कर्मचारी (नेहमी)')}: <strong>{sendPreview.staffCount}</strong>
                {sendPreview.withoutNumberCount > 0 && <> · <b className="no-number">{t('parents without number', 'क्रमांक नसलेले पालक')}: {sendPreview.withoutNumberCount}</b></>}
                {sendPreview.staffMissingCount > 0 && <> · <b className="no-number">{t('staff without number', 'क्रमांक नसलेले कर्मचारी')}: {sendPreview.staffMissing.map(x => x.name).join(', ')}</b></>}</p>
              <div className="import-actions">
                <button disabled={!!busy || !selectedPhotos.length} onClick={() => sendFromFolder(folder, rows.filter(ph => selectedPhotos.includes(ph.id)))}>{t(`Send selected (${selectedPhotos.length}) now`, `निवडलेले (${selectedPhotos.length}) आत्ता पाठवा`)}</button>
                <button disabled={!!busy} onClick={() => sendFromFolder(folder, rows)}>{t(`Send all ${rows.length} photos now`, `सर्व ${rows.length} फोटो आत्ता पाठवा`)}</button>
              </div>
            </div>}
          </>}
        </div></article>;
      })}</div> : <EmptyState icon="spark" title={t('No folders for this year yet', 'या वर्षासाठी अद्याप फोल्डर नाहीत')} description={t('Create program/jayanti folders above for this academic year and store photos without sending.', 'या शैक्षणिक वर्षासाठी वर कार्यक्रम/जयंती फोल्डर बनवा आणि फोटो न पाठवता साठवा.')} />}
    </section>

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
            <p>{showDate(activity.date)} · {activity.status === 'stored' ? `📁 ${activity.folderName || ''}` : audienceLabel(activity, language)} · {activity.photoCount} {t('photos', 'फोटो')}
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
