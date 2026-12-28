'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { WorkerShell } from '../../../../components/layout/WorkerShell';
import { InventorySubNav } from '../../../../components/inventory/InventorySubNav';
import { SkuBarcodeLabel } from '../../../../components/inventory/SkuBarcodeLabel';
import { workerInventoryFetch } from '../../../../lib/inventory-api';
import type { SkuInventoryDetailDTO } from '@riverridge/shared-types';

function SkuDetailContent() {
  const params = useParams<{ stockId: string }>();
  const [detail, setDetail] = useState<SkuInventoryDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await workerInventoryFetch<SkuInventoryDetailDTO>(
        `/api/v1/worker/inventory/stock/${params.stockId}`
      );
      setDetail(data);
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [params.stockId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="flex items-center justify-between gap-4 mb-4">
        <div>
          <Link
            href="/inventory/stock"
            className="inline-flex items-center gap-1 text-xs text-[#6B655E] hover:text-[#141414] mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Stock Table
          </Link>
          <h1 className="text-2xl font-semibold text-[#141414] tracking-tight font-mono">
            {detail ? detail.sku : 'SKU Stock Detail'}
          </h1>
          {detail && (
            <p className="text-xs text-[#6B655E]">
              {detail.productName} · {detail.color} / {detail.size} · Retail {detail.retailPriceInr} · Wholesale{' '}
              {detail.wholesalePriceInr}
            </p>
          )}
        </div>
      </div>

      <InventorySubNav />

      {error && (
        <div className="border border-[#7A1C30] bg-[#7A1C30]/10 text-[#7A1C30] px-4 py-3 text-sm mb-4">
          {error}
        </div>
      )}

      {loading && !detail ? (
        <div className="h-48 border border-[#E5E0D8] bg-[#FFFFFF] animate-pulse" />
      ) : detail ? (
        <div className="space-y-6">
          {/* Totals & Barcode Label */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                ['Physical On-Hand', detail.totals.physicalOnHand],
                ['Saleable On-Hand', detail.totals.saleableOnHand],
                ['Reserved', detail.totals.reserved],
                ['Committed', detail.totals.committed],
                ['Available (Net)', detail.totals.available],
                ['Storefront Visible', detail.totals.storefrontVisibleAvailable],
                ['Wholesale Visible', detail.totals.wholesaleVisibleAvailable],
                ['In-Transit', detail.totals.inTransit],
              ].map(([label, val]) => (
                <div key={String(label)} className="border border-[#E5E0D8] bg-[#FFFFFF] p-3">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B655E]">{label}</p>
                  <p className="text-xl font-mono font-semibold text-[#141414] mt-1">{val}</p>
                </div>
              ))}
            </div>
            <SkuBarcodeLabel
              sku={detail.sku}
              productName={detail.productName}
              color={detail.color}
              size={detail.size}
              barcode={detail.barcode}
            />
          </div>

          {/* Warehouse & Pool Breakdown */}
          <div className="border border-[#E5E0D8] bg-[#FFFFFF] overflow-x-auto">
            <div className="px-4 py-3 border-b border-[#E5E0D8] bg-[#F5F2ED]">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#141414]">
                Warehouse & 3-Pool Matrix
              </h2>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E0D8] text-[#6B655E] font-mono uppercase">
                  <th className="px-3 py-2">Warehouse</th>
                  <th className="px-3 py-2">Pool</th>
                  <th className="px-3 py-2 text-right">Saleable</th>
                  <th className="px-3 py-2 text-right">Reserved</th>
                  <th className="px-3 py-2 text-right">Committed</th>
                  <th className="px-3 py-2 text-right">Available</th>
                  <th className="px-3 py-2 text-right">Quarantined</th>
                  <th className="px-3 py-2 text-right">Damaged</th>
                  <th className="px-3 py-2 text-right">In-Transit</th>
                </tr>
              </thead>
              <tbody>
                {detail.positions.map((p) => (
                  <tr key={p.stockId} className="border-b border-[#E5E0D8]">
                    <td className="px-3 py-2 font-mono">{p.warehouseCode}</td>
                    <td className="px-3 py-2 font-mono">{p.pool}</td>
                    <td className="px-3 py-2 text-right font-mono">{p.saleableOnHand}</td>
                    <td className="px-3 py-2 text-right font-mono">{p.reserved}</td>
                    <td className="px-3 py-2 text-right font-mono">{p.committed}</td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-[#1D5E3A]">{p.available}</td>
                    <td className="px-3 py-2 text-right font-mono text-[#7A1C30]">{p.quarantined}</td>
                    <td className="px-3 py-2 text-right font-mono text-[#7A1C30]">{p.damaged}</td>
                    <td className="px-3 py-2 text-right font-mono text-[#B45309]">{p.inTransit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Active Reservations & Recent Movements */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="border border-[#E5E0D8] bg-[#FFFFFF]">
              <div className="px-4 py-3 border-b border-[#E5E0D8] bg-[#F5F2ED]">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#141414]">
                  Active Reservations & Commitments ({detail.activeReservations.length})
                </h2>
              </div>
              {detail.activeReservations.length === 0 ? (
                <p className="p-4 text-xs text-[#6B655E]">No active reservations or commitments for this SKU.</p>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E0D8] text-[#6B655E] font-mono uppercase">
                      <th className="px-3 py-2">Ref</th>
                      <th className="px-3 py-2">WH / Pool</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.activeReservations.map((r) => (
                      <tr key={r.id} className="border-b border-[#E5E0D8]">
                        <td className="px-3 py-2 font-mono">{r.reservationNumber}</td>
                        <td className="px-3 py-2 font-mono">
                          {r.warehouseCode} / {r.pool}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">{r.quantity}</td>
                        <td className="px-3 py-2 font-mono">{r.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="border border-[#E5E0D8] bg-[#FFFFFF]">
              <div className="px-4 py-3 border-b border-[#E5E0D8] bg-[#F5F2ED]">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#141414]">
                  Recent Stock Movements ({detail.recentMovements.length})
                </h2>
              </div>
              {detail.recentMovements.length === 0 ? (
                <p className="p-4 text-xs text-[#6B655E]">No recorded stock movements yet.</p>
              ) : (
                <div className="divide-y divide-[#E5E0D8] max-h-80 overflow-y-auto">
                  {detail.recentMovements.map((m) => (
                    <div key={m.id} className="px-4 py-2.5 text-xs flex items-center justify-between gap-2">
                      <div>
                        <p className="font-mono font-medium text-[#141414]">
                          {m.movementType} · {m.quantity} units
                        </p>
                        <p className="text-[11px] text-[#6B655E]">{m.reason || m.movementNumber}</p>
                      </div>
                      <span className="text-[10px] font-mono text-[#6B655E] shrink-0">
                        {new Date(m.createdAt).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function SkuStockDetailPage() {
  return (
    <WorkerShell>
      <SkuDetailContent />
    </WorkerShell>
  );
}
