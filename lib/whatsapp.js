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
  Dues: { name: 'perfectedu_notice', values: v => [v.school, v.student, v.text] },
  Homework: { name: 'perfectedu_notice', values: v => [v.school, v.student, v.text] },
  Result: { name: 'perfectedu_result', values: v => [v.school, v.student, v.className, v.exam, v.marks, v.result] },
};
// WhatsApp rejects parameters with line breaks, tabs or long runs of spaces.
export const clean = (value, max = 600) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max) || '-';
export const MAX_SENDERS = 5;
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
  return { on: env.WHATSAPP_ENABLED === 'true', token: env.WHATSAPP_TOKEN, phoneId: phoneIds[0], phoneIds, version: /^v\d+\.\d+$/.test(env.WHATSAPP_API_VERSION || '') ? env.WHATSAPP_API_VERSION : 'v23.0', schools: (env.WHATSAPP_SCHOOL_IDS || '').split(',').map(s => s.trim()).filter(Boolean), activityTemplate };
};
export const configured = c => !!(c.on && c.token && c.phoneIds?.length && c.schools.length);
export const activityConfigured = c => configured(c) && !!c.activityTemplate;

// Sender entries saved by the admin in school settings:
// [{ label, phoneNumber, phoneNumberId, classes: ['8','9/A', ...] }]
export const senderEntries = raw => (Array.isArray(raw) ? raw : []).slice(0, MAX_SENDERS)
  .map(s => ({ label: clean(s?.label, 80) === '-' ? '' : clean(s?.label, 80), phoneNumber: String(s?.phoneNumber || '').replace(/[^\d+]/g, '').slice(0, 16), phoneNumberId: /^\d+$/.test(String(s?.phoneNumberId || '').trim()) ? String(s.phoneNumberId).trim() : '', classes: (Array.isArray(s?.classes) ? s.classes : String(s?.classes || '').split(',')).map(c => String(c).trim()).filter(Boolean).slice(0, 30) }))
  .filter(s => s.label || s.phoneNumberId);

let rotation = 0;
// Choose which configured sender number to use.
// Priority: explicit senderIndex -> class mapping in settings -> round-robin rotation.
export function selectSender(config, { senderIndex, className, division, senders, peek = false } = {}) {
  const ids = config.phoneIds?.length ? config.phoneIds : [config.phoneId].filter(Boolean);
  if (!ids.length) return null;
  const entries = senderEntries(senders);
  const labelFor = index => entries.find(e => e.phoneNumberId && e.phoneNumberId === ids[index])?.label || entries[index]?.label || '';
  let index = Number.isInteger(senderIndex) && senderIndex >= 0 && senderIndex < ids.length ? senderIndex : -1;
  if (index < 0 && className != null && String(className) !== '') {
    const wanted = [String(className).trim(), division ? `${String(className).trim()}/${String(division).trim()}` : ''].filter(Boolean);
    const entry = entries.find(e => e.classes.some(c => wanted.includes(c)));
    if (entry) {
      const byId = entry.phoneNumberId ? ids.indexOf(entry.phoneNumberId) : -1;
      index = byId >= 0 ? byId : Math.min(entries.indexOf(entry), ids.length - 1);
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
// restricted, retry once from the next configured number. buildComponents
// runs per attempt because uploaded media ids belong to one sender number.
async function sendWithFallback(config, mobile, templateName, buildComponents, options = {}) {
  const first = selectSender(config, options);
  if (!first) throw Object.assign(Error('No WhatsApp sender configured'), { provider: 'no-sender' });
  const ids = config.phoneIds?.length ? config.phoneIds : [config.phoneId];
  const attempts = [first, ...(ids.length > 1 ? [{ index: (first.index + 1) % ids.length, phoneId: ids[(first.index + 1) % ids.length], label: '' }] : [])];
  let lastError;
  for (const [n, sender] of attempts.entries()) {
    try {
      const components = await buildComponents(sender);
      const body = await call(config, sender.phoneId, 'messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messaging_product: 'whatsapp', to: mobile.replace(/\D/g, ''), type: 'template', template: { name: templateName, language: { code: 'mr' }, components } }) });
      const id = body.messages?.[0]?.id; if (!id) throw Object.assign(Error('No message id'), { provider: 'no-id' });
      const label = sender.label || selectSender(config, { senderIndex: sender.index, senders: options.senders })?.label || '';
      return { id, senderIndex: sender.index, senderLabel: label, fallback: n > 0 };
    } catch (error) {
      lastError = error;
      if (!isRestriction(error) || n === attempts.length - 1) throw error;
      // Sender restricted: fall through to the next configured number, once.
    }
  }
  throw lastError;
}

// document: { id, filename } pre-uploaded, or { bytes, filename } uploaded per sender attempt.
export async function sendTemplate(config, kind, mobile, values, document, options = {}) {
  const template = templates[kind];
  return sendWithFallback(config, mobile, template.name, async sender => {
    const components = [];
    if (document) {
      const id = document.id || await uploadPdf(config, document.bytes, document.filename, sender.phoneId);
      components.push({ type: 'header', parameters: [{ type: 'document', document: { id, filename: document.filename } }] });
    }
    components.push({ type: 'body', parameters: template.values(values).map(text => ({ type: 'text', text: clean(text) })) });
    return components;
  }, options);
}

// One activity photo as a template message with an IMAGE header. A free-form
// image message would only reach parents inside WhatsApp's 24-hour reply
// window, so photos always go through the approved activity template.
// image: { bytes, filename, cacheKey, cache } — cache (a Map shared across a
// batch) reuses one uploaded media id per photo per sender number.
export async function sendActivityPhoto(config, mobile, values, image, options = {}) {
  if (!config.activityTemplate) throw Object.assign(Error('Activity template not configured'), { provider: 'no-activity-template' });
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
  }, options);
}
