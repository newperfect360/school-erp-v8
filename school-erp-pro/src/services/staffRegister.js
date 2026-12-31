import { escapeHtml } from './html.js';
export const staffRegisterCss=`@page{size:A4 landscape;margin:8mm}body{font-family:Arial,'Noto Sans Devanagari',sans-serif;color:#111}.sr-page{page-break-after:always}.sr-page:last-child{page-break-after:auto}.sr-head{text-align:center}.sr-head h1{font-size:17px;margin:2px}.sr-head h2{font-size:15px;margin:2px}.sr-head p{margin:2px;font-size:12px}table.sr{border-collapse:collapse;width:100%;table-layout:fixed}table.sr th,table.sr td{border:1px solid #333;padding:2px;font-size:10px;text-align:center;vertical-align:middle}table.sr td.lbl{background:#f6d7d7;font-weight:700;text-align:right;width:11%}table.sr td.name{font-weight:700;font-size:11px;height:34px}table.sr tr.day td{height:17px}table.sr tr.sun td{background:#eee}table.sr img{max-height:15px;max-width:90%;object-fit:contain}.sr-foot{display:flex;justify-content:space-between;margin-top:14px;font-size:12px}`;
const MONTHS=['जानेवारी','फेब्रुवारी','मार्च','एप्रिल','मे','जून','जुलै','ऑगस्ट','सप्टेंबर','ऑक्टोबर','नोव्हेंबर','डिसेंबर'];
const DAYS=['रविवार','सोमवार','मंगळवार','बुधवार','गुरुवार','शुक्रवार','शनिवार'];
export const monthDays=month=>{const[y,m]=String(month).split('-').map(Number);if(!y||!m)return[];const n=new Date(y,m,0).getDate();return Array.from({length:n},(_,i)=>{const d=new Date(y,m-1,i+1);return{date:`${y}-${String(m).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`,day:i+1,weekday:DAYS[d.getDay()],sunday:d.getDay()===0};});};
export const fmtDate=v=>{const m=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${m[3]}-${m[2]}-${m[1]}`:(v||'');};
const sig=s=>/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(s?.signature||'')?`<img src="${s.signature}" alt="सही">`:'';
export function renderStaffRegister(staff=[],month,school={},records=[]){
 const days=monthDays(month),[y,m]=String(month).split('-').map(Number);
 const rec=(s,date)=>records.find(r=>(r.employeeId===s.id||r.employeeName===s.name)&&r.date===date);
 const chunks=[];for(let i=0;i<Math.max(staff.length,1);i+=8)chunks.push(staff.slice(i,i+8));
 return chunks.map((group,pi)=>{
  const detail=(label,get)=>`<tr><td class="lbl">${label}</td>${group.map(s=>`<td colspan="2">${escapeHtml(get(s)||'')}</td>`).join('')}</tr>`;
  const rows=days.map(d=>`<tr class="day${d.sunday?' sun':''}"><td class="lbl">${d.day} ${escapeHtml(d.weekday)}</td>${group.map(s=>{const r=rec(s,d.date);if(!r)return'<td></td><td></td>';if(/absent|leave/i.test(r.status||''))return`<td colspan="2">${/leave/i.test(r.status)?'रजा':'गैरहजर'}</td>`;return`<td>${sig(s)||'✓'}</td><td>${r.outTime?sig(s)||'✓':''}</td>`;}).join('')}</tr>`).join('');
  const totals=group.map(s=>{const rs=days.map(d=>rec(s,d.date)).filter(Boolean);return{present:rs.filter(r=>/present|late/i.test(r.status||'')).length,leave:rs.filter(r=>/leave|absent/i.test(r.status||'')).length};});
  return `<section class="sr-page"><div class="sr-head"><p>${escapeHtml(school.institution||school.sansthaName||'')}</p><h1>${escapeHtml(school.schoolName||school.name||'')}</h1><h2>कर्मचारी हजेरी रजिस्टर — ${MONTHS[m-1]||''} ${y||''}</h2></div>
  <table class="sr"><tr><td class="lbl">अनु. क्र.</td>${group.map((s,i)=>`<td colspan="2">${pi*8+i+1}</td>`).join('')}</tr>
  <tr><td class="lbl">कर्मचाऱ्याचे नाव</td>${group.map(s=>`<td colspan="2" class="name">${escapeHtml(s.name||'')}</td>`).join('')}</tr>
  ${detail('जन्म तारीख',s=>fmtDate(s.dateOfBirth||s.dob))}
  ${detail('हुद्दा',s=>s.designation)}
  ${detail('नौकरीची आरंभिची तारीख',s=>fmtDate(s.joiningDate))}
  ${detail('नेमणूक तारीख',s=>fmtDate(s.appointmentDate||s.joiningDate))}
  ${detail('पगार',s=>s.salary)}
  <tr><td class="lbl">वेळ व स्वाक्षरी</td>${group.map(()=>'<td>सकाळ</td><td>दुपार</td>').join('')}</tr>
  ${rows}
  <tr><td class="lbl">एकूण उपस्थित दिवस</td>${totals.map(t=>`<td colspan="2">${t.present||''}</td>`).join('')}</tr>
  <tr><td class="lbl">रजा / गैरहजर दिवस</td>${totals.map(t=>`<td colspan="2">${t.leave||''}</td>`).join('')}</tr></table>
  <div class="sr-foot"><span>तयार करणारा : ________________</span><span>मुख्याध्यापक / प्राचार्य सही : ________________</span></div></section>`;
 }).join('');
}
