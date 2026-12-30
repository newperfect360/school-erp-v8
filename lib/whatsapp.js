// Official WhatsApp Business (Cloud API) client. Keys come only from server settings.
// Every template starts with the school name so parents recognise the sender at once.
// Up to 5 sender numbers (same WhatsApp Business account/token) can be configured so
// one restricted number does not stop all parent messages.
export const templates = {
  Absent: { name: 'perfectedu_absent', values: v => [v.school, v.student, v.className, v.date] },
  Present: { name: 'perfectedu_present', values: v => [v.school, v.student, v.className, v.date] },
  Late: { name: 'perfectedu_late', values: v => [v.school, v.student, v.className, v.date] },
  Notice: { name: 'perfectedu_notice', values: v => [v.school, v.student, v.text] },
  Receipt: { name: 'perfectedu_document', values: v => [v.school, v.student, v.text] },
  Document: { name: 'perfectedu_document', values: v => [v.school, v.student, v.text] },
  HallTicket: { name: 'perfectedu_document', values: v => [v.school, v.student, v.text] },
  Dues: { name: 'perfectedu_notice', values: v => [v.school, v.student, v.text] },
  Homework: { name: 'perfectedu_notice', values: v => [v.school, v.student, v.text] },
  Result: { name: 'perfectedu_result', values: v => [v.school, v.student, v.className, v.exam, v.marks, v.result] },
  // Exam paper reminder (day before 18:00 IST + paper day 06:00 IST). The
  // approved template name comes from WHATSAPP_EXAM_TEMPLATE (see settings):
  // until Meta approves perfectedu_exam and that env is set, exam reminders
  // are queued, never sent — same gate as the activity-photo template.
  Exam: { name: 'perfectedu_exam', values: v => [v.school, v.student, v.className, v.exam, v.subject, v.date, v.time] },
};
// WhatsApp rejects parameters with line breaks, tabs or long runs of spaces.
export const clean = (value, max = 600) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max) || '-';
export const MAX_SENDERS = 5;
// The school name is the first template parameter on every parent message.
// A missing name must fail clearly here, never go out as the '-' placeholder
// clean() substitutes for empty parameters.
export function requireSchoolName(values) {
  const school = clean(values?.school, 200);
  if (!school || school === '-' || school.startsWith('- —')) {
    throw Object.assign(Error('शाळेचे नाव सेट केलेले नाही. आधी Settings मध्ये शाळेचे नाव भरा.'), { provider: 'school-name-missing', stage: 'prepare' });
  }
  return school;
}
const phoneIdsOf = env => {
  const list = String(env.WHATSAPP_PHONE_NUMBER_IDS || '').split(',').map(s => s.trim()).filter(s => /^\d+$/.test(s));
  const ids = [...new Set(list.length ? list : [/^\d+$/.test(env.WHATSAPP_PHONE_NUMBER_ID || '') ? env.WHATSAPP_PHONE_NUMBER_ID.trim() : ''].filter(Boolean))];
  return ids.slice(0, MAX_SENDERS);
};
export const settings = (env = process.env) => {
  const phoneIds = phoneIdsOf(env);
  // Activity photos need their own Meta-approved template with an IMAGE
  // header (perfectedu_notice is text-only and cannot carry a photo).
  // Until its name is set here, activity photos are queued, never sent.
  const activityTemplate = /^[a-z0-9_]+$/.test(env.WHATSAPP_ACTIVITY_TEMPLATE || '') ? env.WHATSAPP_ACTIVITY_TEMPLATE : '';
  // Exam reminders likewise need their own Meta-approved template
  // (perfectedu_exam). Until its name is set here they are queued.
  const examTemplate = /^[a-z0-9_]+$/.test(env.WHATSAPP_EXAM_TEMPLATE || '') ? env.WHATSAPP_EXAM_TEMPLATE : '';
  return { on: env.WHATSAPP_ENABLED === 'true', token: env.WHATSAPP_TOKEN, phoneId: phoneIds[0], phoneIds, version: /^v\d+\.\d+$/.test(env.WHATSAPP_API_VERSION || '') ? env.WHATSAPP_API_VERSION : 'v23.0', schools: (env.WHATSAPP_SCHOOL_IDS || '').split(',').map(s => s.trim()).filter(Boolean), activityTemplate, examTemplate };
};
export const configured = c => !!(c.on && c.token && c.phoneIds?.length && c.schools.length);
export const activityConfigured = c => configured(c) && !!c.activityTemplate;
export const examConfigured = c => configured(c) && !!c.examTemplate;

