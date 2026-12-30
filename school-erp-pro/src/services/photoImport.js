const key = value => String(value ?? '').trim().normalize('NFKC').toLowerCase();
export async function imageData(file) {
 const bitmap=await createImageBitmap(file.blob||file);
 try {
  if(bitmap.width*bitmap.height>25000000)throw Error('Image dimensions too large');
  const canvas=document.createElement('canvas'),scale=Math.min(1,480/Math.max(bitmap.width,bitmap.height));
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',.84);
 } finally {bitmap.close()}
}
export function matchPhotos(students, files, field='photoNumber') {
 const allowed=new Set(['photoNumber','photoFileName','grNo','admissionNo','id']);if(!allowed.has(field))throw Error('Invalid photo matching field.');
 const index=new Map();for(const s of students.filter(s=>!s.archivedAt)){const value=key(field==='photoFileName'?String(s[field]||'').replace(/\.[^.]+$/,''):s[field]);if(value){const list=index.get(value)||[];list.push(s);index.set(value,list)}}
 const counts=new Map();for(const f of files){const stem=key(f.name.replace(/\.[^.]+$/,''));counts.set(stem,(counts.get(stem)||0)+1)}
 const rows=files.map((file,i)=>{const stem=key(file.name.replace(/\.[^.]+$/,'')),matches=index.get(stem)||[];let error='';if(!/\.(jpe?g|png|webp)$/i.test(file.name)||!['image/jpeg','image/png','image/webp'].includes(file.type))error='Incorrect format';else if(file.size>5*1024*1024)error='Invalid file: larger than 5 MB';else if(counts.get(stem)>1)error='Duplicate photos: same identifier';else if(matches.length>1)error='Duplicate Student Master identifiers';else if(!matches.length)error='No matching active student';return{index:i,name:file.name,student:matches.length===1?matches[0]:null,error,status:error||'Matched',existing:Boolean(matches[0]?.photo)}});
 const matched=new Set(rows.filter(r=>!r.error).map(r=>String(r.student.id)));
 return{rows,missing:students.filter(s=>!s.archivedAt&&!matched.has(String(s.id)))};
}

const imageTypes={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
// Extract photo files from a ZIP (e.g. photos named 9-001.jpg, possibly inside a
// subfolder) using the browser's built-in DecompressionStream — no dependency.
// Returns file-like objects {name,type,size,path,blob} that matchPhotos/imageData accept.
export async function extractZipPhotos(zipFile){
 if(zipFile.size>150*1024*1024)throw Error('ZIP file too large (maximum 150 MB). Import smaller batches.');
 const buffer=await zipFile.arrayBuffer(),view=new DataView(buffer),bytes=new Uint8Array(buffer);
 let eocd=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-22-65536);i--){if(view.getUint32(i,true)===0x06054b50){eocd=i;break}}
 if(eocd<0)throw Error('This is not a valid ZIP file.');
 const count=view.getUint16(eocd+10,true);let offset=view.getUint32(eocd+16,true);
 if(count>2000)throw Error('ZIP has too many files (maximum 2000 entries).');
 const decoder=new TextDecoder(),entries=[];
 for(let n=0;n<count;n++){
  if(view.getUint32(offset,true)!==0x02014b50)throw Error('ZIP file is damaged.');
  const flags=view.getUint16(offset+8,true),method=view.getUint16(offset+10,true);
  const compressedSize=view.getUint32(offset+20,true),size=view.getUint32(offset+24,true);
  const nameLength=view.getUint16(offset+28,true),extraLength=view.getUint16(offset+30,true),commentLength=view.getUint16(offset+32,true);
  const localOffset=view.getUint32(offset+42,true);
  const path=decoder.decode(bytes.subarray(offset+46,offset+46+nameLength)).replace(/\\/g,'/');
  offset+=46+nameLength+extraLength+commentLength;
  const name=path.split('/').pop();
  if(!name||path.startsWith('__MACOSX/')||name.startsWith('.'))continue;
  const type=imageTypes[name.split('.').pop().toLowerCase()];if(!type)continue;
  if(flags&1)throw Error('Password-protected ZIP files are not supported.');
  if(compressedSize===0xffffffff||size===0xffffffff)throw Error('ZIP64 files are not supported. Create a smaller ZIP.');
  entries.push({path,name,type,size,method,compressedSize,localOffset});
 }
 if(!entries.length)throw Error('No JPG / PNG / WebP photos found in this ZIP file.');
 if(entries.length>500)throw Error('ZIP has more than 500 photos. Import smaller batches.');
 const files=[];
 for(const entry of entries){
  const{path,name,type,size,method,compressedSize,localOffset}=entry;
  if(size>5*1024*1024){files.push({name,type,size,path,blob:null});continue} // matchPhotos reports it as too large
  if(view.getUint32(localOffset,true)!==0x04034b50)throw Error('ZIP file is damaged.');
  const start=localOffset+30+view.getUint16(localOffset+26,true)+view.getUint16(localOffset+28,true);
  const data=bytes.subarray(start,start+compressedSize);
  let blob;
  if(method===0)blob=new Blob([data],{type});
  else if(method===8){
   if(typeof DecompressionStream==='undefined')throw Error('This browser cannot open ZIP files. Please use the photo folder option.');
   blob=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
   blob=new Blob([blob],{type});
  }else throw Error('ZIP uses an unsupported compression method. Please re-create the ZIP normally.');
  files.push({name,type,size:blob.size,path,blob});
 }
 return files;
}
