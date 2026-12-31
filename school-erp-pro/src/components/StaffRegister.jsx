import {useRef,useState} from 'react';
import {useSharedRecords} from '../backend/useSharedRecords';
import {renderStaffRegister,staffRegisterCss} from '../services/staffRegister';
import {documentHtml} from '../services/templates';
import {readStored} from '../storage';
export default function StaffRegister({staff=[]}){
 const [month,setMonth]=useState(()=>new Date().toISOString().slice(0,7));
 const [preview,setPreview]=useState('');const frame=useRef(null);
 const [records]=useSharedRecords('teachers','erp_pro_staff_attendance_rows',{kind:'staff_attendance'});
 const show=()=>{const settings=readStored('schoolSettings',{});setPreview(documentHtml(renderStaffRegister(staff,month,settings,records),staffRegisterCss));};
 return <section className="workflow-panel"><div className="panel-title"><h3>कर्मचारी हजेरी रजिस्टर</h3><span>महिनावार — प्रत्येक कर्मचाऱ्याचा स्तंभ, सकाळ व दुपार सही</span></div>
 <div className="form-grid"><label>महिना<input type="month" value={month} onChange={e=>{setMonth(e.target.value);setPreview('');}}/></label></div>
 <div className="import-actions"><button className="school-button" onClick={show} disabled={!staff.length}>हजेरी रजिस्टर पाहा</button>{preview&&<button className="school-button secondary" onClick={()=>frame.current?.contentWindow?.print()}>प्रिंट / PDF (A4 आडवे)</button>}</div>
 <p>नोंदवलेली उपस्थिती असल्यास सही आपोआप येईल; नाहीतर छापून हाताने सही करता येईल. जन्मतारीख, हुद्दा, रुजू व नेमणूक तारीख कर्मचारी नोंदीतून येतात.</p>
 {preview&&<iframe ref={frame} title="कर्मचारी हजेरी रजिस्टर" className="format-preview" sandbox="allow-same-origin allow-modals" srcDoc={preview}/>}
 </section>;
}
