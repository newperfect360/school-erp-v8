import test from 'node:test';
import assert from 'node:assert/strict';
import {uiText} from '../school-erp-pro/src/design/marathiUi.js';
test('messages for wrong or missing entries are shown in Marathi',()=>{
  for(const en of ['Wrong Username or Password','Student, item and due date are required.','Due date cannot be in the past.','Student, subject and exam are required.','No staff rows found in the file.','Sign in required.'])assert.match(uiText(en),/^[^A-Za-z]*$/,en);
});
