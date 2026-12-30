import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SCHOOL_INFO_BY_TITLE,SCHOOL_INFO_SECTIONS} from '../school-erp-pro/src/services/schoolInfoContent.js';
test('every school info page has rich Marathi default content',()=>{
  for(const title of ['About Trust / Institution','About School','Vision & Mission','Management','Headmaster’s Desk','School Information','Recognition / Affiliation','Infrastructure'])
    assert.ok(SCHOOL_INFO_BY_TITLE[title]?.length>150,title);
  assert.equal(SCHOOL_INFO_SECTIONS.length,8);
  assert.match(SCHOOL_INFO_BY_TITLE['Recognition / Affiliation'],/56\.09\.025/);
  assert.match(SCHOOL_INFO_BY_TITLE.Infrastructure,/CCTV/);
  const page=readFileSync(new URL('../school-erp-pro/src/pages/PortalInfo.jsx',import.meta.url),'utf8');
  assert.ok(page.includes('SCHOOL_INFO_SECTIONS')&&page.includes('प्रिंट करा'));
});
