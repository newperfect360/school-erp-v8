// A link for a class teacher: after signing in, the class's message list opens.
// It carries only the class: no names, no numbers, no sign-in details.
const kinds = { absent: 'Absent', result: 'Result', document: 'Document', homework: 'Homework', notice: 'Notice', late: 'Late' };
export const teacherLink = (origin, group, type = 'absent') => { const [className, division = ''] = String(group).split('/'); return `${origin}/login?${new URLSearchParams({ open: type, class: className, division })}`; };
export function readTeacherLink(search) {
  const q = new URLSearchParams(search), initialKind = kinds[q.get('open')], attend = q.get('open') === 'attendance', initialClass = (q.get('class') || '').slice(0, 12), initialDivision = (q.get('division') || '').slice(0, 20);
  if (!/^[\p{L}\p{N} .-]*$/u.test(initialClass + initialDivision)) return null;
  if (attend) return { page: 'Attendance', options: { initialClass, initialDivision } };
  return initialKind && /^[\p{L}\p{N} .-]*$/u.test(initialClass + initialDivision) ? { page: 'Communications', options: { view: 'send', initialKind, initialClass, initialDivision } } : null;
}

const nameOf = teacher => teacher?.name_mr || teacher?.nameMr || teacher?.name || '';
// Class -> class teacher, as saved in Attendance > "वर्गशिक्षक सेटिंग", else in
// the teacher directory. Changing the teacher there changes every later message.
export function matchClassTeachers(classes, assignments, teachers) {
  const out = {};
  for (const group of classes) {
    const [className, division] = group.split('/');
    const fits = (c, d) => String(c ?? '').trim() === className && (!String(d ?? '').trim() || String(d).trim().toUpperCase() === division.toUpperCase());
    const rows = assignments.filter(a => fits(a.className, a.division) && (a.teacherId || a.teacherName));
    const row = rows.find(a => a.division) || rows[0];
    const teacher = row ? teachers.find(t => row.teacherId && String(t.id) === String(row.teacherId)) || { name: row.teacherName }
      : teachers.find(t => { const m = String(t.classTeacher || '').match(/(\d{1,2})\s*(?:\/\s*([A-Za-z]))?/); return m && fits(m[1], m[2]); });
    if (nameOf(teacher)) out[group] = { name: String(nameOf(teacher)).slice(0, 80), mobile: teacher.whatsapp || teacher.mobile || '' };
  }
  return out;
}
