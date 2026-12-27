// One JPEG per A4 page. The page is drawn by the browser, so Marathi letters join correctly.
const encode = text => new TextEncoder().encode(text);
export function pdfFromJpegs(pages) {
  const parts = [], offsets = []; let length = 0;
  const add = value => { const bytes = typeof value === 'string' ? encode(value) : value; parts.push(bytes); length += bytes.length; };
  const object = (number, ...body) => { offsets[number] = length; add(`${number} 0 obj\n`); body.forEach(add); add('\nendobj\n'); };
  add('%PDF-1.4\n');
  object(1, '<</Type/Catalog/Pages 2 0 R>>');
  object(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
  pages.forEach(({ bytes, width, height, natural }, i) => {
    const page = 3 + i * 3, tall = natural ? Math.round(595.28 * height / width * 100) / 100 : 841.89, content = `q 595.28 0 0 ${tall} 0 0 cm /P Do Q`;
    object(page, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 ${tall}]/Resources<</XObject<</P ${page + 2} 0 R>>>>/Contents ${page + 1} 0 R>>`);
    object(page + 1, `<</Length ${content.length}>>stream\n${content}\nendstream`);
    object(page + 2, `<</Type/XObject/Subtype/Image/Width ${width}/Height ${height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${bytes.length}>>stream\n`, bytes, '\nendstream');
  });
  const start = length;
  add(`xref\n0 ${offsets.length}\n0000000000 65535 f \n${offsets.slice(1).map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size ${offsets.length}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
const base64 = blob => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1]); r.onerror = () => reject(r.error); r.readAsDataURL(blob); });
export function downloadFile(blob, name) { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
// Returns 'app' (parent's chat opened by the Android app), 'share' (phone share sheet), 'download' or '' when cancelled.
export async function sharePdf(blob, name, { mobile = '', text = '' } = {}) {
  if (window.PerfectEduFiles?.share) { window.PerfectEduFiles.share(name, await base64(blob), mobile.replace(/\D/g, ''), text); return 'app'; }
  const file = new File([blob], name, { type: 'application/pdf' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text }); return 'share'; } catch (error) { if (error.name === 'AbortError') return ''; }
  }
  downloadFile(blob, name); return 'download';
}
