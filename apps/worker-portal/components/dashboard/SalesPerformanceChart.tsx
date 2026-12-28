'use client';

import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import type { SalesPerformancePointDTO } from '@riverridge/shared-types';

interface SalesPerformanceChartProps {
  points: SalesPerformancePointDTO[] | null;
  loading: boolean;
}

export function SalesPerformanceChart({ points, loading }: SalesPerformanceChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (loading) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-5 sm:p-6 rounded-[4px] shadow-none h-72 animate-pulse flex flex-col justify-between">
        <div className="w-36 h-5 bg-[#E5E0D8] rounded" />
        <div className="w-full h-44 bg-[#F5F2ED] rounded" />
      </div>
    );
  }

  if (!points) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-6 rounded-[4px] shadow-none h-72 flex flex-col items-center justify-center text-center">
        <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-800 flex items-center justify-center mb-3">
          <Lock size={18} />
        </div>
        <h3 className="text-sm font-semibold text-[#141414]">Sales Performance Restricted</h3>
        <p className="text-xs text-[#6B6862] mt-1 max-w-sm">
          You do not have the required authority (FINANCE_READ) to view sales revenue trends and channel performance.
        </p>
      </div>
    );
  }

  const maxPaise = Math.max(
    ...points.map((p) => p.totalSalesPaise),
    5000000 // default minimum scale 50,000 INR
  );

  const formatLakhs = (paise: number) => {
    const rupees = paise / 100;
    if (rupees >= 100000) {
      return `₹${(rupees / 100000).toFixed(1)}L`;
    }
    return `₹${Math.floor(rupees).toLocaleString('en-IN')}`;
  };

  const chartHeightPx = 150;

  return (
    <div className="bg-white border border-[#E5E0D8] p-5 sm:p-6 rounded-[4px] shadow-none flex flex-col justify-between">
      {/* Header & Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-serif text-lg text-[#141414] font-normal tracking-tight">
            Sales Performance
          </h2>
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#64748B] mt-1">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 bg-[#7A1C30] inline-block" />
              <span>Retail Direct</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 bg-[#2D5A27] inline-block" />
              <span>Wholesale B2B</span>
            </span>
          </div>
        </div>

        <div className="text-right">
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#F8FAFC] border border-[#CBD5E1] text-[#475569]">
            {points.length} Periods Recorded
          </span>
        </div>
      </div>

      {/* Bar Chart Area with Strict Zero Baseline */}
      <div className="relative pt-6 pb-2 overflow-x-auto">
        <div className="min-w-[320px] w-full flex">
          {/* Y Axis Labels */}
          <div className="flex flex-col justify-between text-[10px] text-[#475569] font-mono pr-2 pb-6 tnum select-none text-right w-14 sm:w-16 shrink-0">
            <span>{formatLakhs(maxPaise)}</span>
            <span>{formatLakhs(maxPaise * 0.75)}</span>
            <span>{formatLakhs(maxPaise * 0.5)}</span>
            <span>{formatLakhs(maxPaise * 0.25)}</span>
            <span>₹0</span>
          </div>

          {/* Chart Grid & Bars Container */}
          <div className="flex-1 relative flex flex-col">
            {/* Hairline Gridlines */}
            <div className="absolute inset-0 pb-6 flex flex-col justify-between pointer-events-none">
              <div className="w-full border-b border-[#F1F5F9]" />
              <div className="w-full border-b border-[#F1F5F9]" />
              <div className="w-full border-b border-[#F1F5F9]" />
              <div className="w-full border-b border-[#F1F5F9]" />
              <div className="w-full border-b border-[#CBD5E1]" />
            </div>

            {/* Bars Container Originating Strictly from Baseline Border */}
            <div className="h-44 flex items-end justify-around relative z-10 px-2 sm:px-4 border-b border-[#CBD5E1]">
              {points.map((d: SalesPerformancePointDTO, index: number) => {
                const isHovered = hoveredIdx === index;
                const retailHeight = Math.max(Math.round((d.retailSalesPaise / maxPaise) * chartHeightPx), 2);
                const wholesaleHeight = Math.max(Math.round((d.wholesaleSalesPaise / maxPaise) * chartHeightPx), 0);
                const totalRupees = Math.floor(d.totalSalesPaise / 100);

                return (
                  <div
                    key={d.date}
                    className="flex flex-col items-center group relative cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(index)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  >
                    {/* Hover Tooltip */}
                    {isHovered && (
                      <div className="absolute -top-16 z-30 bg-[#141414] text-white text-[10px] font-mono py-1.5 px-3 rounded-[2px] whitespace-nowrap shadow-xl pointer-events-none space-y-0.5">
                        <div className="font-semibold text-[#F5F2ED]">{d.date}: ₹{totalRupees.toLocaleString('en-IN')}</div>
                        <div className="text-[#E5E0D8]">Retail: {d.retailSalesInr}</div>
                        {d.wholesaleSalesPaise > 0 && (
                          <div className="text-[#86EFAC]">Wholesale: {d.wholesaleSalesInr}</div>
                        )}
                        <div className="text-[#94A3B8]">{d.retailOrders + d.wholesaleOrders} orders</div>
                      </div>
                    )}

                    {/* Grouped Bars */}
                    <div className="flex items-end gap-1">
                      {/* Retail Bar */}
                      <div
                        className="w-4 sm:w-6 bg-[#7A1C30] rounded-none transition-colors group-hover:bg-[#900C19]"
                        style={{ height: `${retailHeight}px` }}
                      />
                      {/* Wholesale Bar */}
                      {wholesaleHeight > 0 && (
                        <div
                          className="w-4 sm:w-6 bg-[#2D5A27] rounded-none transition-colors group-hover:bg-[#1E3F1B]"
                          style={{ height: `${wholesaleHeight}px` }}
                        />
                      )}
                    </div>

                    {/* X Axis Label */}
                    <span className="text-[10px] text-[#64748B] font-mono mt-2 absolute -bottom-5">
                      {d.date.length > 7 ? d.date.slice(5) : d.date}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
