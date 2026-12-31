import { escapeHtml as esc } from "./html.js";
import { displayGrNo } from "./grNumber.js";
import { aggregateResults } from "./results.js";
import { qrImage } from "../qr.js";
import { buildVerifyUrl } from "./verifyQr.js";
import { dateWords } from "./officialForms.js";
import { fixMarathiSurname } from "./bilingualStudent.js";

const examNames={'Annual Exam':'वार्षिक परीक्षा','Semester':'सत्र परीक्षा'};
const CODES=[[/marathi|मराठी/i,'01'],[/hindi|हिंदी/i,'15'],[/english|इंग्रजी/i,'17'],[/math|गणित/i,'71'],[/science|विज्ञान/i,'72'],[/social|समाज/i,'73'],[/physical|शारीरिक/i,'P1']];
const subjectCode=n=>CODES.find(([re])=>re.test(n||''))?.[1]||'—';
const subjectDisplayName=n=>String(n||'').toUpperCase();
const schoolIndexNo=s=>Number(s?.className)>=11?'56.01.091':'56.09.025';
const ONES=['ZERO','ONE','TWO','THREE','FOUR','FIVE','SIX','SEVEN','EIGHT','NINE','TEN','ELEVEN','TWELVE','THIRTEEN','FOURTEEN','FIFTEEN','SIXTEEN','SEVENTEEN','EIGHTEEN','NINETEEN'];const TENS=['','','TWENTY','THIRTY','FORTY','FIFTY','SIXTY','SEVENTY','EIGHTY','NINETY'];
const marksInWords=v=>{const n=Math.round(Number(v));if(n<20)return ONES[n];if(n<100)return TENS[Math.floor(n/10)]+(n%10?' '+ONES[n%10]:'');if(n<1000)return ONES[Math.floor(n/100)]+' HUNDRED'+(n%100?' AND '+marksInWords(n%100):'');return String(n);};
const MONTHS=['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
const dobInWords=d=>{const m=String(d||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m)return '';const y=+m[1];return `${marksInWords(+m[3])} ${MONTHS[+m[2]-1]} ${y>=2000?'TWO THOUSAND'+(y%100?' '+marksInWords(y%100):''):marksInWords(y)}`;};
const resultGrade=p=>p>=75?'DISTINCTION':p>=60?'FIRST':p>=45?'SECOND':p>=35?'PASS':'—';
const img=(src,cls,alt)=>/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(src||'')?`<img class="${cls}" src="${src}" alt="${esc(alt)}">`:'';
const DEFAULT_SUBJECTS=['मराठी','हिंदी','इंग्रजी','गणित','विज्ञान व तंत्रज्ञान','समाजशास्त्र','आरोग्य व शारीरिक शिक्षण'];
// ११वी/१२वी शाळेचे विषय (मालक यादी 2026-12-31)
const ARTS_SUBJECTS=['इंग्रजी','हिंदी','इतिहास','समाजशास्त्र','राज्यशास्त्र','भूगोल','पर्यावरण','शारीरिक शिक्षण'];
export function renderMarksheetHtml(student,settings,rows=[],extras={}){
 const s=settings||{}; const exam=extras.exam||'Annual Exam', year=extras.academic_year||student.academicYear||'2026-27';
 const list=rows.length?rows:(Number(student.className)>=11?ARTS_SUBJECTS:DEFAULT_SUBJECTS).map(subject=>({subject,component:'Theory',obtainedMarks:'',maxMarks:100}));
 const summary=rows.length?aggregateResults(rows):{total:0,max:0,percentage:0,pass:false};
 const qr=qrImage(buildVerifyUrl({school:s,doc:'गुणपत्रक',student,date:extras.issue_date,extra:`${exam} ${year}`}));
 const photo=student.photo||student.photoUrl||'';
 return `<div class="ms"><header>${img(s.logo,'ms-logo','शाळा लोगो')}<div class="ms-h"><p>${esc(s.sansthaName||'')}</p><h1>${esc(s.schoolName||'')}</h1><p>${esc(String(s.address||'नायगाव (भिकापूर), ता. जि. छत्रपती संभाजीनगर').replace(/ता\.?\s*जि\.?\s*औरंगाबाद/g,'ता. जि. छत्रपती संभाजीनगर').replace(/औरंगाबाद(?=\s*$)/,'छत्रपती संभाजीनगर'))} · UDISE: ${esc(s.udise||'27190113523')}</p><h2>गुणपत्रक तथा प्रमाणपत्र / STATEMENT OF MARKS CUM CERTIFICATE</h2><p>${esc(examNames[exam]||exam)} · ${esc(year)}</p></div><span class="ms-right">${img(qr,'ms-qr','पडताळणी QR')}${photo?img(photo,'ms-photo','विद्यार्थ्याचा फोटो'):'<span class="ms-photo ms-empty">फोटो</span>'}</span></header>
 <table class="ms-info"><tr><td>विद्यार्थी / CANDIDATE</td><td><b>${esc(student.student_name_en||student.name||'')}</b><br><b>${esc(fixMarathiSurname(student.student_name_mr||student.name_mr||''))}</b></td><td>आईचे नाव / MOTHER</td><td>${esc(student.motherName||'')}<br>${esc(fixMarathiSurname(student.mother_name_mr||''))}</td></tr>
 <tr><td>इयत्ता/तुकडी</td><td>${esc(student.className)}/${esc(student.division||'A')}</td><td>हजेरी क्र.</td><td>${esc(student.rollNo||'')}</td></tr>
 <tr><td>GR नंबर</td><td>${esc(displayGrNo(student))}</td><td>PEN नंबर (UDISE)</td><td>${esc(student.pen||student.penNumber||'')}</td></tr>
 <tr><td>शाळा सांकेतिकांक</td><td>${schoolIndexNo(student)}</td><td>UDISE</td><td>${esc(s.udise||'27190113523')}</td></tr>
 <tr><td>जन्मतारीख / DOB</td><td>${esc(String(student.dob||'').split('-').reverse().join('/'))}</td><td>अक्षरी / IN WORDS</td><td>दिनांक ${esc(dateWords(student.dob))}<br>${esc(dobInWords(student.dob))}</td></tr></table>
 <table class="ms-marks"><thead><tr><th>CODE</th><th>SUBJECT / विषय</th><th>MAX</th><th>OBTAINED</th><th>IN WORDS</th></tr></thead><tbody>
 ${list.map(r=>`<tr><td>${subjectCode(r.subject)}</td><td>${esc(subjectDisplayName(r.subject))}${r.component&&r.component!=='Theory'?` (${esc(r.component)})`:''}</td><td>${esc(r.maxMarks??'')}</td><td>${r.obtainedMarks===''||r.obtainedMarks==null?'—':String(r.obtainedMarks).padStart(3,'0')}</td><td>${r.obtainedMarks===''||r.obtainedMarks==null?'':esc(marksInWords(r.obtainedMarks))}</td></tr>`).join('')}
 </tbody></table>
 <p class="ms-total">एकूण / TOTAL: <b>${rows.length?`${summary.total}/${summary.max}`:'—'}</b> · टक्केवारी: <b>${rows.length?summary.percentage+'%':'—'}</b> · श्रेणी: ${rows.length?esc(resultGrade(summary.percentage)):'—'} · निकाल: <b>${rows.length?(summary.pass?'उत्तीर्ण / PASS':'अनुत्तीर्ण / FAIL'):'—'}</b></p>
 ${rows.length?'':'<p class="ms-note">या परीक्षेचे गुण अजून भरलेले नाहीत — गुण भरल्यानंतर गुणपत्रक तयार होईल.</p>'}
 <p>निकाल दिनांक: <b>${esc(extras.result_date||extras.issue_date||'…………')}</b> · टक्केवारी: <b>${rows.length?summary.percentage+'%':'—'}</b> · गुणानुक्रमांक: <b>${esc(extras.rank??'')}</b> · शाळा सुरू होण्याची दिनांक: <b>${esc(extras.reopen_date||s.reopenDate||'…………')}</b></p>
 <p>हे शाळेचे स्वतःचे गुणपत्रक आहे.</p>
 <div class="ms-sign"><span>${img(s.classTeacherSignature,'ms-sigimg','वर्गशिक्षक सही')}<br>वर्गशिक्षक सही<br>${esc(s.classTeacherName||'')}</span><span>${img(s.headmasterSignature,'ms-sigimg','मुख्याध्यापक सही')}<br>${Number(student.className)>=11?'प्राचार्य':'मुख्याध्यापक'} सही व शिक्का<br>${esc(s.headmasterName||'')}</span></div>
 <p class="ms-note">हे प्रमाणपत्र संगणकाद्वारे तयार करण्यात आले आहे, त्यामुळे प्रत्यक्ष सहीची आवश्यकता नाही.</p></div>`;
}
export const marksheetCss=`@page{size:A4 portrait;margin:12mm}.ms{background:#fff;color:#111;font-family:"Nirmala UI","Noto Sans Devanagari",sans-serif;width:186mm;margin:0 auto}.ms header{display:flex;gap:4mm;align-items:flex-start;text-align:center}.ms-logo{width:18mm;height:18mm;object-fit:contain;flex:none}.ms-h{flex:1}.ms-h h1{font-size:17pt;margin:1mm 0}.ms-h h2{font-size:13pt;margin:2mm 0}.ms-h p{margin:0}.ms-right{display:flex;flex-direction:column;gap:2mm;align-items:center;flex:none}.ms-qr{width:22mm;height:22mm;background:#fff;padding:1.5mm;border:1px solid #d7deea}.ms-photo{width:28mm;height:36mm;aspect-ratio:35/45;object-fit:cover;object-position:center 40%;border:1px solid #333}.ms-empty{display:flex;align-items:center;justify-content:center;color:#888}.ms table{border-collapse:collapse;width:100%;margin-top:4mm}.ms td,.ms th{border:1px solid #333;padding:1.6mm 2mm}.ms-marks th{background:#e8eef7}.ms-total{font-size:12pt;margin-top:4mm}.ms-sign{display:flex;justify-content:space-between;gap:10mm;margin-top:6mm;font-weight:600;text-align:center}.ms-sign span{min-width:45mm}.ms-sigimg{display:block;height:16mm;max-width:45mm;object-fit:contain;margin:0 auto}.ms-note{font-size:9pt;color:#555}@media screen{body{margin:0;padding:12px;background:#eef1ee}.ms{padding:8mm}}`;
