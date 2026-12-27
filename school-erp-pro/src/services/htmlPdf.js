import {pdfFromJpegs} from './pdf';
import {canvasJpeg} from './resultCard';
// Turns a school document (HTML and CSS) into PDF pages. The phone draws it, so Marathi letters stay correct.
const WIDTH=794,A4=1123,A5=561,SCALE=2;
const dataUrl=async url=>{const blob=await (await fetch(url)).blob();return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(blob);});};
const picture=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error('कागद तयार झाला नाही.'));i.src=src;});
export async function htmlToPdf(html){
 const frame=document.createElement('iframe');
 frame.style.cssText=`position:fixed;left:-10000px;top:0;width:${WIDTH}px;height:${A4}px;border:0;visibility:hidden`;frame.setAttribute('aria-hidden','true');frame.setAttribute('sandbox','allow-same-origin');
 try{
  await new Promise((ok,no)=>{frame.onload=ok;frame.onerror=no;frame.srcdoc=html;document.body.append(frame);setTimeout(()=>no(Error('कागद तयार होण्यास वेळ लागला.')),15000);});
  const page=frame.contentDocument;
  for(const image of page.images)if(!image.src.startsWith('data:'))try{image.src=await dataUrl(image.src);}catch{image.remove();}
  await Promise.all([...page.images].map(i=>i.decode().catch(()=>{})));
  const css=[...page.querySelectorAll('style')].map(s=>s.textContent).join('\n'),sections=[...page.querySelectorAll('.document')].filter(e=>!e.parentElement.closest('.document')),parts=sections.length?sections:[page.body],pages=[];
  for(const part of parts){
   const holder=page.createElement('div');holder.style.cssText=`width:${WIDTH}px;box-sizing:border-box;padding:38px 48px;background:#fff;margin:0`;const copy=part.cloneNode(true);copy.style.margin='0';copy.style.breakBefore='auto';holder.append(...(part===page.body?copy.childNodes:[copy]));
   page.body.replaceChildren(holder);const natural=Math.ceil(holder.getBoundingClientRect().height),wide=Math.ceil(holder.scrollWidth);
   const width=Math.max(WIDTH,wide),limit=Math.round(A4*width/WIDTH),height=natural<=A5*width/WIDTH?Math.round(A5*width/WIDTH):Math.ceil(natural/limit-.06)*limit;
   const xml=new XMLSerializer().serializeToString(holder);
   const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%"><body xmlns="http://www.w3.org/1999/xhtml" style="margin:0;padding:0;background:#fff"><style>${css.replaceAll('&','&amp;').replaceAll('<','&lt;')}</style>${xml}</body></foreignObject></svg>`;
   const drawn=await picture('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)),sheet=Math.min(height,limit);
   for(let top=0;top<height;top+=sheet){const c=document.createElement('canvas'),k=SCALE*WIDTH/width;c.width=Math.round(width*k);c.height=Math.round(sheet*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.setTransform(k,0,0,k,0,-top*k);x.drawImage(drawn,0,0);pages.push({...await canvasJpeg(c),natural:true});}
  }
  return pdfFromJpegs(pages);
 }finally{frame.remove();}
}
