// Campus office registers: definitions plus the calculations behind them.
const o=(...pairs)=>pairs.map(p=>p.split('|'));
export const stages=o('Pre-primary|पूर्व प्राथमिक (बालवाडी)','Primary|प्राथमिक','Secondary|माध्यमिक','Higher Secondary|उच्च माध्यमिक','College|महाविद्यालय','Other|इतर');
const f=(key,en,mr,type='text',more={})=>({key,en,mr,type,...more});
const need={required:true},wide={wide:true},side={extra:true};
// open: readable by every campus role. Everything else is stored where only administrators can read it.
export const registers={
 units:{en:'Campus Units',mr:'संकुलातील शाखा',icon:'school',collection:'settings',storageKey:'erp_pro_campus_units',kind:'campus_unit',open:true,add:['Add unit','शाखा जोडा'],
  hint:['Each unit owns some classes. Its students, attendance and dues are counted from them.','प्रत्येक शाखेला तिचे वर्ग द्या. त्या वर्गांवरून विद्यार्थी, उपस्थिती व बाकी आपोआप मोजली जाते.'],
  fields:[f('name','Unit name','शाखेचे नाव','text',need),f('stage','Stage','विभाग','select',{...need,options:stages}),f('classes','Classes (comma separated)','वर्ग (उदा. 5,6,7 किंवा 9-B)','text',need),f('udise','UDISE','UDISE'),f('head','Head','प्रमुख / मुख्याध्यापक'),f('medium','Medium','माध्यम','text',side),f('shift','Shift','सत्र','text',{...side,list:['सकाळ','दुपार','पूर्ण दिवस']}),f('phone','Phone','दूरध्वनी','text',side)]},
 enquiries:{en:'Admission Enquiries',mr:'प्रवेश चौकशी',icon:'users',collection:'parents',storageKey:'erp_pro_enquiries',kind:'admission_enquiry',add:['New enquiry','नवीन चौकशी'],date:'date',status:'status',
  hint:['From first enquiry to admission, with the next follow-up date.','पहिल्या चौकशीपासून प्रवेशापर्यंतची नोंद व पुढील संपर्काची तारीख.'],
  fields:[f('date','Enquiry date','चौकशी दिनांक','date',{...need,today:true}),f('name','Child name','मुलाचे / मुलीचे नाव','text',need),f('parent','Parent name','पालकाचे नाव','text',need),f('mobile','Mobile','मोबाईल','tel',need),f('forClass','For class','कोणत्या वर्गासाठी','text',need),f('previousSchool','Previous school','पूर्वीची शाळा','text',side),f('followUp','Next follow-up','पुढील संपर्क दिनांक','date'),f('status','Status','स्थिती','select',{...need,options:o('New|नवीन','Follow-up|संपर्क सुरू','Admitted|प्रवेश झाला','Closed|बंद')}),f('note','Note','शेरा','textarea',{...wide,...side})]},
 feeStructure:{en:'Fee Structure',mr:'शुल्क रचना',icon:'wallet',collection:'fees',storageKey:'erp_pro_fee_structure',kind:'fee_structure',add:['Add fee','शुल्क जोडा'],
  hint:['Set the yearly fee for each class. Use the same fee name on receipts, so that dues are counted correctly.','वर्गानुसार वार्षिक शुल्क ठरवा. पावतीवर शुल्काचे नाव तेच वापरा, म्हणजे बाकी बरोबर मोजली जाईल.'],
  fields:[f('type','Fee name','शुल्काचे नाव','text',{...need,list:['Tuition','प्रवेश शुल्क','सत्र शुल्क','परीक्षा शुल्क','संगणक शुल्क','वाहतूक शुल्क','वसतिगृह शुल्क']}),f('classes','Classes (comma separated)','वर्ग (उदा. 5,6,7)','text',need),f('amount','Amount','रक्कम','money',need),f('dueDate','Last date','शेवटची तारीख','date'),f('feeYear','Academic year','शैक्षणिक वर्ष','year',need)]},
 concessions:{en:'Fee Concessions',mr:'शुल्क सवलत',icon:'wallet',collection:'fees',storageKey:'erp_pro_fee_concessions',kind:'fee_concession',add:['Add concession','सवलत जोडा'],
  hint:['The concession is reduced from the student’s dues.','ही रक्कम त्या विद्यार्थ्याच्या बाकीतून कमी होते.'],
  fields:[f('studentId','Student','विद्यार्थी','student',need),f('type','Fee name','शुल्काचे नाव','text',need),f('amount','Amount','रक्कम','money',need),f('feeYear','Academic year','शैक्षणिक वर्ष','year',need),f('reason','Reason / approval','कारण / मंजुरी','text',{...need,...wide})]},
 leave:{en:'Staff Leave',mr:'कर्मचारी रजा',icon:'calendar',collection:'teachers',storageKey:'erp_pro_staff_leave',kind:'staff_leave',add:['New leave application','नवीन रजा अर्ज'],date:'from',status:'status',
  hint:['Approved unpaid leave is suggested in the salary register.','मंजूर बिनपगारी रजेचे दिवस वेतन पत्रकात आपोआप सुचवले जातात.'],
  fields:[f('employeeId','Employee','कर्मचारी','staff',need),f('type','Leave type','रजेचा प्रकार','select',{...need,options:o('Casual|किरकोळ रजा','Earned|अर्जित रजा','Medical|वैद्यकीय रजा','Maternity|प्रसूती रजा','Duty|कर्तव्य रजा','Unpaid|बिनपगारी रजा')}),f('from','From','पासून','date',need),f('to','To','पर्यंत','date',need),f('days','Days','दिवस','calc'),f('substitute','Substitute','बदली शिक्षक','text',side),f('reason','Reason','कारण','text',wide),f('status','Status','स्थिती','select',{...need,options:o('Pending|प्रलंबित','Approved|मंजूर','Rejected|नामंजूर')})]},
 subjects:{en:'Subjects & Periods',mr:'विषय व तासिका',icon:'book',collection:'settings',storageKey:'erp_pro_subjects',kind:'subject',open:true,add:['Add subject','विषय जोडा'],
  fields:[f('subject','Subject','विषय','text',need),f('forClass','Class','वर्ग','text',need),f('forDivision','Division','तुकडी'),f('teacher','Teacher','शिक्षक','staffname',need),f('periods','Periods per week','आठवड्याच्या तासिका','number',{total:true}),f('subjectType','Type','प्रकार','select',{options:o('Main|मुख्य','Language|भाषा','Optional|ऐच्छिक','Activity|उपक्रम')})]},
 labs:{en:'Laboratories & Computer Lab',mr:'प्रयोगशाळा व संगणक कक्ष',icon:'grid',collection:'settings',storageKey:'erp_pro_labs',kind:'lab_item',open:true,add:['Add equipment','साहित्य जोडा'],
  fields:[f('lab','Laboratory','कक्ष','select',{...need,options:o('Science|विज्ञान प्रयोगशाळा','Computer|संगणक कक्ष','Language|भाषा प्रयोगशाळा','Geography|भूगोल कक्ष','Drawing|चित्रकला कक्ष','Other|इतर')}),f('item','Equipment','साहित्याचे नाव','text',need),f('code','Code','क्रमांक','text',side),f('quantity','Quantity','एकूण नग','number',{...need,total:true}),f('faulty','Not working','नादुरुस्त','number',{total:true}),f('checked','Last checked','शेवटची तपासणी','date'),f('incharge','In-charge','प्रभारी','staffname',side)]},
 mealStock:{en:'Meal Stock',mr:'पोषण आहार साठा',icon:'file',collection:'settings',storageKey:'erp_pro_meal_stock',kind:'meal_stock',open:true,add:['Add stock entry','साठा नोंद जोडा'],date:'date',
  fields:[f('date','Date','दिनांक','date',{...need,today:true}),f('item','Item','वस्तू','text',{...need,list:['तांदूळ','तूरडाळ','मूगडाळ','मटकी','तेल','मीठ','मसाला']}),f('entry','Entry','नोंद','select',{...need,options:o('Received|आवक','Used|वापर','Spoiled|खराब')}),f('quantity','Quantity (kg / litre)','प्रमाण (कि.ग्रॅ. / लिटर)','number',{...need,step:'0.01'}),f('note','Note','शेरा','text',side)]},
 hostel:{en:'Hostel',mr:'वसतिगृह',icon:'school',collection:'parents',storageKey:'erp_pro_hostel',kind:'hostel_stay',add:['Allot a bed','खाट द्या'],date:'joined',status:'status',
  fields:[f('studentId','Student','विद्यार्थी','student',need),f('building','Building','इमारत','text',{list:['मुलांचे वसतिगृह','मुलींचे वसतिगृह']}),f('room','Room','खोली क्र.','text',need),f('bed','Bed','खाट क्र.','text',need),f('joined','Joined','प्रवेश दिनांक','date',{...need,today:true}),f('contact','Guardian contact','पालक संपर्क','tel'),f('status','Status','स्थिती','select',{...need,options:o('Staying|राहत आहे','Left|सोडले')}),f('note','Note','शेरा','text',side)]},
 gatepass:{en:'Hostel Gate Pass',mr:'वसतिगृह बाहेर जाण्याची नोंद',icon:'pin',collection:'parents',storageKey:'erp_pro_gatepass',kind:'hostel_gatepass',add:['New gate pass','नवीन नोंद'],date:'outAt',status:'status',
  fields:[f('studentId','Student','विद्यार्थी','student',need),f('outAt','Going out','बाहेर जाण्याची वेळ','datetime-local',need),f('dueAt','Expected back','परत येण्याची अपेक्षित वेळ','datetime-local',need),f('withWhom','With whom','कोणासोबत','text',need),f('reason','Reason','कारण','text',need),f('status','Status','स्थिती','select',{...need,options:o('Out|बाहेर','Returned|परत आले')})]},
 visitors:{en:'Visitor Register',mr:'अभ्यागत नोंदवही',icon:'badge',collection:'parents',storageKey:'erp_pro_visitors',kind:'campus_visitor',add:['Add visitor','अभ्यागत जोडा'],date:'at',
  fields:[f('at','Date and time','दिनांक व वेळ','datetime-local',{...need,today:true}),f('name','Visitor name','नाव','text',need),f('mobile','Mobile','मोबाईल','tel'),f('purpose','Purpose','कामाचे स्वरूप','text',need),f('meet','To meet','कोणाला भेटायचे','text',need),f('leftAt','Left at','बाहेर गेल्याची वेळ','time')]},
 grievances:{en:'Complaints & Suggestions',mr:'तक्रार व सूचना',icon:'message',collection:'parents',storageKey:'erp_pro_grievances',kind:'grievance',add:['Add complaint','तक्रार नोंदवा'],date:'date',status:'status',
  hint:['Only administrators can open this register.','ही नोंदवही फक्त प्रशासकांना दिसते.'],
  fields:[f('date','Date','दिनांक','date',{...need,today:true}),f('from','From','कोणाकडून','select',{...need,options:o('Parent|पालक','Student|विद्यार्थी','Staff|कर्मचारी','Other|इतर')}),f('name','Name (optional)','नाव (ऐच्छिक)'),f('subject','Subject','विषय','text',need),f('details','Details','तपशील','textarea',{...wide,...side}),f('assigned','Assigned to','जबाबदारी','staffname'),f('action','Action taken','केलेली कार्यवाही','textarea',{...wide,...side}),f('status','Status','स्थिती','select',{...need,options:o('Open|नवीन','In progress|कार्यवाही सुरू','Resolved|निकाली')})]},
 committees:{en:'Committees & Minutes',mr:'समित्या व इतिवृत्त',icon:'users',collection:'settings',storageKey:'erp_pro_committees',kind:'committee_meeting',open:true,add:['Add meeting','सभा नोंदवा'],date:'date',
  fields:[f('date','Date','दिनांक','date',{...need,today:true}),f('committee','Committee','समिती','text',{...need,list:['शाळा व्यवस्थापन समिती','पालक शिक्षक संघ','सखी सावित्री समिती','विद्यार्थी सुरक्षा समिती','तक्रार निवारण समिती','परिवहन समिती','शालेय पोषण आहार समिती']}),f('chair','Chairperson','अध्यक्ष','text',need),f('present','Members present','उपस्थित सदस्य','number'),f('agenda','Agenda','विषयपत्रिका','textarea',{...wide,...need}),f('decisions','Decisions','ठराव / निर्णय','textarea',{...wide,...side}),f('next','Next meeting','पुढील सभा','date')]},
 compliance:{en:'Recognitions & Certificates',mr:'मान्यता व दाखले (मुदतीसह)',icon:'shield',collection:'settings',storageKey:'erp_pro_compliance',kind:'compliance_document',open:true,add:['Add document','कागदपत्र जोडा'],expiry:'expiry',
  hint:['Documents that expire within 60 days are shown first.','६० दिवसांत मुदत संपणारी कागदपत्रे सर्वांत वर दिसतात.'],
  fields:[f('name','Document','कागदपत्र','text',{...need,list:['शाळा मान्यता आदेश','स्वमान्यता प्रमाणपत्र','अग्निसुरक्षा दाखला','इमारत सुरक्षितता दाखला','पाणी तपासणी अहवाल','अन्न परवाना','वाहन विमा','वाहन योग्यता प्रमाणपत्र']}),f('number','Number','क्रमांक'),f('issuer','Issued by','कोणी दिले','text',need),f('issued','Issued on','दिल्याचा दिनांक','date'),f('expiry','Valid till','मुदत दिनांक','date'),f('place','File location','फाइल कोठे आहे','text',side)]},
 health:{en:'Health Check-up',mr:'आरोग्य तपासणी',icon:'shield',collection:'parents',storageKey:'erp_pro_health',kind:'health_check',add:['Add check-up','तपासणी नोंदवा'],date:'date',
  hint:['Record only what the visiting doctor has written.','तपासणी करणाऱ्या डॉक्टरांनी लिहिलेलीच माहिती नोंदवा.'],
  fields:[f('date','Date','दिनांक','date',{...need,today:true}),f('studentId','Student','विद्यार्थी','student',need),f('height','Height (cm)','उंची (सें.मी.)','number',{step:'0.1'}),f('weight','Weight (kg)','वजन (कि.ग्रॅ.)','number',{step:'0.1'}),f('vision','Eyes','दृष्टी'),f('teeth','Teeth','दात','text',side),f('doctor','Doctor','डॉक्टर','text',need),f('remark','Doctor’s remark','डॉक्टरांचा शेरा','textarea',wide)]},
};
export const label=(field,value)=>field.options?.find(p=>p[0]===value)?.[1]??value;
export const classList=text=>String(text||'').split(/[,،;]/).map(v=>v.trim().toLowerCase()).filter(Boolean);
// "9" means every division; "9-B" means one division.
export const inClasses=(text,className,division='')=>{const c=String(className||'').trim().toLowerCase(),list=classList(text);return !!c&&(list.includes(c)||!!division&&list.includes(c+'-'+String(division).trim().toLowerCase()));};
export const unitOf=(units,s)=>units.find(u=>classList(u.classes).includes(`${s.className}-${s.division}`.trim().toLowerCase()))||units.find(u=>inClasses(u.classes,s.className));
export const money=n=>'₹ '+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
const cents=n=>Math.round((Number(n)||0)*100);
const day=value=>Date.parse(String(value).slice(0,10)+'T00:00:00Z')/864e5;
export const daysBetween=(from,to)=>day(to)-day(from);
export const leaveDays=(from,to)=>{const n=daysBetween(from,to)+1;return n>0?n:0;};
export function validateRow(register,row,rows=[]){
 for(const field of register.fields){const value=String(row[field.key]??'').trim();
  if(field.required&&!value)return `${field.mr} भरा.`;
  if(!value)continue;
  if(field.type==='tel'&&!/^\d{10}$/.test(value.replace(/^\+?91[\s-]?(?=\d{10}$)/,'').replace(/[\s-]/g,'')))return `${field.mr}: १० अंकी क्रमांक लिहा.`;
  if(['money','number'].includes(field.type)&&(!/^\d+(\.\d{1,3})?$/.test(value)||(field.type==='money'&&(Number(value)<=0||!/^\d+(\.\d{1,2})?$/.test(value)))))return `${field.mr}: योग्य संख्या लिहा.`;
 }
 const others=rows.filter(r=>r.id!==row.id);
 if(row.from&&row.to&&register.kind==='staff_leave'){
  if(row.to<row.from)return 'रजेची शेवटची तारीख सुरुवातीच्या तारखेनंतरची हवी.';
  if(row.status!=='Rejected'&&others.some(r=>r.employeeId===row.employeeId&&r.status!=='Rejected'&&r.from<=row.to&&r.to>=row.from))return 'या तारखांना या कर्मचाऱ्याची रजा आधीच नोंदलेली आहे.';
 }
 if(register.kind==='campus_unit'){const taken=others.find(r=>classList(r.classes).some(c=>classList(row.classes).includes(c)));if(taken)return `यातील वर्ग "${taken.name}" या शाखेत आधीच आहेत.`;}
 if(register.kind==='fee_structure'&&others.some(r=>r.type.trim().toLowerCase()===row.type.trim().toLowerCase()&&r.feeYear===row.feeYear&&classList(r.classes).some(c=>inClasses(row.classes,c))))return 'या वर्गासाठी हे शुल्क आधीच नोंदलेले आहे.';
 if(register.kind==='hostel_stay'&&row.status==='Staying'){
  if(others.some(r=>r.status==='Staying'&&r.studentId===row.studentId))return 'या विद्यार्थ्याला आधीच खाट दिलेली आहे.';
  if(others.some(r=>r.status==='Staying'&&(r.building||'')===(row.building||'')&&r.room===row.room&&r.bed===row.bed))return 'ही खाट दुसऱ्या विद्यार्थ्याला दिलेली आहे.';
 }
 if(register.kind==='hostel_gatepass'&&row.dueAt<=row.outAt)return 'परत येण्याची वेळ बाहेर जाण्याच्या वेळेनंतरची हवी.';
 if(register.kind==='lab_item'&&Number(row.faulty||0)>Number(row.quantity))return 'नादुरुस्त नग एकूण नगांपेक्षा जास्त असू शकत नाहीत.';
 return '';
}
export function expiryState(date,today){if(!date)return '';const left=daysBetween(today,date);return left<0?'expired':left<=60?'soon':'ok';}

