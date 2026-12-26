import test from 'node:test';import assert from 'node:assert/strict';
import {feeDues,cashBook,salaryLine,unpaidLeave,leaveDays,riceNeed,stockBalance,unitSummary,validateRow,registers,expiryState,inClasses} from '../school-erp-pro/src/services/campus.js';
import {nextStandard,validStandard} from '../school-erp-pro/src/services/standards.js';
const s=(id,className,division='A',more={})=>({id,name:id,grNo:'G'+id,className,division,...more});
test('dues are structure less concession less payments, per student',()=>{
 const structure=[{type:'Tuition',classes:'9, 10',amount:'1000.50',feeYear:'2026-27',dueDate:'2026-07-01'},{type:'Lab',classes:'9-B',amount:'200',feeYear:'2026-27'},{type:'Tuition',classes:'9',amount:'9999',feeYear:'2025-26'}];
 const ledger=[{studentId:'a',type:'tuition',total:1000.5,paid:400.25},{studentId:'a',type:'Tuition',total:1000.5,paid:100},{studentId:'a',type:'Tuition',paid:500,total:500,voidedAt:'x'},{studentId:'b',type:'Trip',total:300,paid:100,academicYear:'2026-27'},{studentId:'b',type:'Trip',total:300,paid:50,academicYear:'2025-26'}];
 const [a,b,c]=feeDues({students:[s('a','9'),s('b','9','B'),s('c','5')],ledger,structure,concessions:[{studentId:'a',type:'Tuition',amount:'100',feeYear:'2026-27'}],year:'2026-27',today:'2026-12-26'});
 assert.equal(a.due,400.25);assert.equal(a.late,true);assert.equal(b.due,1000.5+200+200);assert.equal(c.due,0);
});
test('cash book carries the balance and adds receipts and salaries once',()=>{
 const b=cashBook({month:'2026-12',entries:[{id:'1',date:'2026-11-30',entry:'Opening',amount:'1000',head:'o'},{id:'2',date:'2026-12-05',entry:'Payment',amount:'250.75',head:'x'}],ledger:[{id:'f',date:'2026-12-05',paid:300,type:'T'},{id:'v',date:'2026-12-05',paid:300,type:'T',voidedAt:'x'}],salaries:[{id:'s',month:'2026-11',status:'Paid',paidOn:'2026-12-06',lines:[{net:400},{net:100}]}]});
 assert.deepEqual([b.opening,b.received,b.paid,b.closing],[1000,300,750.75,549.25]);assert.equal(b.rows.at(-1).balance,549.25);
});
test('salary deducts unpaid days that fall inside the month',()=>{
 const leaves=[{employeeId:'e',type:'Unpaid',status:'Approved',from:'2026-11-29',to:'2026-12-02'},{employeeId:'e',type:'Unpaid',status:'Pending',from:'2026-12-10',to:'2026-12-10'},{employeeId:'e',type:'Casual',status:'Approved',from:'2026-12-11',to:'2026-12-11'}];
 assert.equal(unpaidLeave(leaves,'e','2026-12'),2);assert.equal(unpaidLeave(leaves,'e','2026-10'),0);
 const l=salaryLine({employeeId:'e',name:'E',basic:31000,hra:0,pf:1800,pt:200},'2026-12',2);assert.deepEqual([l.gross,l.absence,l.cuts,l.net],[31000,2000,4000,27000]);assert.equal(leaveDays('2026-02-27','2026-03-01'),3);
});
test('meals, stock, units and expiry',()=>{
 assert.equal(riceNeed(40,20),7);assert.deepEqual(stockBalance([{item:'तांदूळ',entry:'Received',quantity:'50'},{item:'तेल',entry:'Spoiled',quantity:'1'}],[{rice:7}]).map(b=>b.balance),[43,-1]);
 const units=[{id:1,classes:'9,10'},{id:2,classes:'9-B'}],r=unitSummary({units,students:[s('a','9'),s('b','9','B'),s('c','UKG')],marks:{a:'Present',b:'Absent'},dues:[{student:{id:'a'},due:5.5}]});
 assert.deepEqual(r.cards.map(c=>c.students),[1,1]);assert.equal(r.left.students,1);assert.equal(r.cards[0].due,5.5);assert.equal(r.cards[0].present,1);
 assert.equal(inClasses('10','1'),false);assert.equal(expiryState('2026-12-25','2026-12-26'),'expired');assert.equal(expiryState('2027-02-24','2026-12-26'),'soon');assert.equal(expiryState('2027-02-25','2026-12-26'),'ok');
});
test('registers refuse clashes and bad values',()=>{
 const bed={studentId:'a',building:'A',room:'1',bed:'1',joined:'2026-06-01',status:'Staying'};
 assert.match(validateRow(registers.hostel,{...bed,studentId:'b'},[{...bed,id:'x'}]),/खाट/);assert.equal(validateRow(registers.hostel,{...bed,studentId:'b'},[{...bed,id:'x',status:'Left'}]),'');
 const leave={employeeId:'e',type:'Casual',from:'2026-12-01',to:'2026-12-03',status:'Pending'};assert.ok(validateRow(registers.leave,{...leave,from:'2026-12-03',to:'2026-12-04'},[{...leave,id:'x'}]));assert.ok(validateRow(registers.leave,{...leave,to:'2026-11-01'}));
 assert.ok(validateRow(registers.enquiries,{date:'2026-12-01',name:'a',parent:'b',mobile:'123',forClass:'1',status:'New'}));assert.ok(validateRow(registers.feeStructure,{type:'T',classes:'9',amount:'-5',feeYear:'2026-27'}));
 assert.equal(new Set(Object.values(registers).map(r=>r.kind)).size,Object.keys(registers).length);
});
test('standards run from pre-primary to 12',()=>{assert.equal(nextStandard('UKG'),'1');assert.equal(nextStandard('नर्सरी'),'LKG');assert.equal(nextStandard('9'),'10');assert.throws(()=>nextStandard('12'));assert.equal(validStandard('13'),false);assert.equal(validStandard('constructor'),false);});
