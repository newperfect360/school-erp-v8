// इ. ९ वी मूल्यमापन गुणनोंद वही: शाळेच्या छापील वहीप्रमाणे रचना, गणना व छपाई.
// Storage shape avoids nested arrays because Firestore does not support them:
// marks[paperId] = [{p:[...components], w}, {p:[...], w}], tests = [{p:[...]}, {p:[...]}]
import { escapeHtml as esc } from './html.js';

// ---- नियम: शाळेने मंजूर करावेत; कोडमध्ये इतरत्र आकडे लिहू नका ----
export const RULES = {
  internalRound: 'floor',      // इति./भूगोल रूपांतर 9.5 -> 9 (पाठवलेल्या वहीप्रमाणे). पर्याय: 'half-up'
  averageRound: 'half-up',     // वार्षिक सरासरी 45.5 -> 46
  passPercent: 35,             // प्रत्येक विषयात किमान
  grades: [[60, 'अ'], [45, 'ब'], [35, 'क'], [0, 'ड']],
};
const LANG = [['तोंडी श्रवण कौ.', 5], ['तोंडी भाषण कौ.', 5], ['स्वाध्याय-१', 5], ['स्वाध्याय-२', 5]];
const MATH = [['गृहपाठ', 5], ['प्रा. परीक्षा / बहुप.', 5]], SCI = [['प्रात्य. परीक्षा', 6], ['प्रा. नोंदवही', 2], ['उपक्रम नोंदवही', 2]], SOC = [['गृहपाठ', 10], ['बहुप. प्र.चा.', 10]];
const P = (id, name, parts, internal, written) => ({ id, name, sem: [parts, parts], internal, written, total: internal + written });
export const PAPERS = [P('mar', 'मराठी', LANG, 20, 80), P('hin', 'हिंदी', LANG, 20, 80), P('eng', 'इंग्रजी', LANG, 20, 80), P('alg', 'बीजगणित (१)', MATH, 10, 40), P('geo', 'भूमिती (२)', MATH, 10, 40),
  P('sc1', 'विज्ञान (१)', SCI, 10, 40), P('sc2', 'विज्ञान (२)', SCI, 10, 40), P('his', 'इति. राज्य.', SOC, 10, 40), P('bhu', 'भूगोल', SOC, 10, 40)];
export const GRADED = [
  { id: 'pe', name: 'आरोग्य व शा. शिक्षण', total: 100, divide: 2, sem: [[['रन वॉक मुली ९ मि./ मुले १२ मि.', 20], ['बेंट नी सिटअप्स/ पुलअप्स', 20], ['सिट व रिच', 20], ['सिटिंग बॉल थ्रो', 20], ['पुशअप्स मुले/ मॉ. सिटअप्स मुली', 20]],
    [['५० मी. धावणे', 20], ['चाचणी २ [नाव भरा]', 20], ['स्टँडिंग ब्रॉड जंप', 20], ['रोप स्किपिंग १ मि.', 20], ['वॉल व्हॉली १ मि.', 20]]] },
  // वहीत "अ+ब ÷२ = 100" छापले आहे, पण 50+50 हेच 100 होते; म्हणून येथे ÷२ नाही.
  { id: 'jal', name: 'जलसुरक्षा', total: 50, divide: 1, sem: [[['घटक १', 10], ['घटक २', 10], ['घटक ३', 10], ['घटक ४', 20]], [['घटक १', 10], ['घटक २', 10], ['घटक ३', 10], ['घटक ४', 20]]] },
  { id: 'def', name: 'संरक्षणशास्त्र', total: 100, divide: 2, sem: [[['घटक १', 40], ['घटक २', 60]], [['घटक १', 40], ['घटक २', 60]]] },
];
export const SUBJECTS = [['मराठी', ['mar']], ['हिंदी', ['hin']], ['इंग्रजी', ['eng']], ['गणित', ['alg', 'geo']], ['विज्ञान', ['sc1', 'sc2']], ['समाजशास्त्र', ['his', 'bhu']]];
export const TEST_MAX = 20;
export const TEST_HEADS = ['मराठी', 'हिंदी', 'इंग्रजी', 'गणित १+२', 'विज्ञान १+२', 'समाजशास्त्र १+२'];
const byId = Object.fromEntries([...PAPERS, ...GRADED].map((p) => [p.id, p]));

