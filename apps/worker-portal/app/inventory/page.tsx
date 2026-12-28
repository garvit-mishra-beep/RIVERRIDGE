'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { RefreshCw, ArrowRight, AlertTriangle, Package, ShieldAlert, Truck } from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { InventorySubNav } from '../../components/inventory/InventorySubNav';
import { workerInventoryFetch } from '../../lib/inventory-api';
import type { InventoryOverviewDTO } from '@riverridge/shared-types';

function InventoryOverviewContent() {
  const [overview, setOverview] = useState<InventoryOverviewDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await workerInventoryFetch<InventoryOverviewDTO>('/api/v1/worker/inventory/overview');
      setOverview(data);
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-[#6B655E]">
            OPERATIONS / SUPPLY CHAIN / PHASE 10
          </p>
          <h1 className="text-2xl font-semibold text-[#141414] tracking-tight">
            Finished Goods Inventory Overview
          </h1>
        </div>
        <button
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium uppercase tracking-wider border border-[#141414] bg-[#FFFFFF] text-[#141414] hover:bg-[#141414] hover:text-[#F5F2ED] transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Snapshot
        </button>
      </div>

      <InventorySubNav />

      {error && (
        <div className="border border-[#7A1C30] bg-[#7A1C30]/10 text-[#7A1C30] px-4 py-3 text-sm mb-6">
          {error}
        </div>
      )}

      {loading && !overview ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 border border-[#E5E0D8] bg-[#FFFFFF] animate-pulse" />
          ))}
        </div>
      ) : overview ? (
        <>
          {/* Primary Canonical KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="border border-[#E5E0D8] bg-[#FFFFFF] p-4">
              <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#6B655E]">
                <span>Total Physical On-Hand</span>
                <Package className="w-4 h-4 text-[#141414]" />
              </div>
              <p className="text-2xl font-mono font-semibold text-[#141414] mt-2">
                {overview.totalPhysicalOnHand.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-[#6B655E] mt-1">
                Saleable: {overview.totalSaleableOnHand.toLocaleString('en-IN')} · Non-Saleable:{' '}
                {(overview.totalQuarantined + overview.totalDamaged + overview.totalRejected).toLocaleString('en-IN')}
              </p>
            </div>

            <div className="border border-[#E5E0D8] bg-[#FFFFFF] p-4">
              <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#6B655E]">
                <span>Net Available (All Pools)</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[#1D5E3A]/10 text-[#1D5E3A] border border-[#1D5E3A]/30">
                  SELLABLE
                </span>
              </div>
              <p className="text-2xl font-mono font-semibold text-[#141414] mt-2">
                {overview.totalAvailable.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-[#6B655E] mt-1">
                Reserved: {overview.totalReserved.toLocaleString('en-IN')} · Committed:{' '}
                {overview.totalCommitted.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="border border-[#E5E0D8] bg-[#FFFFFF] p-4">
              <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#6B655E]">
                <span>Channel Visibility</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[#141414] text-[#F5F2ED]">
                  3-POOL
                </span>
              </div>
              <p className="text-sm font-mono font-semibold text-[#141414] mt-2">
                Storefront: {overview.storefrontSellableTotal.toLocaleString('en-IN')}
              </p>
              <p className="text-sm font-mono font-semibold text-[#141414] mt-1">
                Wholesale: {overview.wholesaleSellableTotal.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-[#6B655E] mt-1">Shared pool counted once; zero leakage.</p>
            </div>

            <div className="border border-[#E5E0D8] bg-[#FFFFFF] p-4">
              <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#6B655E]">
                <span>Operational Exceptions</span>
                <AlertTriangle className="w-4 h-4 text-[#7A1C30]" />
              </div>
              <p className="text-2xl font-mono font-semibold text-[#7A1C30] mt-2">
                {overview.lowStockSkuCount + overview.outOfStockSkuCount}
              </p>
              <p className="text-xs text-[#6B655E] mt-1">
                Low Stock: {overview.lowStockSkuCount} · Out of Stock: {overview.outOfStockSkuCount}
              </p>
            </div>
          </div>

          {/* 3-Pool Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
            {overview.pools.map((pool) => (
              <div key={pool.pool} className="border border-[#E5E0D8] bg-[#FFFFFF] p-4">
                <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-2 mb-3">
                  <span className="text-xs font-mono uppercase tracking-widest font-semibold text-[#141414]">
                    {pool.pool} POOL
                  </span>
                  <span className="text-xs font-mono text-[#1D5E3A] font-semibold">
                    {pool.available.toLocaleString('en-IN')} AVAIL
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-y-2 text-xs">
                  <span className="text-[#6B655E]">Saleable On-Hand</span>
                  <span className="text-right font-mono text-[#141414]">{pool.saleableOnHand.toLocaleString('en-IN')}</span>
                  <span className="text-[#6B655E]">Reserved (15m Holds)</span>
                  <span className="text-right font-mono text-[#141414]">{pool.reserved.toLocaleString('en-IN')}</span>
                  <span className="text-[#6B655E]">Committed (Orders)</span>
                  <span className="text-right font-mono text-[#141414]">{pool.committed.toLocaleString('en-IN')}</span>
                  <span className="text-[#6B655E]">Quarantined / Damaged</span>
                  <span className="text-right font-mono text-[#7A1C30]">
                    {(pool.quarantined + pool.damaged + pool.rejected).toLocaleString('en-IN')}
                  </span>
                  <span className="text-[#6B655E]">In-Transit</span>
                  <span className="text-right font-mono text-[#B45309]">{pool.inTransit.toLocaleString('en-IN')}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Warehouse Summary & Quick Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 border border-[#E5E0D8] bg-[#FFFFFF]">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[#E5E0D8]">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[#141414]">
                  Warehouse Distribution
                </h2>
                <Link
                  href="/warehouses"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#7A1C30] hover:underline"
                >
                  Manage Warehouses <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E0D8] bg-[#F5F2ED] text-[#6B655E] uppercase font-mono">
                      <th className="px-4 py-2.5">Code</th>
                      <th className="px-4 py-2.5">Facility</th>
                      <th className="px-4 py-2.5 text-right">Saleable</th>
                      <th className="px-4 py-2.5 text-right">Available</th>
                      <th className="px-4 py-2.5 text-right">Committed</th>
                      <th className="px-4 py-2.5 text-right">Non-Saleable</th>
                      <th className="px-4 py-2.5 text-right">In-Transit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.warehouses.map((wh) => (
                      <tr key={wh.warehouseId} className="border-b border-[#E5E0D8] hover:bg-[#F5F2ED]/60">
                        <td className="px-4 py-2.5 font-mono font-medium text-[#141414]">{wh.code}</td>
                        <td className="px-4 py-2.5 text-[#141414]">{wh.name}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{wh.saleableOnHand.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#1D5E3A]">
                          {wh.available.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">{wh.committed.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-[#7A1C30]">
                          {wh.nonSaleable.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-[#B45309]">
                          {wh.inTransit.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="border border-[#E5E0D8] bg-[#FFFFFF] p-4 flex flex-col justify-between">
              <div>
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[#141414] border-b border-[#E5E0D8] pb-2 mb-3">
                  Active Workflows
                </h2>
                <div className="space-y-3 text-xs">
                  <Link
                    href="/inventory/transfers"
                    className="flex items-center justify-between p-3 border border-[#E5E0D8] bg-[#F5F2ED] hover:border-[#141414]"
                  >
                    <span className="inline-flex items-center gap-2 font-medium text-[#141414]">
                      <Truck className="w-4 h-4" /> Pending Transfers
                    </span>
                    <span className="font-mono font-semibold text-[#141414]">{overview.pendingTransferCount}</span>
                  </Link>
                  <Link
                    href="/inventory/adjustments"
                    className="flex items-center justify-between p-3 border border-[#E5E0D8] bg-[#F5F2ED] hover:border-[#141414]"
                  >
                    <span className="inline-flex items-center gap-2 font-medium text-[#141414]">
                      <ShieldAlert className="w-4 h-4" /> Pending Adjustments
                    </span>
                    <span className="font-mono font-semibold text-[#141414]">{overview.pendingAdjustmentCount}</span>
                  </Link>
                  <Link
                    href="/inventory/counts"
                    className="flex items-center justify-between p-3 border border-[#E5E0D8] bg-[#F5F2ED] hover:border-[#141414]"
                  >
                    <span className="inline-flex items-center gap-2 font-medium text-[#141414]">
                      <Package className="w-4 h-4" /> Active Count Sessions
                    </span>
                    <span className="font-mono font-semibold text-[#141414]">{overview.activeCountSessions}</span>
                  </Link>
                </div>
              </div>
              <Link
                href="/inventory/stock"
                className="mt-4 w-full text-center px-4 py-2.5 bg-[#141414] text-[#F5F2ED] text-xs font-medium uppercase tracking-wider hover:bg-[#7A1C30] transition-colors"
              >
                Open Finished Goods Stock Table
              </Link>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

export default function InventoryPage() {
  return (
    <WorkerShell>
      <InventoryOverviewContent />
    </WorkerShell>
  );
}
