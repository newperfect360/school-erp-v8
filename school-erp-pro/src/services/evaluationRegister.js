// इ. ९ वी मूल्यमापन गुणनोंदवही: शाळेच्या छापील वहीप्रमाणे रचना, गणना व छपाई.
// Storage shape avoids nested arrays because Firestore does not support them:
// marks[paperId] = [{p:[...components], w}, {p:[...], w}], tests = [{p:[...]}, {p:[...]}]
import { escapeHtml as esc } from './html.js';
import { buildVerifyUrl } from './verifyQr.js';
import { tidyNote } from './descriptiveNotes.js';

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
// ---- वर्गनिहाय रचना: ९वी मूळ वही, १०वी बोर्ड नमुना, ११-१२वी कला शाखा ----
// ८वी: सातत्यपूर्ण सर्वंकष मूल्यमापन (sample वही 2026-12-31): आकारिक 40 (8 साधने) + संकलित तोंडी 10 + लेखी 50 = 100/विषय.
export const CCE_TOOLS = [['दैनिक निरीक्षण',5],['तोंडी काम',5],['प्रात्यक्षिक / प्रयोग',5],['उपक्रम / कृती',5],['प्रकल्प',5],['चाचणी (लेखी)',10],['स्वाध्याय / वर्गपाठ',5],['इतर',0],['संकलित तोंडी',10]];
export const cceGrade = (pct) => pct===null||pct===undefined?'':pct>=91?'A-1':pct>=81?'A-2':pct>=71?'B-1':pct>=61?'B-2':pct>=51?'C-1':pct>=41?'C-2':pct>=33?'D':pct>=21?'E-1':'E-2';
const CCE_PAPERS = [['mar','प्रथम भाषा मराठी'],['hin','द्वितीय भाषा हिंदी'],['eng','तृतीय भाषा इंग्रजी'],['maths','गणित'],['sci','परि. अभ्यास-१ सामान्य विज्ञान'],['soc','परि. अभ्यास-२ समाजशास्त्र']].map(([id,name])=>P(id,name,CCE_TOOLS,50,50));
const CCE_GRADED = [
 {id:'art',name:'कला',total:100,divide:2,sem:[[['कला उपक्रम',50],['प्रात्यक्षिक',50]],[['कला उपक्रम',50],['प्रात्यक्षिक',50]]]},
 {id:'work',name:'कार्यानुभव',total:100,divide:2,sem:[[['कार्यानुभव उपक्रम',50],['प्रात्यक्षिक',50]],[['कार्यानुभव उपक्रम',50],['प्रात्यक्षिक',50]]]},
 {id:'pe8',name:'शारीरिक शिक्षण',total:100,divide:2,sem:[[['चाचणी १',10],['चाचणी २',5],['प्रात्यक्षिक',60],['उपक्रम',5],['प्रकल्प',10],['इतर',10]],[['चाचणी १',10],['चाचणी २',5],['प्रात्यक्षिक',60],['उपक्रम',5],['प्रकल्प',10],['इतर',10]]]}];
const ARTS_INT = [['स्वाध्याय', 10], ['प्रकल्प / तोंडी', 10]];
// शाळेचे ११वी/१२वी विषय (मालकांनी दिलेली यादी 2026-12-31): इंग्रजी, हिंदी,
// इतिहास, समाजशास्त्र, राज्यशास्त्र, भूगोल + श्रेणी विषय पर्यावरण, शारीरिक शिक्षण.
const ARTS_PAPERS = [P('eng','इंग्रजी',LANG,20,80),P('hin','हिंदी',LANG,20,80),
  P('his','इतिहास',ARTS_INT,20,80),P('soc','समाजशास्त्र',ARTS_INT,20,80),
  P('pol','राज्यशास्त्र',ARTS_INT,20,80),P('bhu','भूगोल',[['प्रात्यक्षिक',20],['प्रकल्प',10]],30,70)];
const ARTS_GRADED = [{...GRADED[0], name:'शारीरिक शिक्षण'}, { id:'evs', name:'पर्यावरण', total:50, divide:1, sem:[[['प्रकल्प १',25],['प्रकल्प २',25]],[['प्रकल्प १',25],['प्रकल्प २',25]]] }];
// ११वी कला sample वही (2026-12-31): विषयवार प्रथम/द्वितीय सत्र, अंतर्गत मूल्यमापन-अ 25 + संकलित मूल्यमापन-ब लेखी 50 = 75/सत्र.
const ARTS11_TOOLS = [['तोंडीकाम',5],['प्रात्यक्षिक / प्रयोग',5],['कृती',5],['प्रकल्प',5],['चाचणी',5],['स्वाध्याय',0]];
const ARTS11_PAPERS = [['eng','इंग्रजी'],['marhin','हिंदी'],['his','इतिहास'],['soc','समाजशास्त्र'],['pol','राज्यशास्त्र'],['bhu','भूगोल']].map(([id,name])=>P(id,name,ARTS11_TOOLS,25,50));
const ARTS11_GRADED = [
 {id:'pe11',name:'शारीरिक शिक्षण',total:100,divide:2,sem:[[['शारीरिक शिक्षण गुण',100]],[['शारीरिक शिक्षण गुण',100]]]},
 {id:'evs11',name:'पर्यावरण',total:100,divide:2,sem:[[['पर्यावरण गुण',100]],[['पर्यावरण गुण',100]]]},
 {id:'att11',name:'वार्षिक उपस्थिती',total:100,divide:2,sem:[[['उपस्थिती %',100]],[['उपस्थिती %',100]]]}];
