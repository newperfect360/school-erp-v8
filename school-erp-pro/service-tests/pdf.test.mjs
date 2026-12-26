import test from 'node:test';
import assert from 'node:assert/strict';
import { pdfFromJpegs } from '../src/services/pdf.js';
test('result PDF has one A4 page per student and a correct cross-reference table', async () => {
  const page = n => ({ bytes: new Uint8Array(n).fill(255), width: 10, height: 14 }), raw = Buffer.from(await pdfFromJpegs([page(5), page(900)]).arrayBuffer()).toString('latin1');
  assert.match(raw, /\/Count 2\//); assert.ok(raw.endsWith('%%EOF'));
  const start = Number(raw.match(/startxref\n(\d+)/)[1]); assert.equal(raw.slice(start, start + 4), 'xref');
  [...raw.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].forEach((m, i) => assert.ok(raw.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`)));
});
