import { useEffect, useState } from 'react';
import { useLanguage } from '../design/language';
import { notify } from './Feedback';
import { MAX_NOTICES, allNotices, composeNotice, noticeBank } from '../services/noticeBank';

const clock = value => { if (!value) return ''; const [h, m] = value.split(':').map(Number); return `${h < 4 ? 'रात्री' : h < 12 ? 'सकाळी' : h < 16 ? 'दुपारी' : h < 20 ? 'सायंकाळी' : 'रात्री'} ${h % 12 || 12}:${String(m).padStart(2, '0')}`; };

// Tick a ready notice and the classes: the message for the parents is written by itself.
export default function NoticePicker({ schoolName, groups, groupTicks, setGroupTicks, onMessage }) {
  const { t } = useLanguage(), [ids, setIds] = useState([]), [date, setDate] = useState(''), [time, setTime] = useState(''), [details, setDetails] = useState({});
  const chosen = ids.map(id => allNotices.find(item => item.id === id)), needs = key => chosen.some(item => item.text.includes(`{${key}}`));
  const result = composeNotice(ids, { date: date.split('-').reverse().join('/'), time: clock(time), details }, schoolName);
  useEffect(() => { if (ids.length) onMessage(result.missing.length ? '' : result.text, result.missing); }, [result.text, result.missing.join()]);
  const tick = id => { if (ids.includes(id)) { const next = ids.filter(v => v !== id); setIds(next); if (!next.length) onMessage('', []); } else if (ids.length >= MAX_NOTICES) notify(`एका संदेशात जास्तीत जास्त ${MAX_NOTICES} सूचना निवडा.`); else setIds([...ids, id]); };
  const toggleGroup = group => setGroupTicks(groupTicks.includes(group) ? groupTicks.filter(g => g !== group) : [...groupTicks, group]);
  return <section className="school-panel workflow-panel notice-picker">
    <h2>{t('1. Tick the notice', '१. सूचनेवर खूण करा')}</h2>
    {noticeBank.map((group, i) => <details key={group.title} open={i === 0 || group.items.some(item => ids.includes(item.id)) || undefined}><summary><strong>{group.title}</strong>{group.items.some(item => ids.includes(item.id)) ? ' ✓' : ''}</summary><div className="tick-grid">{group.items.map(item => <label key={item.id}><input type="checkbox" checked={ids.includes(item.id)} onChange={() => tick(item.id)} /><span>{item.label}</span></label>)}</div></details>)}
    {chosen.length > 0 && (needs('दिनांक') || needs('वेळ') || needs('तपशील')) && <div className="form-grid notice-fields">
      {needs('दिनांक') && <label>{t('Notice date', 'सूचनेतील दिनांक')}<input aria-label="Notice date" type="date" value={date} onChange={e => setDate(e.target.value)} /></label>}
      {needs('वेळ') && <label>{t('Notice time', 'सूचनेतील वेळ')}<input aria-label="Notice time" type="time" value={time} onChange={e => setTime(e.target.value)} /></label>}
      {chosen.filter(item => item.detail).map(item => <label key={item.id}>{item.detail}<input aria-label={`Detail ${item.label}`} maxLength={80} value={details[item.id] || ''} onChange={e => setDetails({ ...details, [item.id]: e.target.value })} /></label>)}
    </div>}
    {result.missing.length > 0 && <p role="status" className="import-warning">{t('Fill first: ', 'आधी भरा: ')}{result.missing.join(', ')}</p>}
    <h2>{t('2. Tick the classes', '२. वर्गांवर खूण करा')}</h2>
    <div className="tick-grid"><label><input type="checkbox" checked={groups.length > 0 && groupTicks.length === groups.length} onChange={e => setGroupTicks(e.target.checked ? groups : [])} /><span>{t('All classes', 'सर्व वर्ग')}</span></label>{groups.map(group => <label key={group}><input type="checkbox" checked={groupTicks.includes(group)} onChange={() => toggleGroup(group)} /><span>इयत्ता {group}</span></label>)}</div>
  </section>;
}