const cfg = (level, papers, graded, subjects, testHeads, label, subjectMax=100, optionalSubjects=false) => ({ level, papers, graded, subjects, testHeads, testMax: TEST_MAX, label, subjectMax, optionalSubjects, totalMax: subjects.length*subjectMax, byId: Object.fromEntries([...papers,...graded].map(x=>[x.id,x])) });
export const CLASS_CONFIGS = {
  8: cfg(8, CCE_PAPERS, CCE_GRADED, CCE_PAPERS.map(x=>[x.name,[x.id]]), CCE_PAPERS.map(x=>x.name), 'इ. ८ वी सातत्यपूर्ण सर्वंकष मूल्यमापन'),
  9: cfg(9, PAPERS, GRADED, SUBJECTS, TEST_HEADS, 'इ. ९ वी मूल्यमापन'),
  10: cfg(10, PAPERS, GRADED, SUBJECTS, TEST_HEADS, 'इ. १० वी बोर्ड नमुना'),
  11: cfg(11, ARTS11_PAPERS, ARTS11_GRADED, ARTS11_PAPERS.map(x=>[x.name,[x.id]]), ARTS11_PAPERS.map(x=>x.name), 'इ. ११ वी कला शाखा', 75),
  12: cfg(12, ARTS_PAPERS, ARTS_GRADED, ARTS_PAPERS.map(x=>[x.name,[x.id]]), ARTS_PAPERS.map(x=>x.name), 'इ. १२ वी कला शाखा (बोर्ड)'),
};
export const classLevel = (className) => { const n = String(className ?? '').replace(/[०-९]/g, d=>'०१२३४५६७८९'.indexOf(d)).match(/\d+/); return n ? Number(n[0]) : 9; };
export const configForClass = (className) => CLASS_CONFIGS[classLevel(className)] || CLASS_CONFIGS[9];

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
export function calcStudent(st, which = 'year', rules = RULES, config = CLASS_CONFIGS[9]) {
  const paper = {}, sems = which === 'year' ? [0, 1] : [which]; let errors = 0;
  for (const p of config.papers) { const c = sems.map((s) => calcSem(p, s, st.marks?.[p.id]?.[s], rules)); errors += c.reduce((a, x) => a + x.errors, 0); const t = sum(c.map((x) => x.total)); paper[p.id] = { sems: c, sum: t, value: t === null ? null : t / sems.length, ab: c.some((x) => x.ab), abAll: c.every((x) => x.ab) }; }
  const blankPaper = (id) => sems.every(sem => { const m = st.marks?.[id]?.[sem]; return !(m?.p||[]).some(x=>String(x??'').trim()) && !String(m?.w??'').trim(); });
  let subjects = config.subjects.map(([name, ids]) => { const v = sum(ids.map((i) => paper[i].value)); return { name, ids, blank: ids.every(blankPaper), value: v === null ? null : round(v, rules.averageRound), ab: ids.some((i) => paper[i].ab) }; });
  if (config.optionalSubjects) subjects = subjects.filter(s => !s.blank);
  const total = subjects.length ? sum(subjects.map((s) => s.value)) : null, graded = {};
  for (const g of config.graded) { const c = sems.map((s) => calcSem(g, s, st.marks?.[g.id]?.[s], rules)), t = sum(c.map((x) => x.total)); errors += c.reduce((a, x) => a + x.errors, 0);
    const max = which === 'year' ? g.total * 2 / g.divide : g.total, value = t === null ? null : round(which === 'year' ? t / g.divide : t, rules.averageRound); graded[g.id] = { sems: c, value, max, grade: value === null ? '' : grade(value * 100 / max, rules) }; }
  const failed = subjects.filter((s) => s.value !== null && (s.ab || s.value * 100 / (config.subjectMax||100) < rules.passPercent)).map((s) => s.name), absentAll = config.papers.length>0 && config.papers.every((p) => paper[p.id].abAll);
  const result = absentAll ? 'अनुपस्थित' : total === null ? 'अपूर्ण' : failed.length ? 'अनुत्तीर्ण' : 'उत्तीर्ण';
  return { paper, subjects, total, percent: total === null || !subjects.length ? null : Math.round(total / (subjects.length * (config.subjectMax||100)) * 10000) / 100, failed, absentAll, graded, result, errors };
}
export const calcClass = (list, which, rules, config) => rankAll(list.map((s) => calcStudent(s, which, rules, config)));
export function calcTest(list, no, rules = RULES, config = CLASS_CONFIGS[9]) {
  return rankAll(list.map((s) => { const m = config.testHeads.map((_, i) => mark(s.tests?.[no]?.p?.[i], config.testMax)), t = sum(m.map((x) => x.v)); return { marks: m, total: t, percent: t === null ? null : Math.round(t / (config.testHeads.length*config.testMax) * 10000) / 100, result: t === null ? 'अपूर्ण' : m.every((x) => !x.ab && x.v * 5 >= rules.passPercent) ? 'उत्तीर्ण' : 'अनुत्तीर्ण' }; }));
}
export function classSummary(rows) {
  const absent = rows.filter((r) => r.absentAll).length, incomplete = rows.filter((r) => r.result === 'अपूर्ण').length, passed = rows.filter((r) => r.result === 'उत्तीर्ण').length, sat = rows.length - absent;
  return { all: rows.length, absent, sat, passed, failed: sat - passed - incomplete, incomplete, percent: incomplete || !sat ? null : Math.round(passed / sat * 10000) / 100 };
}

