'use strict';
/* FormReady India v0.4.0 — everything runs locally in the browser.
   PDF Toolkit uses bundled pdf.js (render/compress) and pdf-lib
   (merge/split/rotate) from vendor/ — no remote code, no uploads.
   The only network call is license activation/validation with Dodo
   Payments, and only when the user activates a Pro key. No analytics. */

/* Dodo Payments configuration — fill after creating the Dodo products.
   checkoutPro / checkoutShop: Dodo checkout links for the two products.
   businessId: your Dodo business_id; activation rejects keys issued by
   any other business so another seller's key cannot unlock Pro. */
const DODO = {
  apiBase: 'https://live.dodopayments.com',
  businessId: 'bus_0NuuxeDCGWsfmECke8VFd',
  checkoutPro: 'https://checkout.dodopayments.com/buy/pdt_0NuuyBq75tPaErjmWjLJH?quantity=1',
  checkoutShop: 'https://checkout.dodopayments.com/buy/pdt_0NuuyKVWNw9fGXjnlXf0R?quantity=1',
};

/* Presets checked against exam notices / guidelines, December 2026.
   Exam bodies change rules between cycles; the UI tells users to
   confirm against their official notification. */
const PRESETS = [
  { id: 'ssc-signature', label: 'SSC — Signature (10–20 KB)', w: 709, h: 236, minKB: 10, maxKB: 20,
    note: 'SSC signature: JPG 10–20 KB, about 6.0 × 2.0 cm (709 × 236 px at 300 DPI), black/blue ink on white paper. Current SSC forms capture your photo live — only the signature is uploaded.' },
  { id: 'ssc-photo', label: 'SSC — Photo, where upload is asked (20–50 KB)', w: 413, h: 531, minKB: 20, maxKB: 50,
    note: 'SSC photo where a file upload applies: JPG 20–50 KB, about 3.5 × 4.5 cm. Most current SSC forms take a live photo instead — do not upload an old photo there.' },
  { id: 'ibps-photo', label: 'IBPS / SBI — Photo (20–50 KB)', w: 200, h: 230, minKB: 20, maxKB: 50,
    note: 'IBPS/SBI photo: 200 × 230 px preferred, JPG 20–50 KB, light (preferably white) background.' },
  { id: 'ibps-signature', label: 'IBPS / SBI — Signature (10–20 KB)', w: 140, h: 60, minKB: 10, maxKB: 20,
    note: 'IBPS/SBI signature: 140 × 60 px preferred, JPG 10–20 KB, black ink on white paper, not in capital letters.' },
  { id: 'ibps-thumb', label: 'IBPS / SBI — Left thumb impression (20–50 KB)', w: 240, h: 240, minKB: 20, maxKB: 50,
    note: 'IBPS/SBI left thumb impression: 240 × 240 px, JPG 20–50 KB.' },
  { id: 'ibps-declaration', label: 'IBPS / SBI — Handwritten declaration (50–100 KB)', w: 800, h: 400, minKB: 50, maxKB: 100,
    note: 'IBPS/SBI handwritten declaration: 800 × 400 px preferred, JPG 50–100 KB. Write in English, in your own handwriting.' },
  { id: 'upsc-photo', label: 'UPSC — Photo (20–200 KB)', w: 600, h: 750, minKB: 20, maxKB: 200,
    note: 'UPSC photo: colour JPG 20–200 KB on plain white background, face covering at least 75% of the picture, both ears visible. A live photo is also taken.' },
  { id: 'upsc-signature', label: 'UPSC — Signature ×3 (20–100 KB)', w: 450, h: 450, minKB: 20, maxKB: 100,
    note: 'UPSC signature: sign three times, one below another, black ink on plain white paper. One JPG, 20–100 KB, 350–500 px.' },
  { id: 'neet-photo', label: 'NEET / JEE (NTA) — Photo (10–200 KB)', w: 600, h: 750, minKB: 10, maxKB: 200,
    note: 'NTA photo: JPG 10–200 KB, white background, face covering about 80% of the picture, ears visible.' },
  { id: 'neet-signature', label: 'NEET / JEE (NTA) — Signature (10–100 KB)', w: 600, h: 200, minKB: 10, maxKB: 100,
    note: 'NTA signature: JPG 10–100 KB, black ink on white paper.' },
  { id: 'passport', label: 'Indian Passport — Photo (630 × 810)', w: 630, h: 810, minKB: 0, maxKB: 300,
    note: 'Passport Seva photo: 3.5 × 4.5 cm, 630 × 810 px, JPEG. Check Passport Seva for the current file-size limit before uploading.' },
  { id: 'custom', label: 'Custom size…', w: 413, h: 531, minKB: 20, maxKB: 50,
    note: 'Type the exact pixels and KB range from your notification.' },
];

const PROFILE_FIELDS = [
  ['fullName', 'Full name'], ['firstName', 'First name'], ['lastName', 'Last name'],
  ['fatherName', "Father's name"], ['motherName', "Mother's name"],
  ['email', 'Email'], ['phone', 'Mobile number'],
  ['address', 'Address'], ['city', 'City / District'], ['state', 'State'],
  ['pinCode', 'PIN code'], ['qualification', 'Highest qualification'],
  ['university', 'University / Board'], ['percentage', 'Percentage / CGPA'],
  ['category', 'Category (Gen/OBC/SC/ST/EWS)'], ['gender', 'Gender'],
];

/* ---------- pure helpers (unit-tested in Node) ---------- */

/* Pad a JPEG to a minimum byte size with standard COM (comment) segments.
   Some portals reject files below a minimum KB, but a small signature at
   maximum quality can naturally be 3–4 KB. Padding changes no pixels;
   the UI discloses when it was used. */
