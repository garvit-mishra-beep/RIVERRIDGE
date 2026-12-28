'use client';

import React from 'react';
import {
  Coins,
  ShoppingBag,
  Package,
  Factory,
  Lock,
  AlertTriangle,
} from 'lucide-react';
import type {
  DashboardSalesSummaryDTO,
  DashboardInventorySummaryDTO,
  DashboardProductionSummaryDTO,
} from '@riverridge/shared-types';

interface KPICardsRowProps {
  sales: DashboardSalesSummaryDTO | null;
  inventory: DashboardInventorySummaryDTO | null;
  production: DashboardProductionSummaryDTO | null;
  loading: boolean;
}

export function KPICardsRow({
  sales,
  inventory,
  production,
  loading,
}: KPICardsRowProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="bg-white border border-[#E5E0D8] p-5 rounded-[4px] h-32 animate-pulse flex flex-col justify-between"
          >
            <div className="flex justify-between">
              <div className="w-24 h-4 bg-[#E5E0D8] rounded" />
              <div className="w-12 h-3 bg-[#E5E0D8] rounded" />
            </div>
            <div className="w-32 h-7 bg-[#E5E0D8] rounded" />
            <div className="w-20 h-3 bg-[#E5E0D8] rounded" />
          </div>
        ))}
      </div>
    );
  }

  const formatInr = (paise: number) => {
    const rupees = Math.floor(paise / 100);
    return `₹${rupees.toLocaleString('en-IN')}`;
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
      {/* 1. Total Revenue Card */}
      <div className="bg-white border border-[#E5E0D8] p-5 rounded-[4px] shadow-none flex flex-col justify-between">
        <div className="flex items-center justify-between text-xs text-[#6B6862] font-medium">
          <div className="flex items-center gap-2">
            <Coins size={15} className="text-[#7A1C30]" />
            <span>Gross Order Value</span>
          </div>
          <span className="text-[10px] font-mono text-[#94A3B8]">INCL. GST</span>
        </div>

        {sales ? (
          <div className="mt-3 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-bold font-sans text-[#141414] tnum tracking-tight">
                {formatInr(sales.totalSalesPaise)}
              </span>
              <div className="flex items-center gap-1 text-[11px] font-medium mt-1">
                {sales.salesChangePercent !== null && sales.salesChangePercent >= 0 ? (
                  <span className="text-[#2D5A27] flex items-center">
                    ↑ {sales.salesChangePercent}%
                  </span>
                ) : sales.salesChangePercent !== null ? (
                  <span className="text-rose-700 flex items-center">
                    ↓ {Math.abs(sales.salesChangePercent)}%
                  </span>
                ) : (
                  <span className="text-[#6B6862]">Baseline period</span>
                )}
                <span className="text-[#6B6862]">vs. prior period</span>
              </div>
            </div>
            <svg className="w-16 sm:w-20 h-8 text-[#7A1C30]" viewBox="0 0 100 30" fill="none">
              <path
                d="M0 25 L20 22 L40 18 L60 20 L80 12 L100 5"
                stroke="#7A1C30"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        ) : (
          <div className="mt-3 py-2">
            <div className="flex items-center gap-1.5 text-xs text-amber-800">
              <Lock size={13} />
              <span className="font-semibold">Access Restricted</span>
            </div>
            <p className="text-[10px] text-[#6B6862] mt-1">
              Requires FINANCE_READ authority.
            </p>
          </div>
        )}
      </div>

      {/* 2. Order Volume Card */}
      <div className="bg-white border border-[#E5E0D8] p-5 rounded-[4px] shadow-none flex flex-col justify-between">
        <div className="flex items-center justify-between text-xs text-[#6B6862] font-medium">
          <div className="flex items-center gap-2">
            <ShoppingBag size={15} className="text-[#7A1C30]" />
            <span>Orders Volume</span>
          </div>
          <span className="text-[10px] font-mono text-[#94A3B8]">COMMERCE</span>
        </div>

        {sales ? (
          <div className="mt-3 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-bold font-sans text-[#141414] tnum tracking-tight">
                {sales.totalOrdersCount.toLocaleString('en-IN')}
              </span>
              <div className="flex items-center gap-1 text-[11px] text-[#6B6862] font-medium mt-1">
                <span>{sales.retailOrdersCount} retail • {sales.wholesaleOrdersCount} B2B</span>
              </div>
            </div>
            <svg className="w-16 sm:w-20 h-8 text-[#2D5A27]" viewBox="0 0 100 30" fill="none">
              <path
                d="M0 20 L25 15 L50 18 L75 10 L100 4"
                stroke="#2D5A27"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        ) : (
          <div className="mt-3 py-2">
            <div className="flex items-center gap-1.5 text-xs text-amber-800">
              <Lock size={13} />
              <span className="font-semibold">Access Restricted</span>
            </div>
            <p className="text-[10px] text-[#6B6862] mt-1">
              Requires ORDERS_READ authority.
            </p>
          </div>
        )}
      </div>

      {/* 3. Available Stock Card */}
      <div className="bg-white border border-[#E5E0D8] p-5 rounded-[4px] shadow-none flex flex-col justify-between">
        <div className="flex items-center justify-between text-xs text-[#6B6862] font-medium">
          <div className="flex items-center gap-2">
            <Package size={15} className="text-[#7A1C30]" />
            <span>Available Stock</span>
          </div>
          <span className="text-[10px] font-mono text-[#94A3B8]">3-POOL</span>
        </div>

        {inventory ? (
          <div className="mt-3 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-bold font-sans text-[#141414] tnum tracking-tight">
                {inventory.totalAvailableStock.toLocaleString('en-IN')}
              </span>
              <div className="flex items-center gap-1 text-[11px] font-medium mt-1">
                {inventory.lowStockSkuCount > 0 ? (
                  <span className="text-amber-800 flex items-center gap-0.5">
                    <AlertTriangle size={10} /> {inventory.lowStockSkuCount} low stock
                  </span>
                ) : (
                  <span className="text-[#2D5A27]">Optimal buffer</span>
                )}
                <span className="text-[#6B6862]">• {inventory.totalPhysicalStock} on-hand</span>
              </div>
            </div>
            <svg className="w-16 sm:w-20 h-8 text-[#1E293B]" viewBox="0 0 100 30" fill="none">
              <path
                d="M0 10 L30 14 L60 8 L100 12"
                stroke="#1E293B"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        ) : (
          <div className="mt-3 py-2">
            <div className="flex items-center gap-1.5 text-xs text-amber-800">
              <Lock size={13} />
              <span className="font-semibold">Access Restricted</span>
            </div>
            <p className="text-[10px] text-[#6B6862] mt-1">
              Requires INVENTORY_READ authority.
            </p>
          </div>
        )}
      </div>

      {/* 4. Active Production Card */}
      <div className="bg-white border border-[#E5E0D8] p-5 rounded-[4px] shadow-none flex flex-col justify-between">
        <div className="flex items-center justify-between text-xs text-[#6B6862] font-medium">
          <div className="flex items-center gap-2">
            <Factory size={15} className="text-[#7A1C30]" />
            <span>Active Production</span>
          </div>
          <span className="text-[10px] font-mono text-[#94A3B8]">MES</span>
        </div>

        {production ? (
          <div className="mt-3 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-bold font-sans text-[#141414] tnum tracking-tight">
                {production.activeBatchesCount} Batches
              </span>
              <div className="flex items-center gap-1 text-[11px] text-[#6B6862] font-medium mt-1">
                <span>{production.totalWipQuantity.toLocaleString('en-IN')} WIP units</span>
                <span>•</span>
                <span className="text-[#2D5A27] font-semibold">
                  {production.totalCompletedQuantity} completed
                </span>
              </div>
            </div>
            <svg className="w-16 sm:w-20 h-8 text-[#7A1C30]" viewBox="0 0 100 30" fill="none">
              <path
                d="M0 22 L20 18 L40 20 L70 10 L100 8"
                stroke="#7A1C30"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        ) : (
          <div className="mt-3 py-2">
            <div className="flex items-center gap-1.5 text-xs text-amber-800">
              <Lock size={13} />
              <span className="font-semibold">Access Restricted</span>
            </div>
            <p className="text-[10px] text-[#6B6862] mt-1">
              Requires MANUFACTURING_READ authority.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