const round = (n, mode) => (mode === 'floor' ? Math.floor(n + 1e-9) : Math.floor(n + 0.5 + 1e-9));
const isAb = (v) => /^(ab|गै|गै\.|गैर)$/i.test(String(v ?? '').trim());
// रिकामे = अजून भरलेले नाही (शून्य नव्हे); AB/गै = अनुपस्थित
export function mark(v, max) {
  const s = String(v ?? '').trim().replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d));
  if (!s) return { v: null };
  if (isAb(s)) return { v: 0, ab: true };
  if (!/^\d{1,3}(\.5)?$/.test(s) || Number(s) > max) return { v: null, error: `0 ते ${max} मधील गुण किंवा AB द्या` };
  return { v: Number(s) };
}
const sum = (a) => (a.some((x) => x === null) ? null : a.reduce((p, c) => p + c, 0));
export function calcSem(p, sem, m, rules = RULES) {
  const parts = p.sem[sem].map(([, max], i) => mark(m?.p?.[i], max)), raw = sum(parts.map((x) => x.v)), rawMax = p.sem[sem].reduce((a, x) => a + x[1], 0), errors = parts.filter((x) => x.error).length;
  if (!p.written) return { parts, raw, rawMax, total: raw, ab: parts.every((x) => x.ab), errors };
  const w = mark(m?.w, p.written), conv = raw === null ? null : raw * p.internal / rawMax, internal = conv === null ? null : round(conv, rules.internalRound);
  return { parts, raw, rawMax, conv, internal, written: w, total: sum([internal, w.v]), ab: !!w.ab, errors: errors + (w.error ? 1 : 0) };
}
export const grade = (pct, rules = RULES) => (pct === null ? '' : rules.grades.find(([min]) => pct >= min)[1]);
const rankAll = (rows) => { const s = rows.filter((r) => r.result === 'उत्तीर्ण').map((r) => r.total).sort((a, b) => b - a); for (const r of rows) r.rank = r.result === 'उत्तीर्ण' ? s.indexOf(r.total) + 1 : null; return rows; };
// which: 0 = प्रथम सत्र, 1 = द्वितीय सत्र, 'year' = वार्षिक
export function calcStudent(st, which = 'year', rules = RULES) {
  const paper = {}, sems = which === 'year' ? [0, 1] : [which]; let errors = 0;
  for (const p of PAPERS) { const c = sems.map((s) => calcSem(p, s, st.marks?.[p.id]?.[s], rules)); errors += c.reduce((a, x) => a + x.errors, 0); const t = sum(c.map((x) => x.total)); paper[p.id] = { sems: c, sum: t, value: t === null ? null : t / sems.length, ab: c.some((x) => x.ab), abAll: c.every((x) => x.ab) }; }
  const subjects = SUBJECTS.map(([name, ids]) => { const v = sum(ids.map((i) => paper[i].value)); return { name, value: v === null ? null : round(v, rules.averageRound), ab: ids.some((i) => paper[i].ab) }; });
  const total = sum(subjects.map((s) => s.value)), graded = {};
  for (const g of GRADED) { const c = sems.map((s) => calcSem(g, s, st.marks?.[g.id]?.[s], rules)), t = sum(c.map((x) => x.total)); errors += c.reduce((a, x) => a + x.errors, 0);
    const max = which === 'year' ? g.total * 2 / g.divide : g.total, value = t === null ? null : round(which === 'year' ? t / g.divide : t, rules.averageRound); graded[g.id] = { sems: c, value, max, grade: value === null ? '' : grade(value * 100 / max, rules) }; }
  const failed = subjects.filter((s) => s.value !== null && (s.ab || s.value < rules.passPercent)).map((s) => s.name), absentAll = PAPERS.every((p) => paper[p.id].abAll);
  const result = absentAll ? 'अनुपस्थित' : total === null ? 'अपूर्ण' : failed.length ? 'अनुत्तीर्ण' : 'उत्तीर्ण';
  return { paper, subjects, total, percent: total === null ? null : Math.round(total / 6 * 100) / 100, failed, absentAll, graded, result, errors };
}
export const calcClass = (list, which, rules) => rankAll(list.map((s) => calcStudent(s, which, rules)));
export function calcTest(list, no, rules = RULES) {
  return rankAll(list.map((s) => { const m = TEST_HEADS.map((_, i) => mark(s.tests?.[no]?.p?.[i], TEST_MAX)), t = sum(m.map((x) => x.v)); return { marks: m, total: t, percent: t === null ? null : Math.round(t / 1.2 * 100) / 100, result: t === null ? 'अपूर्ण' : m.every((x) => !x.ab && x.v * 5 >= rules.passPercent) ? 'उत्तीर्ण' : 'अनुत्तीर्ण' }; }));
}
export function classSummary(rows) {
  const absent = rows.filter((r) => r.absentAll).length, incomplete = rows.filter((r) => r.result === 'अपूर्ण').length, passed = rows.filter((r) => r.result === 'उत्तीर्ण').length, sat = rows.length - absent;
  return { all: rows.length, absent, sat, passed, failed: sat - passed - incomplete, incomplete, percent: incomplete || !sat ? null : Math.round(passed / sat * 10000) / 100 };
}