/** What each student still has to pay: fee structure − concession − payments. */
export function feeDues({students,ledger,structure,concessions=[],year,today}){
 const paidRows=ledger.filter(r=>!r.voidedAt&&!r.archivedAt&&(!r.academicYear||r.academicYear===year));
 return students.map(s=>{
  const mine=paidRows.filter(r=>r.studentId?r.studentId===s.id:r.grNo&&r.grNo===s.grNo),heads=new Map();
  const at=name=>{const key=String(name||'').trim().toLowerCase();if(!heads.has(key))heads.set(key,{type:String(name||'').trim(),charge:0,concession:0,paid:0,dueDate:''});return heads.get(key);};
  for(const row of structure)if(row.feeYear===year&&inClasses(row.classes,s.className,s.division)){const h=at(row.type);h.charge+=cents(row.amount);h.dueDate=row.dueDate||'';h.fixed=true;}
  for(const row of mine){const h=at(row.type);h.paid+=cents(row.paid);if(!h.fixed)h.charge=Math.max(h.charge,cents(row.total));}
  for(const row of concessions)if(row.studentId===s.id&&row.feeYear===year)at(row.type).concession+=cents(row.amount);
  const list=[...heads.values()].map(h=>({type:h.type,dueDate:h.dueDate,charge:h.charge/100,concession:Math.min(h.concession,h.charge)/100,paid:h.paid/100,due:Math.max(0,h.charge-Math.min(h.concession,h.charge)-h.paid)/100}));
  const sum=key=>list.reduce((n,h)=>n+cents(h[key]),0)/100;
  return {student:s,heads:list,charge:sum('charge'),concession:sum('concession'),paid:sum('paid'),due:sum('due'),late:list.some(h=>h.due>0&&h.dueDate&&h.dueDate<today)};
 });
}

