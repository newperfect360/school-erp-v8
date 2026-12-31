import test from 'node:test'; import assert from 'node:assert/strict';
import { configForClass, calcStudent, renderAnnualConsolidated, renderConsolidated, renderRegister, renderSummary } from '../school-erp-pro/src/services/evaluationRegister.js';
import { entryColumns } from '../school-erp-pro/src/services/evaluationStore.js';
const full = (config) => { const marks = {}; for (const p of [...config.papers, ...config.graded]) marks[p.id] = [0,1].map(s => ({ p: p.sem[s].map(([,m])=>String(m)), ...(p.written?{w:String(p.written)}:{}) })); return { name:'चाचणी', roll:'1', marks, tests:[{p:config.testHeads.map(()=>'20')},{p:config.testHeads.map(()=>'20')}] }; };
test('class configs 8 placeholder, 9/10 board, 11/12 arts', () => {
  assert.equal(configForClass('8').totalMax, 600); assert.equal(configForClass('8').papers.length, 6);
  assert.equal(configForClass('९').totalMax, 600); assert.equal(configForClass('10').totalMax, 600);
  assert.deepEqual(configForClass('11').papers.map(p=>p.name), ['इंग्रजी','मराठी/हिंदी','इतिहास','भूगोल','राज्यशास्त्र','समाजशास्त्र','मानसशास्त्र','अर्थशास्त्र','शिक्षणशास्त्र']); assert.equal(configForClass('11').subjectMax,75); assert.equal(configForClass('11').papers[0].internal,25); assert.equal(configForClass('11').papers[0].written,50);
  assert.equal(configForClass('12').totalMax, 700);
});
test('full marks total/percent per class', () => {
  for (const c of ['8','9','10','11','12']) { const cfg=configForClass(c), r=calcStudent(full(cfg),'year',undefined,cfg); assert.equal(r.total, cfg.totalMax, c); assert.equal(r.percent, 100); assert.equal(r.result,'उत्तीर्ण'); }
});
test('render register + summary + entry columns class-wise', () => {
  for (const c of ['10','11','12']) { const cfg=configForClass(c), html=renderRegister([full(cfg)], {class:c,year:'2026-27'}, {}, undefined, cfg);
    assert.match(html, /संकलित आढावा/); assert.match(html, new RegExp(cfg.label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))); }
  const cce=renderRegister([full(configForClass('8'))], {class:'8',year:'2026-27'}, {}, undefined, configForClass('8'));
  assert.match(cce, /सातत्यपूर्ण सर्वकष मूल्यमापन/); assert.match(cce, /वर्णनात्मक नोंदी/); assert.match(cce, /A-1/); assert.match(cce, /शारीरिक शिक्षण/);
  assert.ok(entryColumns('pol',0,configForClass('11')).length>0);
  assert.equal(entryColumns('pol',0,configForClass('9')).length,0);
});
test('consolidated subject-wise marks+grade register both terms', () => {
  const cfg=configForClass('8'), html=renderConsolidated([full(cfg)], {class:'8',year:'2026-27'}, undefined, cfg);
  assert.match(html, /संपूर्ण विद्यार्थी विषय निहाय संकलन व श्रेणी नोंद/);
  assert.match(html, /First Term प्रथम सत्र/); assert.match(html, /Second Term द्वितीय सत्र/);
  assert.match(html, /All Subjects 1st term/); assert.match(html, /All Subjects 2nd term/); assert.match(html, /Remarks अभिप्राय/);
  assert.match(html, /कला/); assert.match(html, /कार्यानुभव/); assert.match(html, /शारीरिक शिक्षण/);
  assert.match(html, />600</); assert.match(html, /A-1/); assert.match(html, /उत्तीर्ण/);
  assert.match(renderRegister([full(cfg)], {class:'8',year:'2026-27'}, {}, undefined, cfg), /संकलन व श्रेणी नोंद/);
});

