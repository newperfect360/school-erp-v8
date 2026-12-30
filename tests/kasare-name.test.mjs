import test from 'node:test'; import assert from 'node:assert/strict';
import { fixMarathiSurname, normalizeStudents } from '../school-erp-pro/src/services/bilingualStudent.js';
test('कुसारे becomes कसारे everywhere',()=>{
 assert.equal(fixMarathiSurname('कुसारे रोहिणी संजय'),'कसारे रोहिणी संजय');
 const [s]=normalizeStudents([{student_name_mr:'कुसारे महिमा',nameMr:'कुसारे पायल',name:'KASARE'}]);
 assert.equal(s.student_name_mr,'कसारे महिमा'); assert.equal(s.nameMr,'कसारे पायल');
});
