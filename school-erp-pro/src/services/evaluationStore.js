import { mark, calcSem, CLASS_CONFIGS, GENERAL_NOTES, RULES } from './evaluationRegister.js';

export const registerId = (year, studentId) => `evaluation-${year}-${studentId}`;
export const registerRules = settings => ({ ...RULES, internalRound: settings.evaluationInternalRound || RULES.internalRound, averageRound: settings.evaluationAverageRound || RULES.averageRound, passPercent: Number(settings.evaluationPassPercent) || RULES.passPercent });
const text = value => String(value ?? '').trim();
/** Columns for one paper + semester, or for one unit test. */
export function entryColumns(paperId, sem, config = CLASS_CONFIGS[9]) {
  if (paperId === 'test') return config.testHeads.map((label, i) => ({ label, max: config.testMax, get: r => r.tests?.[sem]?.p?.[i], path: ['tests', sem, i] }));
  const paper = config.byId[paperId]; if (!paper) return [];
  return [...paper.sem[sem].map(([label, max], i) => ({ label, max, get: r => r.marks?.[paperId]?.[sem]?.p?.[i], path: ['marks', sem, i] })), ...(paper.written ? [{ label: 'लेखी गुण', max: paper.written, get: r => r.marks?.[paperId]?.[sem]?.w, path: ['marks', sem, 'w'] }] : [])];
}
export function setCell(record, paperId, column, value, config) {
  const [group, sem, slot] = column.path, count = entryColumns(paperId, sem, config).filter(c => c.path[2] !== 'w').length;
  const blank = () => ({ p: Array(count).fill('') }), pair = group === 'tests' ? record.tests : record.marks?.[paperId], next = [0, 1].map(i => ({ ...blank(), ...(pair?.[i] || {}) }));
  next[sem] = slot === 'w' ? { ...next[sem], w: value } : { ...next[sem], p: Array.from({ length: count }, (_, i) => (i === slot ? value : next[sem].p[i] ?? '')) };
  return group === 'tests' ? { ...record, tests: next } : { ...record, marks: { ...record.marks, [paperId]: next } };
}
/** वर्णनात्मक नोंद (इ. ८ वी निकालपत्रक): notes = [{paperId: नोंद}, {paperId: नोंद}] प्रथम/द्वितीय सत्र. */
export function setNote(record, sem, paperId, value) {
  const notes = [0, 1].map(i => ({ ...(record.notes?.[i] || {}) }));
  notes[sem] = { ...notes[sem], [paperId]: value };
  return { ...record, notes };
}
export const entryTotal = (record, paperId, sem, rules, config = CLASS_CONFIGS[9]) => paperId === 'test' ? (() => { const v = entryColumns('test', sem, config).map(c => mark(c.get(record), c.max).v); return v.includes(null) ? null : v.reduce((a, b) => a + b, 0); })() : config.byId[paperId] ? calcSem(config.byId[paperId], sem, record.marks?.[paperId]?.[sem], rules).total : null;
/** Review draft against saved record. Overwriting an existing mark needs a reason and keeps history. */
export function reviewEntry(saved, draft, paperId, sem, config) {
  const columns = entryColumns(paperId, sem, config), changes = [], errors = [];
  for (const c of columns) {
    const before = text(c.get(saved || {})), after = text(c.get(draft)), checked = mark(after, c.max);
    if (checked.error) errors.push(`${draft.studentName}, ${c.label}: ${checked.error}`);
    if (before !== after) changes.push({ paper: paperId, sem, label: c.label, before, after });
  }
  if (config?.level === 8 && paperId !== 'test') {
    for (const [key, label] of paperId === 'general' ? GENERAL_NOTES : [[paperId, 'वर्णनात्मक नोंद']]) {
      const before = text(saved?.notes?.[sem]?.[key]), after = text(draft.notes?.[sem]?.[key]);
      if (after.length > 200) errors.push(`${draft.studentName}, ${label}: २०० अक्षरांपेक्षा जास्त नको`);
      if (before !== after) changes.push({ paper: key, sem, label, before, after });
    }
  }
  return { changes, errors, corrections: changes.filter(c => c.before) };
}
export function withRevision(record, corrections, { reason, actor, at }) {
  const next = { ...record, updatedAt: at };
  if (corrections.length) next.revisions = [...(record.revisions || []), { at, actor: actor || '', reason: reason.trim(), changes: corrections }];
  return JSON.parse(JSON.stringify(next));
}
