import test from 'node:test';import assert from 'node:assert/strict';
import {uiText,setUiLanguage,marathiUi} from '../school-erp-pro/src/design/marathiUi.js';
test('screen labels are Marathi in Marathi mode and untouched in English',()=>{
 setUiLanguage('mr');assert.equal(uiText('Save Homework'),'गृहपाठ जतन करा');assert.equal(uiText(' Year: '),' Year: ');assert.equal(uiText('36 attendance entries'),'36 उपस्थिती नोंदी');assert.equal(uiText('Omkar Patil'),'Omkar Patil');assert.equal(uiText('constructor'),'constructor');
 setUiLanguage('en');assert.equal(uiText('Save Homework'),'Save Homework');assert.ok([...marathiUi.values()].every(Boolean));
});
