import { mapHeaders } from './excel.js';
import { normalizeMobile } from './studentImport.js';
import { lifecycleActive } from './studentLifecycle.js';

const text = value => String(value ?? '').trim();
const words = name => text(name).toLowerCase().replace(/[^a-z\u0900-\u097f\s]/g, ' ').split(/\s+/).filter(word => word.length > 1);
const nameKey = name => words(name).sort().join(' ');
const classOf = value => text(value).toLowerCase().replace(/\s*(st|nd|rd|th)\b/, '').replace(/[^a-z0-9]/g, '');
const gr = value => text(value).toLowerCase().replace(/^0+(?=\d)/, '');

/** Parent numbers from a class list: one or many sheets, any column order. Nothing is saved here. */
export function reviewMobiles(sheets, students) {
  const active = students.filter(lifecycleActive), rows = [], skippedSheets = [];
  const byGr = new Map(), byName = new Map(), add = (map, key, s) => key && map.set(key, [...(map.get(key) || []), s]);
  for (const s of active) { add(byGr, gr(s.grNo), s); if (gr(s.admissionNo) !== gr(s.grNo)) add(byGr, gr(s.admissionNo), s); for (const key of new Set([nameKey(s.name), nameKey(s.student_name_en)])) if (key) add(byName, `${classOf(s.className)}|${key}`, s); }
  for (const sheet of sheets) {
    const columns = cells => { const map = mapHeaders(cells.map(text)); return Object.fromEntries(cells.map((h, i) => [map[text(h)], i]).filter(([field]) => field).reverse()); };
    const head = sheet.rows.slice(0, 15).findIndex(cells => { const c = columns(cells); return c.name !== undefined && ['mobile', 'fatherMobile', 'motherMobile', 'whatsapp'].some(f => c[f] !== undefined); });
    if (head < 0) { skippedSheets.push(sheet.name); continue; }
    const c = columns(sheet.rows[head]), mobileAt = ['mobile', 'fatherMobile', 'motherMobile', 'whatsapp'].map(f => c[f]).find(i => i !== undefined);
    sheet.rows.slice(head + 1).forEach((cells, i) => {
      const name = text(cells[c.name]); if (!name) return;
      const row = { sheet: sheet.name, line: head + i + 2, name, grNo: text(cells[c.grNo]), className: classOf(cells[c.className]) }, raw = text(cells[mobileAt]);
      rows.push(row);
      if (!raw) return Object.assign(row, { state: 'blank' });
      const mobile = normalizeMobile(raw); if (!mobile) return Object.assign(row, { state: 'invalid' });
      row.mobile = mobile;
      const own = words(name), sameGr = (row.grNo && byGr.get(gr(row.grNo)) || []), fits = sameGr.filter(s => words(s.name).concat(words(s.student_name_en)).includes(own[0]) || words(s.name).filter(w => own.includes(w)).length > 1);
      const named = row.className ? byName.get(`${row.className}|${nameKey(name)}`) || [] : [];
      const found = fits.length === 1 ? fits : named.length === 1 ? named : [];
      if (!found.length) return Object.assign(row, { state: sameGr.length || named.length > 1 ? 'check' : 'missing' });
      const s = found[0], old = normalizeMobile(s.mobile) || '';
      const same = [s.mobile, s.fatherMobile, s.motherMobile].some(v => normalizeMobile(v) === mobile);
      Object.assign(row, { studentId: s.id, old, state: same ? 'same' : old ? 'change' : 'new' });
    });
  }
  // One student listed twice with two different numbers: a person must decide.
  const seen = new Map(); for (const row of rows) if (row.studentId) seen.set(row.studentId, [...(seen.get(row.studentId) || []), row]);
  for (const list of seen.values()) if (new Set(list.map(r => r.mobile)).size > 1) for (const row of list) row.state = 'check';
  return { rows, skippedSheets, count: state => rows.filter(r => r.state === state).length };
}
export function applyMobiles(students, rows, { replace = false } = {}) {
  const next = new Map(rows.filter(r => r.state === 'new' || replace && r.state === 'change').map(r => [r.studentId, r.mobile]));
  return { changed: next.size, students: students.map(s => next.has(s.id) ? { ...s, mobile: next.get(s.id), updatedAt: new Date().toISOString() } : s) };
}