test('class11 arts annual consolidated + optional subjects', () => {
  const cfg=configForClass('11'), st=full(cfg);
  // only 6 opted subjects filled, rest blank -> total 450/450
  for (const id of ['psy','eco','edu']) delete st.marks[id];
  const r=calcStudent(st,'year',undefined,cfg); assert.equal(r.total,450); assert.equal(r.percent,100); assert.equal(r.result,'उत्तीर्ण');
  const html=renderAnnualConsolidated([full(cfg)], {class:'11',year:'2026-27'}, undefined, cfg);
  for (const x of ['वार्षिक मूल्यमापन संकलित आढावा','इंग्रजी','मराठी/हिंदी','इतिहास','भूगोल','राज्यशास्त्र','समाजशास्त्र','मानसशास्त्र','अर्थशास्त्र','शिक्षणशास्त्र','एकूण गुण','शेकडा गुण','अंतिम श्रेणी','शारीरिक शिक्षण श्रेणी','पर्यावरण श्रेणी','वार्षिक उपस्थिती','निकाल']) assert.match(html, new RegExp(x.replace('/','\\/')));
  assert.match(renderRegister([full(cfg)], {class:'11',year:'2026-27'}, {}, undefined, cfg), /अंतर्गत मूल्यमापन-अ|मूल्यमापन गुणनोंदवही/);
  assert.match(renderConsolidated([full(cfg)], {class:'11',year:'2026-27'}, undefined, cfg), /वार्षिक मूल्यमापन संकलित आढावा/);
});

