import { attendanceSummary } from './schoolOverview.js';
import { absenceStats, lifecycleActive, yearStart } from './studentLifecycle.js';

const groupOf = s => `${s.className}/${s.division || ''}`;
const reached = row => /^whatsapp/i.test(row.channel || '') && !['Queued', 'Failed'].includes(row.status);
/** What the school still has to do today, from saved records only. Nothing here sends or changes anything. */
export function todayTasks({ students, attendance, history = [], today, holiday = false, longDays = 3 }) {
  const active = students.filter(lifecycleActive), day = attendance[today] || {}, groups = new Map();
  for (const s of active) if (s.className) groups.set(groupOf(s), [...(groups.get(groupOf(s)) || []), s]);
  const pending = holiday ? [] : [...groups].map(([group, list]) => ({ group, left: attendanceSummary(list, day).pending })).filter(g => g.left).sort((a, b) => a.group.localeCompare(b.group, 'en', { numeric: true }));
  const told = new Set(history.filter(h => (h.attendanceDate || h.date) === today && reached(h)).map(h => String(h.studentId)));
  const untold = active.filter(s => day[s.id] === 'Absent' && !told.has(String(s.id)));
  const long = active.map(s => ({ student: s, days: absenceStats(s, attendance, today, yearStart(s.academicYear) ? `${yearStart(s.academicYear)}-06-01` : `${today.slice(0, 4)}-01-01`).consecutive })).filter(r => r.days >= longDays).sort((a, b) => b.days - a.days);
  return { pending, untold, long };
}
