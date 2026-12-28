'use client';

import React from 'react';
import { Lock } from 'lucide-react';
import type { InventoryAllocationDTO } from '@riverridge/shared-types';

interface InventoryAllocationDonutProps {
  inventory: InventoryAllocationDTO | null;
  loading: boolean;
}

export function InventoryAllocationDonut({
  inventory,
  loading,
}: InventoryAllocationDonutProps) {
  if (loading) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-5 sm:p-6 rounded-[4px] shadow-none h-72 animate-pulse flex flex-col justify-between">
        <div className="w-36 h-5 bg-[#E5E0D8] rounded" />
        <div className="w-32 h-32 rounded-full bg-[#F5F2ED] mx-auto my-auto" />
      </div>
    );
  }

  if (!inventory) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-6 rounded-[4px] shadow-none h-72 flex flex-col items-center justify-center text-center">
        <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-800 flex items-center justify-center mb-3">
          <Lock size={18} />
        </div>
        <h3 className="text-sm font-semibold text-[#141414]">Inventory Allocation Restricted</h3>
        <p className="text-xs text-[#6B6862] mt-1 max-w-xs">
          Requires INVENTORY_READ authority to inspect 3-pool allocations and physical stock.
        </p>
      </div>
    );
  }

  const { totalAvailableStock, online, wholesale, shared } = inventory;

  const total = Math.max(totalAvailableStock, 1);
  const circ = 238.76; // 2 * pi * 38

  const pWholesale = Math.round((wholesale.available / total) * 100) || 0;
  const pOnline = Math.round((online.available / total) * 100) || 0;
  const pShared = Math.max(100 - pWholesale - pOnline, 0);

  const dashWholesale = (pWholesale / 100) * circ;
  const dashOnline = (pOnline / 100) * circ;
  const dashShared = (pShared / 100) * circ;

  const offsetWholesale = 0;
  const offsetOnline = -dashWholesale;
  const offsetShared = -(dashWholesale + dashOnline);

  return (
    <div className="bg-white border border-[#E5E0D8] p-5 sm:p-6 rounded-[4px] shadow-none flex flex-col justify-between">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-serif text-lg text-[#141414] font-normal tracking-tight">
          Inventory Allocation
        </h2>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#F8FAFC] border border-[#CBD5E1] text-[#475569]">
          3-Pool Architecture
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-around gap-6 my-auto">
        {/* SVG Donut Chart */}
        <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            {/* Wholesale Pool */}
            <circle
              cx="50"
              cy="50"
              r="38"
              fill="transparent"
              stroke="#7A1C30"
              strokeWidth="16"
              strokeDasharray={`${dashWholesale} ${circ}`}
              strokeDashoffset={offsetWholesale}
            />
            {/* Online Pool */}
            <circle
              cx="50"
              cy="50"
              r="38"
              fill="transparent"
              stroke="#B5ACA3"
              strokeWidth="16"
              strokeDasharray={`${dashOnline} ${circ}`}
              strokeDashoffset={offsetOnline}
            />
            {/* Shared Pool */}
            <circle
              cx="50"
              cy="50"
              r="38"
              fill="transparent"
              stroke="#D8D2C7"
              strokeWidth="16"
              strokeDasharray={`${dashShared} ${circ}`}
              strokeDashoffset={offsetShared}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-bold text-base text-[#141414] tnum font-sans leading-none">
              {totalAvailableStock.toLocaleString('en-IN')}
            </span>
            <span className="text-[9px] uppercase tracking-wider text-[#6B6862] font-mono mt-1">
              AVAILABLE
            </span>
          </div>
        </div>

        {/* Donut Legend */}
        <div className="space-y-3 text-xs w-full sm:w-auto">
          <div className="flex items-center gap-2.5">
            <span className="w-3 h-3 bg-[#7A1C30] shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#141414]">Wholesale</span>
                <span className="font-mono text-[11px] text-[#6B6862]">{pWholesale}%</span>
              </div>
              <span className="text-[10px] text-[#6B6862] tnum">
                {wholesale.available.toLocaleString('en-IN')} units ({wholesale.onHand} on-hand)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="w-3 h-3 bg-[#B5ACA3] shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#141414]">Online</span>
                <span className="font-mono text-[11px] text-[#6B6862]">{pOnline}%</span>
              </div>
              <span className="text-[10px] text-[#6B6862] tnum">
                {online.available.toLocaleString('en-IN')} units ({online.onHand} on-hand)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="w-3 h-3 bg-[#D8D2C7] shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#141414]">Shared</span>
                <span className="font-mono text-[11px] text-[#6B6862]">{pShared}%</span>
              </div>
              <span className="text-[10px] text-[#6B6862] tnum">
                {shared.available.toLocaleString('en-IN')} units ({shared.onHand} on-hand)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Invariant Footer */}
      <div className="border-t border-[#F1F5F9] pt-3 mt-4 flex items-center justify-between text-[11px] text-[#6B6862]">
        <span>3-Pool Stock Conservation</span>
        <span className="text-[#2D5A27] font-medium">Available = On-Hand - (Reserved + Committed)</span>
      </div>
    </div>
  );
}
