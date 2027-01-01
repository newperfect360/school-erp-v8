import { readStored } from '../storage';
import { currentAcademicYear } from './academicYears';
import { matchClassTeachers } from './teacherLink';
import { lifecycleActive } from './studentLifecycle';

const key = (className, division) => `${String(className ?? '').trim()}/${String(division ?? '').trim()}`;

// This year's classes that have students: ['8/A', '9/A', ...].
export const schoolClasses = (students = readStored('erp_pro_students', []), year = currentAcademicYear()) => [...new Set(students.filter(s => lifecycleActive(s) && s.className && (!s.academicYear || s.academicYear === year)).map(s => key(s.className, s.division)))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

// Class -> class teacher of the year, from the saved records.
export const classTeachersByClass = (classes = schoolClasses()) => matchClassTeachers(classes, readStored('erp_pro_classTeachers', []), readStored('erp_pro_teachers', []));
export const classTeacherNames = classes => Object.fromEntries(Object.entries(classTeachersByClass(classes)).map(([group, teacher]) => [group, teacher.name]));
