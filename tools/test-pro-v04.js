'use strict';
/* Dependency-free unit tests for the v0.4.0 Pro Tools pure helpers.
   Run: node tools/test-pro-v04.js */
const assert = require('assert');
const app = require('../extension/app.js');
let n = 0;
const ok = (cond, msg) => { assert(cond, msg); n++; };

/* Exam packs reference real presets */
for (const [key, pack] of Object.entries(app.EXAM_PACKS)) {
  ok(pack.items.length >= 1, key + ' has items');
  for (const item of pack.items) {
    ok(app.PRESETS.some((p) => p.id === item.preset), key + ' preset exists: ' + item.preset);
    ok(item.out.endsWith('.jpg'), 'pack output is jpg');
  }
}
ok(app.EXAM_PACKS.ibps.items.length === 4, 'IBPS pack has photo/signature/thumb/declaration');
ok(app.EXAM_PACKS.passport.items.length === 1, 'passport pack photo only');
for (const id of [...app.ALL_EXAM_PHOTO_PRESETS, ...app.ALL_EXAM_SIGNATURE_PRESETS]) {
  ok(app.PRESETS.some((p) => p.id === id), 'all-exam preset exists: ' + id);
}
assert.strictEqual(app.packFileName('ibps-photo', 'photo'), 'ibps-photo-photo.jpg'); n++;

const checklist = app.packChecklist('IBPS / SBI Exam Pack',
  [{ name: 'photo.jpg', presetLabel: 'IBPS photo', minKB: 20, maxKB: 50, bytes: 30720 }],
  ['signature.jpg (IBPS signature)']);
ok(checklist.includes('[x] photo.jpg'), 'checklist marks done file');
ok(checklist.includes('30.0 KB'), 'checklist shows KB');
ok(checklist.includes('[ ] MISSING: signature.jpg'), 'checklist marks missing');

/* Background flood fill: white border, dark centre block */
{
  const w = 10, h = 10;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const centre = x >= 4 && x <= 5 && y >= 4 && y <= 5;
    data[i] = data[i + 1] = data[i + 2] = centre ? 20 : 240;
    data[i + 3] = 255;
  }
  const changed = app.floodFillBackground(data, w, h, { r: 47, g: 111, b: 208 }, 42);
  ok(changed === 96, 'flood fill changed background only, got ' + changed);
  const ci = (4 * w + 4) * 4;
  ok(data[ci] === 20, 'centre untouched');
  ok(data[0] === 47 && data[1] === 111 && data[2] === 208, 'corner is new blue');
  assert.deepStrictEqual(app.hexToRgb('#2f6fd0'), { r: 47, g: 111, b: 208 }); n++;
  assert.deepStrictEqual(app.hexToRgb('junk'), { r: 255, g: 255, b: 255 }); n++;
}

/* Sharpen: flat image unchanged, edge contrast increases */
{
  const flat = new Uint8ClampedArray(5 * 5 * 4).fill(128);
  const outFlat = app.sharpenPixels(flat, 5, 5, 0.9);
  ok(outFlat[2 * 5 * 4 + 2 * 4] === 128, 'flat stays flat');
  const edge = new Uint8ClampedArray(5 * 5 * 4);
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
    const i = (y * 5 + x) * 4;
    edge[i] = edge[i + 1] = edge[i + 2] = x < 2 ? 60 : 190; edge[i + 3] = 255;
  }
  const out = app.sharpenPixels(edge, 5, 5, 1.0);
  const darkSide = out[(2 * 5 + 1) * 4], lightSide = out[(2 * 5 + 2) * 4];
  ok(darkSide < 60, 'dark side of edge darkened: ' + darkSide);
  ok(lightSide > 190, 'light side of edge brightened: ' + lightSide);
}

/* Contrast stretch + stats */
{
  const data = new Uint8ClampedArray([100, 100, 100, 255, 150, 150, 150, 255]);
  app.contrastStretch(data);
  ok(data[0] < 100 && data[4] > 150, 'contrast stretched');
  const w = 20, h = 20;
  const checker = new Uint8ClampedArray(w * h * 4);
  const smooth = new Uint8ClampedArray(w * h * 4).fill(200);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    checker[i] = checker[i + 1] = checker[i + 2] = (x + y) % 2 ? 0 : 255; checker[i + 3] = 255;
    smooth[i + 3] = 255;
  }
  const cs = app.imageStats(checker, w, h), ss = app.imageStats(smooth, w, h);
  ok(cs.blurScore > ss.blurScore, 'checker sharper than smooth');
  ok(Math.abs(ss.meanLum - 200) < 1, 'mean luminance');
}

