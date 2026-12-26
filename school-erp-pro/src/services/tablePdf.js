import {pdfFromJpegs} from './pdf';
import {canvasJpeg} from './resultCard';
const W=1240,H=1754,M=70,font=(size,weight=400)=>`${weight} ${size}px "Noto Sans Devanagari","Nirmala UI","Segoe UI",Roboto,Arial,sans-serif`;
function wrap(x,text,width){const lines=[];for(const part of String(text??'').split('\n')){let line='';for(const word of part.split(' ')){const next=line?line+' '+word:word;if(x.measureText(next).width<=width||!line)line=next;else{lines.push(line);line=word;}while(x.measureText(line).width>width&&line.length>1){let n=line.length-1;while(n>1&&x.measureText(line.slice(0,n)).width>width)n--;lines.push(line.slice(0,n));line=line.slice(n);}}lines.push(line);}return lines;}
/** An A4 register: school heading, table (rows continue on the next page), totals and signatures. */
export async function tablePdf({settings={},title,subtitle='',columns,rows,total,signs=['लिपिक','मुख्याध्यापक'],note=''}){
 const pages=[],size=columns.length>8?17:columns.length>6?19:22,line=Math.round(size*1.5),sum=columns.reduce((n,c)=>n+(c.width||1),0),widths=columns.map(c=>(W-2*M)*(c.width||1)/sum);let c,x,y;
 const centre=(text,s,w,color='#111')=>{x.font=font(s,w);x.fillStyle=color;x.textAlign='center';for(const l of wrap(x,text,W-2*M)){x.fillText(l,W/2,y+s);y+=Math.round(s*1.45);}};
 const row=(cells,{head=false,bold=false}={})=>{x.font=font(size,head||bold?700:400);const lines=cells.map((v,i)=>wrap(x,v,widths[i]-16)),h=Math.max(...lines.map(l=>l.length))*line+14;
  if(y+h>H-M-60&&!head){page();row(columns.map(col=>col.label),{head:true});x.font=font(size,bold?700:400);}
  let left=M;cells.forEach((_,i)=>{x.fillStyle=head?'#e4ecf4':'#fff';x.fillRect(left,y,widths[i],h);x.strokeStyle='#667';x.strokeRect(left,y,widths[i],h);x.fillStyle='#111';const right=columns[i].right&&!head;x.textAlign=right?'right':'left';lines[i].forEach((l,n)=>x.fillText(l,right?left+widths[i]-8:left+8,y+7+size+n*line));left+=widths[i];});y+=h;};
 const page=()=>{c=document.createElement('canvas');c.width=W;c.height=H;x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);x.lineWidth=1;pages.push(c);y=M;};
 page();if(settings.sansthaName)centre(settings.sansthaName,24,600);centre(settings.schoolName||'',36,700,'#102e50');if(settings.address)centre(settings.address,20,400);y+=12;centre(title,29,700);if(subtitle)centre(subtitle,22,400);y+=16;
 row(columns.map(col=>col.label),{head:true});rows.forEach(r=>row(r));if(total)row(total,{bold:true});
 if(note){y+=14;x.font=font(19);x.textAlign='left';x.fillStyle='#333';for(const l of wrap(x,note,W-2*M)){x.fillText(l,M,y+19);y+=28;}}
 if(y>H-M-190)page();y=Math.max(y+110,0);x.font=font(21,600);x.fillStyle='#111';signs.forEach((s,i)=>{x.textAlign=i===0?'left':i===signs.length-1?'right':'center';x.fillText(s,signs.length===1||i===signs.length-1?W-M:i===0?M:M+(W-2*M)*i/(signs.length-1),y);});
 pages.forEach((p,i)=>{const g=p.getContext('2d');g.font=font(17);g.fillStyle='#555';g.textAlign='center';g.fillText(`पान ${i+1} / ${pages.length}`,W/2,H-34);});
 return pdfFromJpegs(await Promise.all(pages.map(canvasJpeg)));
}
