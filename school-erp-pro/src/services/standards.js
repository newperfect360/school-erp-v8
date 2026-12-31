// Standards from pre-primary to class 12, in promotion order.
const ladder={nursery:'LKG','नर्सरी':'LKG',lkg:'UKG',ukg:'1','बालवाटिका 1':'बालवाटिका 2','बालवाटिका 2':'बालवाटिका 3','बालवाटिका 3':'1'};
const clean=value=>String(value||'').trim();
export const validStandard=value=>/^(?:[1-9]|1[0-2])$/.test(clean(value))||Object.hasOwn(ladder,clean(value).toLowerCase());
export const standardHelp='Choose Nursery, LKG, UKG, बालवाटिका 1–3 or standard 1–12.';
export function nextStandard(value){const name=clean(value);if(Object.hasOwn(ladder,name.toLowerCase()))return ladder[name.toLowerCase()];if(!validStandard(name))throw Error(standardHelp);if(name==='12')throw Error('Use Passed Out for standard 12.');return String(Number(name)+1);}
// "9" is read as "9 वी"; names such as UKG stay as they are.
export const classText=c=>/^\d+$/.test(String(c??'').trim())?`${String(c).trim()} वी`:String(c??'').trim();
