// Event photographs are reduced so that they open quickly and fit one database record.
export async function smallImage(file,side=1000,limit=220000){
 const url=URL.createObjectURL(file);
 try{const image=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error('छायाचित्र वाचता आले नाही.'));i.src=url;});
  for(let s=side,q=.82;s>300;s*=.8,q=Math.max(.6,q-.05)){const r=Math.min(1,s/Math.max(image.width,image.height)),c=document.createElement('canvas');c.width=Math.round(image.width*r);c.height=Math.round(image.height*r);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(image,0,0,c.width,c.height);const data=c.toDataURL('image/jpeg',q);if(data.length<limit)return data;}
  throw Error('छायाचित्र खूप मोठे आहे.');
 }finally{URL.revokeObjectURL(url);}
}
