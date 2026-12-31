import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {packImages,unpackImages} from '../school-erp-pro/src/services/documentImages.js';
test('a certificate with three copies fits in one saved record and opens unchanged',()=>{
  const logo='data:image/jpeg;base64,'+'A'.repeat(352000)+'==',qr='data:image/gif;base64,'+'B'.repeat(20000),html=[1,2,3].map(n=>`<div>${n}<img src="${logo}"><img src="${qr}"></div>`).join('');
  const saved=packImages(html);
  assert.equal(saved.images.length,2);assert.ok(JSON.stringify(saved).length<500000);
  assert.equal(unpackImages(saved),html);
  assert.equal(unpackImages({html:'<p>old record</p>'}),'<p>old record</p>');
});
test('issuing a book checks the ticked student and book',()=>{
  const page=readFileSync(new URL('../school-erp-pro/src/pages/Library.jsx',import.meta.url),'utf8');
  assert.match(page,/validateLoan\(\{ \.\.\.loan, studentId: chosen\[0\]\.id, itemRef: book\.id/);
});
