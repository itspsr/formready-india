<p align="center"><img src="docs/banner.svg" alt="FormReady India — exam photo and signature at the exact KB size" width="720"></p>

<p align="center">
  <img alt="Version" src="https://img.shields.io/badge/version-0.4.1-4f46e5">
  <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-16a34a">
  <img alt="License MIT" src="https://img.shields.io/badge/license-MIT-blue">
  <img alt="No tracking" src="https://img.shields.io/badge/tracking-none-orange">
  <img alt="Works offline" src="https://img.shields.io/badge/works-offline-success">
  <a href="https://github.com/sponsors/itspsr"><img alt="Sponsor on GitHub" src="https://img.shields.io/badge/Sponsor-itspsr-e11d48?logo=githubsponsors&logoColor=white"></a>
</p>

# FormReady India — Exam Photo, Signature & Form Helper

A free Chrome extension for Indian exam and job application forms.

**The problem:** every form wants a photo of 20–50 KB and a signature of 10–20 KB at exact dimensions. Portals reject files that are too big *and* files that are too small. A 140×60 signature is naturally about 2.5 KB — so it gets rejected, and students end up uploading their photo and signature to random resizer websites.

**FormReady India fixes it locally, in one click.** Nothing is uploaded, ever.

<p align="center"><a href="https://chromewebstore.google.com/detail/pffdgjadobbmeaegmdgkjheahghhjibl"><strong>&#11015; Add to Chrome — free on the Chrome Web Store</strong></a></p>

<p align="center">📱 <a href="https://itspsr.github.io/formready-india/tool.html"><strong>Free web tool — mobile par, bina install</strong></a></p>

<p align="center">🌐 <a href="https://itspsr.github.io/formready-india/"><strong>Website</strong></a> · <a href="https://itspsr.github.io/formready-india/ssc-ibps-photo-signature-size.html">SSC/IBPS photo &amp; signature size guide</a></p>

<p align="center"><a href="https://github.com/sponsors/itspsr"><strong>&#9829; Sponsor FormReady India on GitHub</strong></a> — free forever, donations voluntary.</p>

## Features

- **Exam presets checked against official notices (December 2026)**
  - SSC — Signature 10–20 KB (6.0 × 2.0 cm), Photo 20–50 KB where a file upload applies
  - IBPS / SBI — Photo 200×230 (20–50 KB), Signature 140×60 (10–20 KB), left thumb impression, handwritten declaration
  - UPSC — Photo 20–200 KB, triple signature 20–100 KB
  - NEET / JEE (NTA) — Photo 10–200 KB, Signature 10–100 KB
  - Indian Passport — Photo 630×810
  - Custom — any pixels and KB range from your notification
- **Exact KB range, both ends** — binary-searches JPEG quality for the largest file under the cap; if maximum quality is still below the portal *minimum*, standard JPEG comment padding reaches the minimum with pixels unchanged (disclosed in the UI).
- **Signature cleanup** — whiten the paper, darken the ink, auto-trim empty borders.
- **Photo adjust** — zoom, reposition, brightness, contrast, fill/fit framing, live preview. Drag-drop or paste with Ctrl+V.
- **PDF Toolkit** — images to PDF (A4/Letter, colour/grayscale/black-and-white document mode, page reorder) free; Pro adds compress any PDF to an exact KB target (100 KB–1 MB or custom), merge PDFs & images, split/extract & rotate pages, and exact-KB min+max range. Uses bundled pdf.js + pdf-lib, fully on-device. Compress re-encodes pages as images (text becomes a picture — best for scanned documents); merge/split copy pages without re-encoding.
- **Pro Tools (new in v0.4.0, Pro)** — Ek-Click Exam Pack (photo/signature/thumb/declaration exact-KB ZIP + checklist), Document Scan Fix (rotate/crop/shadow cleanup to exact-KB JPG/PDF), Background Colour Change (white/blue/red on plain backgrounds), PDF par Signature, PDF → JPG exact-KB, Blur Photo Sudhaar (sharpen + light fix), HEIC/WebP → JPG exact-KB (WebP fully; Chrome cannot decode HEIC locally, and the extension says so honestly instead of faking success), Face Auto-Center Crop (FaceDetector where the browser offers it, center-guide fallback, no face data stored), Ek Photo Saare Exam Set (one photo sized for SSC/IBPS/UPSC/NEET/Passport in one ZIP), and Purani Photo Warning (EXIF age, size, darkness and blur checks). All on-device.
- **Profile autofill** — save name, parents' names, address and education once (browser-local only); one click fills *empty* fields on any form. It never submits. Password, OTP, Aadhaar, PAN and card fields are always skipped — and are never stored.

## Privacy

No analytics, no account, no ads, no remote code. Permissions are only `storage` (your local profile), `activeTab` + `scripting` (autofill, only on the tab you click on), and one host permission for `live.dodopayments.com` used solely to activate/validate a Pro license key. Photos and documents are never uploaded. See [PRIVACY.md](PRIVACY.md).

> Always confirm sizes in your official notification — exam rules change between cycles. Current SSC forms capture the photo live; only the signature is uploaded. FormReady India is an independent tool, not affiliated with SSC, IBPS, UPSC, NTA or any exam body.

## Install

**[Add to Chrome (free)](https://chromewebstore.google.com/detail/pffdgjadobbmeaegmdgkjheahghhjibl)** — live on the Chrome Web Store.

Or try it from source (developer mode):

1. Download this repository and generate the icons: `python3 tools/make_icons.py` (needs Pillow).
2. Open `chrome://extensions`, enable **Developer mode**.
3. **Load unpacked** → select the `extension/` folder.
4. Click the FormReady icon → **Open photo & signature resizer**.

## Roadmap

- More presets (RRB, state PSCs, CUET, GATE, PAN, college admissions) driven by requests — open an issue with your notification's size rules.
- Hindi UI.
- Batch resize and saved document sets.

## Contributing

Preset corrections are the most valuable contribution: open an issue with the exam name, the exact size rule, and a link to the official notification.

## FormReady Pro

The core is **free forever**: all presets, exact-KB resizing, signature cleanup, documents-to-PDF and one autofill profile.

**Pro — ₹399 one-time, lifetime** adds: batch set (photo + signature + thumb + declaration in one ZIP), PDF Toolkit (compress to exact KB, merge, split/rotate), multiple profiles with backup export/import, passport print sheet (8 copies on A4), plain background fix, a form tracker with last-date countdown, and the v0.4.0 Pro Tools: Ek-Click Exam Pack, Document Scan Fix, Background Colour Change, PDF par Signature, PDF → JPG exact-KB, Blur Photo Sudhaar, HEIC/WebP → JPG, Face Auto-Center Crop, Ek Photo Saare Exam Set, and Purani Photo Warning. **Shop — ₹999/year** is for cyber cafés and form-filling shops (unlimited customer profiles, 3 devices).

Pro checkout is live — payment is by UPI/card via Dodo Payments (merchant name on checkout: **FormReadyIndia**); the license key arrives by email and is activated inside the extension. 7-day refund. Prices include taxes.

## Support

FormReady India is free and open source. If it saved your application form, consider supporting its independent development:

- GitHub Sponsors: https://github.com/sponsors/itspsr
- Ko-fi: https://ko-fi.com/bharatboxcloud
- Buy Me a Coffee: https://buymeacoffee.com/Bharatboxcloud

Built by [Pratik](https://github.com/itspsr). AI-assisted development, human-reviewed. MIT licensed.
