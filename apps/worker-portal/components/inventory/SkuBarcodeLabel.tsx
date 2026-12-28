'use client';

import React from 'react';

interface SkuBarcodeLabelProps {
  sku: string;
  productName: string;
  color: string;
  size: string;
  barcode?: string | null;
}

/**
 * Deterministic local SVG Barcode (1D bars) + QR-style 2D matrix label.
 * Zero external network calls.
 */
export function SkuBarcodeLabel({ sku, productName, color, size, barcode }: SkuBarcodeLabelProps) {
  const code = barcode || sku;
  // Deterministic 1D bar widths from char codes
  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 4;
  for (let i = 0; i < code.length; i++) {
    const c = code.charCodeAt(i);
    const w1 = (c % 3) + 1;
    const gap = ((c >> 2) % 2) + 1;
    const w2 = ((c >> 4) % 2) + 1;
    bars.push({ x: cursor, w: w1 });
    cursor += w1 + gap;
    bars.push({ x: cursor, w: w2 });
    cursor += w2 + 2;
  }

  // Deterministic 9x9 QR-like matrix from SKU characters
  const matrix: boolean[][] = [];
  for (let r = 0; r < 9; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < 9; c++) {
      const isCorner = (r < 3 && c < 3) || (r < 3 && c >= 6) || (r >= 6 && c < 3);
      if (isCorner) {
        row.push(!(r === 1 && c === 1) && !(r === 1 && c === 7) && !(r === 7 && c === 1));
      } else {
        const ch = code.charCodeAt((r * 9 + c) % code.length);
        row.push(((ch + r * 7 + c * 13) % 2) === 0);
      }
    }
    matrix.push(row);
  }

  return (
    <div className="border border-[#141414] bg-[#FFFFFF] p-4 max-w-sm">
      <div className="flex items-start justify-between gap-4 border-b border-[#E5E0D8] pb-3 mb-3">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-widest text-[#6B655E]">RIVERRIDGE FG LABEL</p>
          <p className="text-sm font-semibold text-[#141414] mt-0.5">{productName}</p>
          <p className="text-xs text-[#6B655E] mt-0.5">
            Color: {color} · Size: {size}
          </p>
        </div>
        <svg width="54" height="54" viewBox="0 0 54 54" aria-label={`QR Label for ${code}`} className="shrink-0">
          <rect width="54" height="54" fill="#FFFFFF" />
          {matrix.map((row, r) =>
            row.map((filled, c) =>
              filled ? <rect key={`${r}-${c}`} x={c * 6} y={r * 6} width="5.5" height="5.5" fill="#141414" /> : null
            )
          )}
        </svg>
      </div>
      <div className="flex flex-col items-center">
        <svg
          width="100%"
          height="42"
          viewBox={`0 0 ${Math.max(cursor + 4, 160)} 42`}
          preserveAspectRatio="none"
          aria-label={`Barcode ${code}`}
        >
          <rect width="100%" height="42" fill="#FFFFFF" />
          {bars.map((b, idx) => (
            <rect key={idx} x={b.x} y={2} width={b.w} height="38" fill="#141414" />
          ))}
        </svg>
        <p className="text-xs font-mono tracking-widest text-[#141414] mt-1">{code}</p>
      </div>
    </div>
  );
}