// ---- गुणनोंदवही ----
const PER = 26, n2 = (v) => (v === null || v === undefined ? '' : String(v)), mk = (x) => (x.error ? '!' : x.ab ? 'गै' : n2(x.v));
const th = (t, o = '') => `<th ${o}>${t}</th>`, vt = (t) => `<th class="sf-v"><span>${esc(t)}</span></th>`;
function pages(list, title, head, row, cls) {
  let out = '';
  for (let i = 0; i < Math.max(1, list.length); i += PER) out += `<section class="sf-reg"><div class="sf-rt"><span>वर्ग : ${esc(cls.class)} | सन : ${esc(cls.year)}</span><h2>${esc(title)}</h2><span>पृष्ठ ${i / PER + 1}</span></div><table><thead>${head}</thead><tbody>${list.slice(i, i + PER).map((s, k) => `<tr><td>${i + k + 1}</td><td>${esc(s.roll)}</td><td class="sf-nm">${esc(s.name)}</td>${row(s, i + k).map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`;
  return out;
}
const lead = (r) => `<th rowspan="${r}">अ. क्र.</th><th rowspan="${r}">हजेरी क्र.</th><th rowspan="${r}" class="sf-nm">विद्यार्थ्याचे नाव</th>`;
export function renderPaper(id, list, cls, rules = RULES, config = configForClass(cls?.class)) {
  const p = config.byId[id] || byId[id], w = !!p.written, conv = w && p.sem[0].reduce((a, x) => a + x[1], 0) !== p.internal, pair = config.subjects.find((s) => s[1][1] === id);
  const cols = (s) => [...p.sem[s], ...(w ? [['एकूण अं.मू.मा.', p.sem[s].reduce((a, x) => a + x[1], 0)], ...(conv ? [['रूपांतरित', p.internal]] : []), ['लेखी गुण', p.written], ['अंतर्गत मूल्यमापन', p.internal]] : []), [`एकूण गुण (${s ? 'ब' : 'अ'})`, p.total]];
  const yr = w ? [['एकूण अ+ब', p.total * 2], ...(pair ? [[`${pair[0]} १+२ एकूण`, 200]] : []), ...[['सरासरी', pair ? 100 : p.total]], ['शेरा', '']] : [['एकूण अ+ब', p.total * 2], ...(p.divide === 2 ? [['अ+ब ÷ २', 100]] : []), ['श्रेणी', '']];
  const A = cols(0), B = cols(1), all = [...A, ...B, ...yr];
  const head = `<tr>${lead(2)}${th('प्रथम सत्र - अ', `colspan="${A.length}"`)}${th('द्वितीय सत्र - ब', `colspan="${B.length}"`)}${th('वार्षिक निकाल', `colspan="${yr.length}"`)}</tr><tr>${all.map((x) => vt(x[0])).join('')}</tr><tr><th colspan="3">गुण</th>${all.map((x) => th(x[1])).join('')}</tr>`;
  return pages(list, 'मूल्यमापन गुणनोंदवही | विषय : ' + p.name, head, (st) => {
    const r = calcStudent(st, 'year', rules, config), c = [0, 1].map((s) => calcSem(p, s, st.marks?.[id]?.[s], rules)), sm = (x) => [...x.parts.map(mk), ...(w ? [n2(x.raw), ...(conv ? [n2(x.conv)] : []), mk(x.written), n2(x.internal)] : []), n2(x.total)], t = sum(c.map((x) => x.total));
    if (!w) { const g = r.graded[id]; return [...sm(c[0]), ...sm(c[1]), n2(t), ...(p.divide === 2 ? [n2(g.value)] : []), g.grade]; }
    const sub = pair && r.subjects.find((x) => x.name === pair[0]), avg = pair ? sub.value : t === null ? null : round(t / 2, rules.averageRound), low = avg !== null && avg * 100 / (pair ? 100 : p.total) < rules.passPercent;
    return [...sm(c[0]), ...sm(c[1]), n2(t), ...(pair ? [n2(sum(pair[1].map((i) => r.paper[i].sum)))] : []), n2(avg), avg === null ? '' : r.paper[id].ab ? 'गै' : low ? 'कमी' : ''];
  }, cls);
}
// ---- इ. ९ वी मूल्यमापन संकलित आढावा (छापील वही पृष्ठ ३५, sample 2026-12-31) ----
// मराठी/हिंदी/इंग्रजी १००; गणित (बीजगणित ५० + भूमिती ५० = १००); विज्ञान (१:५० + २:५० = १००);
// समाजशास्त्र (इतिहास व राज्यशास्त्र ५० + भूगोल ५० = १००); एकूण ६००, शेकडा गुण, गुणानुक्रमांक,
// आरोग्य व शारीरिक शिक्षण, जलसुरक्षा, संरक्षणशास्त्र श्रेणी व शेरा — सर्व गुणनोंदवहीतून आपोआप.
export function renderClass9Consolidated(list, cls, which = 'year', rules = RULES, config = CLASS_CONFIGS[9]) {
  const rows = calcClass(list, which, rules, config), t = which === 'year' ? 'वार्षिक' : which ? 'द्वितीय सत्र' : 'प्रथम सत्र';
  const group = (name) => th(name, 'colspan="3"'), sub = ['१ बीजगणित', '२ भूमिती', 'एकूण', '१ विज्ञान व तंत्रज्ञान', '२ विज्ञान व तंत्रज्ञान', 'एकूण', '१ इतिहास व राज्यशास्त्र', '२ भूगोल', 'एकूण'];
  const tail = ['एकूण गुण', 'शेकडा गुण', 'गुणानुक्रमांक', 'आरोग्य व शारीरिक शिक्षण', 'जलसुरक्षा', 'संरक्षणशास्त्र', 'शेरा'];
  const head = `<tr>${lead(2)}${['मराठी', 'हिंदी', 'इंग्रजी'].map(x => th(x, 'rowspan="2"')).join('')}${group('गणित')}${group('विज्ञान')}${group('समाजशास्त्र')}${tail.map(x => th(x, 'rowspan="2"')).join('')}</tr><tr>${sub.map(x => vt(x)).join('')}</tr><tr><th colspan="3">गुण</th>${[100, 100, 100, 50, 50, 100, 50, 50, 100, 50, 50, 100, 600, '100.00', '', '', '', '', ''].map(x => th(x)).join('')}</tr>`;
  return pages(list, `मूल्यमापन संकलित आढावा | इ. ९ वी | ${t}`, head, (_, i) => { const r = rows[i], byName = Object.fromEntries(r.subjects.map(s => [s.name, s]));
    const pair = (name, ids) => [...ids.map(id => r.paper[id].ab ? 'गै' : n2(r.paper[id].value)), n2(byName[name]?.value)];
    return [byName['मराठी']?.ab ? 'गै' : n2(byName['मराठी']?.value), byName['हिंदी']?.ab ? 'गै' : n2(byName['हिंदी']?.value), byName['इंग्रजी']?.ab ? 'गै' : n2(byName['इंग्रजी']?.value),
      ...pair('गणित', ['alg', 'geo']), ...pair('विज्ञान', ['sc1', 'sc2']), ...pair('समाजशास्त्र', ['his', 'bhu']),
      n2(r.total), r.percent === null ? '' : r.percent.toFixed(2), n2(r.rank), r.graded.pe.grade, r.graded.jal.grade, r.graded.def.grade, r.result]; }, cls);
}
export function renderSummary(list, cls, which = 'year', rules = RULES, config = configForClass(cls?.class)) {
  if (config.level === 9) return renderClass9Consolidated(list, cls, which, rules, config);
  const rows = calcClass(list, which, rules, config), t = which === 'year' ? 'वार्षिक' : which ? 'द्वितीय सत्र' : 'प्रथम सत्र';
  const tail = ['एकूण गुण', 'शेकडा गुण', 'गुणानुक्रमांक', ...config.graded.map(g=>g.name), 'शेरा'];
  const headCols = config.subjects.flatMap(([name, ids]) => ids.length > 1 ? [...ids.map(id=>config.byId[id].name), name+' एकूण'] : [name]);
  const head = `<tr>${lead(1)}${[...headCols, ...tail].map(x=>vt(x)).join('')}</tr><tr><th colspan="3">गुण</th>${[...config.subjects.flatMap(([,ids])=>ids.length>1?[...ids.map(()=>50),100]:[config.subjectMax||100]), config.totalMax, '100.00', '', ...config.graded.map(()=>''), ''].map(x=>th(x)).join('')}</tr>`;
  return pages(list, `मूल्यमापन संकलित आढावा | ${config.label} | ${t}`, head, (_, i) => { const r = rows[i]; const byName=Object.fromEntries(r.subjects.map(s=>[s.name,s])); return [...config.subjects.flatMap(([name,ids])=>{ const s=byName[name]; return ids.length>1?[...ids.map(id=>r.paper[id].ab?'गै':n2(r.paper[id].value)), n2(s?.value)]:[s?.ab?'गै':n2(s?.value)]; }), n2(r.total), r.percent===null?'':r.percent.toFixed(2), n2(r.rank), ...config.graded.map(g=>r.graded[g.id].grade), r.result]; }, cls);
}
export function renderTest(list, no, cls, rules = RULES, config = configForClass(cls?.class)) {
  const rows = calcTest(list, no, rules, config), h = [...config.testHeads.map((x) => [x, config.testMax]), ['एकूण गुण', config.testHeads.length*config.testMax], ['शेकडा गुण', '100.00'], ['गुणानुक्रम', ''], ...config.graded.map(g=>[g.name,'']), ['शेरा', '']];
  return pages(list, `अंतर्गत मूल्यमापन गुणनोंदवही | चाचणी - ${no ? '२' : '१'} परीक्षा निकालपत्रक`, `<tr>${lead(1)}${h.map((x) => vt(x[0])).join('')}</tr><tr><th colspan="3">गुण</th>${h.map((x) => th(x[1])).join('')}</tr>`, (_, i) => { const r = rows[i]; return [...r.marks.map(mk), n2(r.total), r.percent === null ? '' : r.percent.toFixed(2), n2(r.rank), ...config.graded.map(()=>''), r.result]; }, cls);
}
export function renderCover(list, cls, school = {}, rules = RULES, config = configForClass(cls?.class)) {
  const s = [0, 1].map((k) => classSummary(calcClass(list, k, rules, config))), y = classSummary(calcClass(list, 'year', rules, config)), rows = [['वर्गातील एकूण विद्यार्थी', 'all'], ['परीक्षेस अनुपस्थित विद्यार्थी', 'absent'], ['परीक्षेस बसलेले विद्यार्थी', 'sat'], ['परीक्षेत उत्तीर्ण विद्यार्थी', 'passed'], ['परीक्षेत अनुत्तीर्ण विद्यार्थी', 'failed'], ['गुण भरणे बाकी', 'incomplete']], blank = (x) => x.all === x.incomplete;
  return `<section class="sf-reg sf-cover"><h1>मूल्यमापन गुणनोंदवही</h1><h2>इयत्ता : ${esc(cls.class)} | शैक्षणिक वर्ष : ${esc(cls.year)}</h2>${[['व्यवस्थापनाचे नाव', school.trust], ['शाळेचे नाव', school.name], ['पत्ता', school.address], ['यू-डायस नं.', school.udise], ['माध्यम', school.medium], ['वर्गशिक्षकाचे नाव', cls.teacher], ['संपर्क नं.', cls.phone]].map(([k, v]) => `<div class="sf-l"><span class="sf-f"><span>${k} :</span><b>${esc(v)}</b></span></div>`).join('')}<table><thead><tr><th></th><th>प्रथम सत्र</th><th>द्वितीय सत्र</th></tr></thead><tbody>${rows.map(([l, k]) => `<tr><td class="sf-nm">${l}</td>${s.map((x) => `<td>${k !== 'all' && k !== 'incomplete' && blank(x) ? '' : x[k]}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="sf-pct">वर्गाचा शेकडा निकाल : <b>${y.percent === null ? '' : y.percent.toFixed(2)} %</b></p></section>`;
}
export function renderCceStudent(st, cls, sem = 0, rules = RULES, config = CLASS_CONFIGS[8]) {
  const rows = [...config.papers, ...config.graded].map(p => { const c = calcSem(p, sem, st.marks?.[p.id]?.[sem], rules);
    const formative = p.written ? c.parts.slice(0,8) : c.parts, oral = p.written ? c.parts[8] : null;
    return `<tr><td class="sf-nm">${esc(p.name)}</td>${formative.map(x=>`<td>${esc(mk(x))}</td>`).join('')}${p.written?'':'<td colspan="2"></td>'}<td>${p.written?n2(formative.reduce((a,x)=>a+(x.v||0),0)):n2(c.raw)}</td><td>${oral?esc(mk(oral)):''}</td><td></td><td>${p.written?esc(mk(c.written)):''}</td><td>${p.written?n2((oral?.v||0)+(c.written.v||0)):''}</td><td>${n2(c.total)}</td><td>${c.total===null?'':cceGrade(c.total)}</td></tr>`; }).join('');
  const notes = st.notes?.[sem] || {};
  const noteRows = [...config.papers, ...config.graded].map((p,i)=>`<div><b>${i+1}) ${esc(p.name)} :</b> ${esc(notes[p.id]||'')}</div>`).join('');
  return `<section class="sf-reg"><h1>सातत्यपूर्ण सर्वंकष मूल्यमापन</h1><p>इयत्ता : ${esc(cls.class)} | विद्यार्थ्याचे नाव : ${esc(st.name)} | हजेरी क्र. : ${esc(st.roll)}</p><h2>${sem?'द्वितीय सत्र':'प्रथम सत्र'}</h2><table><thead><tr><th>विषय</th>${CCE_TOOLS.slice(0,8).map(t=>vt(t[0])).join('')}<th>आकारिक एकूण (40)</th><th>तोंडी (10)</th><th>प्रात्यक्षिक</th><th>लेखी (50)</th><th>संकलित एकूण (60)</th><th>(अ+ब) एकूण गुण (100)</th><th>श्रेणी</th></tr></thead><tbody>${rows}</tbody></table><p>श्रेणी : 91-100% A-1, 81-90% A-2, 71-80% B-1, 61-70% B-2, 51-60% C-1, 41-50% C-2, 33-40% D, 21-32% E-1, 20% खाली E-2</p><h3>वर्णनात्मक नोंदी</h3>${noteRows}<p>विशेष प्रगती : ${esc(notes.special||'')} | आवड व छंद : ${esc(notes.hobby||'')}</p><p>व्यक्तिमत्त्व गुणविशेष : ${esc(notes.traits||'')} | सुधारणा आवश्यक : ${esc(notes.improve||'')}</p><p>वर्गशिक्षक स्वाक्षरी __________ मुख्याध्यापक __________ केंद्रप्रमुख __________</p></section>`;
}

// ---- इ. ८ वी निकालपत्रक (छापील मेमो नमुना 2026-12-31, फोटो 721B9BB0) ----
// प्रथम सत्र: विषय | श्रेणी | वर्णनात्मक नोंदी. द्वितीय सत्र: विषय | किमान आवश्यक गुण (21) |
// एकूण गुण 60 पैकी (संकलित तोंडी 10 + लेखी 50) | शेरा (उत्तीर्ण / अनुत्तीर्ण);
// कला/कार्यानुभव/आरोग्य व शा. शिक्षण श्रेणीने. खाली निकाल दिनांक, शेकडा गुण, गुणानुक्रमांक,
// निकाल व शाळा सुरू होण्याची दिनांक (compulsory) आणि सह्या — सर्व मेमोंवर हीच पद्धत.
export const CLASS8_CARD_SUBJECTS = [['mar','१. मराठी'],['hin','२. हिंदी'],['eng','३. इंग्रजी'],['maths','४. गणित'],['sci','५. विज्ञान'],['soc','६. इ. भू. ना.'],['art','७. कला'],['work','८. कार्यानुभव'],['pe8','९. आरोग्य व शा. शिक्षण']];
const CLASS8_MAIN = CLASS8_CARD_SUBJECTS.slice(0, 6), CLASS8_GRADED = CLASS8_CARD_SUBJECTS.slice(6);
// प्रगतीपत्रकावरील सर्वसाधारण वर्णनात्मक नोंदी (notes[सत्र] मध्ये विषयांच्या नोंदींसोबत जतन).
export const GENERAL_NOTES = [['special', 'विशेष प्रगती'], ['hobby', 'आवड / छंद'], ['improve', 'सुधारणा आवश्यक']];
// छापील प्रगतीपत्रकाप्रमाणे (जानेवारी २०२७, शाळेने दिलेला नमुना) पालकांसाठी सूचना.
export const PARENT_RULES = ['मूल्यमापन आकारिक आणि संकलित अशा दोन्ही पद्धतींनी होते.', 'आकारिक मूल्यमापनाचे गुण आठ साधनांद्वारे दिले जातात.', 'संकलित मूल्यमापनाचे गुण लेखी, तोंडी व प्रात्यक्षिकाच्या आधारे दिले जातात.', 'गुणांऐवजी श्रेणींचा वापर केला जातो.', 'प्रथम व द्वितीय सत्राचे गुणदान स्वतंत्र असते.', 'रोजच्या निरीक्षणातून गुण दिले जातात, म्हणून पाल्याची १००% उपस्थिती आवश्यक आहे. पाल्याला वेळेवर शाळेत पाठवावे.', 'शनिवारी विद्यार्थ्यांना शाळेत पाठवणे अनिवार्य आहे.', 'पालकांच्या भेटीची वेळ शनिवारी शाळा सुटल्यानंतर राहील.', 'घरचा अभ्यास रोज दिला जातो. पाल्याचे वर्गकार्य व स्वाध्याय नियमित पाहून त्यावर स्वाक्षरी करावी.', 'जेवताना सर्व पदार्थ खाण्याची सवय लावावी.', 'अनुपस्थितीबाबत लेखी अर्ज देणे अनिवार्य आहे.', 'वैयक्तिक स्वच्छता, नियमितपणा आणि स्वच्छ गणवेश आवश्यक आहे.'];
export const CLASS8_MIN_MARKS = 21, CLASS8_SECOND_MAX = 60;
// द्वितीय सत्र संकलित गुण: तोंडी (भाग ९, 10 पैकी) + लेखी (50 पैकी) = 60 पैकी. अपूर्ण असल्यास null.
export function class8SecondMarks(st, id, config = CLASS_CONFIGS[8]) {
  const c = calcSem(config.byId[id], 1, st.marks?.[id]?.[1]);
  const oral = c.parts[8];
  if (!oral || oral.v === null || c.written.v === null) return null;
  return oral.v + c.written.v;
}
export function class8SecondSummary(st, config = CLASS_CONFIGS[8]) {
  const marks = CLASS8_MAIN.map(([id]) => class8SecondMarks(st, id, config));
  const total = marks.some(m => m === null) ? null : marks.reduce((a, b) => a + b, 0);
  const percent = total === null ? null : Math.round(total / (CLASS8_MAIN.length * CLASS8_SECOND_MAX) * 10000) / 100;
  const result = total === null ? 'अपूर्ण' : marks.every(m => m >= CLASS8_MIN_MARKS) ? 'उत्तीर्ण' : 'अनुत्तीर्ण';
  return { marks, total, percent, result };
}

// महिनानिहाय उपस्थिती (निकालपत्रक नमुना): जून–एप्रिल, कामाचे दिवस = वर्गाची उपस्थिती नोंदवलेले दिवस, हजर = उपस्थित/उशीर.
export const ATTENDANCE_MONTHS = [['06','जून'],['07','जुलै'],['08','ऑगस्ट'],['09','सप्टें'],['10','ऑक्टो'],['11','नोव्हे'],['12','डिसें'],['01','जाने'],['02','फेब्रु'],['03','मार्च'],['04','एप्रिल']];
export function attendanceMonths(records = [], studentId, classStudentIds = [], year) {
  const ids = new Set(classStudentIds.map(String));
  return ATTENDANCE_MONTHS.map(([mm, name]) => {
    const inMonth = records.filter(r => (!year || r.academicYear === year) && String(r.date || '').slice(5, 7) === mm);
    const working = new Set(inMonth.filter(r => !ids.size || ids.has(String(r.studentId))).map(r => r.date)).size;
    const present = inMonth.filter(r => String(r.studentId) === String(studentId) && ['Present','Late','Half Day','Official Duty','Sports Duty','Trip Duty'].includes(r.status)).length;
    return { month: name, working: working || '', present: working ? present : '' };
  });
}
const GRADE_TABLE = `<h2>श्रेणी तक्ता</h2><table><thead><tr><th class="sf-nm">गुणांचे वर्गांतर</th><th>९१% ते १००%</th><th>८१ ते ९०%</th><th>७१ ते ८०%</th><th>६१ ते ७०%</th><th>५१ ते ६०%</th><th>४१ ते ५०%</th><th>३३ ते ४०%</th><th>२१ ते ३२%</th><th>२०% व त्यापेक्षा कमी</th></tr></thead><tbody><tr><td class="sf-nm"><b>श्रेणी</b></td><td>अ-१<br>A-1</td><td>अ-२<br>A-2</td><td>ब-१<br>B-1</td><td>ब-२<br>B-2</td><td>क-१<br>C-1</td><td>क-२<br>C-2</td><td>ड<br>D</td><td>इ-१<br>E-1</td><td>इ-२<br>E-2</td></tr></tbody></table>`;
const fmtDate = (d) => { const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[3]}/${m[2]}/${m[1]}` : (d || '…………'); };
// प्रगतीपत्रकाचे मुखपृष्ठ: उपस्थिती, श्रेणी तक्ता, पालकांसाठी सूचना | विद्यार्थ्याची माहिती व आरोग्य.
const maskedAadhaar = value => { const d = String(value || '').replace(/\D/g, ''); return d.length === 12 ? `XXXX XXXX ${d.slice(-4)}` : ''; };
// फोटो व QR. लहान QR साठी इंग्रजी नावे वापरली आहेत. QR स्कॅन केल्यावर www.perfectedu.co.in/verify वर छापील निकाल दिसतो; त्यात आधार, मोबाईल किंवा जन्मदिनांक नसतो.
export function class8VerifyUrl(st, cls, school = {}, config = CLASS_CONFIGS[8]) {
  const r = class8SecondSummary(st, config), result = r.result === 'अनुत्तीर्ण' ? 'पुनर्परीक्षा' : r.result;
  return buildVerifyUrl({ school: school.nameEn || school.name, doc: 'प्रगतीपत्रक', name: st.student?.student_name_en || st.name, className: cls.class, grPen: st.grNo || st.student?.grNo, roll: st.roll, date: cls.resultDate,
    extra: [cls.year, r.total !== null && r.total !== undefined && r.total !== '' ? `${r.total}/360 (${Number(r.percent).toFixed(2)}%)` : '', result].filter(Boolean).join(' · ') });
}
const dataImage = src => /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(src || '');
const class8Photo = (st, w, h) => { const src = st.student?.photo || st.student?.photoUrl || '', box = `width:${w}mm;height:${h}mm;border:1px solid #333;flex:none`; return dataImage(src) ? `<img src="${src}" alt="विद्यार्थ्याचा फोटो" style="${box};object-fit:cover;object-position:center 40%">` : `<span style="${box};display:flex;align-items:center;justify-content:center;color:#888">फोटो</span>`; };
const class8Qr = (st, cls, school, size) => { const src = cls.qrImage?.(class8VerifyUrl(st, cls, school)); return dataImage(src) ? `<img src="${src}" alt="QR" style="width:${size}mm;height:${size}mm;flex:none;background:#fff">` : ''; };
function class8Cover(st, cls, school) {
  const s = st.student || {}, line = (label, value, width = '100%') => `<span style="display:inline-flex;gap:2mm;width:${width};padding:1.7mm 0"><span>${label} :</span><b style="flex:1;border-bottom:1px dotted #555">${esc(value || '')}</b></span>`;
  const attendance = (() => { const months = st.attendanceMonths?.length ? st.attendanceMonths : ATTENDANCE_MONTHS.map(([,name]) => ({ month: name, working: '', present: '' }));
    const tot = k => months.some(m => m[k] !== '' && m[k] !== undefined) ? months.reduce((a,m) => a + (Number(m[k]) || 0), 0) : '';
    return `<h2>* उपस्थिती *</h2><table><thead><tr><th class="sf-nm">महिना</th>${months.map(m => `<th>${esc(m.month)}</th>`).join('')}<th>एकूण</th></tr></thead><tbody><tr><td class="sf-nm">कामाचे दिवस</td>${months.map(m => `<td>${m.working ?? ''}</td>`).join('')}<td><b>${tot('working')}</b></td></tr><tr><td class="sf-nm">हजर दिवस</td>${months.map(m => `<td>${m.present ?? ''}</td>`).join('')}<td><b>${tot('present')}</b></td></tr></tbody></table>`; })();
  const phone = [s.fatherMobile, s.fatherWhatsapp, s.motherMobile, s.mobile, s.guardianMobile].find(Boolean);
  return `<section class="sf-reg sf-card8"><div style="display:flex;gap:10mm"><div style="flex:1.15">${attendance}
  <div style="display:flex;justify-content:space-between;margin:13mm 0 4mm;font-size:10pt"><span>वर्गशिक्षक स्वाक्षरी</span><span>पालक स्वाक्षरी</span><span>मुख्याध्यापक स्वाक्षरी</span></div>
  ${GRADE_TABLE}<h2 style="margin-top:3mm">पालकांसाठी सूचना</h2><p style="text-align:center;margin:0 0 1mm;font-size:10.5pt">सातत्यपूर्ण सर्वंकष मूल्यमापन पद्धती</p><ol style="margin:0;padding-left:7mm;font-size:10.5pt;line-height:1.42">${PARENT_RULES.map(rule => `<li style="list-style:devanagari">${rule}</li>`).join('')}</ol></div>
  <div style="flex:1;border:1px solid #333;border-radius:3mm;padding:4mm 5mm"><div style="display:flex;align-items:center;gap:3mm">${dataImage(school.logo) ? `<img src="${school.logo}" alt="शाळेचा लोगो" style="width:18mm;height:18mm;object-fit:contain;flex:none">` : ''}<div style="flex:1"><h1 style="font-size:14pt;margin:0;text-align:center">${esc(school.name || '')}</h1>${school.address ? `<p style="text-align:center;margin:1mm 0">${esc(school.address)}</p>` : ''}${school.udise ? `<p style="text-align:center;margin:0">यू-डायस नं. : ${esc(school.udise)}</p>` : ''}</div></div>
  <div style="display:flex;align-items:center;justify-content:space-between;margin:3mm 0 1mm">${class8Photo(st, 25, 30)}<div style="text-align:center"><h2 style="font-size:20pt;margin:0 0 1mm">प्रगतीपत्रक</h2><p style="font-size:12pt;margin:0">सन : <b>${esc(cls.year)}</b></p></div>${class8Qr(st, cls, school, 34) || '<span style="width:25mm"></span>'}</div><div style="font-size:11.5pt">
  ${line('आधार कार्ड क्र.', maskedAadhaar(s.aadhaar), '62%')}${line('रजि. नं.', st.grNo || s.grNo, '38%')}${line('सरल आय.डी. क्र.', s.saralId)}${line('विद्यार्थ्याचे नाव', st.name)}${line('वडिलांचे नाव', s.father_name_mr || s.fatherName, '50%')}${line('आईचे नाव', s.mother_name_mr || s.motherName, '50%')}${line('जन्म दिनांक', s.dob ? fmtDate(s.dob) : '', '50%')}${line('वर्ग / ह. क्र.', [cls.class, st.roll].filter(Boolean).join(' / '), '50%')}${line('मातृभाषा', s.motherTongue, '50%')}${line('माध्यम', s.mediumOfInstruction || school.medium, '50%')}${line('पत्ता', s.address_mr || s.address)}${line('संपर्क नं.', phone)}
  <h2 style="font-size:12pt;margin:2mm 0 0;text-align:center">आरोग्यविषयक माहिती</h2>${line('उंची', s.heightCm && `${s.heightCm} सेमी`, '33%')}${line('वजन', s.weightKg && `${s.weightKg} कि.ग्रॅ.`, '33%')}${line('रक्तगट', s.bloodGroup, '34%')}</div></div></div></section>`;
}
export function renderClass8ResultCard(st, cls, school = {}, rules = RULES, config = CLASS_CONFIGS[8]) {
  const note = (sem, key) => tidyNote(st.notes?.[sem]?.[key], st.student?.gender);
  const small = v => String(v || '').length > 90 ? ' style="font-size:6.6pt;line-height:1.15"' : '';
  const sigImg = (sig, alt) => /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(sig || '') ? `<img src="${sig}" alt="${alt}" style="display:block;height:42px;max-width:130px;object-fit:contain;margin:0 auto">` : '<span style="display:block;height:42px"></span>';
  const sign = `<div style="display:flex;justify-content:space-between;gap:12px;margin-top:10px;text-align:center"><span>${sigImg(school.classTeacherSignature, 'वर्गशिक्षक सही')}वर्गशिक्षकाची सही<br>${esc(school.classTeacherName || '')}</span><span><span style="display:block;height:42px"></span>पालकाची सही</span><span>${sigImg(school.headmasterSignature, 'मुख्याध्यापक सही')}मुख्याध्यापक/मुख्याध्यापिकेची सही<br>${esc(school.headmasterName || '')}</span></div><p>${esc(school.name || 'स्व. गुरूबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय, नायगाव (भिकापूर)')}</p>`;
  const firstRows = CLASS8_CARD_SUBJECTS.map(([id, name]) => { const c = calcSem(config.byId[id], 0, st.marks?.[id]?.[0], rules);
    return `<tr><td class="sf-nm">${esc(name)}</td><td style="white-space:nowrap">${c.total === null ? '' : cceGrade(c.total)}</td><td class="sf-nm"${small(note(0, id))}>${esc(note(0, id))}</td></tr>`; }).join('');
  const firstPct = calcStudent(st, 0, rules, config).percent;
  const sum2 = class8SecondSummary(st, config);
  const general = (sem, always) => { const rows = GENERAL_NOTES.map(([key, label]) => [label, note(sem, key)]); return !always && !rows.some(([, v]) => v) ? '' : `<table style="margin-top:2mm"><tbody>${rows.map(([label, v]) => `<tr style="height:8mm"><th class="sf-nm" style="width:36mm;min-width:36mm">${label}</th><td class="sf-nm"${small(v)}>${esc(v)}</td></tr>`).join('')}</tbody></table>`; };
  const finalResult = sum2.result === 'अनुत्तीर्ण' ? 'पुनर्परीक्षा' : sum2.result;
  const secondRows = CLASS8_MAIN.map(([id, name], i) => { const m = sum2.marks[i]; if (id === 'soc') name = '५. इ. भू. ना.';
      return `<tr><td class="sf-nm">${esc(name)}</td><td>${CLASS8_MIN_MARKS}</td><td>${m === null ? '' : m}</td><td>${m === null ? '' : m >= CLASS8_MIN_MARKS ? 'उत्तीर्ण' : 'अनुत्तीर्ण'}</td></tr>`; }).join('')
    + `<tr><td class="sf-nm">६. सामाजिक शास्त्रे</td><td>—</td><td>—</td><td>—</td></tr>`
    + CLASS8_GRADED.map(([id, name]) => { const c = calcSem(config.byId[id], 1, st.marks?.[id]?.[1], rules);
      return `<tr><td class="sf-nm">${esc(name)}</td><td colspan="2">श्रेणी : ${c.total === null ? '' : cceGrade(c.total)}</td><td></td></tr>`; }).join('');
  return `${class8Cover(st, cls, school)}<section class="sf-reg" style="position:relative"><div style="position:absolute;right:8mm;top:5mm;display:flex;gap:3mm;align-items:center">${class8Qr(st, cls, school, 29)}${class8Photo(st, 22, 27)}</div><h1 style="padding-right:60mm">${esc(school.name || 'स्व. गुरूबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय, नायगाव')}</h1><h2>इयत्ता ८ वी निकालपत्रक</h2>
  <p>विद्यार्थ्याचे नाव : <b>${esc(st.name)}</b> &nbsp;|&nbsp; ह. क्र. : ${esc(st.roll)} &nbsp;|&nbsp; वर्ग : ${esc(cls.class)} &nbsp;|&nbsp; शैक्षणिक वर्ष : ${esc(cls.year)}</p>
  <div style="display:flex;gap:18px;flex-wrap:wrap">
  <div style="flex:1;min-width:300px"><h2>* प्रथम सत्र *</h2><table><thead><tr><th class="sf-nm">विषय</th><th>श्रेणी</th><th class="sf-nm">वर्णनात्मक नोंदी</th></tr></thead><tbody>${firstRows}<tr><td class="sf-nm"><b>अंतिम श्रेणी</b></td><td style="white-space:nowrap"><b>${firstPct === null ? '' : cceGrade(firstPct)}</b></td><td></td></tr></tbody></table>${general(0, true)}${sign}</div>
  <div style="flex:1;min-width:300px"><h2>* द्वितीय सत्र *</h2><table><thead><tr><th class="sf-nm">विषय</th><th>किमान आवश्यक गुण</th><th>एकूण गुण (60 पैकी)</th><th>शेरा (उत्तीर्ण / अनुत्तीर्ण)</th></tr></thead><tbody>${secondRows}</tbody></table>${general(1, false)}
  <p>निकाल दिनांक : <b>${esc(fmtDate(cls.resultDate))}</b> &nbsp;|&nbsp; एकूण गुण : <b>${sum2.total === null ? '' : `${sum2.total} / ${CLASS8_MAIN.length * CLASS8_SECOND_MAX}`}</b> &nbsp;|&nbsp; शेकडा गुण : <b>${sum2.percent === null ? '' : sum2.percent.toFixed(2) + '%'}</b> &nbsp;|&nbsp; गुणानुक्रमांक : <b>${cls.rank ?? ''}</b> &nbsp;|&nbsp; निकाल : <b>${finalResult}</b></p>
  <p>उन्हाळ्याच्या सुट्टीनंतर शाळा दि. <b>${esc(fmtDate(cls.reopenDate))}</b> रोजी सुरू होईल.</p>${sign}</div>
  </div>
  </section>`;
}
export const renderClass8ResultCards = (list, cls, school = {}, rules = RULES) => {
  const sums = list.map(st => class8SecondSummary(st));
  const sorted = sums.filter(x => x.result === 'उत्तीर्ण').map(x => x.total).sort((a, b) => b - a);
  return list.map((st, i) => renderClass8ResultCard(st, { ...cls, rank: sums[i].result === 'उत्तीर्ण' ? sorted.indexOf(sums[i].total) + 1 : '' }, school, rules)).join('');
};

// ---- संपूर्ण विद्यार्थी विषय निहाय संकलन व श्रेणी नोंद (sample वही 2026-12-31) ----
// First Term page: each subject Marks+Grade. Second Term page: same + All Subjects 1st/2nd term Marks+Grade + Remarks.
// Auto-filled from the same CCE marks entered in the register; nothing typed twice.
export function renderConsolidated(list, cls, rules = RULES, config = configForClass(cls?.class)) {
  if (config.level === 11) return renderAnnualConsolidated(list, cls, rules, config);
  const cols = [...config.subjects.map(([name]) => name), ...config.graded.map(g => g.name)];
  const semRows = [0, 1].map(sem => calcClass(list, sem, rules, config));
  const cell = (v, max) => [v === null || v === undefined ? '' : String(v), v === null || v === undefined ? '' : (config.level === 8 ? cceGrade(v * 100 / max) : grade(v * 100 / max, rules))];
  const subjectCells = (r) => { const byName=Object.fromEntries(r.subjects.map(s=>[s.name,s])); return [...config.subjects.flatMap(([name]) => { const s=byName[name]; return cell(!s||s.ab ? null : s.value, config.subjectMax||100); }), ...config.graded.flatMap(g => cell(r.graded[g.id].value, r.graded[g.id].max))]; };
  const head = (extra) => `<tr>${lead(2)}${[...cols, ...extra].map(x => th(x, 'colspan="2"')).join('')}${extra.length ? th('Remarks अभिप्राय', 'rowspan="2"') : ''}</tr><tr>${[...cols, ...extra].flatMap(() => [th('Marks गुण'), th('Grade श्रेणी')]).join('')}</tr><tr><th colspan="3">Marks / गुण पैकी →</th>${[...cols.map(() => config.subjectMax||100), ...extra.map(() => config.totalMax)].flatMap(m => [th(m), th('')]).join('')}${extra.length ? th('') : ''}</tr>`;
  const first = pages(list, 'संपूर्ण विद्यार्थी विषय निहाय संकलन व श्रेणी नोंद | First Term प्रथम सत्र', head([]), (_, i) => subjectCells(semRows[0][i]), cls);
  const second = pages(list, 'Progress Term Subject Record Grade Register | Second Term द्वितीय सत्र', head(['All Subjects 1st term पूर्ण विषय प्रथमसत्र', 'All Subjects 2nd term पूर्ण विषय द्वितीयसत्र']),
    (_, i) => [...subjectCells(semRows[1][i]), ...cell(semRows[0][i].total, config.totalMax), ...cell(semRows[1][i].total, config.totalMax), semRows[1][i].result], cls);
  return first + second;
}

// वार्षिक मूल्यमापन संकलित आढावा (११वी कला sample): विषय गुण, एकूण, शेकडा, अंतिम श्रेणी, शा.शिक्षण/पर्यावरण श्रेणी, वार्षिक उपस्थिती, निकाल.
export function renderAnnualConsolidated(list, cls, rules = RULES, config = configForClass(cls?.class)) {
  const rows = calcClass(list, 'year', rules, config);
  const cols = [...config.subjects.map(([n])=>n), 'एकूण गुण', 'शेकडा गुण', 'अंतिम श्रेणी', 'शारीरिक शिक्षण श्रेणी', 'पर्यावरण श्रेणी', 'वार्षिक उपस्थिती %', 'निकाल'];
  const head = `<tr>${lead(1)}${cols.map(x=>vt(x)).join('')}</tr><tr><th colspan="3">गुण</th>${[...config.subjects.map(()=>config.subjectMax||100), config.totalMax, '100.00', '', '', '', 100, ''].map(x=>th(x)).join('')}</tr>`;
  return pages(list, `वार्षिक मूल्यमापन संकलित आढावा | ${config.label}`, head, (_, i) => { const r=rows[i], byName=Object.fromEntries(r.subjects.map(s=>[s.name,s]));
    return [...config.subjects.map(([name])=>{ const s=byName[name]; return s?.ab?'गै':n2(s?.value); }), n2(r.total), r.percent===null?'':r.percent.toFixed(2), r.percent===null?'':grade(r.percent, rules), r.graded.pe11?.grade||'', r.graded.evs11?.grade||'', n2(r.graded.att11?.value), r.result]; }, cls);
}
export const renderRegister = (list, cls, school = {}, rules = RULES, config = configForClass(cls?.class)) => config.level===8 ? renderCover(list, cls, school, rules, config) + list.flatMap(st=>[renderCceStudent(st,cls,0,rules,config),renderCceStudent(st,cls,1,rules,config)]).join('') + renderClass8ResultCards(list, cls, school, rules) + renderConsolidated(list, cls, rules, config) + renderSummary(list, cls, 'year', rules, config) : renderCover(list, cls, school, rules, config) + [...config.papers, ...config.graded].map((p) => renderPaper(p.id, list, cls, rules, config)).join('') + (config.level===11 ? renderAnnualConsolidated(list, cls, rules, config) : renderTest(list, 0, cls, rules, config) + renderTest(list, 1, cls, rules, config)) + renderSummary(list, cls, 'year', rules, config);
