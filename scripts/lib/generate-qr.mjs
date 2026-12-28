/**
 * Zero-dependency ISO/IEC 18004 QR Code Generator (Versions 1-6, Byte Mode, ECC Level M).
 * Generates SVG, standalone HTML demonstration poster, and Unicode half-block terminal QR output
 * without adding external packages to the frozen RIVERRIDGE dependency lockfile.
 */
import fs from 'node:fs';
import path from 'node:path';

// GF(256) tables with primitive polynomial 0x11D
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
}

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(ecLen) {
  let poly = [1];
  for (let i = 0; i < ecLen; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Uint8Array(ecLen);
  for (const byte of data) {
    const factor = byte ^ res[0];
    res.copyWithin(0, 1);
    res[ecLen - 1] = 0;
    for (let i = 0; i < ecLen; i++) {
      res[i] ^= gfMul(gen[i + 1], factor);
    }
  }
  return res;
}

// Level M specifications for Versions 1-6: [version, alignCenters, blockList([dataLen, ecLen])]
const VERSION_SPECS = [
  { version: 1, align: [], blocks: [[16, 10]] },
  { version: 2, align: [6, 18], blocks: [[28, 16]] },
  { version: 3, align: [6, 22], blocks: [[44, 26]] },
  { version: 4, align: [6, 26], blocks: [[32, 18], [32, 18]] },
  { version: 5, align: [6, 30], blocks: [[43, 24], [43, 24]] },
  { version: 6, align: [6, 34], blocks: [[27, 16], [27, 16], [27, 16], [27, 16]] },
];

export function encodeQrMatrix(text) {
  const bytes = Buffer.from(text, 'utf8');
  const spec = VERSION_SPECS.find((s) => {
    const totalData = s.blocks.reduce((sum, b) => sum + b[0], 0);
    return totalData - 2 >= bytes.length;
  });
  if (!spec) {
    throw new Error(`QR payload length (${bytes.length} bytes) exceeds Version 6 Level M capacity.`);
  }

  const totalDataBytes = spec.blocks.reduce((sum, b) => sum + b[0], 0);
  const totalDataBits = totalDataBytes * 8;

  // Build bitstream: Mode 0100 (Byte), 8-bit count, UTF-8 data, terminator + padding
  const bits = [];
  const pushBits = (val, count) => {
    for (let i = count - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const terminatorLen = Math.min(4, totalDataBits - bits.length);
  pushBits(0, terminatorLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    dataBytes.push(val);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataBytes.length < totalDataBytes) {
    dataBytes.push(padBytes[padIdx % 2]);
    padIdx++;
  }

  // Split into RS blocks & interleave codewords
  const dataBlocks = [];
  const eccBlocks = [];
  let offset = 0;
  for (const [dLen, eLen] of spec.blocks) {
    const block = dataBytes.slice(offset, offset + dLen);
    offset += dLen;
    dataBlocks.push(block);
    eccBlocks.push(rsComputeEcc(block, eLen));
  }

  const finalCodewords = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) finalCodewords.push(block[i]);
    }
  }
  const maxEccLen = Math.max(...eccBlocks.map((b) => b.length));
  for (let i = 0; i < maxEccLen; i++) {
    for (const block of eccBlocks) {
      if (i < block.length) finalCodewords.push(block[i]);
    }
  }

  const size = spec.version * 4 + 17;
  const baseModules = Array.from({ length: size }, () => new Int8Array(size));
  const isFunction = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunction = (r, c, dark) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      baseModules[r][c] = dark ? 1 : 0;
      isFunction[r][c] = 1;
    }
  };

  // Finder patterns + separators
  const drawFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        setFunction(r, c, dist !== 2 && dist !== 4);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const dark = i % 2 === 0;
    if (!isFunction[6][i]) setFunction(6, i, dark);
    if (!isFunction[i][6]) setFunction(i, 6, dark);
  }

  // Alignment patterns
  for (const ar of spec.align) {
    for (const ac of spec.align) {
      if (isFunction[ar][ac]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunction(ar + dr, ac + dc, dist !== 1);
        }
      }
    }
  }

  // Reserve format areas + fixed dark module
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      isFunction[8][i] = 1;
      isFunction[i][8] = 1;
    }
  }
  for (let i = 0; i < 8; i++) {
    isFunction[8][size - 1 - i] = 1;
    isFunction[size - 1 - i][8] = 1;
  }
  setFunction(size - 8, 8, true);

  // Place data bits in zig-zag order
  const bitStream = [];
  for (const cw of finalCodewords) {
    for (let b = 7; b >= 0; b--) bitStream.push((cw >>> b) & 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      const r = upward ? size - 1 - vert : vert;
      for (const dc of [0, -1]) {
        const c = right + dc;
        if (!isFunction[r][c]) {
          baseModules[r][c] = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
        }
      }
    }
    upward = !upward;
  }

  // Apply mask & evaluate penalty (ISO rules N1-N4)
  const applyFormat = (grid, maskId) => {
    const data5 = (0b00 << 3) | maskId; // ECC Level M = 00
    let rem = data5 << 10;
    for (let i = 4; i >= 0; i--) {
      if (rem & (1 << (i + 10))) rem ^= 0x537 << i;
    }
    const fmt = ((data5 << 10) | rem) ^ 0x5412;
    for (let i = 0; i <= 5; i++) grid[8][i] = (fmt >>> i) & 1;
    grid[8][7] = (fmt >>> 6) & 1;
    grid[8][8] = (fmt >>> 7) & 1;
    grid[7][8] = (fmt >>> 8) & 1;
    for (let i = 9; i < 15; i++) grid[14 - i][8] = (fmt >>> i) & 1;
    for (let i = 0; i < 8; i++) grid[size - 1 - i][8] = (fmt >>> i) & 1;
    for (let i = 8; i < 15; i++) grid[8][size - 15 + i] = (fmt >>> i) & 1;
  };

  const maskFns = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  const calcPenalty = (grid) => {
    let penalty = 0;
    // N1: 5+ consecutive same color in row/col
    for (let r = 0; r < size; r++) {
      let runColor = grid[r][0];
      let runLen = 1;
      for (let c = 1; c < size; c++) {
        if (grid[r][c] === runColor) {
          runLen++;
        } else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runColor = grid[r][c];
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    for (let c = 0; c < size; c++) {
      let runColor = grid[0][c];
      let runLen = 1;
      for (let r = 1; r < size; r++) {
        if (grid[r][c] === runColor) {
          runLen++;
        } else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runColor = grid[r][c];
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    // N2: 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = grid[r][c];
        if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
          penalty += 3;
        }
      }
    }
    // N4: dark ratio deviation
    let darkCount = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) darkCount += grid[r][c];
    }
    const pct = (darkCount * 100) / (size * size);
    const k = Math.floor(Math.abs(pct - 50) / 5);
    penalty += k * 10;
    return penalty;
  };

  let bestGrid = null;
  let bestPenalty = Infinity;
  let bestMask = 0;

  for (let m = 0; m < maskFns.length; m++) {
    const grid = baseModules.map((row, r) =>
      row.map((val, c) => (!isFunction[r][c] && maskFns[m](r, c) ? val ^ 1 : val))
    );
    applyFormat(grid, m);
    const pen = calcPenalty(grid);
    if (pen < bestPenalty) {
      bestPenalty = pen;
      bestGrid = grid;
      bestMask = m;
    }
  }

  return {
    version: spec.version,
    size,
    mask: bestMask,
    modules: bestGrid.map((row) => Array.from(row, (v) => v === 1)),
  };
}

