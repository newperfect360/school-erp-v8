// gbs-school fallback until classTeacher mapping is filled in DB (owner-confirmed 2026-12-30)
export const GBS_CLASS_TEACHERS={'8':'Gawale Lakhan Yamaji','9':'Dilip Manaji Pawar','10':'Sulakshana Vilas Saindane','11':'Sapna Santosh Dhas','12':'Anna Sandu Shejul'};
export const GBS_CLERK='Bansile Suresh Jaganlal';
export const GBS_HEADMASTER='Santosh Sanduji Jadhav';
export const isGbs=settings=>String(settings?.udise||settings?.udiseCode||'')==='27190113523'||/गुर[ुू]बक्षसिंग|GURUBAKSH/i.test(settings?.schoolName||'');
export const fallbackClassTeacher=(settings,className)=>isGbs(settings)?(GBS_CLASS_TEACHERS[String(className)]||''):'';
export const fallbackClerk=settings=>isGbs(settings)?GBS_CLERK:'';
export const fallbackHeadmaster=settings=>isGbs(settings)?GBS_HEADMASTER:'';
