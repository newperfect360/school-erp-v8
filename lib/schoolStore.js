// Reads and writes Firestore AS THE SIGNED-IN USER, so the school's own database rules
// decide who may see which student. No administrator key is needed on this server.
const encode = v => v === null || v === undefined ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v } : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(encode) } } : { mapValue: { fields: fields(v) } };
const fields = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, encode(v)]));
const decode = v => 'integerValue' in v ? Number(v.integerValue) : 'doubleValue' in v ? v.doubleValue : 'booleanValue' in v ? v.booleanValue : 'stringValue' in v ? v.stringValue : 'timestampValue' in v ? v.timestampValue : 'arrayValue' in v ? (v.arrayValue.values || []).map(decode) : 'mapValue' in v ? open(v.mapValue.fields) : null;
const open = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, decode(v)]));
export const safeId = value => typeof value === 'string' && value.length > 0 && value.length <= 300 && !/[/\u0000]/.test(value) && !/^\.\.?$/.test(value);
export function schoolStore({ projectId, schoolId, token }) {
  const documents = `projects/${projectId}/databases/(default)/documents`, root = `${documents}/schools/${schoolId}`, base = 'https://firestore.googleapis.com/v1/';
  const uid = (() => { try { return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).user_id || ''; } catch { return ''; } })();
  const request = (path, init = {}) => fetch(base + path, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) });
  async function get(collection, id) {
    const response = await request(`${root}/${collection}/${encodeURIComponent(id)}`);
    if (response.status === 404) return null;
    if (!response.ok) throw Object.assign(Error('denied'), { status: response.status === 401 ? 401 : response.status === 403 ? 403 : 502 });
    const body = await response.json(); return { ...open(body.fields), $updateTime: body.updateTime };
  }
  // Every record in a collection, as the signed-in user (rules still apply).
  // Used to re-read staff server-side instead of trusting a client list.
  async function list(collection) {
    const rows = [];
    let pageToken = '';
    do {
      const query = `?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
      const response = await request(`${root}/${collection}${query}`);
      if (!response.ok) throw Object.assign(Error('denied'), { status: response.status === 401 ? 401 : response.status === 403 ? 403 : 502 });
      const body = await response.json();
      for (const doc of body.documents || []) rows.push({ ...open(doc.fields), id: decodeURIComponent(String(doc.name || '').split('/').pop() || ''), $updateTime: doc.updateTime });
      pageToken = body.nextPageToken || '';
    } while (pageToken);
    return rows;
  }
  // Google checks the token's signature here: a forged token cannot read the membership.
  async function member() { if (!safeId(uid)) throw Object.assign(Error('denied'), { status: 401 }); const m = await get('members', uid); if (!m || m.active !== true || m.passwordSetupComplete !== true) throw Object.assign(Error('denied'), { status: 403 }); return m; }
  // One log per message. Creating it first means two devices can never both send.
  async function writeLog(id, classId, previous, data) {
    const version = (previous?.version || 0) + 1, stamp = fieldPath => [{ fieldPath, setToServerValue: 'REQUEST_TIME' }];
    const response = await request(`${documents}:commit`, { method: 'POST', body: JSON.stringify({ writes: [
      { update: { name: `${root}/communication_logs/${id}`, fields: fields({ id, class_id: classId, version, updated_by: uid, deleted: false, data }) }, updateTransforms: stamp('updated_at'), currentDocument: previous ? { updateTime: previous.$updateTime } : { exists: false } },
      { update: { name: `${root}/audit_logs/communication_logs_${id}_${version}`, fields: fields({ collection: 'communication_logs', record_id: id, version, actor: uid, mutation_id: crypto.randomUUID(), after: data }) }, updateTransforms: stamp('at'), currentDocument: { exists: false } },
    ] }) });
    if (response.ok) { const body = await response.json(); return { version, $updateTime: body.writeResults[0].updateTime, data }; }
    if ([400, 409].includes(response.status)) return null; // Someone else holds this message.
    throw Object.assign(Error('denied'), { status: response.status === 403 ? 403 : 502 });
  }
  return { uid, get, list, member, writeLog };
}
