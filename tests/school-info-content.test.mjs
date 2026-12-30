import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pageText} from '../school-erp-pro/src/services/schoolPages.js';
test('every school info page has rich Marathi default content',()=>{
  const page=title=>pageText(title,{udise:'27190113523'});
  for(const title of ['About Trust / Institution','About School','Vision & Mission','Management','Headmaster’s Desk','School Information','Recognition / Affiliation','Infrastructure'])
    assert.ok(page(title).length>150,title);
  assert.match(page('Recognition / Affiliation'),/56\.09\.025/);
  assert.match(page('Other Facilities'),/CCTV/);
  assert.match(page('School Information'),/फुलंब्री/);
  assert.ok(readFileSync(new URL('../school-erp-pro/src/pages/PortalInfo.jsx',import.meta.url),'utf8').includes('प्रिंट करा'));
});