function padJpegBytes(bytes, targetBytes) {
  if (bytes.length >= targetBytes) return bytes;
  if (bytes.length < 2 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes;
  const chunks = [bytes.slice(0, 2)];
  let remaining = targetBytes - bytes.length;
  const filler = new TextEncoder().encode(
    'FormReady India: padding to meet the portal minimum file size. ');
  while (remaining > 0) {
    const segTotal = Math.min(remaining, 65535);
    if (segTotal < 4) { // too small for a segment; overshoot slightly instead
      const seg = new Uint8Array(segTotal + 4);
      seg[0] = 0xff; seg[1] = 0xfe;
      seg[2] = ((segTotal + 2) >> 8) & 0xff; seg[3] = (segTotal + 2) & 0xff;
      for (let i = 4; i < seg.length; i++) seg[i] = filler[(i - 4) % filler.length];
      chunks.push(seg);
      break;
    }
    const seg = new Uint8Array(segTotal);
    seg[0] = 0xff; seg[1] = 0xfe;
    const len = segTotal - 2; // length field includes its own 2 bytes
    seg[2] = (len >> 8) & 0xff; seg[3] = len & 0xff;
    for (let i = 4; i < seg.length; i++) seg[i] = filler[(i - 4) % filler.length];
    chunks.push(seg);
    remaining -= segTotal;
  }
  chunks.push(bytes.slice(2));
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}

const PAGE_SIZES = { // points (1/72 inch)
  a4: { w: 595.28, h: 841.89 },
  letter: { w: 612, h: 792 },
};

/* Parse a page-range string like "1-3,5,8-10" into sorted unique
   0-based indices. Throws with a user-readable message on bad input. */
function parsePageRange(str, totalPages) {
  const s = String(str || '').trim();
  if (!s) throw new Error('Type the pages you want, e.g. 1-3,5');
  const out = new Set();
  for (const part of s.split(',')) {
    const p = part.trim();
    const m = p.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
    if (!m) throw new Error(`"${p}" is not a page or range like 2 or 2-4.`);
    let a = Number(m[1]); let b = m[2] ? Number(m[2]) : a;
    if (a > b) [a, b] = [b, a];
    if (a < 1 || b > totalPages) {
      throw new Error(`Pages must be between 1 and ${totalPages} (this PDF has ${totalPages}).`);
    }
    for (let i = a; i <= b; i++) out.add(i - 1);
  }
  return [...out].sort((x, y) => x - y);
}

/* Quality/resolution ladder for fitting a PDF under a KB target.
   Each step is strictly smaller than the previous; the caller renders
   at step 0 and walks down until the file fits or steps run out. */
function compressSteps() {
  return [
    { quality: 0.82, maxSide: 2000 }, { quality: 0.75, maxSide: 1700 },
    { quality: 0.65, maxSide: 1450 }, { quality: 0.55, maxSide: 1250 },
    { quality: 0.47, maxSide: 1080 }, { quality: 0.4, maxSide: 950 },
    { quality: 0.34, maxSide: 820 }, { quality: 0.28, maxSide: 700 },
    { quality: 0.22, maxSide: 580 }, { quality: 0.16, maxSide: 460 },
  ];
}

/* Pad a PDF to a minimum byte size with comment lines after %%EOF.
   Readers ignore trailing comments; some portals reject files that
   are below a minimum KB. Disclosed in the UI when used. */
function padPdfBytes(bytes, targetBytes) {
  if (bytes.length >= targetBytes) return bytes;
  const enc = new TextEncoder();
  const line = '% FormReady India: padding to meet the portal minimum file size.\n';
  let need = targetBytes - bytes.length - 1; // for the leading newline
  let pad = '\n';
  while (need > 0) {
    const take = Math.min(need, line.length);
    pad += line.slice(0, take);
    need -= take;
  }
  const padBytes = enc.encode(pad);
  const out = new Uint8Array(bytes.length + padBytes.length);
  out.set(bytes); out.set(padBytes, bytes.length);
  return out;
}

/* Convert RGBA pixel data in place: mode 'gray' or 'bw' (threshold). */
function applyGrayMode(data, mode) {
  if (mode !== 'gray' && mode !== 'bw') return data;
  for (let i = 0; i < data.length; i += 4) {
    const y = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    const v = mode === 'bw' ? (y >= 180 ? 255 : 0) : y;
    data[i] = v; data[i + 1] = v; data[i + 2] = v;
  }
  return data;
}

/* Minimal PDF writer: one JPEG per page, fitted with margins.
   pages: [{ jpeg, width, height, pageW?, pageH? }] — per-page size in
   points wins; otherwise opts.pageSize ('a4'|'letter') is used.
   opts.margin in points (default 36; 0 = full-bleed, for compress). */
function buildPdf(pages, opts = {}) {
  const size = PAGE_SIZES[opts.pageSize] || PAGE_SIZES.a4;
  const MARGIN = opts.margin != null ? opts.margin : 36;
  const enc = new TextEncoder();
  const chunks = [];
  const offsets = [];
  let pos = 0;
  const push = (data) => {
    const b = typeof data === 'string' ? enc.encode(data) : data;
    chunks.push(b); pos += b.length;
  };
  const obj = (num, body) => {
    offsets[num] = pos;
    push(`${num} 0 obj\n`);
    if (typeof body === 'function') body(); else push(body);
    push('\nendobj\n');
  };

  const n = pages.length;
  // Object layout: 1 catalog, 2 pages, then per page: page, content, image.
  push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
  pages.forEach((p, i) => {
    const pageObj = 3 + i * 3, contentObj = pageObj + 1, imageObj = pageObj + 2;
    const PAGE_W = p.pageW || size.w, PAGE_H = p.pageH || size.h;
    const availW = PAGE_W - MARGIN * 2, availH = PAGE_H - MARGIN * 2;
    const scale = Math.min(availW / p.width, availH / p.height);
    const w = p.width * scale, h = p.height * scale;
    const x = (PAGE_W - w) / 2, y = (PAGE_H - h) / 2;
    obj(pageObj, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Resources << /XObject << /Im${i} ${imageObj} 0 R >> >> /Contents ${contentObj} 0 R >>`);
    const content = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im${i} Do Q`;
    obj(contentObj, () => {
      push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    });
    obj(imageObj, () => {
      push(`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
      push(p.jpeg);
      push('\nendstream');
    });
  });
  const xrefPos = pos;
  const total = 3 + n * 3;
  push(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let i = 1; i < total; i++) {
    push(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  }
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);
  const out = new Uint8Array(pos);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}

/* Minimal ZIP writer (store/no compression) for the Pro batch set. */
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function buildZip(files) {
  // files: [{ name, data: Uint8Array }]
  const enc = new TextEncoder();
  const chunks = []; const central = []; let offset = 0;
  const u16 = (v) => new Uint8Array([v & 255, (v >> 8) & 255]);
  const u32 = (v) => new Uint8Array([v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255]);
  const push = (b) => { chunks.push(b); offset += b.length; };
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const localOffset = offset;
    push(u32(0x04034b50)); push(u16(20)); push(u16(0x0800)); push(u16(0));
    push(u16(0)); push(u16(0x21)); push(u32(crc));
    push(u32(f.data.length)); push(u32(f.data.length));
    push(u16(name.length)); push(u16(0)); push(name); push(f.data);
    const c = [];
    const cp = (b) => c.push(b);
    cp(u32(0x02014b50)); cp(u16(20)); cp(u16(20)); cp(u16(0x0800)); cp(u16(0));
    cp(u16(0)); cp(u16(0x21)); cp(u32(crc));
    cp(u32(f.data.length)); cp(u32(f.data.length));
    cp(u16(name.length)); cp(u16(0)); cp(u16(0)); cp(u16(0)); cp(u16(0));
    cp(u32(0)); cp(u32(localOffset)); cp(name);
    central.push(...c);
  }
  const centralStart = offset;
  central.forEach(push);
  const centralSize = offset - centralStart;
  push(u32(0x06054b50)); push(u16(0)); push(u16(0));
  push(u16(files.length)); push(u16(files.length));
  push(u32(centralSize)); push(u32(centralStart)); push(u16(0));
  const out = new Uint8Array(offset);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}

function formatKB(bytes) {
  return (bytes / 1024).toFixed(1) + ' KB';
}


/* ---------- v0.4.0 Pro tools: pure helpers (unit-tested in Node) ---------- */

/* Exam packs: which preset files each exam needs in one ZIP. */
const EXAM_PACKS = {
  ssc: { label: 'SSC', items: [
    { slot: 'photo', preset: 'ssc-photo', out: 'photo.jpg', required: false,
      note: 'Current SSC forms capture the photo live; include only if your form asks for an upload.' },
    { slot: 'signature', preset: 'ssc-signature', out: 'signature.jpg', required: true },
  ] },
  ibps: { label: 'IBPS / SBI', items: [
    { slot: 'photo', preset: 'ibps-photo', out: 'photo.jpg', required: true },
    { slot: 'signature', preset: 'ibps-signature', out: 'signature.jpg', required: true },
    { slot: 'thumb', preset: 'ibps-thumb', out: 'thumb-impression.jpg', required: true },
    { slot: 'declaration', preset: 'ibps-declaration', out: 'declaration.jpg', required: true },
  ] },
  upsc: { label: 'UPSC', items: [
    { slot: 'photo', preset: 'upsc-photo', out: 'photo.jpg', required: true },
    { slot: 'signature', preset: 'upsc-signature', out: 'signature.jpg', required: true },
  ] },
  neet: { label: 'NEET / JEE (NTA)', items: [
    { slot: 'photo', preset: 'neet-photo', out: 'photo.jpg', required: true },
    { slot: 'signature', preset: 'neet-signature', out: 'signature.jpg', required: true },
  ] },
  passport: { label: 'Indian Passport', items: [
    { slot: 'photo', preset: 'passport', out: 'photo.jpg', required: true },
  ] },
};

/* One photo (and optional signature) sized for every exam. */
const ALL_EXAM_PHOTO_PRESETS = ['ssc-photo', 'ibps-photo', 'upsc-photo', 'neet-photo', 'passport'];
const ALL_EXAM_SIGNATURE_PRESETS = ['ssc-signature', 'ibps-signature', 'upsc-signature', 'neet-signature'];

function packFileName(presetId, kind) {
  return `${presetId}-${kind}.jpg`;
}

/* Checklist text shipped inside exam-pack / all-exam ZIPs.
   files: [{name, presetLabel, minKB, maxKB, bytes}]; missing: [labels]. */
function packChecklist(title, files, missing) {
  const lines = [
    `FormReady India — ${title}`,
    'Made on your device. Nothing was uploaded anywhere.',
    '',
    'Files in this pack:',
  ];
  for (const f of files) {
    lines.push(`[x] ${f.name} — ${f.presetLabel} — ${formatKB(f.bytes)} (target ${f.minKB}–${f.maxKB} KB)`);
  }
  for (const m of missing || []) lines.push(`[ ] MISSING: ${m} — add it before you submit the form.`);
  lines.push('', 'Before uploading, confirm the size in your official notification — exam rules change between cycles.');
  return lines.join('\n') + '\n';
}

function hexToRgb(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return { r: 255, g: 255, b: 255 };
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/* Replace the background connected to the image edges with a solid
   colour. Flood fill from every border pixel, spreading to neighbours
   whose colour is within `tolerance` (per-channel max difference) of
   the border seed colour they grew from. Works on plain walls; a busy
   background will only partly change — the UI says so honestly.
   data: RGBA Uint8ClampedArray, modified in place. Returns count changed. */
function floodFillBackground(data, w, h, rgb, tolerance) {
  const tol = tolerance == null ? 42 : tolerance;
  const visited = new Uint8Array(w * h);
  const stack = [];
  const seed = (x, y) => {
    const p = y * w + x;
    if (visited[p]) return;
    visited[p] = 1;
    const i = p * 4;
    stack.push(p, data[i], data[i + 1], data[i + 2]);
  };
  for (let x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
  for (let y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }
  let changed = 0;
  while (stack.length) {
    const sb = stack.pop(), sg = stack.pop(), sr = stack.pop(), p = stack.pop();
    const i = p * 4;
    data[i] = rgb.r; data[i + 1] = rgb.g; data[i + 2] = rgb.b; data[i + 3] = 255;
    changed++;
    const x = p % w, y = (p / w) | 0;
    const neighbours = [];
    if (x > 0) neighbours.push(p - 1);
    if (x < w - 1) neighbours.push(p + 1);
    if (y > 0) neighbours.push(p - w);
    if (y < h - 1) neighbours.push(p + w);
    for (const q of neighbours) {
      if (visited[q]) continue;
      const j = q * 4;
      if (Math.abs(data[j] - sr) <= tol && Math.abs(data[j + 1] - sg) <= tol &&
          Math.abs(data[j + 2] - sb) <= tol) {
        visited[q] = 1;
        stack.push(q, sr, sg, sb);
      }
    }
  }
  return changed;
}

/* Unsharp-style sharpening convolution. amount ~0.6–1.4.
   Returns a new RGBA array; alpha forced opaque. */
function sharpenPixels(data, w, h, amount) {
  const a = amount == null ? 0.9 : amount;
  const src = new Uint8ClampedArray(data);
  const out = new Uint8ClampedArray(data);
  const at = (x, y, c) => src[(((y < 0 ? 0 : y >= h ? h - 1 : y) * w) +
    (x < 0 ? 0 : x >= w ? w - 1 : x)) * 4 + c];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const blur = (at(x - 1, y, c) + at(x + 1, y, c) + at(x, y - 1, c) + at(x, y + 1, c)) / 4;
        out[i + c] = src[i + c] + a * (src[i + c] - blur);
      }
      out[i + 3] = 255;
    }
  }
  return out;
}

/* Contrast-stretch each channel between its 1st/99th percentile-ish
   extremes (sampled min/max with a small clip), for scan cleanup.
   In place. */
function contrastStretch(data) {
  const lo = [255, 255, 255], hi = [0, 0, 0];
  for (let i = 0; i < data.length; i += 16) {
    for (let c = 0; c < 3; c++) {
      if (data[i + c] < lo[c]) lo[c] = data[i + c];
      if (data[i + c] > hi[c]) hi[c] = data[i + c];
    }
  }
  for (let c = 0; c < 3; c++) {
    lo[c] = Math.min(lo[c] + 8, 120);
    hi[c] = Math.max(hi[c] - 8, lo[c] + 40);
  }
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      data[i + c] = ((data[i + c] - lo[c]) * 255) / (hi[c] - lo[c]);
    }
    data[i + 3] = 255;
  }
  return data;
}

/* Mean luminance + a blur score (variance of the Laplacian on a
   grayscale pass; higher = sharper). Used for honest photo warnings. */
function imageStats(data, w, h) {
  const gray = new Float32Array(w * h);
  let sum = 0;
  for (let p = 0, i = 0; p < w * h; p++, i += 4) {
    const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    gray[p] = y; sum += y;
  }
  const mean = w * h ? sum / (w * h) : 0;
  let lapSum = 0, lapSq = 0, n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const lap = 4 * gray[p] - gray[p - 1] - gray[p + 1] - gray[p - w] - gray[p + w];
      lapSum += lap; lapSq += lap * lap; n++;
    }
  }
  const lapMean = n ? lapSum / n : 0;
  const blurScore = n ? lapSq / n - lapMean * lapMean : 0;
  return { meanLum: mean, blurScore };
}

/* Parse the capture date from JPEG EXIF (DateTimeOriginal, then
   CreateDate, then DateTime). Returns a Date or null. Local only —
   reads bytes already on the device, sends nothing anywhere. */
function parseExifDate(bytes) {
  try {
    if (!bytes || bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
    let off = 2;
    while (off + 4 <= bytes.length) {
      if (bytes[off] !== 0xff) return null;
      const marker = bytes[off + 1];
      const segLen = (bytes[off + 2] << 8) | bytes[off + 3];
      if (segLen < 2) return null;
      if (marker === 0xe1 && off + 10 <= bytes.length &&
          bytes[off + 4] === 0x45 && bytes[off + 5] === 0x78 && // "Ex"
          bytes[off + 6] === 0x69 && bytes[off + 7] === 0x66 && // "if"
          bytes[off + 8] === 0 && bytes[off + 9] === 0) {
        return parseTiffDate(bytes, off + 10);
      }
      if (marker === 0xda) return null; // start of scan
      off += 2 + segLen;
    }
  } catch { /* malformed EXIF: no date */ }
  return null;
}
function parseTiffDate(bytes, tiff) {
  const u16 = (o, le) => le ? bytes[o] | (bytes[o + 1] << 8) : (bytes[o] << 8) | bytes[o + 1];
  const u32 = (o, le) => le
    ? (bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16) | (bytes[o + 3] << 24)) >>> 0
    : ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0;
  const order = String.fromCharCode(bytes[tiff], bytes[tiff + 1]);
  const le = order === 'II';
  if (!le && order !== 'MM') return null;
  if (u16(tiff + 2, le) !== 42) return null;
  const readAscii = (entryOff) => {
    const count = u32(entryOff + 4, le);
    const valueOff = count <= 4 ? entryOff + 8 : tiff + u32(entryOff + 8, le);
    let s = '';
    for (let i = 0; i < count && valueOff + i < bytes.length; i++) {
      const ch = bytes[valueOff + i];
      if (!ch) break;
      s += String.fromCharCode(ch);
    }
    return s.trim();
  };
  const scanIfd = (ifdOff, wanted) => {
    const found = {};
    if (ifdOff + 2 > bytes.length) return found;
    const count = u16(ifdOff, le);
    for (let i = 0; i < count; i++) {
      const e = ifdOff + 2 + i * 12;
      if (e + 12 > bytes.length) break;
      const tag = u16(e, le);
      if (wanted.includes(tag)) found[tag] = readAscii(e);
      if (tag === 0x8769) found.__exifIfd = tiff + u32(e + 8, le);
    }
    return found;
  };
  const ifd0 = scanIfd(tiff + u32(tiff + 4, le), [0x0132]);
  let dateStr = null;
  if (ifd0.__exifIfd) {
    const exif = scanIfd(ifd0.__exifIfd, [0x9003, 0x9004]);
    dateStr = exif[0x9003] || exif[0x9004] || null;
  }
  dateStr = dateStr || ifd0[0x0132] || null;
  if (!dateStr) return null;
  const m = dateStr.match(/^(\d{4})[:\-](\d{2})[:\-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]),
    Number(m[4]), Number(m[5]), Number(m[6]));
  return isNaN(d.getTime()) ? null : d;
}

/* Plain-language photo warnings. now/exifDate are Dates (or null). */
function photoWarnings(opts) {
  const warnings = [];
  const { width, height, exifDate, now, meanLum, blurScore } = opts || {};
  if (exifDate && now) {
    const ageDays = Math.floor((now - exifDate) / 86400000);
    if (ageDays > 183) {
      warnings.push(`Ye photo lagbhag ${Math.round(ageDays / 30)} mahine purani lagti hai (camera date ke hisaab se). Kai exam 3–6 mahine se purani photo reject kar dete hain — nayi photo lena surakshit rahega. / This photo looks about ${Math.round(ageDays / 30)} months old; many exams reject photos older than 3–6 months.`);
    } else if (ageDays < 0) {
      warnings.push('Photo ki camera date aaj se aage ki hai — date galat set ho sakti hai. / The camera date is in the future; it may be set incorrectly.');
    }
  } else if (!exifDate) {
    warnings.push('Photo me camera date (EXIF) nahi mili, isliye umar check nahi ho payi. Screenshot ya edit ki hui photo me date aksar hat jaati hai. / No camera date found in this file, so its age could not be checked.');
  }
  if (width && height && (width < 300 || height < 300)) {
    warnings.push(`Photo chhoti hai (${width} × ${height} px) — bade preset par dhundli pad sakti hai. / Small photo (${width} × ${height} px); it may look blurry at larger presets.`);
  }
  if (meanLum != null && meanLum < 70) {
    warnings.push('Photo andheri lagti hai — roshni me dobara lena behtar hoga. / The photo looks dark; retake it in better light if you can.');
  } else if (meanLum != null && meanLum > 215) {
    warnings.push('Photo bahut zyada roshan (overexposed) lagti hai. / The photo looks overexposed.');
  }
  if (blurScore != null && blurScore < 60) {
    warnings.push('Photo dhundli (blurry) lagti hai — Blur Photo Sudhaar try karo, ya sthir haath se dobara lo. / The photo looks blurry; try Blur Photo Sudhaar or retake it steadily.');
  }
  return warnings;
}

/* Where a signature image goes on a PDF page (pdf-lib coordinates:
   origin bottom-left, points). sizePct = width as % of page width. */
function signaturePlacement(pageW, pageH, imgW, imgH, position, sizePct) {
  const width = Math.max(40, Math.min(pageW * 0.9, pageW * ((sizePct || 30) / 100)));
  const height = width * (imgH / Math.max(1, imgW));
  const margin = 36;
  let x = pageW - margin - width;
  if (position === 'bottom-left') x = margin;
  else if (position === 'center-bottom') x = (pageW - width) / 2;
  const y = margin;
  return { x, y, width, height };
}

/* Sniff an image format from magic bytes (falls back to name/type). */
function detectImageFormat(bytes, name, type) {
  if (bytes && bytes.length >= 12) {
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpeg';
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png';
    const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (riff === 'RIFF' && webp === 'WEBP') return 'webp';
    const brand = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7],
      bytes[8], bytes[9], bytes[10], bytes[11]);
    if (brand.startsWith('ftyp') && /heic|heix|hevc|heim|heis|mif1|mif2|msf1/.test(brand.slice(4))) return 'heic';
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return 'gif';
    if (bytes[0] === 0x42 && bytes[1] === 0x4d) return 'bmp';
  }
  const n = String(name || '').toLowerCase();
  if (/\.hei[cf]$/.test(n)) return 'heic';
  if (/\.webp$/.test(n)) return 'webp';
  if (/\.png$/.test(n)) return 'png';
  if (/\.jpe?g$/.test(n)) return 'jpeg';
  if (type && type.includes('heic')) return 'heic';
  if (type && type.includes('webp')) return 'webp';
  return 'unknown';
}

/* Source crop rect for a target aspect ratio, centred on a face box
   ({x,y,width,height} in source px) when given, else image centre.
   Face is placed in the upper-middle, as passport rules expect. */
function faceCropRect(imgW, imgH, face, targetRatio) {
  const ratio = targetRatio || (413 / 531);
  let w = imgW, h = imgW / ratio;
  if (h > imgH) { h = imgH; w = imgH * ratio; }
  if (face && face.width > 0) {
    // Aim: face width ≈ 55% of crop width, face centre at 42% height.
    const wantW = Math.min(imgW, Math.max(w * 0.45, face.width / 0.55));
    w = wantW; h = w / ratio;
    if (h > imgH) { h = imgH; w = h * ratio; }
    const cx = face.x + face.width / 2;
    const cy = face.y + face.height / 2;
    let x = cx - w / 2;
    let y = cy - h * 0.42;
    x = Math.max(0, Math.min(imgW - w, x));
    y = Math.max(0, Math.min(imgH - h, y));
    return { x, y, w, h, usedFace: true };
  }
  return { x: (imgW - w) / 2, y: Math.max(0, (imgH - h) * 0.25), w, h, usedFace: false };
}


if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PRESETS, PROFILE_FIELDS, padJpegBytes, buildPdf, buildZip, crc32, formatKB, DODO,
    PAGE_SIZES, parsePageRange, compressSteps, padPdfBytes, applyGrayMode,
    EXAM_PACKS, ALL_EXAM_PHOTO_PRESETS, ALL_EXAM_SIGNATURE_PRESETS, packFileName, packChecklist,
    hexToRgb, floodFillBackground, sharpenPixels, contrastStretch, imageStats,
    parseExifDate, photoWarnings, signaturePlacement, detectImageFormat, faceCropRect };
}

/* ---------- browser UI ---------- */
if (typeof document !== 'undefined') {
  const $ = (id) => document.getElementById(id);
  const storage = {
    async get(key) {
      if (typeof chrome !== 'undefined' && chrome.storage) {
        const r = await chrome.storage.local.get(key); return r[key];
      }
      try { return JSON.parse(localStorage.getItem(key)); } catch { return undefined; }
    },
    async set(key, value) {
      if (typeof chrome !== 'undefined' && chrome.storage) {
        await chrome.storage.local.set({ [key]: value });
      } else localStorage.setItem(key, JSON.stringify(value));
    },
    async remove(key) {
      if (typeof chrome !== 'undefined' && chrome.storage) {
        await chrome.storage.local.remove(key);
      } else localStorage.removeItem(key);
    },
  };

  /* Tabs */
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.panel').forEach((p) =>
        p.classList.toggle('active', p.id === 'tab-' + btn.dataset.tab));
    });
  });

  /* ----- Resize tab ----- */
  const presetSel = $('preset');
  PRESETS.forEach((p) => {
    const o = document.createElement('option');
    o.value = p.id; o.textContent = p.label;
    presetSel.appendChild(o);
  });

  let img = null;          // HTMLImageElement
  let imgName = 'image';
  let trimRect = null;     // {x,y,w,h} in source pixels, or null

  function currentPreset() {
    return PRESETS.find((p) => p.id === presetSel.value) || PRESETS[0];
  }
  function applyPreset() {
    const p = currentPreset();
    $('width').value = p.w; $('height').value = p.h;
    $('minKB').value = p.minKB; $('maxKB').value = p.maxKB;
    $('presetNote').textContent = p.note;
    const isSignature = /signature|declaration|thumb/.test(p.id);
    $('cleanup').checked = isSignature;
    $('trim').checked = /signature/.test(p.id);
    $('fit').value = isSignature ? 'fit' : 'fill';
    renderPreview();
  }
  presetSel.addEventListener('change', applyPreset);

  function computeTrim(image) {
    const maxSide = 700;
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const w = Math.max(1, Math.round(image.naturalWidth * scale));
    const h = Math.max(1, Math.round(image.naturalHeight * scale));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(image, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        if (lum < 200) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return null;
    const pad = Math.round(Math.max(w, h) * 0.03);
    minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
    maxX = Math.min(w - 1, maxX + pad); maxY = Math.min(h - 1, maxY + pad);
    return {
      x: minX / scale, y: minY / scale,
      w: (maxX - minX + 1) / scale, h: (maxY - minY + 1) / scale,
    };
  }

  function renderTo(canvas, tw, th, override) {
    const useImg = (override && override.img) || img;
    canvas.width = tw; canvas.height = th;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, tw, th);
    if (!useImg) return canvas;
    const opt = override || {};
    const src = opt.src || (($('trim').checked && trimRect)
      ? trimRect
      : { x: 0, y: 0, w: useImg.naturalWidth, h: useImg.naturalHeight });
    const zoom = opt.zoom != null ? opt.zoom : Number($('zoom').value) / 100;
    const base = (opt.fit || $('fit').value) === 'fit'
      ? Math.min(tw / src.w, th / src.h)
      : Math.max(tw / src.w, th / src.h);
    const scale = base * zoom;
    const dw = src.w * scale, dh = src.h * scale;
    const dx = (tw - dw) / 2 + (opt.offX != null ? opt.offX : (Number($('offX').value) / 100) * tw * 0.5);
    const dy = (th - dh) / 2 + (opt.offY != null ? opt.offY : (Number($('offY').value) / 100) * th * 0.5);
    ctx.filter = opt.noFilter ? 'none' : `brightness(${$('bright').value}%) contrast(${$('contrast').value}%)`;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(useImg, src.x, src.y, src.w, src.h, dx, dy, dw, dh);
    ctx.filter = 'none';

    if (opt.cleanup != null ? opt.cleanup : $('cleanup').checked) {
      const t = Number($('threshold').value);
      const imageData = ctx.getImageData(0, 0, tw, th);
      const d = imageData.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (lum >= t) { d[i] = d[i + 1] = d[i + 2] = 255; }
        else {
          const v = Math.max(0, Math.round((lum / t) * 160));
          d[i] = d[i + 1] = d[i + 2] = v;
        }
        d[i + 3] = 255;
      }
      ctx.putImageData(imageData, 0, 0);
    }

    if (opt.bgFix != null ? opt.bgFix : ($('bgFix') && $('bgFix').checked)) {
      // Plain background: near-white, low-saturation pixels become the
      // chosen colour. Works for photos shot against a light wall.
      const hex = opt.bgColor || ($('bgColor') ? $('bgColor').value : '#ffffff');
      const br = parseInt(hex.slice(1, 3), 16), bg = parseInt(hex.slice(3, 5), 16), bb = parseInt(hex.slice(5, 7), 16);
      const imageData = ctx.getImageData(0, 0, tw, th);
      const d = imageData.data;
      for (let i = 0; i < d.length; i += 4) {
        const mx = Math.max(d[i], d[i + 1], d[i + 2]);
        const mn = Math.min(d[i], d[i + 1], d[i + 2]);
        if (mn > 185 && mx - mn < 38) { d[i] = br; d[i + 1] = bg; d[i + 2] = bb; }
      }
      ctx.putImageData(imageData, 0, 0);
    }
    return canvas;
  }

  function targetSize() {
    return {
      w: Math.min(4000, Math.max(20, Number($('width').value) || 413)),
      h: Math.min(4000, Math.max(20, Number($('height').value) || 531)),
      minKB: Math.max(0, Number($('minKB').value) || 0),
      maxKB: Math.max(1, Number($('maxKB').value) || 50),
    };
  }

  function renderPreview() {
    const { w, h, minKB, maxKB } = targetSize();
    renderTo($('preview'), w, h);
    $('zoomVal').textContent = $('zoom').value + '%';
    $('previewInfo').textContent = img
      ? `Output: ${w} × ${h} px JPG, target ${minKB}–${maxKB} KB.`
      : `Output will be ${w} × ${h} px JPG, target ${minKB}–${maxKB} KB. Add an image to begin.`;
    $('create').disabled = !img;
  }
  ['width', 'height', 'minKB', 'maxKB', 'fit', 'zoom', 'offX', 'offY',
   'bright', 'contrast', 'cleanup', 'threshold', 'trim', 'bgFix', 'bgColor']
    .forEach((id) => $(id).addEventListener('input', renderPreview));

  function loadImage(file) {
    if (!file || !file.type.startsWith('image/')) return;
    imgName = file.name.replace(/\.[^.]+$/, '') || 'image';
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      img = image;
      trimRect = computeTrim(image);
      $('fileInfo').textContent =
        `${file.name} — ${image.naturalWidth} × ${image.naturalHeight} px, ${formatKB(file.size)}.`;
      $('result').hidden = true;
      renderPreview();
    };
    image.onerror = () => { $('fileInfo').textContent = 'That file could not be read as an image.'; };
    image.src = url;
  }

  const drop = $('drop');
  drop.addEventListener('click', () => $('file').click());
  drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') $('file').click(); });
  $('file').addEventListener('change', (e) => loadImage(e.target.files[0]));
  ['dragover', 'dragenter'].forEach((ev) => drop.addEventListener(ev, (e) => {
    e.preventDefault(); drop.classList.add('over');
  }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => {
    e.preventDefault(); drop.classList.remove('over');
  }));
  drop.addEventListener('drop', (e) => loadImage(e.dataTransfer.files[0]));
  document.addEventListener('paste', (e) => {
    const item = Array.from(e.clipboardData?.items || []).find((i) => i.type.startsWith('image/'));
    if (item) loadImage(item.getAsFile());
  });

  function canvasToBlob(canvas, quality) {
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  }

  /* Encode into [minKB, maxKB]: binary-search JPEG quality for the largest
     file under the cap; downscale only if even low quality is too big;
     pad (disclosed) only if max quality is still under the minimum. */
  async function encodeInRange(tw, th, minKB, maxKB, override) {
    const minBytes = minKB * 1024, maxBytes = maxKB * 1024;
    let w = tw, h = th, blob = null, quality = 0.92;
    for (let attempt = 0; attempt < 6; attempt++) {
      const canvas = renderTo(document.createElement('canvas'), w, h, override);
      let lo = 0.05, hi = 0.98, best = null;
      for (let i = 0; i < 9; i++) {
        quality = (lo + hi) / 2;
        const b = await canvasToBlob(canvas, quality);
        if (b.size <= maxBytes) { best = b; lo = quality; } else hi = quality;
      }
      if (best) { blob = best; break; }
      w = Math.round(w * 0.8); h = Math.round(h * 0.8); // too big even at low quality
    }
    if (!blob) throw new Error('Could not fit the image under the maximum KB.');
    let bytes = new Uint8Array(await blob.arrayBuffer());
    let padded = false;
    if (bytes.length < minBytes) {
      bytes = padJpegBytes(bytes, Math.min(maxBytes, minBytes + 512));
      padded = true;
    }
    return { bytes, width: w, height: h, padded, quality };
  }

  let lastUrl = null;
  $('create').addEventListener('click', async () => {
    const { w, h, minKB, maxKB } = targetSize();
    $('create').disabled = true;
    $('create').textContent = 'Creating…';
    try {
      const r = await encodeInRange(w, h, minKB, maxKB);
      if (lastUrl) URL.revokeObjectURL(lastUrl);
      lastUrl = URL.createObjectURL(new Blob([r.bytes], { type: 'image/jpeg' }));
      const preset = currentPreset();
      const base = preset.id === 'upsc-photo' ? 'photo'
        : preset.id === 'upsc-signature' ? 'signature'
        : `${imgName}-${preset.id}`;
      const dl = $('download');
      dl.href = lastUrl;
      dl.download = base + '.jpg';
      dl.textContent = `Download ${base}.jpg`;
      const inRange = r.bytes.length >= minKB * 1024 && r.bytes.length <= maxKB * 1024;
      $('resultInfo').innerHTML =
        `<strong>${formatKB(r.bytes.length)}</strong> · ${r.width} × ${r.height} px · JPG` +
        (inRange ? ` · <strong>inside your ${minKB}–${maxKB} KB range ✓</strong>` : ' · outside the target range') +
        (r.width !== w ? `<br>Dimensions were reduced to fit under ${maxKB} KB.` : '') +
        (r.padded ? '<br>Note: the image itself was smaller than the portal minimum, so standard JPEG padding was added to reach the minimum KB. Pixels are unchanged.' : '');
      $('result').hidden = false;
    } catch (err) {
      $('resultInfo').textContent = err.message;
      $('result').hidden = false;
    } finally {
      $('create').disabled = false;
      $('create').textContent = 'Create file in KB range';
    }
  });

  /* ----- PDF Toolkit tab ----- */
  let docImages = []; // {name, img}
  const docDrop = $('docDrop');
  docDrop.addEventListener('click', () => $('docFiles').click());
  docDrop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') $('docFiles').click(); });
  ['dragover', 'dragenter'].forEach((ev) => docDrop.addEventListener(ev, (e) => {
    e.preventDefault(); docDrop.classList.add('over');
  }));
  ['dragleave', 'drop'].forEach((ev) => docDrop.addEventListener(ev, (e) => {
    e.preventDefault(); docDrop.classList.remove('over');
  }));
  docDrop.addEventListener('drop', (e) => addDocs(e.dataTransfer.files));
  $('docFiles').addEventListener('change', (e) => addDocs(e.target.files));
  $('docQuality').addEventListener('input', () => {
    $('docQualityVal').textContent = $('docQuality').value + '%';
  });

  function addDocs(files) {
    Array.from(files).filter((f) => f.type.startsWith('image/')).forEach((file) => {
      const image = new Image();
      image.onload = () => { docImages.push({ name: file.name, img: image }); renderDocList(); };
      image.src = URL.createObjectURL(file);
    });
  }
  function renderDocList() {
    const ul = $('docList');
    ul.innerHTML = '';
    docImages.forEach((d, i) => {
      const li = document.createElement('li');
      const label = document.createElement('span');
      label.innerHTML = `${i + 1}. ${d.name} <span class="note">(${d.img.naturalWidth} × ${d.img.naturalHeight})</span>`;
      li.appendChild(label);
      const btns = document.createElement('span');
      const mk = (text, fn, disabled) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = text; b.disabled = !!disabled;
        b.addEventListener('click', fn); btns.appendChild(b);
      };
      mk('↑', () => { [docImages[i - 1], docImages[i]] = [docImages[i], docImages[i - 1]]; renderDocList(); }, i === 0);
      mk('↓', () => { [docImages[i + 1], docImages[i]] = [docImages[i], docImages[i + 1]]; renderDocList(); }, i === docImages.length - 1);
      mk('Remove', () => { docImages.splice(i, 1); renderDocList(); });
      li.appendChild(btns);
      ul.appendChild(li);
    });
    $('makePdf').disabled = docImages.length === 0;
  }

  /* Draw a source (image/canvas) into a fresh canvas, optionally
     converting to grayscale / black-and-white document mode. */
  function drawToCanvas(source, w, h, mode) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(source, 0, 0, w, h);
    if (mode === 'gray' || mode === 'bw') {
      const id = ctx.getImageData(0, 0, w, h);
      applyGrayMode(id.data, mode);
      ctx.putImageData(id, 0, 0);
    }
    return c;
  }
  async function canvasJpegPage(canvas, quality, pageW, pageH) {
    const blob = await canvasToBlob(canvas, quality);
    return { jpeg: new Uint8Array(await blob.arrayBuffer()),
             width: canvas.width, height: canvas.height, pageW, pageH };
  }
  function showPdfResult(infoId, resultId, dlId, pdf, filename, infoHtml) {
    const dl = $(dlId);
    if (dl.href && dl.href.startsWith('blob:')) URL.revokeObjectURL(dl.href);
    dl.href = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
    dl.download = filename;
    $(infoId).innerHTML = infoHtml;
    $(resultId).hidden = false;
  }
  /* Selected target: preset select wins unless "custom" is chosen. */
  function targetFrom(selectId, customId) {
    const v = $(selectId).value;
    if (v === 'custom') return Math.max(0, Number($(customId).value) || 0);
    return Number(v) || 0;
  }

  $('makePdf').addEventListener('click', async () => {
    const targetKB = targetFrom('pdfTargetKB', 'pdfCustomKB');
    const minKB = Math.max(0, Number($('pdfMinKB').value) || 0);
    if ((targetKB > 0 || minKB > 0) && !isPro()) { requirePro('PDF exact-KB size-fit'); return; }
    $('makePdf').disabled = true;
    $('makePdf').textContent = 'Creating PDF…';
    try {
      const mode = $('docMode').value;
      const pageSize = $('docPageSize').value;
      const buildPages = async (quality, maxSide) => {
        const pages = [];
        for (const d of docImages) {
          const scale = Math.min(1, maxSide / Math.max(d.img.naturalWidth, d.img.naturalHeight));
          const w = Math.max(50, Math.round(d.img.naturalWidth * scale));
          const h = Math.max(50, Math.round(d.img.naturalHeight * scale));
          pages.push(await canvasJpegPage(drawToCanvas(d.img, w, h, mode), quality));
        }
        return pages;
      };
      let pages = await buildPages(Number($('docQuality').value) / 100, 1800);
      let pdf = buildPdf(pages, { pageSize });
      if (targetKB > 0) {
        for (const step of compressSteps()) {
          if (pdf.length <= targetKB * 1024) break;
          pages = await buildPages(step.quality, step.maxSide);
          pdf = buildPdf(pages, { pageSize });
        }
      }
      let padded = false;
      if (minKB > 0 && pdf.length < minKB * 1024) {
        pdf = padPdfBytes(pdf, minKB * 1024); padded = true;
      }
      showPdfResult('pdfInfo', 'pdfResult', 'pdfDownload', pdf, 'documents.pdf',
        `<strong>${formatKB(pdf.length)}</strong> · ${pages.length} page${pages.length === 1 ? '' : 's'} · ${pageSize === 'letter' ? 'Letter' : 'A4'} PDF` +
        (targetKB > 0 ? (pdf.length <= targetKB * 1024
          ? ` · <strong>under your ${targetKB} KB limit ✓</strong>`
          : ` · still above ${targetKB} KB — try B&amp;W mode or fewer pages`) : '') +
        (padded ? `<br>Note: the PDF was below your ${minKB} KB minimum, so standard PDF padding was added. Pages are unchanged.` : ''));
    } finally {
      $('makePdf').disabled = docImages.length === 0;
      $('makePdf').textContent = 'Create PDF';
    }
  });

  /* ----- PDF Toolkit: bundled libraries, loaded on first use ----- */
  let pdfjsPromise = null;
  function loadPdfJs() {
    if (!pdfjsPromise) {
      pdfjsPromise = import('./vendor/pdf.min.mjs').then((pdfjs) => {
        pdfjs.GlobalWorkerOptions.workerSrc =
          new URL('./vendor/pdf.worker.min.mjs', location.href).href;
        return pdfjs;
      });
    }
    return pdfjsPromise;
  }
  let pdfLibPromise = null;
  function loadPdfLib() {
    if (!pdfLibPromise) {
      pdfLibPromise = new Promise((resolve, reject) => {
        if (window.PDFLib) return resolve(window.PDFLib);
        const s = document.createElement('script');
        s.src = 'vendor/pdf-lib.min.js';
        s.onload = () => resolve(window.PDFLib);
        s.onerror = () => reject(new Error('Could not load the PDF library.'));
        document.head.appendChild(s);
      });
    }
    return pdfLibPromise;
  }
  const isPdfFile = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

  /* ----- Compress an existing PDF to a target KB (Pro) ----- */
  let compressFile = null;
  $('compressFile').addEventListener('change', (e) => {
    compressFile = e.target.files[0] || null;
    $('compressInfo').textContent = compressFile
      ? `${compressFile.name} · ${formatKB(compressFile.size)}` : '';
    $('makeCompress').disabled = !compressFile;
  });
  $('makeCompress').addEventListener('click', async () => {
    if (!isPro()) { requirePro('Compress PDF to exact KB'); return; }
    const targetKB = targetFrom('compressTargetKB', 'compressCustomKB');
    if (!compressFile || targetKB <= 0) return;
    const btn = $('makeCompress');
    btn.disabled = true; btn.textContent = 'Compressing…';
    try {
      const pdfjs = await loadPdfJs();
      const data = new Uint8Array(await compressFile.arrayBuffer());
      const doc = await pdfjs.getDocument({ data }).promise;
      const mode = $('compressMode').value;
      // Render each page once at the largest size we might need, then
      // re-encode smaller from those canvases while walking the ladder.
      const rendered = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(2.5, 2000 / Math.max(base.width, base.height));
        const vp = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        rendered.push({ canvas, pageW: base.width, pageH: base.height });
        btn.textContent = `Compressing… page ${i}/${doc.numPages}`;
      }
      await doc.destroy();
      let pdf = null; let pages = null;
      for (const step of compressSteps()) {
        pages = [];
        for (const r of rendered) {
          const s = Math.min(1, step.maxSide / Math.max(r.canvas.width, r.canvas.height));
          const w = Math.max(50, Math.round(r.canvas.width * s));
          const h = Math.max(50, Math.round(r.canvas.height * s));
          pages.push(await canvasJpegPage(
            drawToCanvas(r.canvas, w, h, mode), step.quality, r.pageW, r.pageH));
        }
        pdf = buildPdf(pages, { margin: 0 });
        if (pdf.length <= targetKB * 1024) break;
      }
      const name = compressFile.name.replace(/\.pdf$/i, '') + `-${targetKB}kb.pdf`;
      showPdfResult('compressResultInfo', 'compressResult', 'compressDownload', pdf, name,
        `<strong>${formatKB(pdf.length)}</strong> (was ${formatKB(compressFile.size)}) · ${pages.length} page${pages.length === 1 ? '' : 's'}` +
        (pdf.length <= targetKB * 1024
          ? ` · <strong>under your ${targetKB} KB limit ✓</strong>`
          : ` · still above ${targetKB} KB — try Black &amp; white mode or a higher limit`) +
        '<br>Pages were re-encoded as images, so text is no longer selectable/searchable. Best for scanned documents.');
    } catch (err) {
      $('compressResultInfo').textContent =
        'Could not read that PDF (password-protected or damaged files cannot be compressed). ' + err.message;
      $('compressResult').hidden = false;
    } finally {
      btn.disabled = !compressFile; btn.textContent = 'Compress PDF';
    }
  });

  /* ----- Merge PDFs and/or images into one PDF (Pro) ----- */
  let mergeFiles = []; // File objects, in add order
  $('mergeFiles').addEventListener('change', (e) => {
    mergeFiles.push(...Array.from(e.target.files));
    e.target.value = '';
    renderMergeList();
  });
  function renderMergeList() {
    const ul = $('mergeList');
    ul.innerHTML = '';
    mergeFiles.forEach((f, i) => {
      const li = document.createElement('li');
      const label = document.createElement('span');
      label.innerHTML = `${i + 1}. ${f.name} <span class="note">(${isPdfFile(f) ? 'PDF' : 'image'} · ${formatKB(f.size)})</span>`;
      li.appendChild(label);
      const btns = document.createElement('span');
      const mk = (text, fn, disabled) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = text; b.disabled = !!disabled;
        b.addEventListener('click', fn); btns.appendChild(b);
      };
      mk('↑', () => { [mergeFiles[i - 1], mergeFiles[i]] = [mergeFiles[i], mergeFiles[i - 1]]; renderMergeList(); }, i === 0);
      mk('↓', () => { [mergeFiles[i + 1], mergeFiles[i]] = [mergeFiles[i], mergeFiles[i + 1]]; renderMergeList(); }, i === mergeFiles.length - 1);
      mk('Remove', () => { mergeFiles.splice(i, 1); renderMergeList(); });
      li.appendChild(btns);
      ul.appendChild(li);
    });
    $('makeMerge').disabled = mergeFiles.length === 0;
  }
  $('makeMerge').addEventListener('click', async () => {
    if (!isPro()) { requirePro('Merge PDFs'); return; }
    if (!mergeFiles.length) return;
    const btn = $('makeMerge');
    btn.disabled = true; btn.textContent = 'Merging…';
    try {
      const { PDFDocument } = await loadPdfLib();
      const out = await PDFDocument.create();
      for (const f of mergeFiles) {
        if (isPdfFile(f)) {
          const src = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
          const copied = await out.copyPages(src, src.getPageIndices());
          copied.forEach((p) => out.addPage(p));
        } else {
          const img = await new Promise((resolve, reject) => {
            const im = new Image();
            im.onload = () => resolve(im); im.onerror = reject;
            im.src = URL.createObjectURL(f);
          });
          const scale = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
          const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
          const page = await canvasJpegPage(drawToCanvas(img, w, h, 'color'), 0.85);
          const embedded = await out.embedJpg(page.jpeg);
          const size = PAGE_SIZES.a4;
          const fit = Math.min((size.w - 72) / w, (size.h - 72) / h);
          const p = out.addPage([size.w, size.h]);
          p.drawImage(embedded, { x: (size.w - w * fit) / 2, y: (size.h - h * fit) / 2,
                                  width: w * fit, height: h * fit });
        }
      }
      const pdf = await out.save();
      showPdfResult('mergeResultInfo', 'mergeResult', 'mergeDownload', pdf, 'merged.pdf',
        `<strong>${formatKB(pdf.length)}</strong> · ${out.getPageCount()} pages · merged from ${mergeFiles.length} file${mergeFiles.length === 1 ? '' : 's'} in the order shown. PDF pages are copied without re-encoding, so text stays selectable.`);
    } catch (err) {
      $('mergeResultInfo').textContent =
        'Could not merge (a file may be password-protected or damaged). ' + err.message;
      $('mergeResult').hidden = false;
    } finally {
      btn.disabled = mergeFiles.length === 0; btn.textContent = 'Merge into one PDF';
    }
  });

  /* ----- Split / extract pages + rotate (Pro) ----- */
  let splitFile = null; let splitPageCount = 0;
  $('splitFile').addEventListener('change', async (e) => {
    splitFile = e.target.files[0] || null;
    splitPageCount = 0;
    $('makeSplit').disabled = true;
    if (!splitFile) { $('splitInfo').textContent = ''; return; }
    $('splitInfo').textContent = `${splitFile.name} · ${formatKB(splitFile.size)} · reading…`;
    try {
      const { PDFDocument } = await loadPdfLib();
      const src = await PDFDocument.load(await splitFile.arrayBuffer(), { ignoreEncryption: true });
      splitPageCount = src.getPageCount();
      $('splitInfo').textContent =
        `${splitFile.name} · ${formatKB(splitFile.size)} · ${splitPageCount} page${splitPageCount === 1 ? '' : 's'}`;
      $('makeSplit').disabled = false;
    } catch (err) {
      $('splitInfo').textContent = 'Could not read that PDF (password-protected or damaged).';
    }
  });
  $('makeSplit').addEventListener('click', async () => {
    if (!isPro()) { requirePro('Split / rotate PDF'); return; }
    if (!splitFile || !splitPageCount) return;
    const btn = $('makeSplit');
    btn.disabled = true; btn.textContent = 'Working…';
    try {
      const rangeText = $('splitRange').value.trim();
      const indices = rangeText ? parsePageRange(rangeText, splitPageCount)
                                : Array.from({ length: splitPageCount }, (_, i) => i);
      const rotate = Number($('splitRotate').value) || 0;
      const { PDFDocument, degrees } = await loadPdfLib();
      const src = await PDFDocument.load(await splitFile.arrayBuffer(), { ignoreEncryption: true });
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, indices);
      copied.forEach((p) => {
        if (rotate) p.setRotation(degrees((p.getRotation().angle + rotate) % 360));
        out.addPage(p);
      });
      const pdf = await out.save();
      const name = splitFile.name.replace(/\.pdf$/i, '') +
        (rangeText ? '-pages.pdf' : '-rotated.pdf');
      showPdfResult('splitResultInfo', 'splitResult', 'splitDownload', pdf, name,
        `<strong>${formatKB(pdf.length)}</strong> · ${indices.length} page${indices.length === 1 ? '' : 's'}` +
        (rotate ? ` · rotated ${rotate}°` : '') +
        '. Pages are copied without re-encoding, so text stays selectable.');
    } catch (err) {
      $('splitResultInfo').textContent = err.message;
      $('splitResult').hidden = false;
    } finally {
      btn.disabled = false; btn.textContent = 'Extract / rotate pages';
    }
  });

  /* ----- Profile tab ----- */
  const form = $('profileForm');
  PROFILE_FIELDS.forEach(([key, label]) => {
    const wrap = document.createElement('label');
    wrap.className = 'field';
    wrap.textContent = label;
    const input = document.createElement('input');
    input.name = key;
    input.autocomplete = 'off';
    if (key === 'email') input.type = 'email';
    if (key === 'phone' || key === 'pinCode') input.inputMode = 'numeric';
    wrap.appendChild(input);
    form.appendChild(wrap);
  });

  /* Profiles: free = 1, Pro/Shop = unlimited. The active profile is
     mirrored to the legacy 'profile' key the popup autofill reads. */
  let profiles = { 'My profile': {} };
  let activeProfileName = 'My profile';
  function fillProfileForm(data) {
    PROFILE_FIELDS.forEach(([key]) => {
      form.elements[key].value = (data && data[key]) || '';
    });
  }
  function readProfileForm() {
    const profile = {};
    PROFILE_FIELDS.forEach(([key]) => {
      const v = form.elements[key].value.trim();
      if (v) profile[key] = v;
    });
    return profile;
  }
  function renderProfileSelect() {
    const sel = $('profileSelect');
    sel.innerHTML = '';
    Object.keys(profiles).forEach((name) => {
      const o = document.createElement('option');
      o.value = name; o.textContent = name;
      sel.appendChild(o);
    });
    sel.value = activeProfileName;
  }
  async function persistProfiles() {
    await storage.set('profiles', profiles);
    await storage.set('activeProfile', activeProfileName);
    await storage.set('profile', profiles[activeProfileName] || {});
  }
  (async () => {
    const saved = await storage.get('profiles');
    if (saved && Object.keys(saved).length) {
      profiles = saved;
      activeProfileName = (await storage.get('activeProfile')) || Object.keys(saved)[0];
      if (!profiles[activeProfileName]) activeProfileName = Object.keys(saved)[0];
    } else {
      const legacy = await storage.get('profile');
      if (legacy) profiles = { 'My profile': legacy };
    }
    renderProfileSelect();
    fillProfileForm(profiles[activeProfileName]);
  })();
  $('profileSelect').addEventListener('change', async (e) => {
    profiles[activeProfileName] = readProfileForm();
    activeProfileName = e.target.value;
    fillProfileForm(profiles[activeProfileName]);
    await persistProfiles();
    $('profileStatus').textContent = `Active profile: ${activeProfileName}. Autofill will use this one.`;
  });
  $('addProfile').addEventListener('click', async () => {
    if (!isPro()) { requirePro('Multiple profiles'); return; }
    const name = prompt('Name for the new profile (e.g. a family member or customer):');
    if (!name || !name.trim()) return;
    if (profiles[name.trim()]) { $('profileStatus').textContent = 'A profile with that name already exists.'; return; }
    profiles[activeProfileName] = readProfileForm();
    activeProfileName = name.trim();
    profiles[activeProfileName] = {};
    renderProfileSelect();
    fillProfileForm({});
    await persistProfiles();
    $('profileStatus').textContent = `New profile "${activeProfileName}" created. Fill and save it.`;
  });
  $('exportProfile').addEventListener('click', () => {
    if (!isPro()) { requirePro('Profile backup export'); return; }
    profiles[activeProfileName] = readProfileForm();
    const blob = new Blob([JSON.stringify({ app: 'formready-india', profiles }, null, 2)],
      { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'formready-profiles-backup.json';
    a.click();
  });
  $('importProfile').addEventListener('change', async (e) => {
    if (!isPro()) { requirePro('Profile backup import'); return; }
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data.profiles || typeof data.profiles !== 'object') throw new Error('bad file');
      profiles = data.profiles;
      activeProfileName = Object.keys(profiles)[0];
      renderProfileSelect();
      fillProfileForm(profiles[activeProfileName]);
      await persistProfiles();
      $('profileStatus').textContent = `Imported ${Object.keys(profiles).length} profile(s).`;
    } catch {
      $('profileStatus').textContent = 'That backup file could not be read.';
    }
  });
  $('saveProfile').addEventListener('click', async () => {
    profiles[activeProfileName] = readProfileForm();
    await persistProfiles();
    $('profileStatus').textContent =
      `Saved "${activeProfileName}" (${Object.keys(profiles[activeProfileName]).length} fields) in this browser only. Open a form, click the FormReady icon, then Fill.`;
  });
  $('clearProfile').addEventListener('click', async () => {
    delete profiles[activeProfileName];
    if (!Object.keys(profiles).length) profiles = { 'My profile': {} };
    activeProfileName = Object.keys(profiles)[0];
    renderProfileSelect();
    fillProfileForm(profiles[activeProfileName]);
    await persistProfiles();
    $('profileStatus').textContent = 'Profile deleted from this browser.';
  });

  /* ----- Pro license (Dodo Payments) ----- */
  let license = null; // {key, instanceId, plan, activatedAt, lastValidated}
  function isPro() { return !!(license && license.instanceId); }
  function showTab(name) {
    document.querySelectorAll('.tab').forEach((b) =>
      b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.panel').forEach((pn) =>
      pn.classList.toggle('active', pn.id === 'tab-' + name));
  }
  function requirePro(feature) {
    showTab('pro');
    $('licenseStatus').textContent =
      `${feature} is a Pro feature. Get Pro below, or paste your license key to unlock it on this device.`;
  }
  function renderProStatus() {
    $('proStatus').innerHTML = isPro()
      ? `<strong>★ Pro is active on this device.</strong> Thank you for supporting FormReady.`
      : 'You are on the <strong>Free</strong> plan. Core resizing is free forever — Pro adds the power tools below.';
    $('deactivateLicense').hidden = !isPro();
    const buy = (id, url, label) => {
      const btn = $(id);
      if (url) {
        btn.disabled = false; btn.textContent = label;
        btn.onclick = () => window.open(url, '_blank', 'noopener');
      } else {
        btn.disabled = true;
        btn.textContent = 'Checkout launching soon';
      }
    };
    buy('buyPro', DODO.checkoutPro, 'Get Pro ₹399 — pay by UPI / card');
    buy('buyShop', DODO.checkoutShop, 'Get Shop ₹999/yr — pay by UPI / card');
  }
  async function dodoPost(path, body) {
    const res = await fetch(DODO.apiBase + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    let data = {};
    try { data = await res.json(); } catch { /* empty body */ }
    return { ok: res.ok, status: res.status, data };
  }
  $('activateLicense').addEventListener('click', async () => {
    const key = $('licenseKey').value.trim();
    if (!key) { $('licenseStatus').textContent = 'Paste your license key first.'; return; }
    $('activateLicense').disabled = true;
    $('licenseStatus').textContent = 'Verifying with Dodo Payments…';
    try {
      const device = 'FormReady ' + (navigator.platform || 'browser') + ' ' +
        Math.random().toString(36).slice(2, 8);
      const r = await dodoPost('/licenses/activate', { license_key: key, name: device });
      if (!r.ok || !r.data.id) {
        $('licenseStatus').textContent =
          'That key could not be activated. Check the key, or it may have reached its device limit — deactivate another device first.';
        return;
      }
      if (DODO.businessId && r.data.business_id && r.data.business_id !== DODO.businessId) {
        $('licenseStatus').textContent = 'That key was not issued for FormReady India.';
        return;
      }
      license = { key, instanceId: r.data.id, activatedAt: Date.now(), lastValidated: Date.now() };
      await storage.set('license', license);
      $('licenseKey').value = '';
      $('licenseStatus').textContent = '★ Pro unlocked on this device. Enjoy!';
      renderProStatus();
    } catch {
      $('licenseStatus').textContent = 'Could not reach Dodo Payments. Check your internet and try again.';
    } finally {
      $('activateLicense').disabled = false;
    }
  });
  $('deactivateLicense').addEventListener('click', async () => {
    if (!isPro()) return;
    try {
      await dodoPost('/licenses/deactivate',
        { license_key: license.key, license_key_instance_id: license.instanceId });
    } catch { /* still clear locally */ }
    license = null;
    await storage.remove('license');
    $('licenseStatus').textContent = 'This device is deactivated. You can activate the key on another device.';
    renderProStatus();
  });
  (async () => {
    license = (await storage.get('license')) || null;
    renderProStatus();
    // Re-validate at most once a day; offline use keeps working.
    if (isPro() && Date.now() - (license.lastValidated || 0) > 24 * 3600 * 1000) {
      try {
        const r = await dodoPost('/licenses/validate',
          { license_key: license.key, license_key_instance_id: license.instanceId });
        if (r.ok && r.data.valid === false) {
          license = null;
          await storage.remove('license');
          renderProStatus();
        } else if (r.ok) {
          license.lastValidated = Date.now();
          await storage.set('license', license);
        }
      } catch { /* offline: keep Pro */ }
    }
  })();

  /* ----- Passport print sheet (Pro) ----- */
  $('printSheet').addEventListener('click', async () => {
    if (!isPro()) { requirePro('Passport print sheet'); return; }
    if (!img) { $('previewInfo').textContent = 'Add your photo first, then create the print sheet.'; return; }
    // A4 at 300 DPI, 8 photos of 3.5 × 4.5 cm (413 × 531 px) with cut guides.
    const W = 2480, H = 3508, pw = 413, ph = 531, gap = 60;
    const cols = 4, rows = 2;
    const x0 = Math.round((W - (cols * pw + (cols - 1) * gap)) / 2);
    const y0 = 220;
    const sheet = document.createElement('canvas'); sheet.width = W; sheet.height = H;
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    const one = renderTo(document.createElement('canvas'), pw, ph,
      { fit: 'fill', zoom: 1, offX: 0, offY: 0, cleanup: false, bgFix: $('bgFix').checked, bgColor: $('bgColor').value });
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = x0 + c * (pw + gap), y = y0 + r * (ph + gap);
        ctx.drawImage(one, x, y);
        ctx.strokeRect(x, y, pw, ph);
      }
    }
    const blob = await canvasToBlob(sheet, 0.92);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'passport-print-sheet-a4.jpg';
    a.click();
    $('previewInfo').textContent = 'Print sheet downloaded — print on A4 photo paper at 100% scale, then cut along the guides.';
  });

  /* ----- Batch set (Pro) ----- */
  const BATCH_SLOTS = [
    { slot: 'photo', label: 'Photo', preset: 'ibps-photo', out: 'photo.jpg' },
    { slot: 'signature', label: 'Signature', preset: 'ibps-signature', out: 'signature.jpg' },
    { slot: 'thumb', label: 'Left thumb impression', preset: 'ibps-thumb', out: 'thumb-impression.jpg' },
    { slot: 'declaration', label: 'Handwritten declaration', preset: 'ibps-declaration', out: 'declaration.jpg' },
  ];
  const batchImages = {};
  BATCH_SLOTS.forEach((slot) => {
    const div = document.createElement('div');
    div.className = 'batch-slot';
    div.innerHTML = `<strong>${slot.label}</strong>`;
    const sel = document.createElement('select');
    PRESETS.filter((pr) => pr.id !== 'custom').forEach((pr) => {
      const o = document.createElement('option');
      o.value = pr.id; o.textContent = pr.label;
      sel.appendChild(o);
    });
    sel.value = slot.preset;
    sel.id = 'batchPreset-' + slot.slot;
    const file = document.createElement('input');
    file.type = 'file'; file.accept = 'image/*';
    const info = document.createElement('span');
    info.className = 'note';
    file.addEventListener('change', () => {
      const f = file.files[0];
      if (!f) return;
      const image = new Image();
      image.onload = () => {
        batchImages[slot.slot] = image;
        info.textContent = ` ${f.name} (${image.naturalWidth} × ${image.naturalHeight})`;
      };
      image.src = URL.createObjectURL(f);
    });
    div.append(sel, document.createElement('br'), file, info);
    $('batchSlots').appendChild(div);
  });
  $('makeBatch').addEventListener('click', async () => {
    if (!isPro()) { requirePro('Batch set'); return; }
    const chosen = BATCH_SLOTS.filter((s) => batchImages[s.slot]);
    if (!chosen.length) {
      $('batchInfo').textContent = 'Add at least one image first.';
      $('batchResult').hidden = false;
      return;
    }
    $('makeBatch').disabled = true;
    $('makeBatch').textContent = 'Creating set…';
    try {
      const files = []; const lines = [];
      for (const slot of chosen) {
        const preset = PRESETS.find((pr) => pr.id === $('batchPreset-' + slot.slot).value);
        const isSig = /signature|declaration|thumb/.test(preset.id);
        const r = await encodeInRange(preset.w, preset.h, preset.minKB, preset.maxKB, {
          img: batchImages[slot.slot],
          fit: isSig ? 'fit' : 'fill', zoom: 1, offX: 0, offY: 0,
          cleanup: isSig, bgFix: false, noFilter: true,
        });
        files.push({ name: slot.out, data: r.bytes });
        lines.push(`${slot.out} — ${formatKB(r.bytes.length)} (${preset.minKB}–${preset.maxKB} KB) ✓`);
      }
      const zip = buildZip(files);
      const dl = $('batchDownload');
      dl.href = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
      $('batchInfo').innerHTML =
        `<strong>${files.length} file(s), ${formatKB(zip.length)} ZIP</strong><br>` + lines.join('<br>');
      $('batchResult').hidden = false;
    } catch (err) {
      $('batchInfo').textContent = err.message;
      $('batchResult').hidden = false;
    } finally {
      $('makeBatch').disabled = false;
      $('makeBatch').textContent = 'Create batch ZIP';
    }
  });

  /* ----- Form tracker (Pro) ----- */
  async function renderTracker() {
    const items = (await storage.get('tracker')) || [];
    items.sort((a, b) => a.date.localeCompare(b.date));
    const ul = $('trackList');
    ul.innerHTML = '';
    const today = new Date(); today.setHours(0, 0, 0, 0);
    items.forEach((item, i) => {
      const days = Math.round((new Date(item.date + 'T00:00:00') - today) / 86400000);
      const li = document.createElement('li');
      const when = item.done ? 'applied ✓'
        : days < 0 ? `closed ${-days} day(s) ago`
        : days === 0 ? 'LAST DATE TODAY'
        : `${days} day(s) left`;
      li.innerHTML = `<span><strong>${item.name}</strong> — last date ${item.date} · ${when}</span>`;
      const doneBtn = document.createElement('button');
      doneBtn.textContent = item.done ? 'Undo' : 'Mark applied';
      doneBtn.addEventListener('click', async () => {
        item.done = !item.done;
        await storage.set('tracker', items);
        renderTracker();
      });
      const delBtn = document.createElement('button');
      delBtn.textContent = 'Remove';
      delBtn.addEventListener('click', async () => {
        items.splice(i, 1);
        await storage.set('tracker', items);
        renderTracker();
      });
      li.append(doneBtn, delBtn);
      ul.appendChild(li);
    });
    if (!items.length) ul.innerHTML = '<li class="note">No forms tracked yet.</li>';
  }
  $('addTrack').addEventListener('click', async () => {
    if (!isPro()) { requirePro('Form tracker'); return; }
    const name = $('trackName').value.trim();
    const date = $('trackDate').value;
    if (!name || !date) return;
    const items = (await storage.get('tracker')) || [];
    items.push({ name, date, done: false });
    await storage.set('tracker', items);
    $('trackName').value = ''; $('trackDate').value = '';
    renderTracker();
  });
  renderTracker();



  /* ----- v0.4.0 Pro Tools tab ----- */
  function fillPresetSelect(id, onlyPhoto) {
    const sel = $(id);
    PRESETS.filter((p) => p.id !== 'custom' &&
      (!onlyPhoto || /photo|passport/.test(p.id))).forEach((p) => {
      const o = document.createElement('option');
      o.value = p.id; o.textContent = p.label;
      sel.appendChild(o);
    });
    return sel;
  }
  fillPresetSelect('bgPreset', true);
  fillPresetSelect('blurPreset', true);
  fillPresetSelect('convPreset', false);
  fillPresetSelect('facePreset', true);
  $('convPreset').value = 'ibps-photo';

  function loadImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) { reject(new Error('Pehle file chuno. / Choose a file first.')); return; }
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Ye file image ki tarah nahi khuli. / That file could not be read as an image.'));
      image.src = URL.createObjectURL(file);
    });
  }
  /* Encode an already-rendered canvas into [minKB, maxKB]. */
  async function encodeCanvasInRange(canvas, minKB, maxKB) {
    const minBytes = minKB * 1024, maxBytes = maxKB * 1024;
    let lo = 0.05, hi = 0.98, best = null;
    for (let i = 0; i < 9; i++) {
      const q = (lo + hi) / 2;
      const b = await canvasToBlob(canvas, q);
      if (b.size <= maxBytes) { best = b; lo = q; } else hi = q;
    }
    if (!best) throw new Error('File max KB ke andar fit nahi hui — max KB badha kar try karo.');
    let bytes = new Uint8Array(await best.arrayBuffer());
    let padded = false;
    if (bytes.length < minBytes) {
      bytes = padJpegBytes(bytes, Math.min(maxBytes, minBytes + 512));
      padded = true;
    }
    return { bytes, padded };
  }
  function showDownload(resultId, infoId, dlId, bytes, mime, filename, infoHtml) {
    const dl = $(dlId);
    if (dl.href && dl.href.startsWith('blob:')) URL.revokeObjectURL(dl.href);
    dl.href = URL.createObjectURL(new Blob([bytes], { type: mime }));
    dl.download = filename;
    dl.textContent = 'Download ' + filename;
    dl.hidden = false;
    $(infoId).innerHTML = infoHtml;
    $(resultId).hidden = false;
  }
  function showError(resultId, infoId, dlId, message) {
    if (dlId) $(dlId).hidden = true;
    $(infoId).textContent = message;
    $(resultId).hidden = false;
  }
  /* Render an image into preset dims (fill for photo, fit+cleanup for
     signature-like), optionally post-processing pixels. */
  async function presetJpeg(image, preset, postProcess) {
    const isSig = /signature|declaration|thumb/.test(preset.id);
    const canvas = renderTo(document.createElement('canvas'), preset.w, preset.h, {
      img: image, fit: isSig ? 'fit' : 'fill', zoom: 1, offX: 0, offY: 0,
      cleanup: isSig, bgFix: false, noFilter: true,
      src: (isSig && computeTrim(image)) || { x: 0, y: 0, w: image.naturalWidth, h: image.naturalHeight },
    });
    if (postProcess) postProcess(canvas);
    return encodeCanvasInRange(canvas, preset.minKB, preset.maxKB);
  }
  const presetById = (id) => PRESETS.find((p) => p.id === id);

  /* 1. Ek-Click Exam Pack */
  $('makePack').addEventListener('click', async () => {
    if (!isPro()) { requirePro('Ek-Click Exam Pack'); return; }
    const pack = EXAM_PACKS[$('packExam').value];
    const inputs = { photo: $('packPhoto'), signature: $('packSignature'),
      thumb: $('packThumb'), declaration: $('packDeclaration') };
    const btn = $('makePack'); btn.disabled = true; btn.textContent = 'Pack ban raha hai…';
    try {
      const files = []; const meta = []; const missing = [];
      for (const item of pack.items) {
        const file = inputs[item.slot].files[0];
        const preset = presetById(item.preset);
        if (!file) {
          if (item.required) missing.push(`${item.out} (${preset.label})`);
          continue;
        }
        const image = await loadImageFile(file);
        const r = await presetJpeg(image, preset);
        files.push({ name: item.out, data: r.bytes });
        meta.push({ name: item.out, presetLabel: preset.label,
          minKB: preset.minKB, maxKB: preset.maxKB, bytes: r.bytes.length });
      }
      if (!files.length) throw new Error('Kam se kam ek file daalo (photo ya signature).');
      const checklist = packChecklist(`${pack.label} Exam Pack`, meta, missing);
      files.push({ name: 'checklist.txt', data: new TextEncoder().encode(checklist) });
      const zip = buildZip(files);
      showDownload('packResult', 'packInfo', 'packDownload', zip, 'application/zip',
        `${$('packExam').value}-exam-pack.zip`,
        `<strong>${meta.length} file(s) ready</strong> · ZIP ${formatKB(zip.length)}<br>` +
        meta.map((m) => `${m.name} — ${formatKB(m.bytes)} (${m.minKB}–${m.maxKB} KB) ✓`).join('<br>') +
        (missing.length ? `<br><strong>Baki hai:</strong> ${missing.join(', ')} — checklist.txt me bhi likha hai.` : '<br>Poora pack ready hai ✓'));
    } catch (err) { showError('packResult', 'packInfo', 'packDownload', err.message); }
    finally { btn.disabled = false; btn.textContent = 'Create exam pack ZIP'; }
  });

  /* 2. Document Scan Fix */
  $('scanRotate').addEventListener('input', () => { $('scanRotateVal').textContent = $('scanRotate').value + '°'; });
  $('scanCrop').addEventListener('input', () => { $('scanCropVal').textContent = $('scanCrop').value + '%'; });
  $('makeScan').addEventListener('click', async () => {
    if (!isPro()) { requirePro('Document Scan Fix'); return; }
    const btn = $('makeScan'); btn.disabled = true; btn.textContent = 'Fix ho raha hai…';
    try {
      const image = await loadImageFile($('scanFile').files[0]);
      const maxSide = 1800;
      const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
      const w = Math.round(image.naturalWidth * scale), h = Math.round(image.naturalHeight * scale);
      const rotated = document.createElement('canvas');
      const rad = Number($('scanRotate').value) * Math.PI / 180;
      rotated.width = Math.round(Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad)));
      rotated.height = Math.round(Math.abs(w * Math.sin(rad)) + Math.abs(h * Math.cos(rad)));
      const rctx = rotated.getContext('2d');
      rctx.fillStyle = '#fff'; rctx.fillRect(0, 0, rotated.width, rotated.height);
      rctx.translate(rotated.width / 2, rotated.height / 2);
      rctx.rotate(rad);
      rctx.drawImage(image, -w / 2, -h / 2, w, h);
      const inset = Number($('scanCrop').value) / 100;
      const cw = Math.round(rotated.width * (1 - inset)), ch = Math.round(rotated.height * (1 - inset));
      const canvas = document.createElement('canvas'); canvas.width = cw; canvas.height = ch;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(rotated, (rotated.width - cw) / 2, (rotated.height - ch) / 2, cw, ch, 0, 0, cw, ch);
      const id = ctx.getImageData(0, 0, cw, ch);
      contrastStretch(id.data);
      applyGrayMode(id.data, $('scanMode').value);
      ctx.putImageData(id, 0, 0);
      const maxKB = Number($('scanMaxKB').value);
      if ($('scanOut').value === 'pdf') {
        let pdf = null;
        for (const step of compressSteps()) {
          const s = Math.min(1, step.maxSide / Math.max(cw, ch));
          const small = drawToCanvas(canvas, Math.round(cw * s), Math.round(ch * s), 'color');
          const page = await canvasJpegPage(small, step.quality);
          pdf = buildPdf([page], { pageSize: 'a4' });
          if (pdf.length <= maxKB * 1024) break;
        }
        showDownload('scanResult', 'scanInfo', 'scanDownload', pdf, 'application/pdf', 'scan-fixed.pdf',
          `<strong>${formatKB(pdf.length)}</strong> · A4 PDF · ${cw} × ${ch} px scan` +
          (pdf.length <= maxKB * 1024 ? ` · <strong>${maxKB} KB ke andar ✓</strong>` : ` · ${maxKB} KB se upar hai — B&W mode try karo`));
      } else {
        const r = await encodeCanvasInRange(canvas, 0, maxKB);
        showDownload('scanResult', 'scanInfo', 'scanDownload', r.bytes, 'image/jpeg', 'scan-fixed.jpg',
          `<strong>${formatKB(r.bytes.length)}</strong> · ${cw} × ${ch} px JPG · <strong>${maxKB} KB ke andar ✓</strong>`);
      }
    } catch (err) { showError('scanResult', 'scanInfo', 'scanDownload', err.message); }
    finally { btn.disabled = false; btn.textContent = 'Fix scan'; }
  });

  /* 3. Background Colour Change */
  $('bgTolerance').addEventListener('input', () => { $('bgToleranceVal').textContent = $('bgTolerance').value; });
  $('makeBg').addEventListener('click', async () => {
    if (!isPro()) { requirePro('Background Colour Change'); return; }
    const btn = $('makeBg'); btn.disabled = true; btn.textContent = 'Badal raha hai…';
    try {
      const image = await loadImageFile($('bgFile').files[0]);
      const preset = presetById($('bgPreset').value);
      const rgb = hexToRgb($('bgNewColor').value);
      const tol = Number($('bgTolerance').value);
      let changedPct = 0;
      const r = await presetJpeg(image, preset, (canvas) => {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const id = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const changed = floodFillBackground(id.data, canvas.width, canvas.height, rgb, tol);
        changedPct = Math.round((changed / (canvas.width * canvas.height)) * 100);
        ctx.putImageData(id, 0, 0);
      });
      showDownload('bgResult', 'bgInfo', 'bgDownload', r.bytes, 'image/jpeg', 'photo-bg.jpg',
        `<strong>${formatKB(r.bytes.length)}</strong> · ${preset.w} × ${preset.h} px · background ka ~${changedPct}% hissa badla.` +
        (changedPct < 15 ? '<br>Background zyada nahi badla — photo saade deewar ke saamne ho, ya tolerance badha kar dekho.' : ''));
    } catch (err) { showError('bgResult', 'bgInfo', 'bgDownload', err.message); }
    finally { btn.disabled = false; btn.textContent = 'Change background'; }
  });

  /* 4. PDF Par Signature */
  $('makeSign').addEventListener('click', async () => {
    if (!isPro()) { requirePro('PDF Par Signature'); return; }
    const btn = $('makeSign'); btn.disabled = true; btn.textContent = 'Sign ho raha hai…';
    try {
      const pdfFile = $('signPdfFile').files[0];
      if (!pdfFile) throw new Error('Pehle PDF file chuno.');
      const sigImage = await loadImageFile($('signImgFile').files[0]);
      const { PDFDocument } = await loadPdfLib();
      const doc = await PDFDocument.load(await pdfFile.arrayBuffer(), { ignoreEncryption: true });
      const pageNo = Math.max(1, Number($('signPage').value) || 1);
      if (pageNo > doc.getPageCount()) {
        throw new Error(`Is PDF me ${doc.getPageCount()} page hain — page ${pageNo} nahi hai.`);
      }
      const trim = computeTrim(sigImage);
      const src = trim || { x: 0, y: 0, w: sigImage.naturalWidth, h: sigImage.naturalHeight };
      const sigCanvas = document.createElement('canvas');
      sigCanvas.width = Math.round(src.w); sigCanvas.height = Math.round(src.h);
      const sctx = sigCanvas.getContext('2d', { willReadFrequently: true });
      sctx.fillStyle = '#fff'; sctx.fillRect(0, 0, sigCanvas.width, sigCanvas.height);
      sctx.drawImage(sigImage, src.x, src.y, src.w, src.h, 0, 0, sigCanvas.width, sigCanvas.height);
      const sid = sctx.getImageData(0, 0, sigCanvas.width, sigCanvas.height);
      const d = sid.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (lum >= 205) { d[i] = d[i + 1] = d[i + 2] = 255; }
        else { const v = Math.max(0, Math.round((lum / 205) * 160)); d[i] = d[i + 1] = d[i + 2] = v; }
        d[i + 3] = 255;
      }
      sctx.putImageData(sid, 0, 0);
      const sigBlob = await canvasToBlob(sigCanvas, 0.92);
      const embedded = await doc.embedJpg(new Uint8Array(await sigBlob.arrayBuffer()));
      const page = doc.getPage(pageNo - 1);
      const { width: pageW, height: pageH } = page.getSize();
      const place = signaturePlacement(pageW, pageH, sigCanvas.width, sigCanvas.height,
        $('signPos').value, Number($('signSize').value) || 30);
      page.drawImage(embedded, place);
      const pdf = await doc.save();
      showDownload('signResult', 'signInfo', 'signDownload', pdf, 'application/pdf',
        pdfFile.name.replace(/\.pdf$/i, '') + '-signed.pdf',
        `<strong>${formatKB(pdf.length)}</strong> · signature page ${pageNo} par lag gayi ✓ Download karke ek baar khol kar jagah check kar lena.`);
    } catch (err) { showError('signResult', 'signInfo', 'signDownload', err.message); }
    finally { btn.disabled = false; btn.textContent = 'Sign PDF'; }
  });

  /* 5. PDF → JPG Exact-KB */
  $('makePdfJpg').addEventListener('click', async () => {
    if (!isPro()) { requirePro('PDF to JPG Exact-KB'); return; }
    const btn = $('makePdfJpg'); btn.disabled = true; btn.textContent = 'Badal raha hai…';
    try {
      const file = $('pdfJpgFile').files[0];
      if (!file) throw new Error('Pehle PDF file chuno.');
      const minKB = Math.max(0, Number($('pdfJpgMin').value) || 0);
      const maxKB = Math.max(1, Number($('pdfJpgMax').value) || 200);
      const pdfjs = await loadPdfJs();
      const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const pageNo = Math.max(1, Number($('pdfJpgPage').value) || 1);
      if (pageNo > doc.numPages) {
        await doc.destroy();
        throw new Error(`Is PDF me ${doc.numPages} page hain — page ${pageNo} nahi hai.`);
      }
      const page = await doc.getPage(pageNo);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(2.5, 1600 / Math.max(base.width, base.height));
      const vp = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      await doc.destroy();
      const r = await encodeCanvasInRange(canvas, minKB, maxKB);
      showDownload('pdfJpgResult', 'pdfJpgInfo', 'pdfJpgDownload', r.bytes, 'image/jpeg',
        `page-${pageNo}.jpg`,
        `<strong>${formatKB(r.bytes.length)}</strong> · ${canvas.width} × ${canvas.height} px · <strong>${minKB}–${maxKB} KB range me ✓</strong>` +
        (r.padded ? '<br>Note: page min KB se chhota tha, standard JPEG padding jodi gayi. Pixels wahi hain.' : ''));
    } catch (err) { showError('pdfJpgResult', 'pdfJpgInfo', 'pdfJpgDownload', err.message); }
    finally { btn.disabled = false; btn.textContent = 'Convert page to JPG'; }
  });

  /* 6. Blur Photo Sudhaar */
  $('blurAmount').addEventListener('input', () => {
    $('blurAmountVal').textContent = (Number($('blurAmount').value) / 100).toFixed(2).replace(/0$/, '');
  });
  $('makeBlur').addEventListener('click', async () => {
    if (!isPro()) { requirePro('Blur Photo Sudhaar'); return; }
    const btn = $('makeBlur'); btn.disabled = true; btn.textContent = 'Sudhaar raha hai…';
    try {
      const image = await loadImageFile($('blurFile').files[0]);
      const preset = presetById($('blurPreset').value);
      const amount = Number($('blurAmount').value) / 100;
      const r = await presetJpeg(image, preset, (canvas) => {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        let id = ctx.getImageData(0, 0, canvas.width, canvas.height);
        contrastStretch(id.data);
        const sharp = sharpenPixels(id.data, canvas.width, canvas.height, amount);
        id = new ImageData(sharp, canvas.width, canvas.height);
        ctx.putImageData(id, 0, 0);
      });
      showDownload('blurResult', 'blurInfo', 'blurDownload', r.bytes, 'image/jpeg', 'photo-fixed.jpg',
        `<strong>${formatKB(r.bytes.length)}</strong> · ${preset.w} × ${preset.h} px · sharpen + roshni theek karke exact-KB ready ✓`);
    } catch (err) { showError('blurResult', 'blurInfo', 'blurDownload', err.message); }
    finally { btn.disabled = false; btn.textContent = 'Sudhaaro (fix photo)'; }
  });

  /* 7. HEIC / WebP → JPG Exact-KB */
  $('makeConv').addEventListener('click', async () => {
    if (!isPro()) { requirePro('HEIC/WebP to JPG'); return; }
    const btn = $('makeConv'); btn.disabled = true; btn.textContent = 'Badal raha hai…';
    try {
      const file = $('convFile').files[0];
      if (!file) throw new Error('Pehle file chuno.');
      const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
      const format = detectImageFormat(head, file.name, file.type);
      let image = null;
      try { image = await loadImageFile(file); } catch { image = null; }
      if (!image && typeof createImageBitmap === 'function') {
        try {
          const bmp = await createImageBitmap(file);
          const c = document.createElement('canvas');
          c.width = bmp.width; c.height = bmp.height;
          c.getContext('2d').drawImage(bmp, 0, 0);
          image = await loadImageFile(new File(
            [await new Promise((res) => c.toBlob(res, 'image/png'))], 'converted.png'));
        } catch { image = null; }
      }
      if (!image) {
        if (format === 'heic') {
          throw new Error('Sach ye hai: Chrome is HEIC photo ko khud nahi khol pata, isliye yahan convert nahi hua. Aasan raasta: iPhone me photo kholo → Share → "Save as JPG" ya Files me JPG copy bhejo, ya phone camera setting me Format ko "Most Compatible" kar do taaki aage se JPG bane. / Chrome cannot decode HEIC locally, so nothing was converted — save/share the photo as JPG from your iPhone first.');
        }
        throw new Error('Ye file image ki tarah nahi khuli. / That file could not be read as an image.');
      }
      const preset = presetById($('convPreset').value);
      const r = await presetJpeg(image, preset);
      showDownload('convResult', 'convInfo', 'convDownload', r.bytes, 'image/jpeg', 'converted.jpg',
        `<strong>${formatKB(r.bytes.length)}</strong> · ${format.toUpperCase()} se JPG · ${preset.w} × ${preset.h} px · <strong>${preset.minKB}–${preset.maxKB} KB range me ✓</strong>`);
    } catch (err) { showError('convResult', 'convInfo', 'convDownload', err.message); }
    finally { btn.disabled = false; btn.textContent = 'Convert to JPG'; }
  });

  /* 8. Face Auto-Center Crop */
  $('makeFace').addEventListener('click', async () => {
    if (!isPro()) { requirePro('Face Auto-Center Crop'); return; }
    const btn = $('makeFace'); btn.disabled = true; btn.textContent = 'Crop ho raha hai…';
    try {
      const image = await loadImageFile($('faceFile').files[0]);
      const preset = presetById($('facePreset').value);
      let face = null; let detectorNote = '';
      if (typeof window !== 'undefined' && 'FaceDetector' in window) {
        try {
          const detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 });
          const faces = await detector.detect(image);
          if (faces && faces.length) face = faces[0].boundingBox;
          else detectorNote = 'Chehra saaf nahi mila, isliye center-guide crop laga.';
        } catch { detectorNote = 'Face detection is browser me nahi chala, isliye center-guide crop laga.'; }
      } else {
        detectorNote = 'Is browser me face detection uplabdh nahi hai, isliye center-guide crop laga — preview dekh kar Photo tab me zoom/move se theek kar sakte ho.';
      }
      const rect = faceCropRect(image.naturalWidth, image.naturalHeight, face, preset.w / preset.h);
      const canvas = renderTo(document.createElement('canvas'), preset.w, preset.h, {
        img: image, src: rect, fit: 'fill', zoom: 1, offX: 0, offY: 0,
        cleanup: false, bgFix: false, noFilter: true,
      });
      const r = await encodeCanvasInRange(canvas, preset.minKB, preset.maxKB);
      showDownload('faceResult', 'faceInfo', 'faceDownload', r.bytes, 'image/jpeg', 'photo-centered.jpg',
        `<strong>${formatKB(r.bytes.length)}</strong> · ${preset.w} × ${preset.h} px · ` +
        (rect.usedFace ? 'chehra beech me laakar crop hua ✓' : 'center-guide crop hua.') +
        (detectorNote ? `<br>${detectorNote}` : ''));
    } catch (err) { showError('faceResult', 'faceInfo', 'faceDownload', err.message); }
    finally { btn.disabled = false; btn.textContent = 'Auto-center crop'; }
  });

  /* 9. Ek Photo, Saare Exam Set */
  $('makeAll').addEventListener('click', async () => {
    if (!isPro()) { requirePro('Ek Photo, Saare Exam Set'); return; }
    const btn = $('makeAll'); btn.disabled = true; btn.textContent = 'Set ban raha hai…';
    try {
      const photoFile = $('allPhoto').files[0];
      if (!photoFile) throw new Error('Pehle photo daalo.');
      const photo = await loadImageFile(photoFile);
      const files = []; const meta = [];
      for (const id of ALL_EXAM_PHOTO_PRESETS) {
        const preset = presetById(id);
        const r = await presetJpeg(photo, preset);
        const name = packFileName(id, 'photo');
        files.push({ name, data: r.bytes });
        meta.push({ name, presetLabel: preset.label, minKB: preset.minKB,
          maxKB: preset.maxKB, bytes: r.bytes.length });
      }
      const sigFile = $('allSignature').files[0];
      if (sigFile) {
        const sig = await loadImageFile(sigFile);
        for (const id of ALL_EXAM_SIGNATURE_PRESETS) {
          const preset = presetById(id);
          const r = await presetJpeg(sig, preset);
          const name = packFileName(id, 'signature');
          files.push({ name, data: r.bytes });
          meta.push({ name, presetLabel: preset.label, minKB: preset.minKB,
            maxKB: preset.maxKB, bytes: r.bytes.length });
        }
      }
      files.push({ name: 'checklist.txt',
        data: new TextEncoder().encode(packChecklist('Saare Exam Set', meta, [])) });
      const zip = buildZip(files);
      showDownload('allResult', 'allInfo', 'allDownload', zip, 'application/zip', 'all-exam-set.zip',
        `<strong>${meta.length} file(s) ready</strong> · ZIP ${formatKB(zip.length)}<br>` +
        meta.map((m) => `${m.name} — ${formatKB(m.bytes)} (${m.minKB}–${m.maxKB} KB) ✓`).join('<br>'));
    } catch (err) { showError('allResult', 'allInfo', 'allDownload', err.message); }
    finally { btn.disabled = false; btn.textContent = 'Create all-exam set ZIP'; }
  });

  /* 10. Purani Photo Warning */
  $('makeCheck').addEventListener('click', async () => {
    if (!isPro()) { requirePro('Purani Photo Warning'); return; }
    const btn = $('makeCheck'); btn.disabled = true; btn.textContent = 'Check ho raha hai…';
    try {
      const file = $('checkFile').files[0];
      if (!file) throw new Error('Pehle photo chuno.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const exifDate = parseExifDate(bytes);
      const image = await loadImageFile(file);
      const maxSide = 400;
      const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
      const w = Math.max(2, Math.round(image.naturalWidth * scale));
      const h = Math.max(2, Math.round(image.naturalHeight * scale));
      const canvas = drawToCanvas(image, w, h, 'color');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const stats = imageStats(ctx.getImageData(0, 0, w, h).data, w, h);
      const warnings = photoWarnings({
        width: image.naturalWidth, height: image.naturalHeight,
        exifDate, now: new Date(), meanLum: stats.meanLum, blurScore: stats.blurScore,
      });
      $('checkInfo').innerHTML =
        `<strong>${file.name}</strong> · ${image.naturalWidth} × ${image.naturalHeight} px · ${formatKB(file.size)}` +
        (exifDate ? `<br>Camera date: ${exifDate.toLocaleDateString('en-IN')}` : '') +
        (warnings.length
          ? '<br><br>' + warnings.map((x) => '⚠ ' + x).join('<br><br>')
          : '<br><br>✓ Koi badi dikkat nahi mili — photo taazi, saaf aur sahi size ki lagti hai.');
      $('checkResult').hidden = false;
    } catch (err) { showError('checkResult', 'checkInfo', null, err.message); }
    finally { btn.disabled = false; btn.textContent = 'Photo check karo'; }
  });


  applyPreset();
  if (location.hash === '#pro') showTab('pro');
}
