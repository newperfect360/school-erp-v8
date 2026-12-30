import test from 'node:test'; import assert from 'node:assert/strict';
import { fixMarathiSurname, normalizeStudents } from '../school-erp-pro/src/services/bilingualStudent.js';
test('कुसारे becomes कसारे everywhere',()=>{
 assert.equal(fixMarathiSurname('कुसारे रोहिणी संजय'),'कसारे रोहिणी संजय');
 const [s]=normalizeStudents([{student_name_mr:'कुसारे महिमा',nameMr:'कुसारे पायल',name:'KASARE'}]);
 assert.equal(s.student_name_mr,'कसारे महिमा'); assert.equal(s.nameMr,'कसारे पायल');
});
import { leavingValues } from '../school-erp-pro/src/services/officialForms.js';
test('TC values Marathi only',()=>{
 const v=leavingValues({student_name_mr:'पाखरे आरती अरविंद',motherName:'Surekha',motherTongue:'Marathi',nationality:'Indian',religion:'Hindu',birthDistrict:'Aurangabad',birthState:'Maharashtra',birthCountry:'India'});
 assert.equal(v.first_name,'आरती'); assert.equal(v.surname,'पाखरे'); assert.equal(v.mother_tongue,'मराठी');
 assert.equal(v.nationality,'भारतीय'); assert.equal(v.religion,'हिंदू'); assert.equal(v.birth_state,'महाराष्ट्र'); assert.equal(v.birth_country,'भारत');
});
import { renderLeaving, renderLeavingCopies } from '../school-erp-pro/src/services/officialForms.js';
test('TC 3 copies, PEN and Aadhaar boxes filled',()=>{
 const st={student_name_mr:'पाखरे आरती अरविंद',pen:'22587859957',aadhaar:'123456789012',dob:'2014-05-01',className:'8',division:'A',grNo:'1344',admissionNo:'1344'};
 const html=renderLeavingCopies(st,{tenantId:'gbs-school'},{issue_date:'2026-12-30'},{draft:false});
 for(const label of ['मूळ प्रत','प्रथम प्रत','द्वितीय प्रत']) assert.ok(html.includes(label),label);
 for(const d of '22587859957') assert.ok(html.includes(`>${d}</i>`),'PEN '+d);
 for(const d of '123456789012') assert.ok(html.includes(`>${d}</i>`),'Aadhaar '+d);
 const one=renderLeaving(st,{tenantId:'gbs-school'},{issue_date:'2026-12-30',copy_type:'first'},{draft:false});
 assert.ok(one.includes('प्रथम प्रत')); assert.ok(!one.includes('मूळ प्रत'));
});

test('leaving certificate prints the recorded mother tongue and birth place, never a guess',()=>{
  const a=leavingValues({student_name_mr:'पाखरे आरती अरविंद',religion:'Muslim',motherTongue:'Marathi',birthTaluka:'Paithan'});
  assert.equal(a.mother_tongue,'मराठी');assert.equal(a.birth_taluka,'Paithan');
  const b=leavingValues({student_name_mr:'पाखरे आरती अरविंद',religion:'Hindu',motherTongue:'Other'});
  assert.deepEqual([b.mother_tongue,b.birth_taluka,b.birth_district,b.birth_state],['','','','']);
});
