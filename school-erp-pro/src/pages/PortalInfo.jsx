import {useState} from 'react';
import {PageHeading,EmptyState} from '../design/SchoolUI';
import {useLanguage} from '../design/language';
import {readStored} from '../storage';
import {useSharedRecords} from '../backend/useSharedRecords';
import {notify} from '../components/Feedback';
import './Campus.css';

function Editor({id,title,onDone}){const {t}=useLanguage(),[rows,save,connection]=useSharedRecords('settings','erp_pro_info_pages',{kind:'info_page'}),old=rows.find(r=>r.id===id),[text,setText]=useState(null),value=text??old?.text??'';
 const submit=async e=>{e.preventDefault();if(!value.trim())return notify(t('Write the information first.','आधी माहिती लिहा.'));if(await save([...rows.filter(r=>r.id!==id),{...(old||{createdAt:new Date().toISOString()}),id,title,text:value.trim(),updatedAt:new Date().toISOString()}])){notify(t('Saved.','माहिती जतन झाली.'));onDone();}};
 return <form className="campus-form" onSubmit={submit}><label className="wide"><span>{t('Information','माहिती')}</span><textarea rows={10} value={value} onChange={e=>setText(e.target.value)}/></label>{connection?.status&&<p role="status" className="campus-hint">{connection.status}</p>}<div className="campus-submit"><button className="school-primary" disabled={connection?.busy}>{t('Save','जतन करा')}</button><button type="button" onClick={onDone}>{t('Cancel','रद्द करा')}</button></div></form>;}
export default function PortalInfo({title='School Information',titleMr='शाळेची माहिती',settings={},role}){
 const {t}=useLanguage(),[editing,setEditing]=useState(false),id='info-'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-'),saved=readStored('erp_pro_info_pages',[]).find(r=>r.id===id),denied=title.startsWith('Access not granted'),admin=['Super Admin','Admin'].includes(role)&&!denied;
 return <div className="core-page campus-page"><PageHeading title={t(title,titleMr)} description={settings.schoolName}/>{!denied&&<section className="school-panel campus-register">{admin&&!editing&&<div className="campus-bar"><button className="school-primary" onClick={()=>setEditing(true)}>{saved?t('Edit information','माहिती बदला'):t('Write information','माहिती लिहा')}</button></div>}{editing?<Editor id={id} title={titleMr} onDone={()=>setEditing(false)}/>:saved?<p className="info-text">{saved.text}</p>:<EmptyState compact icon="cap" title={t('No information written yet','अजून माहिती लिहिलेली नाही')} description={admin?'':t('The school office will add it.','शाळा कार्यालय ही माहिती भरेल.')}/>}</section>}</div>;
}
