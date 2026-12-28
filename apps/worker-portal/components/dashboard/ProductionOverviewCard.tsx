'use client';

import React from 'react';
import { Calendar, Lock } from 'lucide-react';
import type { ProductionOverviewDTO } from '@riverridge/shared-types';

interface ProductionOverviewCardProps {
  production: ProductionOverviewDTO | null;
  loading: boolean;
}

export function ProductionOverviewCard({
  production,
  loading,
}: ProductionOverviewCardProps) {
  if (loading) {
    return (
      <div className="bg-white border border-[#E5E0D8] rounded-[4px] p-5 sm:p-6 shadow-none h-72 animate-pulse flex flex-col justify-between">
        <div className="w-36 h-5 bg-[#E5E0D8] rounded" />
        <div className="w-full h-32 bg-[#F5F2ED] rounded" />
      </div>
    );
  }

  if (!production) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-6 rounded-[4px] shadow-none h-72 flex flex-col items-center justify-center text-center">
        <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-800 flex items-center justify-center mb-3">
          <Lock size={18} />
        </div>
        <h3 className="text-sm font-semibold text-[#141414]">Production Operations Restricted</h3>
        <p className="text-xs text-[#6B6862] mt-1 max-w-xs">
          Requires MANUFACTURING_READ authority to monitor factory floor batches, cutting orders, and sewing lines.
        </p>
      </div>
    );
  }

  const primaryBatch = production.activeBatches[0];
  const progressPercent = primaryBatch && primaryBatch.plannedQuantity > 0
    ? Math.round((primaryBatch.completedQuantity / primaryBatch.plannedQuantity) * 100)
    : 0;

  return (
    <div className="bg-white border border-[#E5E0D8] rounded-[4px] shadow-none p-5 sm:p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-bold text-[#7A1C30] uppercase tracking-wider font-mono">
                IN PRODUCTION
              </span>
              <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[9px] font-bold font-mono px-1.5 py-0.5 rounded-[2px]">
                {primaryBatch ? primaryBatch.status.replace('_', ' ') : 'STANDBY'}
              </span>
            </div>
            <h3 className="font-serif text-xl text-[#141414] font-normal tracking-tight">
              {primaryBatch ? primaryBatch.productName : 'Core Garment Line'}
            </h3>
            <span className="text-xs text-[#64748B] font-mono block mt-0.5">
              {primaryBatch ? `Batch ${primaryBatch.batchNumber} · ${primaryBatch.sku}` : 'No active cutting batches'}
            </span>
          </div>

          {/* Compact fabric swatch thumbnail */}
          <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 bg-[#E2DBD2] border border-[#CBD5E1] overflow-hidden rounded-[2px]">
            <img
              src="/images/batch-fabric-label.jpg"
              alt="Woven fabric production label"
              className="w-full h-full object-cover object-center"
            />
          </div>
        </div>

        {/* Manufacturing Stage & Progress Indicator (derived from configured ManufacturingRoute) */}
        {primaryBatch && (
          <div className="mt-5 pt-4 border-t border-[#F1F5F9]">
            <div className="flex justify-between items-baseline text-xs mb-1.5">
              <span className="font-medium text-[#334155]">
                Stage: <strong className="text-[#0F172A]">{primaryBatch.currentStage}</strong>
                {primaryBatch.routeStages && primaryBatch.routeStages.length > 0 && (
                  <span className="text-[#64748B] font-mono ml-1.5">
                    ({Math.max(1, primaryBatch.routeStages.findIndex((s) => s.isCurrent) + 1)}/
                    {primaryBatch.routeStages.length})
                  </span>
                )}
              </span>
              <span className="font-bold text-[#7A1C30] font-mono">
                {progressPercent}% complete
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#EFE9DF] rounded-none overflow-hidden">
              <div
                className="h-full bg-[#7A1C30] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            {primaryBatch.routeStages && primaryBatch.routeStages.length > 0 && (
              <div className="flex items-center gap-1 mt-2 overflow-x-auto">
                {primaryBatch.routeStages.map((st) => (
                  <span
                    key={st.stageNumber}
                    className={`text-[9px] font-mono px-1.5 py-0.5 rounded-[2px] border whitespace-nowrap ${
                      st.isCurrent
                        ? 'bg-[#7A1C30] text-white border-[#7A1C30] font-semibold'
                        : st.isCompleted
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0]'
                    }`}
                  >
                    {st.stageNumber}. {st.stageName}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Manufacturing Telemetry Grid */}
      <div className="mt-5 pt-4 border-t border-[#F1F5F9] space-y-3">
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="bg-[#F8FAFC] p-2.5 rounded-[2px] border border-[#E2E8F0]">
            <span className="text-[10px] text-[#64748B] uppercase tracking-wider font-medium block">
              Planned Quantity
            </span>
            <span className="font-semibold text-[#0F172A] text-sm tnum">
              {primaryBatch ? `${primaryBatch.plannedQuantity} units` : `${production.totalPlanned} units`}
            </span>
          </div>
          <div className="bg-[#F8FAFC] p-2.5 rounded-[2px] border border-[#E2E8F0]">
            <span className="text-[10px] text-[#64748B] uppercase tracking-wider font-medium block">
              Completed Units
            </span>
            <span className="font-semibold text-[#7A1C30] text-sm tnum">
              {primaryBatch ? `${primaryBatch.completedQuantity} units` : `${production.totalCompleted} units`}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#475569] pt-1">
          <span className="flex items-center gap-1.5">
            <Calendar size={13} className="text-[#64748B]" />
            <span>Target Due: <strong>{primaryBatch ? primaryBatch.targetDate : 'Current Shift'}</strong></span>
          </span>
          <span className="text-[#64748B]">
            {primaryBatch ? (primaryBatch.routeName || 'Configured Production Route') : 'Main Factory Floor'}
          </span>
        </div>
      </div>
    </div>
  );
}
