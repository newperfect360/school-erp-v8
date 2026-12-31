import test from 'node:test';import assert from 'node:assert/strict';
import {renderStaffRegister,monthDays} from '../school-erp-pro/src/services/staffRegister.js';
test('staff register month layout',()=>{
 assert.equal(monthDays('2026-12').length,31);
 const html=renderStaffRegister([{id:'1',name:'जाधव संतोष',designation:'मु.अ.',dateOfBirth:'1980-03-29',joiningDate:'2005-01-06'}],'2026-12',{schoolName:'शाळा'},[{employeeId:'1',date:'2026-12-01',status:'Present',outTime:'17:00'}]);
 for(const t of ['कर्मचारी हजेरी रजिस्टर','जन्म तारीख','29-03-1980','हुद्दा','नौकरीची आरंभिची तारीख','नेमणूक तारीख','पगार','सकाळ','दुपार','एकूण उपस्थित दिवस'])assert.ok(html.includes(t),t);
});