// ---- गुणनोंद वही ----
const PER = 26, n2 = (v) => (v === null || v === undefined ? '' : String(v)), mk = (x) => (x.error ? '!' : x.ab ? 'गै' : n2(x.v));
const th = (t, o = '') => `<th ${o}>${t}</th>`, vt = (t) => `<th class="sf-v"><span>${esc(t)}</span></th>`;
function pages(list, title, head, row, cls) {
  let out = '';
  for (let i = 0; i < Math.max(1, list.length); i += PER) out += `<section class="sf-reg"><div class="sf-rt"><span>वर्ग : ${esc(cls.class)} | सन : ${esc(cls.year)}</span><h2>${esc(title)}</h2><span>पृष्ठ ${i / PER + 1}</span></div><table><thead>${head}</thead><tbody>${list.slice(i, i + PER).map((s, k) => `<tr><td>${i + k + 1}</td><td>${esc(s.roll)}</td><td class="sf-nm">${esc(s.name)}</td>${row(s, i + k).map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`;
  return out;
}
const lead = (r) => `<th rowspan="${r}">अ. क्र.</th><th rowspan="${r}">हजेरी क्र.</th><th rowspan="${r}" class="sf-nm">विद्यार्थ्याचे नाव</th>`;
export function renderPaper(id, list, cls, rules = RULES) {
  const p = byId[id], w = !!p.written, conv = w && p.sem[0].reduce((a, x) => a + x[1], 0) !== p.internal, pair = SUBJECTS.find((s) => s[1][1] === id);
  const cols = (s) => [...p.sem[s], ...(w ? [['एकूण अं.मू.मा.', p.sem[s].reduce((a, x) => a + x[1], 0)], ...(conv ? [['रूपांतरित', p.internal]] : []), ['लेखी गुण', p.written], ['अंतर्गत मूल्यमापन', p.internal]] : []), [`एकूण गुण (${s ? 'ब' : 'अ'})`, p.total]];
  const yr = w ? [['एकूण अ+ब', p.total * 2], ...(pair ? [[`${pair[0]} १+२ एकूण`, 200]] : []), ...(p.total === 100 || pair ? [['सरासरी', 100]] : [['सरासरी', 50]]), ['शेरा', '']] : [['एकूण अ+ब', p.total * 2], ...(p.divide === 2 ? [['अ+ब ÷ २', 100]] : []), ['श्रेणी', '']];
  const A = cols(0), B = cols(1), all = [...A, ...B, ...yr];
  const head = `<tr>${lead(2)}${th('प्रथम सत्र - अ', `colspan="${A.length}"`)}${th('द्वितीय सत्र - ब', `colspan="${B.length}"`)}${th('वार्षिक निकाल', `colspan="${yr.length}"`)}</tr><tr>${all.map((x) => vt(x[0])).join('')}</tr><tr><th colspan="3">गुण</th>${all.map((x) => th(x[1])).join('')}</tr>`;
  return pages(list, 'मूल्यमापन गुणनोंदवही | विषय : ' + p.name, head, (st) => {
    const r = calcStudent(st, 'year', rules), c = [0, 1].map((s) => calcSem(p, s, st.marks?.[id]?.[s], rules)), sm = (x) => [...x.parts.map(mk), ...(w ? [n2(x.raw), ...(conv ? [n2(x.conv)] : []), mk(x.written), n2(x.internal)] : []), n2(x.total)], t = sum(c.map((x) => x.total));
    if (!w) { const g = r.graded[id]; return [...sm(c[0]), ...sm(c[1]), n2(t), ...(p.divide === 2 ? [n2(g.value)] : []), g.grade]; }
    const sub = pair && r.subjects.find((x) => x.name === pair[0]), avg = pair ? sub.value : t === null ? null : p.total === 100 ? round(t / 2, rules.averageRound) : t / 2, low = avg !== null && avg * 100 / (pair ? 100 : p.total) < rules.passPercent;
    return [...sm(c[0]), ...sm(c[1]), n2(t), ...(pair ? [n2(sum(pair[1].map((i) => r.paper[i].sum)))] : []), n2(avg), avg === null ? '' : r.paper[id].ab ? 'गै' : low ? 'कमी' : ''];
  }, cls);
}
export function renderSummary(list, cls, which = 'year', rules = RULES) {
  const rows = calcClass(list, which, rules), t = which === 'year' ? 'वार्षिक' : which ? 'द्वितीय सत्र' : 'प्रथम सत्र', two = [['बीजगणित १', 'भूमिती २'], ['विज्ञान व तंत्रज्ञान १', 'विज्ञान व तंत्रज्ञान २'], ['इति. व रा.शास्त्र १', 'भूगोल २']], tail = ['एकूण गुण', 'शेकडा गुण', 'गुणानुक्रमांक', 'आरोग्य व शा. शिक्षण', 'जलसुरक्षा', 'संरक्षण शास्त्र', 'शेरा'];
  const head = `<tr>${lead(2)}${['मराठी', 'हिंदी', 'इंग्रजी'].map((x) => `<th rowspan="2" class="sf-v"><span>${x}</span></th>`).join('')}${['गणित', 'विज्ञान', 'समाजशास्त्र'].map((x) => th(x, 'colspan="3"')).join('')}${tail.map((x) => `<th rowspan="2" class="sf-v"><span>${x}</span></th>`).join('')}</tr><tr>${two.map((x) => vt(x[0]) + vt(x[1]) + vt('एकूण')).join('')}</tr><tr><th colspan="3">गुण</th>${[100, 100, 100, 50, 50, 100, 50, 50, 100, 50, 50, 100, 600, '100.00', '', '', '', '', ''].map((x) => th(x)).join('')}</tr>`;
  return pages(list, `मूल्यमापन संकलित आढावा | ${t}`, head, (_, i) => { const r = rows[i]; return [...r.subjects.flatMap((s, k) => (k < 3 ? [s.ab ? 'गै' : n2(s.value)] : [...SUBJECTS[k][1].map((id) => (r.paper[id].ab ? 'गै' : n2(r.paper[id].value))), n2(s.value)])), n2(r.total), r.percent === null ? '' : r.percent.toFixed(2), n2(r.rank), ...GRADED.map((g) => r.graded[g.id].grade), r.result]; }, cls);
}
export function renderTest(list, no, cls, rules = RULES) {
  const rows = calcTest(list, no, rules), h = [...TEST_HEADS.map((x) => [x, 20]), ['एकूण गुण', 120], ['शेकडा गुण', '100.00'], ['गुणानुक्रम', ''], ['आ.व.शा.', ''], ['जलसुरक्षा', ''], ['संरक्षणशास्त्र', ''], ['शेरा', '']];
  return pages(list, `अंतर्गत मूल्यमापन गुणनोंदवही | चाचणी - ${no ? '२' : '१'} परीक्षा निकाल पत्र`, `<tr>${lead(1)}${h.map((x) => vt(x[0])).join('')}</tr><tr><th colspan="3">गुण</th>${h.map((x) => th(x[1])).join('')}</tr>`, (_, i) => { const r = rows[i]; return [...r.marks.map(mk), n2(r.total), r.percent === null ? '' : r.percent.toFixed(2), n2(r.rank), '', '', '', r.result]; }, cls);
}
export function renderCover(list, cls, school = {}, rules = RULES) {
  const s = [0, 1].map((k) => classSummary(calcClass(list, k, rules))), y = classSummary(calcClass(list, 'year', rules)), rows = [['वर्गातील एकूण विद्यार्थी', 'all'], ['परीक्षेस अनुपस्थित विद्यार्थी', 'absent'], ['परीक्षेस बसलेले विद्यार्थी', 'sat'], ['परीक्षेत उत्तीर्ण विद्यार्थी', 'passed'], ['परीक्षेत अनुत्तीर्ण विद्यार्थी', 'failed'], ['गुण भरणे बाकी', 'incomplete']], blank = (x) => x.all === x.incomplete;
  return `<section class="sf-reg sf-cover"><h1>मूल्यमापन गुणनोंद वही</h1><h2>इयत्ता : ${esc(cls.class)} | शैक्षणिक वर्ष : ${esc(cls.year)}</h2>${[['व्यवस्थापनाचे नाव', school.trust], ['शाळेचे नाव', school.name], ['पत्ता', school.address], ['युडायस नं.', school.udise], ['माध्यम', school.medium], ['वर्ग शिक्षकाचे नाव', cls.teacher], ['संपर्क नं.', cls.phone]].map(([k, v]) => `<div class="sf-l"><span class="sf-f"><span>${k} :</span><b>${esc(v)}</b></span></div>`).join('')}<table><thead><tr><th></th><th>प्रथम सत्र</th><th>द्वितीय सत्र</th></tr></thead><tbody>${rows.map(([l, k]) => `<tr><td class="sf-nm">${l}</td>${s.map((x) => `<td>${k !== 'all' && k !== 'incomplete' && blank(x) ? '' : x[k]}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="sf-pct">वर्गाचा शेकडा निकाल : <b>${y.percent === null ? '' : y.percent.toFixed(2)} %</b></p></section>`;
}
export const renderRegister = (list, cls, school = {}, rules = RULES) => renderCover(list, cls, school, rules) + [...PAPERS, ...GRADED].map((p) => renderPaper(p.id, list, cls, rules)).join('') + renderTest(list, 0, cls, rules) + renderTest(list, 1, cls, rules) + renderSummary(list, cls, 'year', rules);
