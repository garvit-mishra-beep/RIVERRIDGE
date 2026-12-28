import React from 'react';

export interface StockAllocationBarProps {
  onlineUnits: number;
  wholesaleUnits: number;
  sharedUnits: number;
  showLabels?: boolean;
  className?: string;
}

/**
 * Stacked horizontal distribution bar representing the three approved inventory pools:
 * - Online (e.g. 35%)
 * - Wholesale (e.g. 40%)
 * - Shared (e.g. 25%)
 * Strictly zero gradients, non-overlapping math.
 */
export const StockAllocationBar: React.FC<StockAllocationBarProps> = ({
  onlineUnits,
  wholesaleUnits,
  sharedUnits,
  showLabels = true,
  className = '',
}) => {
  const total = onlineUnits + wholesaleUnits + sharedUnits;
  if (total === 0) return <div className="text-xs text-[#94A3B8]">0 units allocated</div>;

  const onlinePct = Math.round((onlineUnits / total) * 100);
  const wholesalePct = Math.round((wholesaleUnits / total) * 100);
  const sharedPct = 100 - onlinePct - wholesalePct;

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {/* Stacked Bar */}
      <div className="w-full h-3 rounded-[2px] overflow-hidden flex bg-[#E2E8F0] border border-[#CBD5E1]">
        <div 
          className="bg-[#7A1C30] h-full transition-all" 
          style={{ width: `${onlinePct}%` }} 
          title={`Online: ${onlineUnits} units (${onlinePct}%)`}
        />
        <div 
          className="bg-[#4C1D95] h-full transition-all" 
          style={{ width: `${wholesalePct}%` }} 
          title={`Wholesale: ${wholesaleUnits} units (${wholesalePct}%)`}
        />
        <div 
          className="bg-[#0F766E] h-full transition-all" 
          style={{ width: `${sharedPct}%` }} 
          title={`Shared: ${sharedUnits} units (${sharedPct}%)`}
        />
      </div>

      {/* Legend & Unit Breakdown */}
      {showLabels && (
        <div className="flex flex-wrap items-center justify-between text-xs text-[#64748B]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[1px] bg-[#7A1C30] shrink-0" />
            <span>Online: <strong className="text-[#0F172A] tnum">{onlineUnits.toLocaleString()}</strong> ({onlinePct}%)</span>
          </span>

          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[1px] bg-[#4C1D95] shrink-0" />
            <span>Wholesale: <strong className="text-[#0F172A] tnum">{wholesaleUnits.toLocaleString()}</strong> ({wholesalePct}%)</span>
          </span>

          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[1px] bg-[#0F766E] shrink-0" />
            <span>Shared: <strong className="text-[#0F172A] tnum">{sharedUnits.toLocaleString()}</strong> ({sharedPct}%)</span>
          </span>
        </div>
      )}
    </div>
  );
};