/* EXIF date parse: synthetic little-endian TIFF with DateTimeOriginal */
function syntheticExifJpeg(dateStr) {
  // TIFF: header(8) IFD0(2+12+4) ExifIFD(2+12+4) then ascii date
  const tiff = [];
  const u16 = (v) => [v & 255, (v >> 8) & 255];
  const u32 = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255];
  tiff.push(0x49, 0x49, ...u16(42), ...u32(8)); // II, 42, IFD0 at 8
  const exifIfdOff = 8 + 2 + 12 + 4; // 26
  const dateOff = exifIfdOff + 2 + 12 + 4; // 44
  tiff.push(...u16(1)); // IFD0: 1 entry
  tiff.push(...u16(0x8769), ...u16(4), ...u32(1), ...u32(exifIfdOff)); // ExifIFD pointer
  tiff.push(...u32(0)); // next IFD
  const ascii = [...dateStr].map((c) => c.charCodeAt(0)).concat([0]);
  tiff.push(...u16(1)); // ExifIFD: 1 entry
  tiff.push(...u16(0x9003), ...u16(2), ...u32(ascii.length), ...u32(dateOff));
  tiff.push(...u32(0));
  tiff.push(...ascii);
  const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff]; // "Exif\0\0"
  const segLen = app1.length + 2;
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, (segLen >> 8) & 255, segLen & 255,
    ...app1, 0xff, 0xd9]);
}
{
  const d = app.parseExifDate(syntheticExifJpeg('2025:06:15 10:30:00'));
  ok(d && d.getFullYear() === 2025 && d.getMonth() === 5 && d.getDate() === 15,
    'EXIF DateTimeOriginal parsed: ' + d);
  ok(app.parseExifDate(new Uint8Array([0xff, 0xd8, 0xff, 0xd9])) === null, 'no EXIF -> null');
  ok(app.parseExifDate(new Uint8Array([1, 2, 3])) === null, 'not JPEG -> null');
  ok(app.parseExifDate(null) === null, 'null -> null');
}

/* Photo warnings */
{
  const now = new Date(2026, 11, 31);
  const old = app.photoWarnings({ width: 2000, height: 2500,
    exifDate: new Date(2025, 0, 1), now, meanLum: 140, blurScore: 500 });
  ok(old.some((s) => s.includes('purani')), 'old photo warned');
  const fresh = app.photoWarnings({ width: 2000, height: 2500,
    exifDate: new Date(2026, 11, 20), now, meanLum: 140, blurScore: 500 });
  ok(fresh.length === 0, 'fresh good photo: no warnings');
  const bad = app.photoWarnings({ width: 200, height: 200, exifDate: null, now,
    meanLum: 40, blurScore: 10 });
  ok(bad.length >= 4, 'small+dark+blurry+no-date all warned: ' + bad.length);
}

/* Signature placement math (A4 = 595.28 x 841.89 pt) */
{
  const br = app.signaturePlacement(595.28, 841.89, 600, 200, 'bottom-right', 30);
  ok(Math.abs(br.width - 595.28 * 0.3) < 0.01, 'width 30% of page');
  ok(Math.abs(br.height - br.width / 3) < 0.01, 'aspect kept');
  ok(br.x + br.width <= 595.28 - 35, 'inside right margin');
  ok(br.y === 36, 'bottom margin');
  const bl = app.signaturePlacement(595.28, 841.89, 600, 200, 'bottom-left', 30);
  ok(bl.x === 36, 'bottom-left x');
  const cb = app.signaturePlacement(595.28, 841.89, 600, 200, 'center-bottom', 30);
  ok(Math.abs(cb.x + cb.width / 2 - 595.28 / 2) < 0.01, 'centred');
}

/* Format detection */
{
  ok(app.detectImageFormat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])) === 'jpeg', 'jpeg magic');
  const webp = new Uint8Array(12);
  webp.set([...'RIFF'].map((c) => c.charCodeAt(0)), 0);
  webp.set([...'WEBP'].map((c) => c.charCodeAt(0)), 8);
  ok(app.detectImageFormat(webp) === 'webp', 'webp magic');
  const heic = new Uint8Array(12);
  heic.set([...'ftyp'].map((c) => c.charCodeAt(0)), 4);
  heic.set([...'heic'].map((c) => c.charCodeAt(0)), 8);
  ok(app.detectImageFormat(heic) === 'heic', 'heic brand');
  ok(app.detectImageFormat(null, 'photo.HEIC') === 'heic', 'heic by name');
  ok(app.detectImageFormat(null, 'x.webp') === 'webp', 'webp by name');
  ok(app.detectImageFormat(null, 'x.bin') === 'unknown', 'unknown');
}

/* Face crop rect */
{
  const centred = app.faceCropRect(1000, 1000, null, 413 / 531);
  ok(!centred.usedFace, 'fallback flagged');
  ok(Math.abs(centred.w / centred.h - 413 / 531) < 0.01, 'ratio kept');
  const face = { x: 700, y: 100, width: 200, height: 240 };
  const r = app.faceCropRect(1200, 900, face, 413 / 531);
  ok(r.usedFace, 'face used');
  ok(r.x >= 0 && r.x + r.w <= 1200.01 && r.y >= 0 && r.y + r.h <= 900.01, 'crop inside image');
  ok(800 >= r.x && 800 <= r.x + r.w, 'face centre inside crop horizontally');
}

console.log(`Pro v0.4 unit tests: ${n} assertions, all passed`);
