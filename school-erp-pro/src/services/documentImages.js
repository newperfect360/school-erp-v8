// A certificate repeats the school logo on every copy. One saved record may hold at most 1 MB,
// so each picture is kept once and put back when the document is opened.
export function packImages(html){
  const images=[],packed=String(html||'').replace(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]{2000,}/gi,uri=>{let i=images.indexOf(uri);if(i<0)i=images.push(uri)-1;return `[[image-${i}]]`;});
  return {html:packed,images};
}
export const unpackImages=item=>String(item?.html||'').replace(/\[\[image-(\d+)\]\]/g,(all,i)=>item?.images?.[i]??all);
