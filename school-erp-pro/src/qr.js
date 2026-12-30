import qrcode from 'qrcode-generator';

qrcode.stringToBytes = value => Array.from(new TextEncoder().encode(value));

// Error correction M, black on white. Cell 8px with a 32px (4-module)
// quiet zone, so the image stays sharp and scannable when printed at
// document size (>=15mm; >=11mm on ID cards) — do not crop the margin.
export function qrImage(text) {
  try {
    const code = qrcode(0, 'M');
    code.addData(text);
    code.make();
    return code.createDataURL(8, 32);
  } catch {
    return undefined;
  }
}