// Sender entries saved by the admin in school settings:
// [{ label, phoneNumber, phoneNumberId, classes: ['8','9/A', ...] }]
export const senderEntries = raw => (Array.isArray(raw) ? raw : []).slice(0, MAX_SENDERS)
  .map(s => ({ label: clean(s?.label, 80) === '-' ? '' : clean(s?.label, 80), phoneNumber: String(s?.phoneNumber || '').replace(/[^\d+]/g, '').slice(0, 16), phoneNumberId: /^\d+$/.test(String(s?.phoneNumberId || '').trim()) ? String(s.phoneNumberId).trim() : '', classes: (Array.isArray(s?.classes) ? s.classes : String(s?.classes || '').split(',')).map(c => String(c).trim().replace(/\s*\/\s*/g, '/')).filter(Boolean).slice(0, 30) }))
  .filter(s => s.label || s.phoneNumberId);

let rotation = 0;
// Choose which configured sender number to use.
// Priority: explicit senderIndex (server-internal only; the API never takes
// it from the client) -> class mapping in settings -> round-robin rotation.
// A division-specific mapping ('9/A') beats a whole-class one ('9'), wherever
// each sits in the list. A mapping whose phoneNumberId is not one of the
// configured sender ids is skipped rather than silently sending from a
// different number under that entry's label.
export function selectSender(config, { senderIndex, className, division, senders, peek = false } = {}) {
  const ids = config.phoneIds?.length ? config.phoneIds : [config.phoneId].filter(Boolean);
  if (!ids.length) return null;
  const entries = senderEntries(senders);
  const labelFor = index => entries.find(e => e.phoneNumberId && e.phoneNumberId === ids[index])?.label
    || (entries[index] && !entries[index].phoneNumberId ? entries[index].label : '');
  const resolve = entry => {
    if (entry.phoneNumberId) { const byId = ids.indexOf(entry.phoneNumberId); return byId >= 0 ? byId : -1; }
    const position = entries.indexOf(entry);
    return position < ids.length ? position : -1;
  };
  let index = Number.isInteger(senderIndex) && senderIndex >= 0 && senderIndex < ids.length ? senderIndex : -1;
  if (index < 0 && className != null && String(className).trim() !== '') {
    const cls = String(className).trim();
    const wanted = [division ? `${cls}/${String(division).trim()}` : '', cls].filter(Boolean);
    for (const key of wanted) {
      for (const entry of entries.filter(e => e.classes.includes(key))) {
        index = resolve(entry);
        if (index >= 0) break;
      }
      if (index >= 0) break;
    }
  }
  if (index < 0) index = ids.length > 1 ? (peek ? rotation : rotation++) % ids.length : 0;
  return { index, phoneId: ids[index], label: labelFor(index) };
}

// Provider codes that mean THIS sender number is restricted/rate-limited,
// so trying the next configured number can succeed. Other errors (bad template,
// invalid recipient, ...) would fail identically from every number.
export const RESTRICTION_CODES = new Set([368, 130429, 131031, 131048, 131056, 131057, 429]);
export const isRestriction = error => RESTRICTION_CODES.has(Number(error?.provider));

