import {useContext,useEffect,useState} from 'react';
import {useLanguage} from '../design/language';
import {PageHeading,EmptyState} from '../design/SchoolUI';
import {readStored,localDate} from '../storage';
import {lifecycleActive} from '../services/studentLifecycle';
import {academicYears,currentAcademicYear} from '../services/academicYears';
import {reportGroups,reportContext,startReport,customFields,mrValue,niceDate} from '../services/schoolReports';
import {exportRows} from '../services/excel';
import {tablePdf} from '../services/tablePdf';
import {sharePdf} from '../services/pdf';
import {notify} from '../components/Feedback';
import {CommunicationSession} from '../backend/CommunicationSession';
import './Campus.css';

const LIMIT=200;
const find=id=>{for(const g of reportGroups){const r=g.reports.find(x=>x.id===id);if(r)return [g,r];}return [reportGroups[0],reportGroups[0].reports[0]];};
export default function Reports({reportType='Custom',settings={}}){
 const {t}=useLanguage(),session=useContext(CommunicationSession),open=m=>!session?.modules||session.modules.includes(m)||session.modules.includes('*')||['Super Admin','Admin','Headmaster'].includes(session.role);
 const groups=reportGroups.filter(g=>open(g.module)),[id,setId]=useState(startReport[reportType]||'overview'),[className,setClass]=useState(''),[division,setDivision]=useState(''),[month,setMonth]=useState(id==='overview'?localDate().slice(0,7):''),[date,setDate]=useState(localDate()),[year,setYear]=useState(currentAcademicYear()),[examChoice,setExam]=useState(null),[fields,setFields]=useState(['name','class','rollNo','mobile']),[query,setQuery]=useState(''),[busy,setBusy]=useState(false),[,refresh]=useState(0);
 useEffect(()=>{const f=()=>refresh(v=>v+1);window.addEventListener('school-data-changed',f);return()=>window.removeEventListener('school-data-changed',f);},[]);
 const [wanted,chosen]=find(id),allowed=open(wanted.module),group=allowed?wanted:groups[0],report=allowed?chosen:groups[0]?.reports[0];
 const students=readStored('erp_pro_students',[]).filter(lifecycleActive),classes=[...new Set(students.map(s=>String(s.className||'')).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})),divisions=[...new Set(students.filter(s=>!className||String(s.className)===className).map(s=>String(s.division||'')).filter(Boolean))].sort();
 const exams=[...new Set(readStored('erp_pro_results',[]).filter(r=>!r.archivedAt&&(!r.academicYear||r.academicYear===year)).map(r=>r.exam).filter(Boolean))],exam=exams.includes(examChoice)?examChoice:exams.at(-1)||'';
 const uses=k=>report?.filters.includes(k),data=(()=>{if(!report)return {columns:[],rows:[]};const c=reportContext({read:readStored,active:lifecycleActive,today:localDate(),className:uses('class')?className:'',division:uses('class')?division:'',month:uses('month')?month:'',date,exam:uses('exam')?exam:'',year});return report.run(c,open,fields);})();
 const rows=query.trim()?data.rows.filter(r=>r.join(' ').toLowerCase().includes(query.trim().toLowerCase())):data.rows,total=query.trim()?null:data.total;
 const subtitle=[uses('year')&&'शैक्षणिक वर्ष '+year,uses('class')&&(className?`वर्ग ${className}${division?'-'+division:''}`:'सर्व वर्ग'),uses('exam')&&exam&&mrValue(exam),uses('month')&&month&&`महिना ${month.slice(5)}/${month.slice(0,4)}`,uses('date')&&'दिनांक '+niceDate(date)].filter(Boolean).join(' · ');
 const file=`${report?.id}_${localDate()}`,excel=()=>exportRows([...rows,...(total?[total]:[])].map(r=>Object.fromEntries(data.columns.map((c,i)=>[c.label,c.right&&/^-?\d+(\.\d+)?$/.test(r[i])?Number(r[i]):r[i]]))),file+'.xlsx',data.columns.map(c=>c.label));
 const pdf=async()=>{setBusy(true);try{await new Promise(r=>setTimeout(r,30));await sharePdf(await tablePdf({settings,title:report.mr,subtitle,columns:data.columns,rows,total,note:[data.note,`अहवाल दिनांक: ${niceDate(localDate())}`].filter(Boolean).join('\n')}),file+'.pdf');}catch(error){notify(error.message);}finally{setBusy(false);}};
 const pick=next=>{setId(next);setQuery('');if(next==='overview'&&!month)setMonth(localDate().slice(0,7));};
 if(!report)return <div className="core-page"><EmptyState icon="chart" title={t('No reports for this role','या भूमिकेसाठी अहवाल नाहीत')} description=""/></div>;
 return <div className="core-page campus-page reports-page"><PageHeading title={t('Reports','अहवाल')} description={t('Choose a report, set the filters and download it.','अहवाल निवडा, वर्ग किंवा महिना ठरवा आणि PDF किंवा Excel घ्या.')}/>
  <section className="school-panel campus-register report-choose"><div className="report-groups" role="group" aria-label={t('Report section','अहवाल विभाग')}>{groups.map(g=><button key={g.key} aria-pressed={g===group} onClick={()=>pick(g.reports[0].id)}>{g.mr}</button>)}</div>
   <div className="campus-form report-filters"><label className="report-name"><span>{t('Report','अहवाल')}</span><select value={report.id} onChange={e=>pick(e.target.value)}>{group.reports.map(r=><option key={r.id} value={r.id}>{r.mr}</option>)}</select></label>
    {uses('class')&&<><label><span>{t('Class','इयत्ता')}</span><select value={className} onChange={e=>{setClass(e.target.value);setDivision('');}}><option value="">{t('All classes','सर्व वर्ग')}</option>{classes.map(c=><option key={c}>{c}</option>)}</select></label>{divisions.length>1&&<label><span>{t('Division','तुकडी')}</span><select value={division} onChange={e=>setDivision(e.target.value)}><option value="">{t('All','सर्व')}</option>{divisions.map(d=><option key={d}>{d}</option>)}</select></label>}</>}
    {uses('exam')&&<label><span>{t('Exam','परीक्षा')}</span><select value={exam} onChange={e=>setExam(e.target.value)}>{exams.length?exams.map(x=><option key={x} value={x}>{mrValue(x)}</option>):<option value="">{t('No marks entered','गुण भरलेले नाहीत')}</option>}</select></label>}
    {uses('year')&&<label><span>{t('Academic year','शैक्षणिक वर्ष')}</span><select value={year} onChange={e=>setYear(e.target.value)}>{academicYears().map(y=><option key={y.id}>{y.id}</option>)}</select></label>}
    {uses('month')&&<label><span>{t('Month (blank = all)','महिना (रिकामा = सर्व)')}</span><input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label>}
    {uses('date')&&<label><span>{t('Date','दिनांक')}</span><input type="date" value={date} max={localDate()} onChange={e=>e.target.value&&setDate(e.target.value)}/></label>}
    <label><span>{t('Search','शोधा')}</span><input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    {uses('fields')&&<fieldset className="wide report-fields"><legend>{t('Columns','कोणती माहिती हवी')}</legend>{customFields.map(([k,l])=><label key={k}><input type="checkbox" checked={fields.includes(k)} onChange={e=>setFields(e.target.checked?[...fields,k]:fields.length>1?fields.filter(x=>x!==k):fields)}/>{l}</label>)}</fieldset>}</div></section>
  <section className="school-panel campus-register"><div className="campus-bar"><div><h2 className="report-title">{report.mr}</h2><p className="campus-hint">{[subtitle,`${rows.length} नोंदी`].filter(Boolean).join(' · ')}</p></div>{rows.length>0&&<span className="campus-files"><button className="school-primary" disabled={busy} onClick={pdf}>{busy?t('Preparing…','तयार होत आहे…'):'PDF'}</button><button onClick={excel}>Excel</button></span>}</div>
   {rows.length?<div className="campus-table"><table><thead><tr>{data.columns.map(c=><th key={c.label} className={c.right?'right':undefined}>{c.label}</th>)}</tr></thead><tbody>{rows.slice(0,LIMIT).map((r,i)=><tr key={i}>{r.map((v,n)=><td key={n} data-label={data.columns[n].label} className={data.columns[n].right?'right':undefined}>{v}</td>)}</tr>)}</tbody>{total&&<tfoot><tr>{total.map((v,i)=><td key={i} data-label={data.columns[i].label} className={data.columns[i].right?'right':undefined}><strong>{v}</strong></td>)}</tr></tfoot>}</table></div>:<EmptyState compact icon="chart" title={t('No records for this report','या अहवालासाठी नोंदी नाहीत')} description={t('Change the filters, or add the records in that section first.','वर्ग, महिना किंवा वर्ष बदलून पाहा. नोंदी भरल्या नसतील तर आधी त्या विभागात भरा.')}/>}
   {rows.length>LIMIT&&<p className="campus-hint">{t(`Showing the first ${LIMIT}. PDF and Excel include all.`,`पहिल्या ${LIMIT} नोंदी दिसत आहेत. PDF व Excel मध्ये सर्व येतील.`)}</p>}{data.note&&rows.length>0&&<p className="campus-hint">{data.note}</p>}</section></div>;
}
