import test from 'node:test';
import assert from 'node:assert/strict';
import { matchClassTeachers, readTeacherLink, teacherLink } from '../school-erp-pro/src/services/teacherLink.js';

test('the link opens only the message list of one class and carries nothing private', () => {
  const link = teacherLink('https://www.perfectedu.co.in', '9/A');
  assert.equal(link, 'https://www.perfectedu.co.in/login?open=absent&class=9&division=A');
  assert.deepEqual(readTeacherLink(new URL(link).search), { page: 'Communications', options: { view: 'send', initialKind: 'Absent', initialClass: '9', initialDivision: 'A' } });
  assert.equal(readTeacherLink(new URL(teacherLink('https://x.in', '9/A', 'result')).search).options.initialKind, 'Result');
  for (const bad of ['', '?open=Settings&class=9', '?mode=resetPassword', '?open=absent&class=<b>']) assert.equal(readTeacherLink(bad), null);
});
test('class teacher comes from the yearly assignment, with the saved number', () => {
  const teachers = [{ id: 't1', name: 'अ', mobile: '9000000001' }, { id: 't2', name: 'ब', classTeacher: '10/A' }], rows = [{ className: '9', division: 'A', teacherId: 't1' }];
  assert.deepEqual(matchClassTeachers(['9/A', '10/A', '8/A'], rows, teachers), { '9/A': { name: 'अ', mobile: '9000000001' }, '10/A': { name: 'ब', mobile: '' } });
});
