import ClassDivisionSettings from "../components/ClassDivisionSettings";
import WhatsAppTemplates from "../components/WhatsAppTemplates";
import WhatsAppSenders from "../components/WhatsAppSenders";
import SchoolProfileSettings from "../components/SchoolProfileSettings";
import { notify } from "../components/Feedback";
import { useState } from "react";
import { schoolForForms } from "../services/officialForms";
import { readStored, writeStored } from "../storage";
import {sharedOperationalEnabled} from '../backend/sharedReadCache';
import {schoolFirebase} from '../backend/firebaseClient';
import {createFirebaseRepository} from '../backend/firebaseRepository';
import { useLanguage } from "../design/language";

export default function Settings({ onSaved, onNavigate }) {
  const { t } = useLanguage();
  const schoolId = sharedOperationalEnabled ? schoolFirebase().schoolId : 'demo-school';
  const [imageLoading, setImageLoading] = useState(false);
  const [saving,setSaving]=useState(false);
  const [settings, setSettings] = useState(() => readStored("schoolSettings", {}));

  const change = (e) => {
    const { name, value, files } = e.target;
    if (["logo","headmasterSignature","clerkSignature","classTeacherSignature"].includes(name)) {
      if (!files?.[0]) return;
      if (!["image/png","image/jpeg","image/webp"].includes(files[0].type) || files[0].size > 500 * 1024) { notify("500 KB पेक्षा लहान PNG, JPEG किंवा WebP छायाचित्र निवडा"); return; }
      setImageLoading(true);
      const reader = new FileReader();
      reader.onerror = () => { setImageLoading(false); notify("फोटो वाचता आला नाही. पुन्हा निवडा."); };
      reader.onload = () => { setSettings(current => ({ ...current, [name]: reader.result })); setImageLoading(false); };
      reader.readAsDataURL(files[0]);
    } else {
      setSettings({ ...settings, [name]: value });
    }
  };

  const persist=async next=>{
    if(saving)return false;
    setSaving(true);
    try{
      if(sharedOperationalEnabled){
        const client=schoolFirebase(),repo=createFirebaseRepository(client);await repo.membership();
        const {__version,id:_id,...data}=next;
        data.tenantId=client.schoolId;
        const saved=await repo.mutate({collection:'settings',id:'general',classId:'',expectedVersion:__version||0,data,mutationId:crypto.randomUUID()});
        next={...data,__version:saved.version};
      }else if(!writeStored('schoolSettings',next))return false;
      setSettings(next);onSaved?.(next);return true;
    }catch(error){notify(error.message);return false;}finally{setSaving(false);}
  };
  const save = async () => {
    if (imageLoading) { notify("फोटो तयार होत आहे. क्षणभर थांबा."); return; }
    if (!await persist(settings)) return;
    notify("सेटिंग्ज जतन झाल्या");
  };

  const testWhatsApp = () => {
    const mobile = prompt("चाचणीसाठी WhatsApp क्रमांक लिहा");
    if (!mobile) return;
    const msg = "School ERP WhatsApp Test Message";
    if (!/^(?:\+?91)?\d{10}$/.test(mobile.trim())) { notify("वैध 10 अंकी मोबाईल नंबर भरा"); return; }
    window.open(`https://wa.me/91${mobile.slice(-10)}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="page">
<div className="import-actions"><button onClick={()=>onNavigate?.("Automation")}>शाळेची वेळ / उपस्थिती / संदेश सेटिंग (Automation)</button></div>
      <div className="module-heading"><div><span className="eyebrow">शालेय माहिती</span><h2>शाळेच्या सेटिंग्ज</h2><p>शाळेची माहिती आणि संपर्क तपशील</p></div></div>

      <div className="form-grid">{[["schoolCode", "School Code / शाळा संकेतांक"], ["udise", "UDISE"], ["academicYear", "Academic Year / शैक्षणिक वर्ष"]].map(([name,label]) => <label key={name}>{label}<input name={name} value={settings[name] || ""} readOnly={sharedOperationalEnabled&&name==="udise"} onChange={change} /></label>)}
        <label>संस्थेचे नाव<textarea name="sansthaName" value={settings.sansthaName || ""} onChange={change} rows={3}/></label>
        <label>शाळेचे नाव<input name="schoolName" placeholder="शाळेचे नाव" value={settings.schoolName || ""} onChange={change} /></label>
        <label>पत्ता<input name="address" placeholder="पत्ता" value={settings.address || ""} onChange={change} /></label>
        {[['institutionNameEn','Institution Name English'],['schoolNameEn','School Name English'],['addressEn','School Address English'],['contactNumber','Contact Number']].map(([name,label])=><label key={name}>{label}<input name={name} value={settings[name]||''} onChange={change}/></label>)}<p className="form-full">Official Marathi names are used until approved English names are entered. Institution, school and address are shared by all pages and documents.</p><label>मुख्याध्यापक नाव<input name="principal" placeholder="मुख्याध्यापक नाव" value={settings.principal || ""} onChange={change} /></label>
        <label>Email<input type="email" name="email" placeholder="Email" value={settings.email || ""} onChange={change} /></label>
        <label>Website<input type="url" name="website" placeholder="Website" value={settings.website || ""} onChange={change} /></label>
        <h3 className="form-full">दाखले व गुणनोंद वही</h3>
        {[['pinCode','पिन कोड'],['recognitionNo','शाळा मान्यता क्र.'],['medium','माध्यम'],['board','बोर्ड'],['affiliationNo','संलग्नता क्र.']].map(([name,label])=><label key={name}>{label}<input name={name} placeholder={schoolForForms(settings)[name]} value={settings[name]||''} onChange={change}/></label>)}
        {[['evaluationInternalRound','इति./भूगोल अंतर्गत गुण 9.5',[['floor','9 (सध्याच्या वहीप्रमाणे)'],['half-up','10']]],['evaluationAverageRound','वार्षिक सरासरी 45.5',[['half-up','46'],['floor','45']]],['evaluationPassPercent','उत्तीर्णतेसाठी प्रत्येक विषयात %',[['35','35'],['33','33'],['40','40']]]].map(([name,label,options])=><label key={name}>{label}<select name={name} value={settings[name]||options[0][0]} onChange={change}>{options.map(([value,text])=><option key={value} value={value}>{text}</option>)}</select></label>)}
        <h3 className="form-full">{t("WhatsApp / SMS sending (server-configured)", "WhatsApp / SMS पाठवणे (सर्व्हरवर सेट केलेले)")}</h3>
        <p className="form-full">{t("These values are configured securely on the server (environment variables), not from this form. They are shown read-only for reference; editing them here does not change sending. Existing configuration has not been deleted.", "ही मूल्ये सर्व्हरवर सुरक्षितपणे सेट केली जातात (environment variables), या फॉर्ममधून नाही. संदर्भासाठी ती फक्त पाहता येतात; येथे बदल केल्याने संदेश पाठवणे बदलत नाही. जुनी सेटिंग काढलेली नाही.")}</p>
        <label>{t("WhatsApp API URL (server-configured)", "WhatsApp API URL (सर्व्हरवर सेट)")}<input type="url" name="whatsappApiUrl" placeholder="WhatsApp API URL" value={settings.whatsappApiUrl || ""} readOnly aria-readonly="true" /></label>
        <label>{t("SMS API URL (server-configured)", "SMS API URL (सर्व्हरवर सेट)")}<input type="url" name="smsApiUrl" placeholder="SMS API URL" value={settings.smsApiUrl || ""} readOnly aria-readonly="true" /></label>
        <label>{t("SMS Sender ID (server-configured)", "SMS Sender ID (सर्व्हरवर सेट)")}<input name="smsSenderId" placeholder="SMS Sender ID" value={settings.smsSenderId || ""} readOnly aria-readonly="true" /></label>
        <label>{t("School logo (PNG, JPEG or WebP, under 500 KB)", "शाळेचा लोगो (PNG, JPEG किंवा WebP, 500 KB पेक्षा लहान)")}<input type="file" name="logo" accept="image/png,image/jpeg,image/webp" onChange={change} /></label>
      </div>

      {settings.logo && <img src={settings.logo} width="100" alt={t("School logo", "शाळेचा लोगो")} />}
      <div className="form-grid"><label>{t("Headmaster/Principal signature (PNG/JPEG/WebP, under 500 KB) — shown on bonafide/TC for online PDF sharing", "मुख्याध्यापक/प्राचार्य सही (PNG/JPEG/WebP, 500 KB पेक्षा लहान) — बोनाफाईड/TC वर online PDF साठी दिसेल")}<input type="file" name="headmasterSignature" accept="image/png,image/jpeg,image/webp" onChange={change} /></label></div>
      {settings.headmasterSignature && <img src={settings.headmasterSignature} width="160" alt={t("Headmaster signature", "मुख्याध्यापक सही")} />}
      <div className="form-grid"><label>{t("Clerk signature", "लिपिक सही")}<input type="file" name="clerkSignature" accept="image/png,image/jpeg,image/webp" onChange={change} /></label><label>{t("Class teacher signature (fallback; per-teacher signature in Teachers page is used first)", "वर्गशिक्षक सही (Teachers page मधील प्रत्येक शिक्षकाची सही आधी वापरली जाईल)")}<input type="file" name="classTeacherSignature" accept="image/png,image/jpeg,image/webp" onChange={change} /></label></div>
      {settings.clerkSignature && <img src={settings.clerkSignature} width="140" alt={t("Clerk signature", "लिपिक सही")} />}{settings.classTeacherSignature && <img src={settings.classTeacherSignature} width="140" alt={t("Class teacher signature", "वर्गशिक्षक सही")} />}

      <br />
      <button disabled={imageLoading||saving} onClick={save}>{saving?t('Saving to school database...','शाळेच्या डेटाबेसमध्ये जतन होत आहे…'):t('Save Settings','सेटिंग्ज जतन करा')}</button>
      <button onClick={testWhatsApp}>{t("Open WhatsApp test message", "WhatsApp वर चाचणी संदेश उघडा")}</button><SchoolProfileSettings settings={settings} onSave={next=>persist(next)}/><ClassDivisionSettings rows={settings.classDivisions||[]} onSave={rows=>persist({...settings,classDivisions:rows})}/><WhatsAppSenders rows={settings.whatsappSenders||[]} onSave={rows=>persist({...settings,whatsappSenders:rows})}/><WhatsAppTemplates schoolId={schoolId} schoolName={settings.schoolName||settings.schoolNameMr||''} phoneIds={(settings.whatsappSenders||[]).map(r=>r.phoneNumberId).filter(Boolean)}/>
    </div>
  );
}
