import {doc,getDoc} from 'firebase/firestore';
import {schoolFirebase} from './firebaseClient';
export const tenantAuthEnabled=!!import.meta.env.VITE_TENANT_AUTH_URL;
const selectionKey='perfectedu_selected_udise';
export const selectedUdise=()=>sessionStorage.getItem(selectionKey)||'';
export function selectSchool(school){
 if(!/^\d{11}$/.test(school.udise)||!school.id||school.id.includes('/'))throw Error('Invalid school identification.');
 schoolFirebase().schoolId=school.id;
 sessionStorage.setItem(selectionKey,school.udise);
}
export async function tenantRequest(action,udise,identifier,payload={}){
 const endpoint=import.meta.env.VITE_TENANT_AUTH_URL;
 if(!endpoint)throw Error('School authentication service is not configured.');
 const url=new URL(endpoint);
 if(url.protocol!=='https:'&&!(schoolFirebase().emulator&&url.hostname==='127.0.0.1'))throw Error('Secure school authentication endpoint required.');
 const headers={'Content-Type':'application/json'};
 if(['session','school-users','school-save-user'].includes(action)){
  const user=schoolFirebase().auth.currentUser;if(!user)throw Error('Sign in required.');
  headers.Authorization='Bearer '+await user.getIdToken();
 }
 let response,result;
 try{response=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify({...payload,action,udise,identifier}),signal:AbortSignal.timeout(20000)});result=await response.json();}
 catch{throw unavailable();}
 if(response.status>=500)throw unavailable();
 if(!response.ok)throw Error(result.error||'Unable to verify school.');return result;
}
const unavailable=()=>Object.assign(Error('शाळेची ही सेवा सध्या उपलब्ध नाही. थोड्या वेळाने पुन्हा प्रयत्न करा.'),{unavailable:true});
// The verification service only identifies the school. When it is down (never when it says no), the
// configured school's own record is read directly. Database rules return it only to an active member.
export function selectConfiguredSchool(udise){
 const id=import.meta.env.VITE_SCHOOL_ID;selectSchool({id,udise});return id;
}
export async function schoolFromDatabase(udise){
 const {db}=schoolFirebase(),id=import.meta.env.VITE_SCHOOL_ID,data=(await getDoc(doc(db,'schools',id))).data();
 if(!data||data.status!=='ACTIVE'||data.udise!==udise||(data.tenantId&&data.tenantId!==id))throw Error('School is unavailable.');
 return {id,udise,schoolNameEn:data.schoolNameEn||'',schoolNameMr:data.schoolNameMr||data.schoolName||'',schoolName:data.schoolName||data.schoolNameMr||data.schoolNameEn||'',institutionName:data.institutionName||data.institutionNameMr||'',logo:data.logo||'',address:data.address||data.addressMr||'',academicYear:data.academicYear||'',status:data.status};
}
export const identifySchool=async udise=>(await tenantRequest('school',udise.trim())).school;
