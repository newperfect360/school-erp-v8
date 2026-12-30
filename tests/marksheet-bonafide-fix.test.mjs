import test from 'node:test'; import assert from 'node:assert';
import { renderMarksheetHtml } from '../school-erp-pro/src/services/marksheetHtml.js';
import { renderBonafide } from '../school-erp-pro/src/services/officialForms.js';
const student={id:'1',name:'ARTI ARVIND PAKHRE',student_name_mr:'कु. पाखरे आरती अरविंद',className:'8',division:'A',rollNo:1,grNo:'22587859957',pen:'22587859957',admissionNo:'1344',dob:'2014-05-01',gender:'Female',motherName:'सुरेखा'};
const settings={schoolName:'स्व. गुरूबक्षसिंग साबरवाल माध्यमिक व उच्च माध्यमिक विद्यालय',address:'नायगाव (भिकापूर), ता. जि. छत्रपती संभाजीनगर',udise:'27190113523'};
test('marksheet renders marksheet not bonafide',()=>{const h=renderMarksheetHtml(student,settings,[{subject:'मराठी',obtainedMarks:80,maxMarks:100}],{exam:'Annual Exam',academic_year:'2026-27'});assert.match(h,/गुणपत्रक/);assert.doesNotMatch(h,/बोनाफाईड प्रमाणपत्र/);assert.match(h,/1344/);assert.doesNotMatch(h,/22587859957/);});
test('marksheet without marks still renders',()=>{assert.match(renderMarksheetHtml(student,settings,[],{}),/गुण अजून भरलेले नाहीत/);});
test('bonafide class8 lipik mukhyadhyapak photo',()=>{const h=renderBonafide(student,settings,{academic_year:'2026-27',issue_date:'2026-12-30'},{draft:false});assert.match(h,/लिपीक/);assert.doesNotMatch(h,/वरिष्ठ/);assert.match(h,/मुख्याध्यापक/);assert.doesNotMatch(h,/प्राचार्य/);assert.match(h,/sf-photo/);});