/** Cash book for one month. Fee receipts and paid salaries enter by themselves. */
export function cashBook({entries,ledger,salaries=[],month}){
 const all=[...entries.map(r=>({id:r.id,date:r.date,head:r.head,party:r.party||'',voucher:r.voucher||'',mode:r.mode||'',in:r.entry==='Payment'?0:cents(r.amount),out:r.entry==='Payment'?cents(r.amount):0,opening:r.entry==='Opening'})),
  ...ledger.filter(r=>!r.voidedAt&&Number(r.paid)>0&&r.date).map(r=>({id:'fee-'+r.id,date:r.date,head:'शुल्क: '+r.type,party:r.studentName||r.student||'',voucher:r.receipt||'',mode:'',in:cents(r.paid),out:0,auto:true})),
  ...salaries.filter(s=>s.status==='Paid'&&s.paidOn).map(s=>({id:'pay-'+s.id,date:s.paidOn,head:'वेतन '+s.month,party:`${s.lines.length} कर्मचारी`,voucher:'',mode:'',in:0,out:s.lines.reduce((n,l)=>n+cents(l.net),0),auto:true}))]
  .sort((a,b)=>a.date.localeCompare(b.date)||Number(!!b.opening)-Number(!!a.opening));
 const before=all.filter(r=>r.date.slice(0,7)<month||(r.opening&&r.date.slice(0,7)===month)).reduce((n,r)=>n+r.in-r.out,0);let balance=before;
 const rows=all.filter(r=>r.date.slice(0,7)===month&&!r.opening).map(r=>{balance+=r.in-r.out;return {...r,in:r.in/100,out:r.out/100,balance:balance/100};});
 return {opening:before/100,rows,received:rows.reduce((n,r)=>n+cents(r.in),0)/100,paid:rows.reduce((n,r)=>n+cents(r.out),0)/100,closing:balance/100};
}

