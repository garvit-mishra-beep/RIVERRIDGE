import React from 'react';
import { Badge } from '../../primitives/Badge';
import { Layers } from 'lucide-react';

export interface FabricRollSummaryProps {
  batchNumber: string;
  materialName: string;
  rollCount: number;
  totalMeters: number;
  shadeLot: string;
  supplierName: string;
  inspectionGrade?: 'GRADE_A' | 'GRADE_B' | 'QUARANTINE';
  className?: string;
}

export const FabricRollSummary: React.FC<FabricRollSummaryProps> = ({
  batchNumber,
  materialName,
  rollCount,
  totalMeters,
  shadeLot,
  supplierName,
  inspectionGrade = 'GRADE_A',
  className = '',
}) => {
  return (
    <div className={`bg-white border border-[#CBD5E1] p-4 rounded-[4px] shadow-sm flex flex-col justify-between ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2 mb-2">
        <div className="flex items-center gap-2">
          <Layers size={14} className="text-[#7A1C30]" />
          <span className="font-mono text-xs font-bold text-[#0F172A]">
            {batchNumber}
          </span>
        </div>

        <Badge 
          variant={inspectionGrade === 'GRADE_A' ? 'success' : inspectionGrade === 'GRADE_B' ? 'warning' : 'error'}
          size="sm"
        >
          {inspectionGrade.replace('_', ' ')}
        </Badge>
      </div>

      {/* Material & Specs */}
      <div className="flex flex-col gap-1 mb-3">
        <h4 className="text-sm font-semibold text-[#0F172A]">{materialName}</h4>
        <span className="text-xs text-[#64748B]">Supplier: {supplierName}</span>
      </div>

      {/* Quantities & Rolls */}
      <div className="grid grid-cols-2 gap-2 text-xs bg-[#F8FAFC] p-2 rounded-[2px] border border-[#E2E8F0]">
        <div>
          <span className="text-[#64748B] block">Rolls in Batch</span>
          <span className="font-semibold text-[#0F172A] tnum">{rollCount} Rolls</span>
        </div>
        <div>
          <span className="text-[#64748B] block">Total Length</span>
          <span className="font-semibold text-[#0F172A] tnum">{totalMeters.toLocaleString()} Meters</span>
        </div>
        <div>
          <span className="text-[#64748B] block">Shade / Lot</span>
          <span className="font-mono text-[#0F172A]">{shadeLot}</span>
        </div>
        <div>
          <span className="text-[#64748B] block">Avg Roll Length</span>
          <span className="font-semibold text-[#0F172A] tnum">{rollCount > 0 ? Math.round(totalMeters / rollCount) : 0} m</span>
        </div>
      </div>
    </div>
  );
};
