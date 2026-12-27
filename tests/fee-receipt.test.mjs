import test from 'node:test';import assert from 'node:assert/strict';import {amountInWords as w,nextReceipt} from '../school-erp-pro/src/services/feeReceipt.js';
import {uiText,setUiLanguage} from '../school-erp-pro/src/design/marathiUi.js';
test('amounts are written in Marathi words',()=>{
 assert.equal(w(100),'शंभर रुपये फक्त');assert.equal(w(1200),'एक हजार दोनशे रुपये फक्त');assert.equal(w(125.5),'एकशे पंचवीस रुपये पन्नास पैसे फक्त');assert.equal(w(99999),'नव्व्याण्णव हजार नऊशे नव्व्याण्णव रुपये फक्त');assert.equal(w(1500000),'पंधरा लाख रुपये फक्त');assert.equal(w(1100),'एक हजार शंभर रुपये फक्त');assert.equal(w(19),'एकोणीस रुपये फक्त');
});
test('receipt numbers continue',()=>{assert.equal(nextReceipt([]),'1');assert.equal(nextReceipt([{receipt:'R-009'},{receipt:'R-010'},{receipt:''}]),'R-011');});
test('messages with values are translated',()=>{setUiLanguage('mr');assert.equal(uiText('Mark attendance for Omkar.'),'Omkar यांची उपस्थिती नोंदवा.');assert.equal(uiText('5 student photos saved.'),'5 छायाचित्रे जतन झाली.');assert.equal(uiText('Student saved.'),'विद्यार्थी जतन झाला.');});
