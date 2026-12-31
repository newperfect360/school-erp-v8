import test from 'node:test';import assert from 'node:assert/strict';
import {reportGroups,reportContext,startReport} from '../school-erp-pro/src/services/schoolReports.js';
import {pageText,policyPages,blocks,safetyGaps,isDraftPage} from '../school-erp-pro/src/services/schoolPages.js';
import {suggestMarathiName,doubtfulNames} from '../school-erp-pro/src/services/bilingualStudent.js';
const store={
 erp_pro_students:[{id:'1',name:'A',grNo:'1',className:'9',division:'A',rollNo:'2',gender:'Male',category:'OBC'},{id:'2',name:'B',grNo:'2',className:'9',division:'A',rollNo:'10',gender:'Female'},{id:'3',name:'C',grNo:'3',className:'10',division:'A',rollNo:'1',gender:'F',mobile:'9'},{id:'4',name:'D',grNo:'4',className:'10',division:'A',status:'School Left',leavingDate:'2026-08-01'}],
 erp_pro_attendance:{'2026-12-01':{1:'Present',2:'Absent',3:'Late'},'2026-12-02':{1:'Half Day',2:'Absent'},'2026-04-01':{1:'Absent'}},
 erp_pro_results:[['1','गणित',80],['1','मराठी',70],['2','गणित',20],['2','मराठी',60],['3','गणित',90]].map(([studentId,subject,obtainedMarks])=>({studentId,subject,obtainedMarks,maxMarks:100,exam:'Semester',academicYear:'2026-27'})),
 erp_pro_fee_ledger:[{id:'f',studentId:'1',paid:100.5,total:200,type:'Tuition',date:'2026-12-01',receipt:'R1'},{id:'g',studentId:'2',paid:50,type:'Tuition',date:'2026-12-01',voidedAt:'x'}],
 erp_pro_library_books:[{id:'b',bookId:'B1',name:'पुस्तक',copies:3}],erp_pro_library_loans:[{studentId:'1',itemRef:'b',quantity:1,issueDate:'2026-12-01',dueDate:'2026-12-10'}],
 erp_pro_sports_athletes:[{studentId:'1',sport:'खो-खो',medal:'सुवर्ण'},{studentId:'1',sport:'खो-खो'},{studentId:'2',sport:'खो-खो'}],
};
const ctx=o=>reportContext({read:(k,d)=>store[k]??d,active:s=>s.status!=='School Left',today:'2026-12-30',year:'2026-27',...o});
const run=(id,o={},f=['name','class'])=>{const r=reportGroups.flatMap(g=>g.reports).find(r=>r.id===id);return r.run(ctx(o),()=>true,f);};
test('every report runs, with and without records, and every row fits its columns',()=>{
 for(const r of reportGroups.flatMap(g=>g.reports))for(const c of [ctx({}),ctx({className:'9',month:'2026-12',date:'2026-12-01',exam:'Semester'}),reportContext({read:(k,d)=>d,today:'2026-12-30',year:'2026-27'})]){const d=r.run(c,()=>true,['name','class']);for(const row of [...d.rows,...(d.total?[d.total]:[])]){assert.equal(row.length,d.columns.length,r.id);row.forEach(v=>assert.equal(typeof v,'string',r.id));}}
 const ids=reportGroups.flatMap(g=>g.reports.map(r=>r.id));assert.equal(new Set(ids).size,ids.length);for(const id of Object.values(startReport))assert.ok(ids.includes(id),id);
});
test('strength counts boys and girls',()=>{const d=run('strength');assert.deepEqual(d.rows,[['9-A','1','1','0','2'],['10-A','0','1','0','1']]);assert.deepEqual(d.total,['एकूण','1','2','0','3']);});
test('attendance uses recorded days of the chosen year only',()=>{const d=run('attendance-summary');assert.deepEqual(d.rows[0].slice(4),['2','1.5','0','0','0','75%']);assert.deepEqual(d.rows[1].slice(4),['2','0','2','0','0','0%']);assert.deepEqual(run('below-75').rows.map(r=>r[1]),['B']);assert.deepEqual(run('attendance-day',{date:'2026-12-02'}).total,['एकूण','3','0.5','1','1','25%']);});
test('results: subject failure fails the student and percentages agree',()=>{const d=run('result-class',{exam:'Semester'});assert.deepEqual(d.rows[0],['9-A','2','1','1','1','0','0','0','50%']);assert.deepEqual(run('result-weak',{exam:'Semester'}).rows[0].slice(1),['B','9-A','40%','गणित (20/100)']);assert.deepEqual(run('merit',{exam:'Semester'}).rows.map(r=>r[1]),['A','C']);});
test('fees leave out cancelled receipts; library counts books on loan',()=>{assert.equal(run('fee-receipts').total.at(-1),'100.5');assert.equal(run('books').rows[0].at(-1),'2');assert.equal(run('overdue').rows[0][5],'20');assert.deepEqual(run('games').rows[0],['खो-खो','1','1','2','1']);});
test('a class filter keeps other classes out of every report',()=>{for(const id of ['student-list','attendance-summary','result-list','fee-receipts'])assert.ok(run(id,{className:'10',exam:'Semester'}).rows.every(r=>r.includes('10-A')),id);});
test('school pages are filled from UDISE facts and policies stay drafts',()=>{
 const settings={schoolName:'चाचणी विद्यालय',udise:'27190113523'};
 for(const t of ['About Trust / Institution','About School','Vision & Mission','Management','Headmaster’s Desk','School Information','Recognition / Affiliation','Infrastructure','Other Facilities',...policyPages]){const v=pageText(t,settings);assert.ok(v.length>250,t);assert.doesNotMatch(v,/undefined|null|NaN|\bYes\b|\bNo\b|Govt|Partially/,t);assert.ok(blocks(v).length>2,t);}
 assert.ok(policyPages.every(isDraftPage)&&isDraftPage('Headmaster’s Desk')&&!isDraftPage('School Information'));
 assert.equal(pageText('About School',{tenantId:'other-school'}),'');assert.ok(pageText('Student Rules',{tenantId:'other-school'}).length>500);assert.ok(safetyGaps(settings).length>=5);
});
test('names on certificates are transliterated, not replaced by another name',()=>{assert.equal(suggestMarathiName('Pramod Lakhan Ingle'),'प्रमोद लखन इंगळे');assert.equal(suggestMarathiName('uncertain'),'');});
test('the name check finds a different name and accepts spelling variants',()=>{
 for(const [en,mr] of [['Pramod','सुभाष'],['Lakhan','कडुबा'],['Dnyaneshwar','भालेराव'],['Arati','संतोष'],['Amir Khan','सय्यद खान'],['Kayyum','शेख'],['Aleem','सय्यद'],['Balu','बापु'],['Sunil','सुनीता'],['Rohit','रोहन'],['Kiran','करीम']])assert.equal(doubtfulNames(en,mr).length,1,en+mr);
 for(const [en,mr] of [['PAKHARE ARATI ARVIND','पाखरे आरती अरविंद'],['Dnyaneshwar Shinde','शिंदे ज्ञानेश्वर'],['Chavhan Krushna','चव्हाण कृष्णा'],['Shaikh Rizwan','शेख रिजवान'],['Sonwane Vaishnavi','सोनवणे वैष्णवी'],['Deshmukh Aarav','देशमुख आरव'],['Laxman','लक्ष्मण'],['Sambhaji Kamble','संभाजी कांबळे'],['Pradnya Joshi','प्रज्ञा जोशी'],['Pathan Faizan','पठाण फैजान'],['Shamrao','शामराव'],['Rao','राव'],['Kshirsagar Bhagyashree','क्षीरसागर भाग्यश्री'],['Mohammad','मोहम्मद'],['Singh','सिंह'],['Dattatray','दत्तात्रय'],['Vitthal','विठ्ठल']])assert.deepEqual(doubtfulNames(en,mr),[],en);
 assert.deepEqual(doubtfulNames('','राम'),[]);
});
test('common names get a correctly spelled Marathi suggestion',()=>{for(const [en,mr] of [['Deshmukh Dipti Raju','देशमुख दीप्ती राजू'],['Patil Sunita Vishnu','पाटील सुनीता विष्णू'],['Kale Preeti','काळे प्रीती']])assert.equal(suggestMarathiName(en),mr);});
