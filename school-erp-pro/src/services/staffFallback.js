// gbs-school fallback until classTeacher mapping is filled in DB (owner-confirmed 2026-12-30)
export const GBS_CLASS_TEACHERS={'8':'Gawale Lakhan Yamaji','9':'Dilip Manaji Pawar','10':'Sulakshana Vilas Saindane','11':'Sapna Santosh Dhas','12':'Anna Sandu Shejul'};
export const GBS_CLERK='Bansile Suresh Jaganlal';
export const GBS_HEADMASTER='Santosh Sanduji Jadhav';
export const isGbs=settings=>String(settings?.udise||settings?.udiseCode||'')==='27190113523'||/गुर[ुू]बक्षसिंग|GURUBAKSH/i.test(settings?.schoolName||'');
export const fallbackClassTeacher=(settings,className)=>isGbs(settings)?(GBS_CLASS_TEACHERS[String(className)]||''):'';
export const fallbackClerk=settings=>isGbs(settings)?GBS_CLERK:'';
export const fallbackHeadmaster=settings=>isGbs(settings)?GBS_HEADMASTER:'';

// Owner-provided contacts 2026-12-30, shown until DB record edited (editable override wins)
export const GBS_STAFF_CONTACTS={"Dilip Manaji Pawar": {"mobile": "9421310664", "whatsapp": "9421310664", "email": "dilippawar2207@gmail.com", "classTeacher": "9/A"}, "Sulakshana Vilas Saindane": {"mobile": "9511251473", "whatsapp": "9511251473", "email": "sulakshanasaindane@gmail.com", "classTeacher": "10/A"}, "Shafik Khan Amir Khan Pathan": {"mobile": "9423451316", "whatsapp": "9423451316", "email": "sp.khan16@gmail.com"}, "Anna Sandu Shejul": {"mobile": "9890958777", "whatsapp": "9890958777", "email": "annashejul53@gmail.com", "classTeacher": "12/A"}, "Sapna Santosh Dhas": {"mobile": "8530404843", "whatsapp": "8530404843", "email": "dhassapna04@gmail.com", "classTeacher": "11/A"}, "Santosh Sanduji Jadhav": {"mobile": "9922773614", "whatsapp": "9922773614", "email": "santosh29@gmail.com"}, "Gawale Lakhan Yamaji": {"mobile": "7507260726", "whatsapp": "7507260726", "email": "lakhangawale1@gmail.com", "classTeacher": "8/A"}};
export const withStaffFallback=row=>{const f=GBS_STAFF_CONTACTS[row?.name];if(!f)return row;const out={...row};for(const k of Object.keys(f))if(!out[k])out[k]=f[k];return out;};
