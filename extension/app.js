'use strict';
/* FormReady India v0.2.0 — everything runs locally in the browser.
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

/* Minimal PDF writer: one JPEG per A4 page, fitted with margins. */
function buildPdf(pages) {
  // pages: [{ jpeg: Uint8Array, width, height }]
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

  const PAGE_W = 595.28, PAGE_H = 841.89, MARGIN = 36;
  const n = pages.length;
  // Object layout: 1 catalog, 2 pages, then per page: page, content, image.
  push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
  pages.forEach((p, i) => {
    const pageObj = 3 + i * 3, contentObj = pageObj + 1, imageObj = pageObj + 2;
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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PRESETS, PROFILE_FIELDS, padJpegBytes, buildPdf, buildZip, crc32, formatKB, DODO };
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

  /* ----- Documents tab ----- */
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
      li.innerHTML = `<span>${i + 1}. ${d.name} <span class="note">(${d.img.naturalWidth} × ${d.img.naturalHeight})</span></span>`;
      const btn = document.createElement('button');
      btn.textContent = 'Remove';
      btn.addEventListener('click', () => { docImages.splice(i, 1); renderDocList(); });
      li.appendChild(btn);
      ul.appendChild(li);
    });
    $('makePdf').disabled = docImages.length === 0;
  }

  $('makePdf').addEventListener('click', async () => {
    $('makePdf').disabled = true;
    $('makePdf').textContent = 'Creating PDF…';
    try {
      const targetKB = Number($('pdfTargetKB').value) || 0;
      if (targetKB > 0 && !isPro()) { requirePro('PDF size-fit'); return; }
      const buildPages = async (quality, maxSide) => {
        const pages = [];
        for (const d of docImages) {
          const scale = Math.min(1, maxSide / Math.max(d.img.naturalWidth, d.img.naturalHeight));
          const w = Math.max(50, Math.round(d.img.naturalWidth * scale));
          const h = Math.max(50, Math.round(d.img.naturalHeight * scale));
          const c = document.createElement('canvas'); c.width = w; c.height = h;
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(d.img, 0, 0, w, h);
          const blob = await canvasToBlob(c, quality);
          pages.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: w, height: h });
        }
        return pages;
      };
      let pages = await buildPages(Number($('docQuality').value) / 100, 1800);
      let pdf = buildPdf(pages);
      if (targetKB > 0) {
        // Step quality, then resolution, until the whole PDF fits.
        const steps = [[0.75, 1600], [0.6, 1400], [0.5, 1200], [0.42, 1000],
                       [0.35, 850], [0.3, 700], [0.25, 560], [0.2, 450]];
        for (const [q, side] of steps) {
          if (pdf.length <= targetKB * 1024) break;
          pages = await buildPages(q, side);
          pdf = buildPdf(pages);
        }
      }
      const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
      const dl = $('pdfDownload');
      dl.href = url;
      $('pdfInfo').innerHTML =
        `<strong>${formatKB(pdf.length)}</strong> · ${pages.length} page${pages.length === 1 ? '' : 's'} · A4 PDF` +
        (targetKB > 0 ? (pdf.length <= targetKB * 1024
          ? ` · <strong>under your ${targetKB} KB limit ✓</strong>`
          : ` · still above ${targetKB} KB — try fewer pages`) : '');
      $('pdfResult').hidden = false;
    } finally {
      $('makePdf').disabled = docImages.length === 0;
      $('makePdf').textContent = 'Create PDF';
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


  applyPreset();
  if (location.hash === '#pro') showTab('pro');
}
