import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
// Stops an older copy of a file from bringing back staff contacts or corrected Marathi.
const root=fileURLToPath(new URL('../school-erp-pro/src/',import.meta.url));
const files=readdirSync(root,{recursive:true}).filter(f=>/\.(js|jsx)$/.test(f)).map(f=>[f,readFileSync(root+f,'utf8')]);
test('staff mobile numbers and personal emails are not in the website code',()=>{
  for(const [f,s] of files){
    assert.doesNotMatch(s,/["'](?:mobile|whatsapp)["']?\s*:\s*["'][6-9]\d{9}["']/,f);
    for(const m of s.match(/[\w.]+@gmail\.com/g)||[])assert.equal(m,'late.gbsschoolnaigaon03@gmail.com',f);
  }
});
test('corrected Marathi words stay corrected',()=>{
  const wrong=['वडीलांचे','परिक्षा','लिपीक','नायगांव','अनाधिकृत','केंव्हा','प्राविण्य','पूर्वदृश्य','आपले पाल्य','Save झाल','tick करा','Import कर'];
  for(const [f,s] of files)if(!f.endsWith('marathiMessages.js'))for(const w of wrong)assert.ok(!s.includes(w),`${f}: ${w}`);
});
