import test from 'node:test';import assert from 'node:assert/strict';
import {studentColumns,mapHeaders,normalizeStudentRow} from '../school-erp-pro/src/services/excel.js';
import {reviewStudentImport,applyStudentImport,updateFields,udiseFields} from '../school-erp-pro/src/services/studentImport.js';

const udise=[...udiseFields];
test('all UDISE/TC fields are importable student columns and update fields',()=>{
  const fields=studentColumns.map(([,field])=>field);
  assert.equal(new Set(fields).size,fields.length);
  for(const field of udise){assert.ok(fields.includes(field),field+' column');assert.ok(updateFields.includes(field),field+' update field');}
});
test('raw UDISE+ export headers map to student fields',()=>{
  const mapping=mapHeaders(['Name','Class','Section','Student PEN','APAAR ID','APAAR Status','Mother Tongue','Minority Group','Contact Email Id','Pincode','Medium Of Instruction','Academic Stream','Status of student in Previous Academic Year','Is Repeater','CWSN','BPL beneficiary','Distance of student’s residence','Height(in CMs)','Weight(in KGs)','AADHAAR Validation Status','Entry Status','mobileMaskedLast4','alternateMobileMaskedLast4']);
  assert.deepEqual(Object.values(mapping),['name','className','division','pen','apaarId','apaarStatus','motherTongue','minorityGroup','contactEmail','pincode','mediumOfInstruction','academicStream','previousYearStatus','isRepeater','cwsn','bplBeneficiary','distanceFromSchool','heightCm','weightKg','aadhaarValidationStatus','entryStatus','mobileMaskedLast4','alternateMobileMaskedLast4']);
});
test('create import keeps UDISE fields on the new student',()=>{
  const headers=['name','className','grNo','pen','apaarStatus','motherTongue','birthPlace','admissionClass'];
  const rows=[Object.fromEntries(headers.map(h=>[h,{name:'Test Student',className:'9',grNo:'PEN1',pen:'PEN1',apaarStatus:'Generated',motherTongue:'Marathi',birthPlace:'Naigaon',admissionClass:'8'}[h]]))];
  const [result]=reviewStudentImport(rows,mapHeaders(headers),[]);
  assert.deepEqual(result.errors,[]);
  const {students,added}=applyStudentImport([], [result]);
  assert.equal(added,1);
  assert.equal(students[0].pen,'PEN1');assert.equal(students[0].apaarStatus,'Generated');
  assert.equal(students[0].motherTongue,'Marathi');assert.equal(students[0].birthPlace,'Naigaon');assert.equal(students[0].admissionClass,'8');
});
test('update mode fills UDISE fields onto an existing student matched by PEN only',()=>{
  const existing=[{id:'s1',name:'Existing Student',className:'9',division:'A',grNo:'PEN1',dob:'2012-01-01'}];
  const headers=['pen','apaarId','apaarStatus','minorityGroup','contactEmail','pincode','mediumOfInstruction','cwsn','heightCm','weightKg','mobileMaskedLast4'];
  const row={pen:'PEN1',apaarId:'********1234',apaarStatus:'Generated',minorityGroup:'Muslim',contactEmail:'parent@example.com',pincode:'431008',mediumOfInstruction:'Marathi',cwsn:'No',heightCm:'150',weightKg:'40',mobileMaskedLast4:'1234'};
  const [result]=reviewStudentImport([row],mapHeaders(headers),existing,{mode:'update'});
  assert.deepEqual(result.errors,[]);
  assert.equal(result.duplicate.id,'s1');
  const {students,updated}=applyStudentImport(existing,[result],{0:'update'});
  assert.equal(updated,1);
  for(const [key,value] of Object.entries(row)) assert.equal(students[0][key],value,key);
  assert.equal(students[0].name,'Existing Student');
});
test('blank UDISE cells never erase existing data in update mode',()=>{
  const existing=[{id:'s1',name:'Existing Student',className:'9',grNo:'PEN1',pen:'PEN1',motherTongue:'Marathi'}];
  const [result]=reviewStudentImport([{pen:'PEN1',motherTongue:'',apaarStatus:'Generated'}],mapHeaders(['pen','motherTongue','apaarStatus']),existing,{mode:'update'});
  assert.deepEqual(result.changes,[{field:'apaarStatus',before:'',after:'Generated'}]);
});
test('normalizeStudentRow passes through mapped UDISE values',()=>{
  const student=normalizeStudentRow({'Student PEN':' 123 ','Mother Tongue':'Urdu'},mapHeaders(['Student PEN','Mother Tongue']));
  assert.deepEqual(student,{pen:'123',motherTongue:'Urdu'});
});
