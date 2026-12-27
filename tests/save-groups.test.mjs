import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../school-erp-pro/src/backend/firebaseRepository.js',import.meta.url),'utf8');
const saveGroups=Function(source.match(/export (function saveGroups[\s\S]*?\n})/)[1]+';return saveGroups')();
const m=(collection,id,studentId)=>({collection,id,data:studentId?{studentId}:{}});
test('a whole class is saved in small groups that the database rules accept',()=>{
 const rows=Array.from({length:61},(_,i)=>m('attendance','a'+i,'s'+i)),groups=saveGroups(rows);
 assert.ok(groups.every(g=>g.length<=2));assert.deepEqual(groups.flat(),rows);
});
test('records of one student are never separated',()=>{
 const groups=saveGroups([m('certificates','c1','s1'),m('certificates','c2','s2'),m('students','s1'),m('students','s2')]);
 assert.deepEqual(groups.map(g=>g.map(x=>x.id)),[['c1','s1'],['c2','s2']]);assert.equal(saveGroups([m('sports','e'),m('sports','l')]).length,1);
});