export const earningParts=[['basic','Basic','मूळ वेतन'],['da','DA','महागाई भत्ता'],['hra','HRA','घरभाडे भत्ता'],['otherPay','Other allowance','इतर भत्ता']];
export const cutParts=[['pf','PF','भविष्य निर्वाह निधी'],['pt','Professional tax','व्यवसाय कर'],['advance','Advance / other','अग्रिम / इतर कपात']];
export const monthDays=month=>new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).getUTCDate();
export function salaryLine(setup,month,unpaidDays=0){
 const gross=earningParts.reduce((n,[k])=>n+cents(setup[k]),0),days=Math.min(monthDays(month),Math.max(0,Number(unpaidDays)||0));
 const absence=Math.round(gross*days/monthDays(month)/100)*100,cuts=cutParts.reduce((n,[k])=>n+cents(setup[k]),0)+absence;
 return {employeeId:setup.employeeId,name:setup.name,designation:setup.designation||'',...Object.fromEntries([...earningParts,...cutParts].map(([k])=>[k,Number(setup[k])||0])),unpaidDays:days,absence:absence/100,gross:gross/100,cuts:cuts/100,net:Math.max(0,gross-cuts)/100};
}
export function unpaidLeave(leaves,employeeId,month){const first=month+'-01',last=`${month}-${monthDays(month)}`;return leaves.filter(l=>l.employeeId===employeeId&&l.type==='Unpaid'&&l.status==='Approved').reduce((n,l)=>n+leaveDays(l.from>first?l.from:first,l.to<last?l.to:last),0);}