export function renderQrSvg(matrix, moduleSize = 8, quietModules = 4) {
  const { size, modules } = matrix;
  const totalPx = (size + quietModules * 2) * moduleSize;
  const paths = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        const x = (c + quietModules) * moduleSize;
        const y = (r + quietModules) * moduleSize;
        paths.push(`M${x},${y}h${moduleSize}v${moduleSize}h-${moduleSize}z`);
      }
    }
  }
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalPx} ${totalPx}" width="${totalPx}" height="${totalPx}" shape-rendering="crispEdges">`,
    `  <rect width="100%" height="100%" fill="#ffffff"/>`,
    `  <path d="${paths.join('')}" fill="#141413"/>`,
    `</svg>`,
  ].join('\n');
}

export function renderQrTerminal(matrix, quietModules = 2) {
  const { size, modules } = matrix;
  const total = size + quietModules * 2;
  const isDark = (r, c) => {
    const mr = r - quietModules;
    const mc = c - quietModules;
    if (mr < 0 || mr >= size || mc < 0 || mc >= size) return false;
    return modules[mr][mc];
  };
  const lines = [];
  for (let r = 0; r < total; r += 2) {
    let line = '  ';
    for (let c = 0; c < total; c++) {
      const top = isDark(r, c);
      const bot = r + 1 < total ? isDark(r + 1, c) : false;
      if (top && bot) line += '█';
      else if (top && !bot) line += '▀';
      else if (!top && bot) line += '▄';
      else line += ' ';
    }
    lines.push(line);
  }
  return lines.join('\n');
}

