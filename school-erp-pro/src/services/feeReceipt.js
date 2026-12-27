// Fee receipt details: next number and the amount in Marathi words.
const ones='शून्य एक दोन तीन चार पाच सहा सात आठ नऊ दहा अकरा बारा तेरा चौदा पंधरा सोळा सतरा अठरा एकोणीस वीस एकवीस बावीस तेवीस चोवीस पंचवीस सव्वीस सत्तावीस अठ्ठावीस एकोणतीस तीस एकतीस बत्तीस तेहेतीस चौतीस पस्तीस छत्तीस सदतीस अडतीस एकोणचाळीस चाळीस एक्केचाळीस बेचाळीस त्रेचाळीस चव्वेचाळीस पंचेचाळीस सेहेचाळीस सत्तेचाळीस अठ्ठेचाळीस एकोणपन्नास पन्नास एक्कावन्न बावन्न त्रेपन्न चोपन्न पंचावन्न छप्पन्न सत्तावन्न अठ्ठावन्न एकोणसाठ साठ एकसष्ट बासष्ट त्रेसष्ट चौसष्ट पासष्ट सहासष्ट सदुसष्ट अडुसष्ट एकोणसत्तर सत्तर एक्काहत्तर बाहत्तर त्र्याहत्तर चौऱ्याहत्तर पंच्याहत्तर शहात्तर सत्त्याहत्तर अठ्ठ्याहत्तर एकोणऐंशी ऐंशी एक्क्याऐंशी ब्याऐंशी त्र्याऐंशी चौऱ्याऐंशी पंच्याऐंशी शहाऐंशी सत्त्याऐंशी अठ्ठ्याऐंशी एकोणनव्वद नव्वद एक्क्याण्णव ब्याण्णव त्र्याण्णव चौऱ्याण्णव पंच्याण्णव शहाण्णव सत्त्याण्णव अठ्ठ्याण्णव नव्व्याण्णव'.split(' ');
function whole(n){
 if(n<100)return ones[n];
 const parts=[];
 for(const [size,name] of [[10000000,'कोटी'],[100000,'लाख'],[1000,'हजार']])if(n>=size){parts.push(whole(Math.floor(n/size))+' '+name);n%=size;}
 if(n>=100){parts.push(n<200&&n>=100?'एकशे':ones[Math.floor(n/100)]+'शे');n%=100;if(!n)parts[parts.length-1]=parts.at(-1).replace(/शे$/,parts.at(-1)==='एकशे'?'शंभर':'शे').replace('एकशंभर','शंभर');}
 if(n)parts.push(ones[n]);
 return parts.join(' ');
}
export function amountInWords(amount){
 const paise=Math.round(Number(amount||0)*100),rupees=Math.floor(paise/100),rest=paise%100;
 return `${whole(rupees)} रुपये${rest?` ${whole(rest)} पैसे`:''} फक्त`;
}
/** The next number after the highest plain number (or the same prefix, such as R-12 → R-13). */
export function nextReceipt(rows){
 let best=null;
 for(const row of rows){const m=String(row.receipt||'').match(/^(.*?)(\d{1,9})$/);if(m&&(!best||Number(m[2])>=best.n))best={prefix:m[1],n:Number(m[2]),size:m[2].length};}
 return best?best.prefix+String(best.n+1).padStart(best.size,'0'):'1';
}