test('class8 result card descriptive notes both terms', async () => {
  const { renderClass8ResultCard } = await import('../school-erp-pro/src/services/evaluationRegister.js');
  const { setNote, reviewEntry } = await import('../school-erp-pro/src/services/evaluationStore.js');
  const cfg = configForClass('8'), st = full(cfg);
  st.notes = [{ mar: 'विशेष प्रगती', maths: 'स्वाध्याय साधते' }, { mar: 'अचूक लेखन करते', pe8: 'दररोज व्यायाम करते' }];
  const html = renderClass8ResultCard(st, { class: '8', year: '2026-27' }, { name: 'शाळा' });
  for (const x of ['इयत्ता ८ वी निकालपत्रक','* प्रथम सत्र *','* द्वितीय सत्र *','विषय','श्रेणी','वर्णनात्मक नोंदी','मराठी','हिंदी / संस्कृत','इंग्रजी','गणित','विज्ञान / परि. अभ्या. १','इ. भू. ना.','कला','कार्यानुभव','आरोग्य व शा. शिक्षण','अंतिम श्रेणी','वर्गशिक्षकाची सही','पालकाची सही','मुख्याध्यापक/मुख्याध्यापिकेची सही','उन्हाळ्याच्या सुट्टीनंतर शाळा','विशेष प्रगती','किमान आवश्यक गुण','एकूण गुण 60 पैकी','शेरा (उत्तीर्ण / अनुत्तीर्ण)','निकाल दिनांक','शेकडा गुण','गुणानुक्रमांक','A-1']) assert.match(html, new RegExp(x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')), x);
  assert.match(renderRegister([st], {class:'8',year:'2026-27'}, {}, undefined, cfg), /इयत्ता ८ वी निकालपत्रक/);
  const draft = setNote({ studentName: 'चाचणी' }, 1, 'mar', 'नवी नोंद');
  assert.equal(draft.notes[1].mar, 'नवी नोंद'); assert.deepEqual(draft.notes[0], {});
  const review = reviewEntry({ studentName: 'चाचणी', notes: [{}, { mar: 'जुनी' }] }, { ...draft, studentName: 'चाचणी' }, 'mar', 1, cfg);
  assert.ok(review.changes.some(c => c.label === 'वर्णनात्मक नोंद' && c.before === 'जुनी'));
});

test('class9 consolidated result register sample page 35', async () => {
  const { renderClass9Consolidated } = await import('../school-erp-pro/src/services/evaluationRegister.js');
  const cfg = configForClass('9'), html = renderClass9Consolidated([full(cfg)], { class: '9', year: '2026-27' }, 'year', undefined, cfg);
  for (const x of ['मूल्यमापन संकलित आढावा','इ. ९ वी','मराठी','हिंदी','इंग्रजी','गणित','१ बीजगणित','२ भूमिती','विज्ञान','१ विज्ञान व तंत्रज्ञान','२ विज्ञान व तंत्रज्ञान','समाजशास्त्र','१ इतिहास व राज्यशास्त्र','२ भूगोल','एकूण गुण','शेकडा गुण','गुणानुक्रमांक','आरोग्य व शारीरिक शिक्षण','जलसुरक्षा','संरक्षणशास्त्र','शेरा','उत्तीर्ण']) assert.match(html, new RegExp(x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')), x);
  assert.match(html, />600</); assert.match(html, />100\.00</);
  assert.equal(renderSummary([full(cfg)], {class:'9',year:'2026-27'}, 'year', undefined, cfg), html);
  assert.match(renderRegister([full(cfg)], {class:'9',year:'2026-27'}, {}, undefined, cfg), /१ बीजगणित/);
});

test('class8 memo exact sample: first grade+notes, second min/total/remark, dates percent rank', async () => {
  const { renderClass8ResultCards, class8SecondSummary } = await import('../school-erp-pro/src/services/evaluationRegister.js');
  const cfg = configForClass('8'), a = full(cfg), b = full(cfg); b.name = 'दुसरा'; b.roll = '2';
  // a: second-term संकलित full 60/subject; b: oral 0 + written 20 = 20 < 21 अनुत्तीर्ण
  for (const id of ['mar','hin','eng','maths','sci','soc']) { b.marks[id][1].p[8] = '0'; b.marks[id][1].w = '20'; }
  a.notes = [{ mar: 'विशेष प्रगती' }, {}];
  assert.deepEqual(class8SecondSummary(a), { marks: [60,60,60,60,60,60], total: 360, percent: 100, result: 'उत्तीर्ण' });
  assert.equal(class8SecondSummary(b).result, 'अनुत्तीर्ण');
  const html = renderClass8ResultCards([a, b], { class: '8', year: '2026-27', resultDate: '2027-05-01', reopenDate: '2027-06-15' }, { name: 'शाळा' });
  for (const x of ['* प्रथम सत्र *','वर्णनात्मक नोंदी','विशेष प्रगती','* द्वितीय सत्र *','किमान आवश्यक गुण','एकूण गुण 60 पैकी','शेरा (उत्तीर्ण / अनुत्तीर्ण)','हिंदी / संस्कृत','सामाजिक शास्त्रे','श्रेणी - A-1','निकाल दिनांक','01/05/2027','शेकडा गुण','100.00%','गुणानुक्रमांक','उन्हाळ्याच्या सुट्टीनंतर शाळा दि.','15/06/2027','वर्गशिक्षकाची सही','पालकाची सही','मुख्याध्यापक/मुख्याध्यापिकेची सही']) assert.ok(html.includes(x), x);
  assert.match(html, /गुणानुक्रमांक : <b>1<\/b>/);
});

test('class8 card visible: top button, attendance chart, grade table, no-cache shell', async () => {
  const fs = await import('node:fs');
  const { renderClass8ResultCards, attendanceMonths } = await import('../school-erp-pro/src/services/evaluationRegister.js');
  const cfg = configForClass('8'), st = full(cfg);
  const records = [
    { studentId: 's1', date: '2026-06-15', academicYear: '2026-27', status: 'Present' },
    { studentId: 's1', date: '2026-06-16', academicYear: '2026-27', status: 'Absent' },
    { studentId: 's2', date: '2026-06-16', academicYear: '2026-27', status: 'Present' },
    { studentId: 's1', date: '2026-07-01', academicYear: '2026-27', status: 'Late' },
  ];
  const months = attendanceMonths(records, 's1', ['s1', 's2'], '2026-27');
  assert.deepEqual(months[0], { month: 'जून', working: 2, present: 1 });
  assert.deepEqual(months[1], { month: 'जुलै', working: 1, present: 1 });
  st.attendanceMonths = months;
  const html = renderClass8ResultCards([st], { class: '8', year: '2026-27', resultDate: '2027-05-01', reopenDate: '2027-06-15' }, { name: 'शाळा' });
  for (const x of ['* उपस्थिती *', 'महिना', 'जून', 'एप्रिल', 'कामाचे दि.', 'हजर दिवस', 'एकूण', 'श्रेणी तक्ता', '९१% ते १००%', 'A-1', 'E-2']) assert.ok(html.includes(x), x);
  const page = fs.readFileSync(new URL('../school-erp-pro/src/pages/EvaluationRegister.jsx', import.meta.url), 'utf8');
  assert.ok(page.indexOf('८वी निकालपत्रक पहा') < page.indexOf('Register class'), 'top button before form/table');
  assert.match(page, /scrollIntoView/);
  const vercel = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.ok(vercel.headers.some(h => h.source === '/index.html' && /no-store/.test(h.headers[0].value)));
});