export function renderAccessHtml(lanUrl, localUrl, workerUrl, svgMarkup) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>RIVERRIDGE — Local Network Storefront Access</title>
<style>
  body { font-family: Georgia, 'Times New Roman', serif; background: #F7F5F0; color: #1A1917; margin: 0; padding: 32px; }
  .card { max-width: 720px; margin: 0 auto; background: #FFFFFF; border: 1px solid #D8D2C8; padding: 32px; }
  .eyebrow { font-family: system-ui, sans-serif; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #6E685F; margin-bottom: 8px; }
  h1 { margin: 0 0 12px 0; font-size: 28px; font-weight: 500; }
  p { font-family: system-ui, sans-serif; line-height: 1.5; color: #3F3B36; }
  .qr-box { display: flex; gap: 28px; align-items: center; flex-wrap: wrap; border-top: 1px solid #E8E3DA; border-bottom: 1px solid #E8E3DA; padding: 24px 0; margin: 24px 0; }
  .qr-frame { border: 1px solid #D8D2C8; padding: 10px; background: #FFF; }
  .url { font-family: Consolas, monospace; font-size: 15px; background: #F2EFE9; padding: 8px 12px; display: inline-block; border: 1px solid #D8D2C8; }
  .notice { font-family: system-ui, sans-serif; font-size: 13px; background: #FAF8F4; border-left: 3px solid #1A1917; padding: 12px 16px; }
  a { color: #1A1917; }
</style>
</head>
<body>
  <div class="card">
    <div class="eyebrow">RIVERRIDGE · Local Wi-Fi Demonstration Access</div>
    <h1>Customer Storefront Mobile QR Access</h1>
    <p>Scan this QR code from any phone or tablet connected to the same local Wi-Fi network as the host Windows PC.</p>
    <div class="qr-box">
      <div class="qr-frame">${svgMarkup}</div>
      <div>
        <div class="eyebrow">Wi-Fi Storefront URL</div>
        <div class="url"><a href="${lanUrl}">${lanUrl}</a></div>
        <p style="margin-top: 14px;">Host PC Storefront: <a href="${localUrl}">${localUrl}</a></p>
        <p>Worker Portal (Host PC Only): <code>${workerUrl}</code></p>
      </div>
    </div>
    <div class="notice">
      <strong>Security Boundary:</strong> Only the Customer Storefront (Port 3000) is reachable on local Wi-Fi. Worker Portal (Port 3001), Express API (Port 5000), and PostgreSQL (Port 5433) remain strictly isolated on loopback (<code>127.0.0.1</code>).
    </div>
  </div>
</body>
</html>`;
}

// CLI execution when invoked directly by PowerShell launcher
if (
  process.argv[1] &&
  (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('generate-qr.mjs'))
) {
  const args = process.argv.slice(2);
  const urlArg = args.find((a) => !a.startsWith('--'));
  const outSvgArg = args.find((a) => a.startsWith('--svg='))?.slice(6);
  const outHtmlArg = args.find((a) => a.startsWith('--html='))?.slice(7);
  const localUrlArg = args.find((a) => a.startsWith('--local='))?.slice(8) || 'http://localhost:3000';
  const workerUrlArg = args.find((a) => a.startsWith('--worker='))?.slice(9) || 'http://127.0.0.1:3001';
  const printTerminal = args.includes('--terminal');

  if (urlArg) {
    const matrix = encodeQrMatrix(urlArg);
    const svg = renderQrSvg(matrix);
    if (outSvgArg) {
      fs.mkdirSync(path.dirname(outSvgArg), { recursive: true });
      fs.writeFileSync(outSvgArg, svg, 'utf8');
    }
    if (outHtmlArg) {
      fs.mkdirSync(path.dirname(outHtmlArg), { recursive: true });
      fs.writeFileSync(outHtmlArg, renderAccessHtml(urlArg, localUrlArg, workerUrlArg, svg), 'utf8');
    }
    if (printTerminal) {
      console.log(renderQrTerminal(matrix));
    }
  }
}
