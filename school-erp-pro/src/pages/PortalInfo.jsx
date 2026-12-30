import {useState} from 'react';
import {PageHeading,EmptyState} from '../design/SchoolUI';
import {useLanguage} from '../design/language';
import {readStored} from '../storage';
import {useSharedRecords} from '../backend/useSharedRecords';
import {notify} from '../components/Feedback';
import './Campus.css';
import {SCHOOL_INFO_BY_TITLE,SCHOOL_INFO_SECTIONS} from '../services/schoolInfoContent';

// Default Marathi content (UDISE 2026-27) for every school-info page, so
// pages are never blank; office-written text always wins when saved.
function defaultInfo(title){return SCHOOL_INFO_BY_TITLE[title]||'';}

function Editor({id,title,onDone}){const {t}=useLanguage(),[rows,save,connection]=useSharedRecords('settings','erp_pro_info_pages',{kind:'info_page'}),old=rows.find(r=>r.id===id),[text,setText]=useState(null),value=text??old?.text??defaultInfo(title);
 const submit=async e=>{e.preventDefault();if(!value.trim())return notify(t('Write the information first.','आधी माहिती लिहा.'));if(await save([...rows.filter(r=>r.id!==id),{...(old||{createdAt:new Date().toISOString()}),id,title,text:value.trim(),updatedAt:new Date().toISOString()}])){notify(t('Saved.','माहिती जतन झाली.'));onDone();}};
 return <form className="campus-form" onSubmit={submit}><label className="wide"><span>{t('Information','माहिती')}</span><textarea rows={12} value={value} onChange={e=>setText(e.target.value)}/></label>{connection?.status&&<p role="status" className="campus-hint">{connection.status}</p>}<div className="campus-submit"><button className="school-primary" disabled={connection?.busy}>{t('Save','जतन करा')}</button><button type="button" onClick={onDone}>{t('Cancel','रद्द करा')}</button></div></form>;}

export default function PortalInfo({title='School Information',titleMr='शाळेची माहिती',settings={},role}){
 const {t}=useLanguage(),[editing,setEditing]=useState(false),id='info-'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-'),saved=readStored('erp_pro_info_pages',[]).find(r=>r.id===id),denied=title.startsWith('Access not granted'),admin=['Super Admin','Admin'].includes(role)&&!denied;
 const allSections=title==='School Information'&&!saved;
 return <div className="core-page campus-page"><PageHeading title={t(title,titleMr)} description={settings.schoolName}/>{!denied&&<section className="school-panel campus-register">{!editing&&<div className="campus-bar"><button onClick={()=>window.print()}>Print / प्रिंट करा</button></div>}{admin&&!editing&&<div className="campus-bar"><button className="school-primary" onClick={()=>setEditing(true)}>{t('Edit information','माहिती बदला')}</button></div>}{editing?<Editor id={id} title={title} onDone={()=>setEditing(false)}/>:saved?<p className="info-text">{saved.text}</p>:allSections?SCHOOL_INFO_SECTIONS.map(([heading,text])=><div key={heading} className="info-section"><h3>{heading}</h3><p className="info-text">{text}</p></div>):defaultInfo(title)?<p className="info-text">{defaultInfo(title)}</p>:<EmptyState compact icon="cap" title={t('No information written yet','अजून माहिती लिहिलेली नाही')} description={admin?'':t('The school office will add it.','शाळा कार्यालय ही माहिती भरेल.')}/>}</section>}</div>;
}