/** Everyday foodgrain need: 100 g up to class 5 and 150 g for classes 6 to 8. */
export const riceNeed=(primary,upper)=>Math.round((Number(primary||0)*.1+Number(upper||0)*.15)*1000)/1000;
export function stockBalance(stock,meals){const items=new Map(),add=(name,key,n)=>{const row=items.get(name)||{item:name,received:0,used:0};row[key]+=Number(n)||0;items.set(name,row);};
 for(const r of stock)add(r.item.trim(),r.entry==='Received'?'received':'used',r.quantity);
 for(const m of meals)if(Number(m.rice))add('तांदूळ','used',m.rice);
 return [...items.values()].map(r=>({...r,received:Math.round(r.received*1000)/1000,used:Math.round(r.used*1000)/1000,balance:Math.round((r.received-r.used)*1000)/1000}));}

export function unitSummary({units,students,marks={},dues=[],teachers=[]}){
 const present=['Present','Late','Sports Duty','Trip Duty','Official Duty','Half Day','Early Leave'],due=new Map(dues.map(d=>[d.student.id,d.due]));
 const count=(unit,list)=>{const o={unit,students:list.length,girls:0,boys:0,present:0,absent:0,unmarked:0,due:0};
  for(const s of list){const g=String(s.gender||'').toLowerCase();if(/^(f|girl|स्त्री|मुलगी)/.test(g))o.girls++;else if(/^(m|boy|पुरुष|मुलगा)/.test(g))o.boys++;const mark=marks[s.id];if(!mark||mark==='Unmarked')o.unmarked++;else if(present.includes(mark))o.present++;else o.absent++;o.due+=cents(due.get(s.id));}
  o.due/=100;o.teachers=unit?teachers.filter(t=>(t.assignedClasses||[]).some(c=>inClasses(unit.classes,c.className,c.division))).length:0;return o;};
 const owner=new Map(students.map(s=>[s.id,unitOf(units,s)]));
 return {cards:units.map(unit=>count(unit,students.filter(s=>owner.get(s.id)===unit))),left:count(null,students.filter(s=>!owner.get(s.id)))};
}
