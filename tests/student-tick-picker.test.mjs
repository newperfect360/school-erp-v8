import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8');
test('StudentTickPicker reusable, ClassWisePicker compat',()=>{
 assert.match(read('school-erp-pro/src/components/StudentTickPicker.jsx'),/StudentTickPicker/);
 assert.match(read('school-erp-pro/src/components/ClassWisePicker.jsx'),/StudentTickPicker/);});
test('wired into Activities, Library, ParentMessages',()=>{
 assert.match(read('school-erp-pro/src/pages/Activities.jsx'),/सांस्कृतिक कार्यक्रम[\s\S]*StudentTickPicker/);
 assert.match(read('school-erp-pro/src/pages/Library.jsx'),/पुस्तक वितरण[\s\S]*StudentTickPicker/);
 assert.match(read('school-erp-pro/src/pages/Library.jsx'),/पुस्तके दिलेल्या विद्यार्थ्यांची यादी/);
 assert.match(read('school-erp-pro/src/pages/ParentMessages.jsx'),/StudentTickPicker[\s\S]*tickIds/);});
