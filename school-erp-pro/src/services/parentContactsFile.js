import { parentContacts } from './absenceCommunication.js';

const safe = value => String(value || '').replace(/[\r\n]+/g, ' ').replace(/([\\,;])/g, '\\$1').trim();
/** Contact cards (.vcf) for a class, so a teacher can make a WhatsApp broadcast list without typing numbers. */
export function parentCards(students) {
  const byNumber = new Map();
  for (const s of students) {
    const contact = parentContacts(s, s.primaryNotificationContact || 'father').find(c => c.mobile); if (!contact) continue;
    const name = `${s.className}${s.division || ''} ${s.student_name_mr || s.name}`;
    byNumber.set(contact.mobile, [...(byNumber.get(contact.mobile) || []), name]); // brothers and sisters share one card
  }
  return { count: byNumber.size, text: [...byNumber].map(([mobile, names]) => { const name = safe(`${names.join(', ')} पालक`); return `BEGIN:VCARD\r\nVERSION:3.0\r\nN:${name};;;;\r\nFN:${name}\r\nTEL;TYPE=CELL:${mobile}\r\nEND:VCARD\r\n`; }).join('') };
}
