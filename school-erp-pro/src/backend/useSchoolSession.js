import {schoolRole} from './schoolRoles.js';
import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {tenantAuthEnabled,tenantRequest,selectedUdise,selectSchool,schoolFromDatabase} from './tenantAuth';
import { cloudEnabled, schoolFirebase } from './firebaseClient';
import {developmentEnabled,getDevelopmentSession,subscribeDevelopment,developmentLogout} from '@development-auth';

export default function useSchoolSession() {
  const [session, setSession] = useState(getDevelopmentSession);
  const [status, setStatus] = useState(cloudEnabled ? 'Checking sign-in…' : 'School sign-in configuration is required. Contact your administrator.');
  useEffect(() => {
    if (developmentEnabled) { setStatus('Local development login enabled. Firebase access is disabled in this mode.'); return subscribeDevelopment(setSession); }
    if (!cloudEnabled) return;
    let client;
    try { client = schoolFirebase(); } catch { setStatus('School sign-in configuration is incomplete.'); return; }
    let stopMember = () => {},stopSchool=()=>{},generation=0,refused='';
    const stopAuth = onAuthStateChanged(client.auth, async user => {
      const current=++generation;stopMember();stopSchool();setSession(null);let school=null;
      if (!user) { setStatus(refused);refused=''; return; }
      if(tenantAuthEnabled){try{const chosen=selectedUdise();let found;try{found=(await tenantRequest('session',chosen)).school;}catch(error){if(!error.unavailable)throw error;found=await schoolFromDatabase(chosen);}if(current!==generation)return;school=found;selectSchool(school);}catch{if(current===generation){refused='UDISE किंवा खाते या शाळेशी जुळत नाही. माहिती तपासून पुन्हा लॉगिन करा.';await signOut(client.auth);}return;}}
      let schoolReady=!school,currentMember=null;
      const publish=()=>{
        if(current!==generation)return;
        const member=currentMember;
        if(!schoolReady||!member?.active||!Array.isArray(member.modules)||member.passwordSetupComplete!==true){setSession(null);setStatus('Connecting to verify your school and permissions.');return;}
        // The same verified session is kept, so an unchanged update never reloads the page being filled in.
        const verified={uid:user.uid,email:user.email,schoolId:client.schoolId,udise:school?.udise||'',school,schoolRole:['SUPER_ADMIN','SCHOOL_SUPER_ADMIN','Super Admin'].includes(member.role)?'SCHOOL_SUPER_ADMIN':member.role,role:schoolRole(member.role),modules:member.modules,resources:member.resources||[]};setSession(old=>old&&JSON.stringify(old)===JSON.stringify(verified)?old:verified);setStatus('');
      };
      // A short network break (cached answer) keeps a verified person signed in. A server answer still ends access at once.
      if(school)stopSchool=onSnapshot(doc(client.db,'schools',school.id),{includeMetadataChanges:true},snapshot=>{if(snapshot.metadata.fromCache&&schoolReady)return;schoolReady=!snapshot.metadata.fromCache&&snapshot.data()?.status==='ACTIVE';publish();},()=>{schoolReady=false;publish();setStatus('School access could not be verified.');});
      stopMember=onSnapshot(doc(client.db,'schools',client.schoolId,'members',user.uid),{includeMetadataChanges:true},snapshot=>{if(snapshot.metadata.fromCache&&currentMember)return;currentMember=snapshot.metadata.fromCache?null:snapshot.data();publish();},()=>{currentMember=null;publish();setStatus('School membership could not be verified.');});
    });
    return () => { generation++;stopMember();stopSchool();stopAuth(); };
  }, []);
  const uid = session?.uid;
  useEffect(() => {
    if (!uid || developmentEnabled) return;
    const started = Date.now(); let activity = started;
    const expire = () => { if (Date.now() - activity >= 15 * 60_000 || Date.now() - started >= 8 * 60 * 60_000) { setSession(null); void signOut(schoolFirebase().auth); } };
    const touch = () => { expire(); activity = Date.now(); };
    const events = ['pointerdown', 'keydown', 'touchstart'];
    events.forEach(event => window.addEventListener(event, touch));
    window.addEventListener('focus', expire);
    const timer = setInterval(expire, 1000);
    return () => { clearInterval(timer); events.forEach(event => window.removeEventListener(event, touch)); window.removeEventListener('focus', expire); };
  }, [uid]);
  return { session, status, logout: async () => { setSession(null); if (developmentEnabled) { developmentLogout(); return; } if (cloudEnabled) await signOut(schoolFirebase().auth); } };
}
