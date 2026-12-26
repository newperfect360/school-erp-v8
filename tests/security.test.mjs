import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
test('every page is served with browser security headers', async () => {
  const headers = Object.fromEntries(JSON.parse(await read('vercel.json')).headers.find(h => h.source === '/(.*)').headers.map(h => [h.key, h.value])), csp = headers['Content-Security-Policy'];
  assert.match(csp, /frame-ancestors 'none'/); assert.match(csp, /object-src 'none'/); assert.doesNotMatch(csp.match(/script-src[^;]*/)[0], /unsafe|\*|data:/);
  for (const key of ['X-Frame-Options', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy', 'Strict-Transport-Security']) assert.ok(headers[key], key);
});
test('no database rules file grants access to every signed-in account', async () => {
  const files = (await readdir(new URL('../school-erp-pro/backend/', import.meta.url))).filter(f => f.endsWith('.rules')); assert.ok(files.includes('firestore.production.rules'));
  for (const file of files) for (const rule of (await read('school-erp-pro/backend/' + file)).match(/allow[^;]*;/g)) { assert.doesNotMatch(rule, /if\s+true/, file); assert.doesNotMatch(rule, /write[^;]*if[^;]*request\.auth != null\s*;/, file); }
});
