import { readStored } from '../storage';
import { currentAcademicYear } from './academicYears';
import { lifecycleActive } from './studentLifecycle';

const key = (className, division) => `${String(className ?? '').trim()}/${String(division ?? '').trim()}`;
const nameOf = teacher => teacher?.name_mr || teacher?.nameMr || teacher?.name || '';

// This year's classes that have students: ['8/A', '9/A', ...].
export const schoolClasses = (students = readStored('erp_pro_students', []), year = currentAcademicYear()) => [...new Set(students.filter(s => lifecycleActive(s) && s.className && (!s.academicYear || s.academicYear === year)).map(s => key(s.className, s.division)))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

// Class -> class teacher, as saved in Attendance > "वर्गशिक्षक सेटिंग", else in
// the teacher directory. Changing the teacher there changes every later message.
export function classTeacherNames(classes = schoolClasses(), assignments = readStored('erp_pro_classTeachers', []), teachers = readStored('erp_pro_teachers', [])) {
  const out = {};
  for (const group of classes) {
    const [className, division] = group.split('/');
    const fits = (c, d) => String(c ?? '').trim() === className && (!String(d ?? '').trim() || String(d).trim().toUpperCase() === division.toUpperCase());
    const rows = assignments.filter(a => fits(a.className, a.division) && (a.teacherId || a.teacherName));
    const row = rows.find(a => a.division) || rows[0];
    const teacher = row ? teachers.find(t => row.teacherId && String(t.id) === String(row.teacherId)) || { name: row.teacherName }
      : teachers.find(t => { const m = String(t.classTeacher || '').match(/(\d{1,2})\s*(?:\/\s*([A-Za-z]))?/); return m && fits(m[1], m[2]); });
    if (nameOf(teacher)) out[group] = String(nameOf(teacher)).slice(0, 80);
  }
  return out;
}
