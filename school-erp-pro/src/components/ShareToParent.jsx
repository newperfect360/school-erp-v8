import {useContext,useState} from 'react';
import {CommunicationSession} from '../backend/CommunicationSession';
import {sharedOperationalEnabled} from '../backend/sharedReadCache';
import {saveSharedCommunication} from '../backend/sharedCommunication';
import {communicationKeys,communicationLink,communicationRecord,normalizeParentMobile,parentContacts} from '../services/absenceCommunication';
import {sharePdf} from '../services/pdf';
import {localDate,readStored,writeStored} from '../storage';
import {notify} from './Feedback';
import Icon from './Icon';

let demoMobile='';
/** The parent's number. The demo has made-up numbers, so it asks for the tester's own one. */
export function parentFor(student,demo){
 const contact=student&&parentContacts(student,student.primaryNotificationContact||'father').find(c=>c.mobile);
 if(!contact||!demo)return contact;
 if(!demoMobile)demoMobile=normalizeParentMobile(window.prompt('Demo साठी तुमचा स्वतःचा WhatsApp क्रमांक लिहा:')||'');
 return demoMobile?{...contact,mobile:demoMobile}:null;
}
export function logParentMessage(student,contact,channel,actor,extra){
 const record=communicationRecord(student,contact,localDate(),channel,actor?.uid||'local-review',{failureReason:'Device action; sending and delivery are not confirmed',...extra});
 if(sharedOperationalEnabled)saveSharedCommunication(record).catch(()=>notify('संदेश उघडला, पण नोंद जतन झाली नाही. इंटरनेट तपासा.'));
 else writeStored(communicationKeys.history,[...readStored(communicationKeys.history,[]),record]);
 return record;
}
/** One button: makes the PDF and opens WhatsApp for this student's parent. On a computer it saves the PDF and opens the chat. */
export default function ShareToParent({student,make,name,text,source,className='share-parent',children='पालकांना WhatsApp'}){
 const actor=useContext(CommunicationSession),[busy,setBusy]=useState(false),[chat,setChat]=useState('');
 const send=async()=>{
  const contact=parentFor(student,!!actor?.development);
  if(!contact)return notify(student?'पालकांचा वैध मोबाईल क्रमांक नाही. विद्यार्थ्याच्या माहितीत क्रमांक भरा.':'आधी विद्यार्थी निवडा.');
  setBusy(true);setChat('');
  try{
   const link=communicationLink('whatsapp',contact.mobile,text);
   if(!make){logParentMessage(student,contact,'whatsapp',actor,{message:text,source,status:'Composer requested'});window.open(link,'_blank','noopener');return;}
   const how=await sharePdf(await make(),name.replace(/[^\w.-]+/g,'_'),{mobile:contact.mobile,text});
   if(!how)return;
   logParentMessage(student,contact,'pdf',actor,{message:text,source,status:how==='download'?'PDF downloaded for manual attachment':'PDF share requested'});
   if(how==='share')notify('WhatsApp मध्ये योग्य पालक निवडला आहे याची खात्री करा.');
   if(how==='download'){setChat(link);notify('PDF डाउनलोड झाली. आता "पालकांचा chat उघडा" दाबा आणि तिथे PDF जोडा.');}
  }catch(error){notify(error.message);}finally{setBusy(false);}
 };
 return <><button type="button" className={className} disabled={busy||!student} onClick={send}><Icon name="message" size={16}/>{busy?'तयार होत आहे…':children}</button>{chat&&<a className="share-chat" href={chat} target="_blank" rel="noopener noreferrer">पालकांचा chat उघडा</a>}</>;
}
