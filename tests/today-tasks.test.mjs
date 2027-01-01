import test from 'node:test';
import assert from 'node:assert/strict';
import { todayTasks } from '../school-erp-pro/src/services/todayTasks.js';
import { readTeacherLink, teacherLink } from '../school-erp-pro/src/services/teacherLink.js';
const S = (id, className) => ({ id, name: id, className, division: 'A', status: 'Active', academicYear: '2026-27' });
const students = [S('a', '9'), S('b', '9'), S('c', '10'), { ...S('x', '10'), archivedAt: 'x' }], D = ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'];
const attendance = Object.fromEntries(D.map((d, i) => [d, { a: 'Absent', b: i ? 'Present' : 'Absent' }]));
test('pending classes, parents not told and long absence come from saved records', () => {
  const r = todayTasks({ students, attendance, today: D[3], history: [] });
  assert.deepEqual(r.pending, [{ group: '10/A', left: 1 }]); assert.deepEqual(r.untold.map(s => s.id), ['a']); assert.equal(r.long.length, 1); assert.equal(r.long[0].student.id, 'a'); assert.ok(r.long[0].days >= 4);
  const told = status => todayTasks({ students, attendance, today: D[3], history: [{ studentId: 'a', channel: 'whatsapp', attendanceDate: D[3], status }] }).untold.length;
  assert.equal(told('Composer requested'), 0); assert.equal(told('Queued'), 1);
  assert.deepEqual(todayTasks({ students, attendance, today: D[3], holiday: true }).pending, []);
});
test('attendance reminder link opens only that class', () => assert.deepEqual(readTeacherLink(new URL(teacherLink('https://x.in', '9/A', 'attendance')).search), { page: 'Attendance', options: { initialClass: '9', initialDivision: 'A' } }));
