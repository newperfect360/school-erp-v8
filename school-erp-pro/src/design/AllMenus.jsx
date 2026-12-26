import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon';
import { useLanguage } from './language';

// The same menu groups as the website header, laid out for a thumb.
export default function AllMenus({ groups, onOpen, onClose, onLogout }) {
  const { t } = useLanguage(), [query, setQuery] = useState(''), panel = useRef(null), sections = useRef({});
  useEffect(() => { const before = document.activeElement, overflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; panel.current?.focus(); const key = e => e.key === 'Escape' && onClose(); document.addEventListener('keydown', key); return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', key); before?.focus?.(); }; }, [onClose]);
  const wanted = query.trim().toLowerCase(), shown = groups.map(g => ({ ...g, items: wanted ? g.items.filter(i => `${i.en} ${i.mr} ${g.en} ${g.mr}`.toLowerCase().includes(wanted)) : g.items })).filter(g => g.items.length), total = groups.reduce((n, g) => n + g.items.length, 0);
  return <div className="all-menus" role="dialog" aria-modal="true" aria-label={t('All menus', 'सर्व मेनू')} ref={panel} tabIndex={-1}>
    <header><div className="all-menus-title"><h2>{t('All menus', 'सर्व मेनू')} <span>{total}</span></h2><button aria-label={t('Close', 'बंद करा')} onClick={onClose}><Icon name="close" size={24} /></button></div>
      <label className="all-menus-search"><Icon name="search" size={19} /><input type="search" aria-label={t('Search menus', 'मेनू शोधा')} placeholder={t('Search menus, e.g. bonafide', 'मेनू शोधा, उदा. बोनाफाईड')} value={query} onChange={e => setQuery(e.target.value)} /></label>
      {!wanted && <div className="all-menus-jump">{groups.map(g => <button key={g.en} onClick={() => sections.current[g.en]?.scrollIntoView({ block: 'start' })}>{t(g.en, g.mr)}</button>)}</div>}</header>
    <div className="all-menus-body">{shown.length ? shown.map(g => <section key={g.en} ref={node => { sections.current[g.en] = node; }}><h3><i><Icon name={g.icon} size={19} /></i>{t(g.en, g.mr)}</h3><div>{g.items.map((i, n) => <button key={`${i.en}-${n}`} data-nav={i.page} onClick={() => onOpen(i.page, i.options)}>{t(i.en, i.mr)}</button>)}</div></section>) : <p className="all-menus-empty">{t('No menu matches this search.', 'या नावाचा मेनू सापडला नाही. दुसरा शब्द वापरून पाहा.')}</p>}
      <button className="all-menus-logout" onClick={onLogout}><Icon name="logout" size={19} />{t('Sign out', 'बाहेर पडा')}</button></div>
  </div>;
}
