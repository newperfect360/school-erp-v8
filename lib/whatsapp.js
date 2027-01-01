import { TEMPLATE_TYPES, schoolKey, templateName } from '../shared/whatsappTemplates.js';

// Official WhatsApp Business (Cloud API) client. Keys come only from server settings.
// Every school uses its own templates, with its name fixed in the approved text.
// Up to 20 sender numbers (same WhatsApp Business account/token) can be configured so
// one restricted number does not stop all parent messages.
// Message kind -> the school's own template type (see shared/whatsappTemplates.js).
const typeOf = { Absent: 'absent', Present: 'present', Late: 'late', Notice: 'notice', Dues: 'notice', Homework: 'notice', Receipt: 'document', Document: 'document', HallTicket: 'document', Result: 'result', Exam: 'exam' };
export const templates = Object.fromEntries(Object.entries(typeOf).map(([kind, type]) => [kind, { type, values: TEMPLATE_TYPES[type].values }]));
// WhatsApp rejects parameters with line breaks, tabs or long runs of spaces.
export const clean = (value, max = 600) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max) || '-';
// Meta allows 2 numbers at first and up to 20 later: enough for one per class.
export const MAX_SENDERS = 20;
// The browser sends the year's class teachers ({ '9/A': name }); the name only
// signs the message, it never decides the number or the recipient.
export const teacherOf = (map, className, division) => {
  const name = map && typeof map === 'object' && !Array.isArray(map) ? map[`${String(className ?? '').trim()}/${String(division ?? '').trim()}`] : '';
  return typeof name === 'string' && name.trim() ? clean(`वर्गशिक्षक ${name}`, 90) : '';
};
// The school must have a saved name before any message goes out.
export function requireSchoolName(values) {
  const school = clean(values?.school, 200);
  if (!school || school === '-' || school.startsWith('- —')) {
    throw Object.assign(Error('शाळेचे नाव सेट केलेले नाही. आधी सेटिंग्जमध्ये शाळेचे नाव भरा.'), { provider: 'school-name-missing', stage: 'prepare' });
  }
  return school;
}
const idList = value => [...new Set(String(value || '').split(',').map(v => v.trim()).filter(v => /^\d+$/.test(v)))].slice(0, MAX_SENDERS);
// Settings of ONE school. A school's own number/token are in variables ending
// with its key (WHATSAPP_PHONE_NUMBER_IDS_GBS_SCHOOL, WHATSAPP_TOKEN_GBS_SCHOOL).
// The plain variables serve only when a single school is listed: with more
// schools, one school's number must never send another school's message.
export const settings = (env = process.env, schoolId) => {
  const schools = String(env.WHATSAPP_SCHOOL_IDS || '').split(',').map(v => v.trim()).filter(Boolean);
  const school = schoolId || (schools.length === 1 ? schools[0] : ''), key = schoolKey(school).toUpperCase(), many = schools.length > 1;
  const own = idList(key && env[`WHATSAPP_PHONE_NUMBER_IDS_${key}`]), shared = idList(env.WHATSAPP_PHONE_NUMBER_IDS);
  const phoneIds = own.length ? own : many ? [] : shared.length ? shared : idList(env.WHATSAPP_PHONE_NUMBER_ID);
  // Activity photos and exam reminders stay queued until this school's own
  // template is approved and its name is listed (comma separated) here.
  const approved = (value, type) => { const name = templateName(school, type); return name && String(value || '').split(',').map(v => v.trim()).includes(name) ? name : ''; };
  return { school, on: env.WHATSAPP_ENABLED === 'true', token: key && env[`WHATSAPP_TOKEN_${key}`] || env.WHATSAPP_TOKEN, phoneId: phoneIds[0], phoneIds, version: /^v\d+\.\d+$/.test(env.WHATSAPP_API_VERSION || '') ? env.WHATSAPP_API_VERSION : 'v23.0', schools, activityTemplate: approved(env.WHATSAPP_ACTIVITY_TEMPLATE, 'activity'), examTemplate: approved(env.WHATSAPP_EXAM_TEMPLATE, 'exam') };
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
  // No number of its own: the school's general number (an entry without classes) comes before rotation.
  if (index < 0) for (const entry of entries.filter(e => !e.classes.length)) { index = resolve(entry); if (index >= 0) break; }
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
  if (!templateName(config.school, template.type)) throw Object.assign(Error('No school template'), { provider: 'no-school', stage: 'prepare' });
  return sendWithFallback(config, mobile, kind === 'Exam' ? config.examTemplate : templateName(config.school, template.type), async sender => {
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
      { type: 'body', parameters: TEMPLATE_TYPES.activity.values(values).map(text => ({ type: 'text', text: clean(text) })) },
    ];
  }, { ...options, buildStage: 'upload' });
}