async function call(config, phoneId, path, init) {
  const response = await fetch(`https://graph.facebook.com/${config.version}/${phoneId}/${path}`, { ...init, headers: { ...init.headers, Authorization: `Bearer ${config.token}` }, signal: AbortSignal.timeout(20000) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(Error('WhatsApp rejected the request'), { provider: body.error?.code ?? response.status });
  return body;
}
export async function uploadMedia(config, bytes, filename, type, phoneId = config.phoneId) {
  const form = new FormData(); form.append('messaging_product', 'whatsapp'); form.append('type', type); form.append('file', new Blob([bytes], { type }), filename);
  return (await call(config, phoneId, 'media', { method: 'POST', body: form })).id;
}
export const uploadPdf = (config, bytes, filename, phoneId) => uploadMedia(config, bytes, filename, 'application/pdf', phoneId);
export const uploadImage = (config, bytes, filename, phoneId) => uploadMedia(config, bytes, filename, 'image/jpeg', phoneId);

// Send one template message from the chosen sender; if that number is
// restricted, retry from every remaining configured number in turn (not just
// the next one) until one accepts or all are restricted. buildComponents
// runs per attempt because uploaded media ids belong to one sender number.
// Errors are annotated with the stage that failed: 'upload'/'prepare' means
// no message was attempted, so a retry cannot duplicate; 'message' with no
// provider code is ambiguous (it may have been delivered).
async function sendWithFallback(config, mobile, templateName, buildComponents, options = {}) {
  const first = selectSender(config, options);
  if (!first) throw Object.assign(Error('No WhatsApp sender configured'), { provider: 'no-sender', stage: 'prepare' });
  const ids = config.phoneIds?.length ? config.phoneIds : [config.phoneId];
  const attempts = ids.map((_, offset) => {
    const index = (first.index + offset) % ids.length;
    return { index, phoneId: ids[index], label: selectSender(config, { senderIndex: index, senders: options.senders })?.label || '' };
  });
  let lastError;
  for (const [n, sender] of attempts.entries()) {
    let components;
    try {
      await options.onStage?.(options.buildStage || 'prepare', sender);
      components = await buildComponents(sender);
    } catch (error) {
      error.stage = error.stage || options.buildStage || 'prepare';
      lastError = error;
      if (!isRestriction(error) || n === attempts.length - 1) throw error;
      continue; // Sender restricted at upload: try the next configured number.
    }
    try {
      await options.onStage?.('message', sender);
      const body = await call(config, sender.phoneId, 'messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messaging_product: 'whatsapp', to: mobile.replace(/\D/g, ''), type: 'template', template: { name: templateName, language: { code: 'mr' }, components } }) });
      const id = body.messages?.[0]?.id;
      if (!id) throw Object.assign(Error('No message id'), { provider: 'no-id', stage: 'message', ambiguous: true });
      return { id, senderIndex: sender.index, senderLabel: sender.label, fallback: n > 0 };
    } catch (error) {
      error.stage = error.stage || 'message';
      lastError = error;
      if (!isRestriction(error) || n === attempts.length - 1) throw error;
      // Sender restricted: fall through to the next configured number.
    }
  }
  throw lastError;
}

// document: { id, filename } pre-uploaded, or { bytes, filename } uploaded per sender attempt.
export async function sendTemplate(config, kind, mobile, values, document, options = {}) {
  const template = templates[kind];
  if (!template) throw Object.assign(Error('Unknown message kind'), { provider: 'unknown-kind', stage: 'prepare' });
  // Exam reminders only go out through the approved template named in
  // WHATSAPP_EXAM_TEMPLATE; without it this fails at 'prepare' (nothing was
  // attempted) and the caller keeps the message queued.
  if (kind === 'Exam' && !config.examTemplate) throw Object.assign(Error('Exam template not configured'), { provider: 'no-exam-template', stage: 'prepare' });
  requireSchoolName(values);
  return sendWithFallback(config, mobile, kind === 'Exam' ? config.examTemplate : template.name, async sender => {
    const components = [];
    if (document) {
      const id = document.id || await uploadPdf(config, document.bytes, document.filename, sender.phoneId);
      components.push({ type: 'header', parameters: [{ type: 'document', document: { id, filename: document.filename } }] });
    }
    components.push({ type: 'body', parameters: template.values(values).map(text => ({ type: 'text', text: clean(text) })) });
    return components;
  }, { ...options, buildStage: document && !document.id ? 'upload' : 'prepare' });
}

// One activity photo as a template message with an IMAGE header. A free-form
// image message would only reach parents inside WhatsApp's 24-hour reply
// window, so photos always go through the approved activity template.
// image: { bytes, filename, cacheKey, cache } — cache (a Map shared across a
// batch) reuses one uploaded media id per photo per sender number.
export async function sendActivityPhoto(config, mobile, values, image, options = {}) {
  if (!config.activityTemplate) throw Object.assign(Error('Activity template not configured'), { provider: 'no-activity-template', stage: 'prepare' });
  requireSchoolName(values);
  return sendWithFallback(config, mobile, config.activityTemplate, async sender => {
    const cacheKey = image.cache && image.cacheKey ? `${sender.phoneId}:${image.cacheKey}` : '';
    // Cache the upload promise so parallel recipients share one upload.
    let pending = cacheKey ? image.cache.get(cacheKey) : null;
    if (!pending) {
      pending = uploadImage(config, image.bytes, image.filename, sender.phoneId);
      if (cacheKey) image.cache.set(cacheKey, pending);
    }
    let id;
    try { id = await pending; } catch (error) { if (cacheKey && image.cache.get(cacheKey) === pending) image.cache.delete(cacheKey); throw error; }
    return [
      { type: 'header', parameters: [{ type: 'image', image: { id } }] },
      { type: 'body', parameters: [values.school, values.details].map(text => ({ type: 'text', text: clean(text) })) },
    ];
  }, { ...options, buildStage: 'upload' });
}
