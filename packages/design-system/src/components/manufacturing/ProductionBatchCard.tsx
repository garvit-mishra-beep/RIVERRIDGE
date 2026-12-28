import React from 'react';
import { Badge } from '../../primitives/Badge';
import { Clock } from 'lucide-react';

export interface ProductionBatchCardProps {
  batchNumber: string;
  collectionName: string;
  productName: string;
  totalUnits: number;
  completedUnits: number;
  dueDate: string;
  currentStage: string;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'DELAYED' | 'PAUSED';
  className?: string;
  onClick?: () => void;
}

export const ProductionBatchCard: React.FC<ProductionBatchCardProps> = ({
  batchNumber,
  collectionName,
  productName,
  totalUnits,
  completedUnits,
  dueDate,
  currentStage,
  status,
  className = '',
  onClick,
}) => {
  const percent = Math.min(100, Math.round((completedUnits / totalUnits) * 100));

  let statusBadge = <Badge variant="info" size="sm">IN PROGRESS</Badge>;
  if (status === 'COMPLETED') statusBadge = <Badge variant="success" size="sm">COMPLETED</Badge>;
  if (status === 'DELAYED') statusBadge = <Badge variant="error" size="sm">DELAYED</Badge>;
  if (status === 'PAUSED') statusBadge = <Badge variant="warning" size="sm">PAUSED</Badge>;

  return (
    <div 
      className={`bg-white border border-[#CBD5E1] p-5 rounded-[4px] shadow-sm flex flex-col justify-between cursor-pointer hover:border-[#7A1C30] transition-colors ${className}`}
      onClick={onClick}
    >
      <div>
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3 mb-3">
          <div className="flex flex-col">
            <span className="font-mono text-xs font-bold text-[#7A1C30]">
              {batchNumber}
            </span>
            <span className="text-[11px] text-[#64748B]">
              {collectionName}
            </span>
          </div>

          {statusBadge}
        </div>

        {/* Product Info */}
        <h4 className="text-sm font-semibold text-[#0F172A] mb-1">
          {productName}
        </h4>
        <span className="text-xs text-[#64748B] block mb-4">
          Current Stage: <strong className="text-[#0F172A] font-medium">{currentStage}</strong>
        </span>

        {/* Progress Bar (Strictly Zero Gradients) */}
        <div className="flex flex-col gap-1.5 mb-4">
          <div className="flex justify-between text-xs text-[#64748B]">
            <span>Progress: <strong className="text-[#0F172A] tnum">{percent}%</strong></span>
            <span className="tnum font-medium text-[#0F172A]">{completedUnits} / {totalUnits} units</span>
          </div>
          <div className="w-full h-2 bg-[#E2E8F0] rounded-full overflow-hidden">
            <div 
              className="h-full bg-[#7A1C30] transition-all duration-300" 
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Due Date Footer */}
      <div className="flex items-center justify-between text-xs text-[#64748B] pt-2 border-t border-[#F1F5F9]">
        <span className="inline-flex items-center gap-1">
          <Clock size={12} />
          <span>Due: {dueDate}</span>
        </span>
        <span className="text-[11px] text-[#7A1C30] font-medium">
          View Batch Details →
        </span>
      </div>
    </div>
  );
};
