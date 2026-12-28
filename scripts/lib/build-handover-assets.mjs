/**
 * Builds Phase 19 Handover Presentation Assets offline without external dependencies:
 * 1. Captures LAN Storefront QR Access Poster PNG via installed Playwright Chromium.
 * 2. Generates self-contained Editorial HTML Presentation & renders PDF via Chromium.
 * 3. Generates Quick Start Guide PDF via Chromium.
 * 4. Builds genuine valid OOXML (.pptx) slide deck natively via Node zlib + CRC32.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('@playwright/test');

const ROOT = path.resolve(import.meta.dirname, '../..');
const HANDOVER_DIR = path.join(ROOT, 'handover');
const PRES_DIR = path.join(HANDOVER_DIR, 'presentation');
const P19_SHOTS = path.join(ROOT, 'docs/phases/reports/phase-19/screenshots/lan-access');
const HO_SHOTS = path.join(HANDOVER_DIR, 'screenshots/lan-access');

fs.mkdirSync(PRES_DIR, { recursive: true });
fs.mkdirSync(P19_SHOTS, { recursive: true });
fs.mkdirSync(HO_SHOTS, { recursive: true });

const SLIDES = [
  {
    eyebrow: 'RIVERRIDGE · Brand Owner Executive Deck (v1.0.0-demo)',
    title: 'Premium Menswear D2C Storefront Connected to End-to-End Manufacturing ERP',
    subtitle: 'Complete integrated prototype operating natively on Windows 11 with Wi-Fi mobile demonstration support.',
    bullets: [
      'One unified database (`PostgreSQL 19`, 127 tables) connecting online shopping, retail fulfilment, wholesale, inventory, manufacturing, QC, and accounting.',
      'Customer Storefront (Port 3000) accessible live on your smartphone over Wi-Fi; Internal Worker ERP (Port 3001) & API (Port 5000) isolated to host loopback.',
      'Populated with deterministic 24-month brand data: 60 garments, 960 SKUs, 3 warehouses, 2,000 retail orders, 250 wholesale orders, 150 production batches.',
      'Ready for double-click Windows operation via START_RIVERRIDGE.cmd.',
    ],
  },
  {
    eyebrow: '01 · Business Challenge Solved',
    title: 'Eliminating Disconnects Between E-Commerce, Warehouse Stock & Factory Floor',
    subtitle: 'Traditional D2C brands lose margin across manual spreadsheets, channel overselling, and blind WIP.',
    bullets: [
      'Problem: Website stock lags behind wholesale bulk dispatches -> oversold shirts and angry cancellations.',
      'Solution: Hybrid 3-Pool Inventory (`ONLINE`, `WHOLESALE`, `RESERVED_BUFFER`) enforces `available >= 0` with pessimistic DB locks.',
      'Problem: Procurement and stitching operate outside accounting -> unknown garment unit cost and margin leaks.',
      'Solution: Versioned BOM costing + 6-stage MES tracking + automatic FIFO cost layers and double-entry journals.',
    ],
  },
  {
    eyebrow: '02 · Customer Storefront Experience (Port 3000)',
    title: 'Editorial Quiet Luxury Commerce Engineered for Mobile & Desktop',
    subtitle: 'Zero generic AI gradients — refined serif editorial aesthetic with sub-second interactive navigation.',
    bullets: [
      '60 bespoke menswear styles across Shirts (20), Trousers (20), and T-Shirts (20) organized into 10 seasonal collections.',
      'Real-time size availability (`IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK`), debounced predictive search, saved wishlist, and fit guides.',
      'Persistent cart merge on sign-in, multi-coupon support (`AUTUMN20`, `CHELSEA15`, `BESPOKE25`), GST & shipping quote calculation.',
      'Self-service customer portal (`arjun.sharma@example.com`): live order tracking timeline, invoices, cancellations, and photo-evidenced returns/exchanges.',
    ],
  },
  {
    eyebrow: '03 · Mobile Wi-Fi LAN Demonstration',
    title: 'Zero-Friction Smartphone Shopping Experience Right in the Meeting Room',
    subtitle: 'Launch START_RIVERRIDGE.cmd -> Scan Terminal or Browser QR -> Checkout on Your Phone in 15 Seconds.',
    bullets: [
      'Host laptop auto-detects active physical Wi-Fi adapter (excluding VPN/WSL adapters) and generates an offline SVG + terminal QR code.',
      'Compiled Next.js Storefront serves customers over local HTTP cleanly without browser cookie drops (`COOKIE_SECURE=false`, `HttpOnly` preserved).',
      'Order placed on your phone ingests immediately into the Worker Fulfilment Queue on your laptop.',
      'Phones on the same Wi-Fi cannot reach Worker Portal (3001) or Express API (5000) — enforced at socket & BFF proxy layers.',
    ],
  },
  {
    eyebrow: '04 · Hybrid 3-Pool Inventory & Fulfilment',
    title: 'Multi-Warehouse Stock Accuracy Without Overselling',
    subtitle: '8,640 stock positions spanning Bengaluru Central (`WH-BLR-01`), Mumbai (`WH-MUM-02`), and Delhi NCR (`WH-DEL-03`).',
    bullets: [
      'Channel Segregation: D2C online orders draw only from `ONLINE`; B2B bulk buyers draw from `WHOLESALE`; `RESERVED_BUFFER` shields contingency stock.',
      'Commit vs Dispatch Integrity: Checkout reserves/commits allocation (`Available` drops); physical `saleableOnHand` deducts once upon `dispatch`.',
      'Inter-warehouse transfers, blind cycle counts, variance approvals, and quarantine holds write immutable stock ledger movements.',
      'Zero negative inventory rows enforced by both application transactions and 78 SQL CHECK constraints.',
    ],
  },
  {
    eyebrow: '05 · Procurement, Engineering BOM & Production Planning',
    title: 'From Fabric Rolls to Capacity-Checked Factory Work Orders',
    subtitle: '300 raw material batches, 1,200 tracked fabric rolls, 180 versioned BOMs, and automated MRP.',
    bullets: [
      'Suppliers & Raw Materials: 40 suppliers, dye-lot consistency tracking, 200 POs, GRN quality checks, invoices & payables.',
      'Engineering Workbench: Multi-version BOM components, size-variant consumption overrides, ECR workflows, and 6-stage routings.',
      'MRP Planning Engine: Nets retail + wholesale demand against available finished goods & incoming WIP across 60 machines.',
      'Automatic material shortage calculation and batch scheduling across factory shifts.',
    ],
  },
  {
    eyebrow: '06 · Manufacturing Execution (MES) & 4-Stage Quality Control',
    title: 'Full Shopfloor Traceability Across 6 Production Stages',
    subtitle: 'Cutting -> Stitching -> Finishing -> Quality Inspection -> Packaging -> Finished Goods Receipt.',
    bullets: [
      '150 manufacturing batches (`BATCH-0001..0015` active WIP) across 900 stage work orders and bundle traceability.',
      'Strict quantity conservation: accepted output + defective rework + waste equals bundle quantity at every handoff.',
      '4-Stage Quality Inspections (`EMP-004` Vikram Singh): Grade A garments release to saleable stock; defects route to rework or quarantine.',
      'Actual direct material, labor, machine, and factory overhead costs aggregate automatically per batch.',
    ],
  },
  {
    eyebrow: '07 · Finance, FIFO Valuation & Executive Analytics',
    title: 'Real-Time Gross Margin, P&L & Double-Entry Accounting Governance',
    subtitle: '₹130.87 Cr simulated Finished Goods valuation & ₹14.94 Cr combined retail + wholesale revenue in 24-month baseline.',
    bullets: [
      'Double-entry journal engine with period close locks and compensating reversal entries (zero destructive ledger edits).',
      'FIFO Inventory Cost Layers value every shirt, trouser, and t-shirt accurately as finished goods arrive from factory floor.',
      'Executive Analytics (`EMP-001` Meera Patel): Channel mix, collection profitability, defect rate trends, supplier lead times.',
      'CSV financial & audit log exports ready for accounting review.',
    ],
  },
  {
    eyebrow: '08 · Role-Based Access Control (RBAC) & Security Hardening',
    title: 'Separated Customer vs Internal Employee Identity & Audit Trail',
    subtitle: 'Argon2id hashing (`64 MiB`), audience-bound HMAC CSRF tokens, and BFF deny-by-default allowlists.',
    bullets: [
      'Owner (`EMP-001` Meera Patel): Full 73-permission governance across ERP, Finance & Admin.',
      'Production Manager (`EMP-002` Rajesh Varma): Engineering, Planning & MES (23 perms); Finance & Admin cleanly blocked (HTTP 403).',
      'Inventory Manager (`EMP-003` Anita Desai) & QC Inspector (`EMP-004` Vikram Singh): Strict domain-scoped authorizations.',
      'Every login, permission denial, price/stock change, dispatch, and financial post writes to immutable `audit_logs`.',
    ],
  },
  {
    eyebrow: '09 · Local Operations, Backups & Reset Safety',
    title: 'Double-Click Windows Control Without Technical Overhead',
    subtitle: 'Six self-contained `.cmd` launchers handle startup, status checks, builds, backups, and safe resets.',
    bullets: [
      'START_RIVERRIDGE.cmd boots Express API (`1.25 s`) + Storefront & Worker (`1.43 s`), verifies migrations, and displays mobile QR.',
      'BACKUP_RIVERRIDGE.cmd captures compressed PostgreSQL `pg_dump -Fc` + `storage/` media ZIP + SHA-256 verification manifest.',
      'RESET_DEMO_DATA.cmd requires typed `YES_RESET_DEMO` confirmation and takes an automatic pre-reset backup first.',
      'STOP_RIVERRIDGE.cmd terminates only launcher-tracked PIDs cleanly while leaving PostgreSQL 19 untouched.',
    ],
  },
  {
    eyebrow: '10 · Verified Quality & Performance Evidence',
    title: 'Engineering Rigor Proven Across 372 Endpoints & 83 Routes',
    subtitle: 'Complete automated quality verification executed natively on Windows.',
    bullets: [
      'Database Audit: 127 PostgreSQL tables, 12 migrations, 78 CHECK constraints — 0 discrepancies (`pnpm db:audit`).',
      'API & Performance: 372/372 unique Express endpoints verified; 166.8 req/s @ 25 concurrent users (224 ms p95, 0 errors).',
      'Security & Business Suites: 40/40 security suite assertions pass; full end-to-end checkout-to-dispatch rehearsal verified.',
      'Zero TypeScript errors, zero ESLint errors/warnings, zero production dependency vulnerabilities (`pnpm audit --prod`).',
    ],
  },
  {
    eyebrow: '11 · Live Demonstration Roadmap & Acceptance Decision',
    title: 'Ready for Interactive Owner Walkthrough & Sign-Off',
    subtitle: 'Follow the 15-minute live flow on laptop + smartphone to validate business & visual alignment.',
    bullets: [
      'Step 1: Double-click `START_RIVERRIDGE.cmd` and scan the Storefront QR from your mobile phone.',
      'Step 2: Browse curated menswear catalogue on mobile and submit a simulated UPI order (`arjun.sharma@example.com`).',
      'Step 3: Pick, pack, and dispatch that live order on laptop Worker Portal (`EMP-001`) -> verify tracking updates on mobile.',
      'Step 4: Inspect BOMs/MES (`EMP-002`), Inventory Pools (`EMP-003`), Finance & Analytics (`EMP-001`), and provide P19-AC-075..077 acceptance feedback.',
    ],
  },
];

function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildHtmlDeck() {
  const slideHtml = SLIDES.map(
    (s, idx) => `
    <section class="slide">
      <div class="meta">
        <span>${escapeXml(s.eyebrow)}</span>
        <span>Slide ${String(idx + 1).padStart(2, '0')} / ${SLIDES.length}</span>
      </div>
      <h1>${escapeXml(s.title)}</h1>
      <p class="subtitle">${escapeXml(s.subtitle)}</p>
      <ul>
        ${s.bullets.map((b) => `<li>${escapeXml(b).replace(/`([^`]+)`/g, '<code>$1</code>')}</li>`).join('\n        ')}
      </ul>
      <div class="footer">RIVERRIDGE Menswear D2C &amp; Manufacturing ERP · Local Demonstration Release v1.0.0-demo</div>
    </section>`
  ).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>RIVERRIDGE — Brand Owner Presentation Deck</title>
<style>
  @page { size: A4 landscape; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; background: #EAE6DF; color: #1A1917; }
  .slide {
    width: 297mm; height: 210mm; padding: 18mm 22mm; background: #FAF8F4;
    border-bottom: 1px solid #D4CEC3; position: relative; page-break-after: always;
    display: flex; flex-direction: column; justify-content: flex-start;
  }
  .meta { display: flex; justify-content: space-between; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #6E685F; border-bottom: 1px solid #DDD7CC; padding-bottom: 8px; margin-bottom: 22px; }
  h1 { font-family: Georgia, 'Times New Roman', serif; font-size: 30px; font-weight: 500; line-height: 1.22; margin: 0 0 12px 0; color: #161513; max-width: 92%; }
  .subtitle { font-size: 15px; color: #544F48; margin: 0 0 24px 0; border-left: 3px solid #1A1917; padding-left: 14px; line-height: 1.45; }
  ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 14px; }
  li { background: #FFFFFF; border: 1px solid #E2DDD3; padding: 14px 18px; font-size: 14.5px; line-height: 1.48; }
  code { font-family: Consolas, monospace; background: #F1EDE5; padding: 2px 6px; font-size: 13px; border: 1px solid #DDD7CC; }
  .footer { position: absolute; bottom: 12mm; left: 22mm; right: 22mm; font-size: 11px; color: #7C756C; border-top: 1px solid #E2DDD3; padding-top: 8px; }
  @media screen {
    body { padding: 24px 0; }
    .slide { margin: 0 auto 28px auto; box-shadow: 0 6px 24px rgba(0,0,0,0.08); }
  }
</style>
</head>
<body>
${slideHtml}
</body>
</html>`;
}

// CRC32 + Stored/Deflated Minimal ZIP Builder for valid .pptx
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function createZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, content } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const dataBuf = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const compressed = zlib.deflateRawSync(dataBuf);
    const crc = crc32(dataBuf);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(dataBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    localParts.push(local, compressed);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(dataBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    centralParts.push(central);
    offset += local.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function buildPptxBuffer() {
  const entries = [];
  const slideOverrides = SLIDES.map(
    (_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
  ).join('');

  entries.push({
    name: '[Content_Types].xml',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  ${slideOverrides}
</Types>`,
  });

  entries.push({
    name: '_rels/.rels',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`,
  });

  const presRels = SLIDES.map(
    (_, i) => `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
  ).join('');

  entries.push({
    name: 'ppt/_rels/presentation.xml.rels',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  ${presRels}
</Relationships>`,
  });

  const sldIds = SLIDES.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join('');
  entries.push({
    name: 'ppt/presentation.xml',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" saveSubsetFonts="1">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sldIds}</p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`,
  });

  entries.push({
    name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`,
  });

  entries.push({
    name: 'ppt/slideMasters/slideMaster1.xml',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FAF8F4"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`,
  });

  entries.push({
    name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`,
  });

  entries.push({
    name: 'ppt/slideLayouts/slideLayout1.xml',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`,
  });

  entries.push({
    name: 'ppt/theme/theme1.xml',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="RiverridgeEditorial">
  <a:themeElements>
    <a:clrScheme name="Riverridge">
      <a:dk1><a:srgbClr val="1A1917"/></a:dk1><a:lt1><a:srgbClr val="FAF8F4"/></a:lt1>
      <a:dk2><a:srgbClr val="3F3B36"/></a:dk2><a:lt2><a:srgbClr val="EAE6DF"/></a:lt2>
      <a:accent1><a:srgbClr val="1A1917"/></a:accent1><a:accent2><a:srgbClr val="6E685F"/></a:accent2>
      <a:accent3><a:srgbClr val="2E5A44"/></a:accent3><a:accent4><a:srgbClr val="8B6F47"/></a:accent4>
      <a:accent5><a:srgbClr val="3A4F66"/></a:accent5><a:accent6><a:srgbClr val="7A3E3E"/></a:accent6>
      <a:hlink><a:srgbClr val="1A1917"/></a:hlink><a:folHlink><a:srgbClr val="6E685F"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="RiverridgeFonts"><a:majorFont><a:latin typeface="Georgia"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/></a:minorFont></a:fontScheme>
    <a:fmtScheme name="RiverridgeFmt"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>
  </a:themeElements>
</a:theme>`,
  });

  SLIDES.forEach((s, idx) => {
    const bulletXml = s.bullets
      .map(
        (b) => `<a:p><a:pPr marL="285750" indent="-285750"><a:spcBef><a:spcPts val="600"/></a:spcBef><a:buChar char="•"/></a:pPr><a:r><a:rPr lang="en-IN" sz="1600"/><a:t>${escapeXml(b)}</a:t></a:r></a:p>`
      )
      .join('');

    entries.push({
      name: `ppt/slides/_rels/slide${idx + 1}.xml.rels`,
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`,
    });

    entries.push({
      name: `ppt/slides/slide${idx + 1}.xml`,
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree>
    <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>
    <p:sp><p:nvSpPr><p:cNvPr id="2" name="Eyebrow"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
      <p:spPr><a:xfrm><a:off x="685800" y="381000"/><a:ext cx="10820400" cy="360000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
      <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-IN" sz="1100" b="1"><a:solidFill><a:srgbClr val="6E685F"/></a:solidFill></a:rPr><a:t>${escapeXml(s.eyebrow.toUpperCase())}</a:t></a:r></a:p></p:txBody>
    </p:sp>
    <p:sp><p:nvSpPr><p:cNvPr id="3" name="Title"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
      <p:spPr><a:xfrm><a:off x="685800" y="800000"/><a:ext cx="10820400" cy="1100000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
      <p:txBody><a:bodyPr wrap="square"/><a:lstStyle/><a:p><a:r><a:rPr lang="en-IN" sz="2800" b="1"><a:solidFill><a:srgbClr val="1A1917"/></a:solidFill></a:rPr><a:t>${escapeXml(s.title)}</a:t></a:r></a:p></p:txBody>
    </p:sp>
    <p:sp><p:nvSpPr><p:cNvPr id="4" name="Subtitle"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
      <p:spPr><a:xfrm><a:off x="685800" y="1980000"/><a:ext cx="10820400" cy="620000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
      <p:txBody><a:bodyPr wrap="square"/><a:lstStyle/><a:p><a:r><a:rPr lang="en-IN" sz="1500" i="1"><a:solidFill><a:srgbClr val="544F48"/></a:solidFill></a:rPr><a:t>${escapeXml(s.subtitle)}</a:t></a:r></a:p></p:txBody>
    </p:sp>
    <p:sp><p:nvSpPr><p:cNvPr id="5" name="Bullets"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
      <p:spPr><a:xfrm><a:off x="685800" y="2750000"/><a:ext cx="10820400" cy="3400000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
      <p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>${bulletXml}</p:txBody>
    </p:sp>
    <p:sp><p:nvSpPr><p:cNvPr id="6" name="Footer"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
      <p:spPr><a:xfrm><a:off x="685800" y="6300000"/><a:ext cx="10820400" cy="300000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
      <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-IN" sz="1000"><a:solidFill><a:srgbClr val="7C756C"/></a:solidFill></a:rPr><a:t>RIVERRIDGE Menswear D2C &amp; Manufacturing ERP · Slide ${idx + 1} of ${SLIDES.length}</a:t></a:r></a:p></p:txBody>
    </p:sp>
  </p:spTree></p:cSld>
</p:sld>`,
    });
  });

  return createZip(entries);
}

async function main() {
  const htmlDeckPath = path.join(PRES_DIR, 'RIVERRIDGE_Brand_Owner_Presentation.html');
  const pdfDeckPath = path.join(PRES_DIR, 'RIVERRIDGE_Brand_Owner_Presentation.pdf');
  const pptxDeckPath = path.join(PRES_DIR, 'RIVERRIDGE_Brand_Owner_Presentation.pptx');
  const quickPdfPath = path.join(HANDOVER_DIR, 'RIVERRIDGE_Quick_Start_Guide.pdf');

  fs.writeFileSync(htmlDeckPath, buildHtmlDeck(), 'utf8');
  fs.writeFileSync(pptxDeckPath, buildPptxBuffer());

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

    // 1. Capture QR Access Poster Screenshot if generated
    const qrHtml = path.join(ROOT, 'logs/launcher/storefront-access.html');
    if (fs.existsSync(qrHtml)) {
      await page.goto(`file:///${qrHtml.replace(/\\/g, '/')}`);
      await page.screenshot({ path: path.join(P19_SHOTS, '28-lan-qr-access-poster.png'), fullPage: true });
      await page.screenshot({ path: path.join(HO_SHOTS, '28-lan-qr-access-poster.png'), fullPage: true });
    }

    // 2. Render Presentation Deck to PDF
    await page.goto(`file:///${htmlDeckPath.replace(/\\/g, '/')}`, { waitUntil: 'networkidle' });
    await page.pdf({ path: pdfDeckPath, format: 'A4', landscape: true, printBackground: true });

    // 3. Render Concise Quick Start Guide PDF
    await page.setContent(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
      @page { size: A4; margin: 18mm; }
      body { font-family: system-ui, sans-serif; color: #1A1917; line-height: 1.5; }
      h1 { font-family: Georgia, serif; font-weight: 500; border-bottom: 2px solid #1A1917; padding-bottom: 8px; }
      h2 { font-family: Georgia, serif; font-weight: 500; margin-top: 20px; }
      table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
      th, td { border: 1px solid #D4CEC3; padding: 7px 10px; text-align: left; }
      th { background: #F1EDE5; }
      code { font-family: Consolas, monospace; background: #F1EDE5; padding: 2px 5px; }
    </style></head><body>
      <h1>RIVERRIDGE — Quick Start Guide (v1.0.0-demo)</h1>
      <p>Native Windows 11 local enterprise deployment for Brand Owner demonstration.</p>
      <h2>1. One-Click Launchers</h2>
      <table>
        <tr><th>File</th><th>Purpose</th></tr>
        <tr><td><code>START_RIVERRIDGE.cmd</code></td><td>Starts Express API, Storefront, and Worker Portal; displays mobile Wi-Fi QR and opens browsers.</td></tr>
        <tr><td><code>STOP_RIVERRIDGE.cmd</code></td><td>Stops RIVERRIDGE web/API processes cleanly while leaving PostgreSQL 19 running.</td></tr>
        <tr><td><code>RIVERRIDGE_STATUS.cmd</code></td><td>Verifies health checks, port bindings, LAN URL, and latest backup status.</td></tr>
        <tr><td><code>BACKUP_RIVERRIDGE.cmd</code></td><td>Creates compressed DB dump + storage archive with SHA-256 verification.</td></tr>
        <tr><td><code>RESET_DEMO_DATA.cmd</code></td><td>Guarded dataset reset (requires typing <code>YES_RESET_DEMO</code>, creates safety backup first).</td></tr>
      </table>
      <h2>2. Service URLs &amp; Security Separation</h2>
      <ul>
        <li><strong>Customer Storefront (Host):</strong> <code>http://localhost:3000</code></li>
        <li><strong>Customer Storefront (Wi-Fi Mobile):</strong> Displayed + QR-encoded by <code>START_RIVERRIDGE.cmd</code></li>
        <li><strong>Worker ERP Portal (Host Only):</strong> <code>http://127.0.0.1:3001</code></li>
      </ul>
      <h2>3. Demo Personas</h2>
      <table>
        <tr><th>Persona</th><th>App</th><th>Login Identifier</th><th>Role Scope</th></tr>
        <tr><td>Customer</td><td>Storefront (:3000)</td><td><code>arjun.sharma@example.com</code></td><td>Browse, Bag, Checkout, Track, Return</td></tr>
        <tr><td>Brand Owner</td><td>Worker (:3001)</td><td><code>EMP-001</code></td><td>Full System Access (73 perms)</td></tr>
        <tr><td>Production Manager</td><td>Worker (:3001)</td><td><code>EMP-002</code></td><td>Engineering, Planning, MES</td></tr>
        <tr><td>Inventory Manager</td><td>Worker (:3001)</td><td><code>EMP-003</code></td><td>3-Pool Stock &amp; Warehouses</td></tr>
        <tr><td>QC Inspector</td><td>Worker (:3001)</td><td><code>EMP-004</code></td><td>Inspections &amp; Quality Release</td></tr>
      </table>
      <p style="margin-top:20px;font-size:12px;color:#6E685F;">Credentials: see <code>handover/DEMO_SCENARIOS.md</code>. Keep Worker credentials strictly separated from Customer Storefront logins.</p>
    </body></html>`);
    await page.pdf({ path: quickPdfPath, format: 'A4', printBackground: true });
  } finally {
    await browser.close();
  }

  console.log('Generated HTML deck:', fs.statSync(htmlDeckPath).size, 'bytes');
  console.log('Generated PDF deck:', fs.statSync(pdfDeckPath).size, 'bytes');
  console.log('Generated PPTX deck:', fs.statSync(pptxDeckPath).size, 'bytes');
  console.log('Generated Quick Start PDF:', fs.statSync(quickPdfPath).size, 'bytes');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
