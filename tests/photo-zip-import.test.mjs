import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { extractZipPhotos, matchPhotos } from "../school-erp-pro/src/services/photoImport.js";

// Minimal ZIP builder (stored + deflate entries) for tests.
function makeZip(entries) {
  const chunks = [], central = [];
  let offset = 0;
  for (const { name, data, deflate } of entries) {
    const nameBytes = Buffer.from(name), raw = Buffer.from(data);
    const stored = deflate ? deflateRawSync(raw) : raw, method = deflate ? 8 : 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4);
    local.writeUInt16LE(method, 8); local.writeUInt32LE(stored.length, 18);
    local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(nameBytes.length, 26);
    chunks.push(local, nameBytes, stored);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(20, 4); dir.writeUInt16LE(20, 6);
    dir.writeUInt16LE(method, 10); dir.writeUInt32LE(stored.length, 20);
    dir.writeUInt32LE(raw.length, 24); dir.writeUInt16LE(nameBytes.length, 28);
    dir.writeUInt32LE(offset, 42);
    central.push(dir, nameBytes);
    offset += 30 + nameBytes.length + stored.length;
  }
  const centralSize = central.reduce((n, c) => n + c.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12); eocd.writeUInt32LE(offset, 16);
  return new Blob([Buffer.concat([...chunks, ...central, eocd])], { type: "application/zip" });
}

test("extracts photos from ZIP subfolder and matches by photoNumber", async () => {
  const zip = makeZip([
    { name: "photos/9-001.jpg", data: "jpeg-one", deflate: true },
    { name: "photos/9-002.png", data: "png-two" },
    { name: "photos/readme.txt", data: "ignore me" },
    { name: "__MACOSX/._9-001.jpg", data: "junk" },
  ]);
  const files = await extractZipPhotos(zip);
  assert.equal(files.length, 2);
  assert.deepEqual(files.map(f => f.name), ["9-001.jpg", "9-002.png"]);
  assert.equal(await files[0].blob.text(), "jpeg-one");
  const students = [
    { id: "a", name: "Student A", photoNumber: "9-001" },
    { id: "b", name: "Student B", photoNumber: "9-002" },
    { id: "c", name: "Student C", photoNumber: "9-003" },
  ];
  const { rows, missing } = matchPhotos(students, files, "photoNumber");
  assert.equal(rows.filter(r => !r.error).length, 2);
  assert.deepEqual(missing.map(s => s.id), ["c"]);
});

test("duplicate photo numbers across ZIP subfolders are blocked", async () => {
  const zip = makeZip([
    { name: "a/9-001.jpg", data: "one" },
    { name: "b/9-001.jpg", data: "two" },
  ]);
  const files = await extractZipPhotos(zip);
  const { rows } = matchPhotos([{ id: "a", name: "A", photoNumber: "9-001" }], files, "photoNumber");
  assert.ok(rows.every(r => /Duplicate/.test(r.error)));
});

test("rejects non-ZIP and ZIP without photos", async () => {
  await assert.rejects(() => extractZipPhotos(new Blob(["not a zip"])), /not a valid ZIP/);
  await assert.rejects(
    () => extractZipPhotos(makeZip([{ name: "notes.txt", data: "hi" }])),
    /No JPG/);
});
