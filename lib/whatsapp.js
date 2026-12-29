// Official WhatsApp Business (Cloud API) client. Keys come only from server settings.
// Every template starts with the school name so parents recognise the sender at once.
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
export const settings = (env = process.env) => ({ on: env.WHATSAPP_ENABLED === 'true', token: env.WHATSAPP_TOKEN, phoneId: env.WHATSAPP_PHONE_NUMBER_ID, version: /^v\d+\.\d+$/.test(env.WHATSAPP_API_VERSION || '') ? env.WHATSAPP_API_VERSION : 'v23.0', schools: (env.WHATSAPP_SCHOOL_IDS || '').split(',').map(s => s.trim()).filter(Boolean) });
export const configured = c => !!(c.on && c.token && /^\d+$/.test(c.phoneId || '') && c.schools.length);
async function call(config, path, init) {
  const response = await fetch(`https://graph.facebook.com/${config.version}/${config.phoneId}/${path}`, { ...init, headers: { ...init.headers, Authorization: `Bearer ${config.token}` }, signal: AbortSignal.timeout(20000) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(Error('WhatsApp rejected the request'), { provider: body.error?.code ?? response.status });
  return body;
}
export async function uploadPdf(config, bytes, filename) {
  const form = new FormData(); form.append('messaging_product', 'whatsapp'); form.append('type', 'application/pdf'); form.append('file', new Blob([bytes], { type: 'application/pdf' }), filename);
  return (await call(config, 'media', { method: 'POST', body: form })).id;
}
export async function sendTemplate(config, kind, mobile, values, document) {
  const template = templates[kind], components = [];
  if (document) components.push({ type: 'header', parameters: [{ type: 'document', document }] });
  components.push({ type: 'body', parameters: template.values(values).map(text => ({ type: 'text', text: clean(text) })) });
  const body = await call(config, 'messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messaging_product: 'whatsapp', to: mobile.replace(/\D/g, ''), type: 'template', template: { name: template.name, language: { code: 'mr' }, components } }) });
  const id = body.messages?.[0]?.id; if (!id) throw Object.assign(Error('No message id'), { provider: 'no-id' });
  return id;
}
