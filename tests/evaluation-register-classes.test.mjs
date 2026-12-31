import test from 'node:test'; import assert from 'node:assert/strict';
import { configForClass, calcStudent, renderConsolidated, renderRegister, renderSummary } from '../school-erp-pro/src/services/evaluationRegister.js';
import { entryColumns } from '../school-erp-pro/src/services/evaluationStore.js';
const full = (config) => { const marks = {}; for (const p of [...config.papers, ...config.graded]) marks[p.id] = [0,1].map(s => ({ p: p.sem[s].map(([,m])=>String(m)), ...(p.written?{w:String(p.written)}:{}) })); return { name:'चाचणी', roll:'1', marks, tests:[{p:config.testHeads.map(()=>'20')},{p:config.testHeads.map(()=>'20')}] }; };
test('class configs 8 placeholder, 9/10 board, 11/12 arts', () => {
  assert.equal(configForClass('8').totalMax, 600); assert.equal(configForClass('8').papers.length, 6);
  assert.equal(configForClass('९').totalMax, 600); assert.equal(configForClass('10').totalMax, 600);
  assert.deepEqual(configForClass('11').papers.map(p=>p.name), ['मराठी','हिंदी','इंग्रजी','इतिहास','भूगोल','राज्यशास्त्र','समाजशास्त्र']);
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
