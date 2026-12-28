'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { WorkerShell } from '../../../components/layout/WorkerShell';
import { InventorySubNav } from '../../../components/inventory/InventorySubNav';
import { workerInventoryFetch, getStatusBadgeClass } from '../../../lib/inventory-api';

interface AlertsPayload {
  lowStock: Array<{
    stock_id: string;
    warehouse_code: string;
    sku: string;
    product_name: string;
    pool: string;
    available: number;
    low_stock_threshold: number;
  }>;
  outOfStock: Array<{
    stock_id: string;
    warehouse_code: string;
    sku: string;
    product_name: string;
    pool: string;
  }>;
  nonSaleable: Array<{
    stock_id: string;
    warehouse_code: string;
    sku: string;
    product_name: string;
    pool: string;
    quarantined: number;
    damaged: number;
    rejected: number;
  }>;
}

interface ReservationRow {
  id: string;
  reservationNumber: string;
  warehouseCode: string;
  sku: string;
  productName: string;
  pool: string;
  quantity: number;
  status: string;
  expiresAt: string;
  orderNumber: string | null;
}

function AlertsContent() {
  const [alerts, setAlerts] = useState<AlertsPayload | null>(null);
  const [reservations, setReservations] = useState<ReservationRow[]>([]);
  const [tab, setTab] = useState<'LOW' | 'OOS' | 'NON_SALEABLE' | 'RESERVATIONS'>('LOW');

  useEffect(() => {
    Promise.all([
      workerInventoryFetch<AlertsPayload>('/api/v1/worker/inventory/alerts'),
      workerInventoryFetch<ReservationRow[]>('/api/v1/worker/inventory/reservations'),
    ]).then(([a, r]) => {
      setAlerts(a);
      setReservations(r);
    });
  }, []);

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="mb-4">
        <p className="text-[11px] font-mono uppercase tracking-widest text-[#6B655E]">
          INVENTORY / EXCEPTIONS & ACTIVE HOLDS
        </p>
        <h1 className="text-2xl font-semibold text-[#141414] tracking-tight">
          Operational Alerts & Active Reservations
        </h1>
      </div>

      <InventorySubNav />

      <div className="flex flex-wrap gap-2 mb-4">
        {[
          ['LOW', `Low Stock (${alerts?.lowStock.length ?? 0})`],
          ['OOS', `Out of Stock (${alerts?.outOfStock.length ?? 0})`],
          ['NON_SALEABLE', `Non-Saleable Holds (${alerts?.nonSaleable.length ?? 0})`],
          ['RESERVATIONS', `Active Reservations & Commitments (${reservations.length})`],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k as any)}
            className={`px-3 py-2 text-xs font-mono uppercase border ${
              tab === k ? 'bg-[#141414] text-[#F5F2ED] border-[#141414]' : 'bg-[#FFFFFF] text-[#141414] border-[#E5E0D8]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="border border-[#E5E0D8] bg-[#FFFFFF] overflow-x-auto">
        {tab === 'LOW' && (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E0D8] bg-[#F5F2ED] text-[#6B655E] font-mono uppercase">
                <th className="px-3 py-2">SKU</th>
                <th className="px-3 py-2">Product</th>
                <th className="px-3 py-2">WH / Pool</th>
                <th className="px-3 py-2 text-right">Available</th>
                <th className="px-3 py-2 text-right">Threshold</th>
              </tr>
            </thead>
            <tbody>
              {(alerts?.lowStock ?? []).map((r) => (
                <tr key={r.stock_id} className="border-b border-[#E5E0D8]">
                  <td className="px-3 py-2 font-mono">
                    <Link href={`/inventory/stock/${r.stock_id}`} className="text-[#7A1C30] hover:underline">{r.sku}</Link>
                  </td>
                  <td className="px-3 py-2">{r.product_name}</td>
                  <td className="px-3 py-2 font-mono">{r.warehouse_code} / {r.pool}</td>
                  <td className="px-3 py-2 text-right font-mono font-semibold text-[#B45309]">{r.available}</td>
                  <td className="px-3 py-2 text-right font-mono">{r.low_stock_threshold}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'OOS' && (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E0D8] bg-[#F5F2ED] text-[#6B655E] font-mono uppercase">
                <th className="px-3 py-2">SKU</th>
                <th className="px-3 py-2">Product</th>
                <th className="px-3 py-2">WH / Pool</th>
                <th className="px-3 py-2 text-right">Available</th>
              </tr>
            </thead>
            <tbody>
              {(alerts?.outOfStock ?? []).map((r) => (
                <tr key={r.stock_id} className="border-b border-[#E5E0D8]">
                  <td className="px-3 py-2 font-mono">
                    <Link href={`/inventory/stock/${r.stock_id}`} className="text-[#7A1C30] hover:underline">{r.sku}</Link>
                  </td>
                  <td className="px-3 py-2">{r.product_name}</td>
                  <td className="px-3 py-2 font-mono">{r.warehouse_code} / {r.pool}</td>
                  <td className="px-3 py-2 text-right font-mono font-semibold text-[#7A1C30]">0</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'NON_SALEABLE' && (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E0D8] bg-[#F5F2ED] text-[#6B655E] font-mono uppercase">
                <th className="px-3 py-2">SKU</th>
                <th className="px-3 py-2">WH / Pool</th>
                <th className="px-3 py-2 text-right">Quarantined</th>
                <th className="px-3 py-2 text-right">Damaged</th>
                <th className="px-3 py-2 text-right">Rejected</th>
              </tr>
            </thead>
            <tbody>
              {(alerts?.nonSaleable ?? []).map((r) => (
                <tr key={r.stock_id} className="border-b border-[#E5E0D8]">
                  <td className="px-3 py-2 font-mono">
                    <Link href={`/inventory/stock/${r.stock_id}`} className="text-[#7A1C30] hover:underline">{r.sku}</Link>
                  </td>
                  <td className="px-3 py-2 font-mono">{r.warehouse_code} / {r.pool}</td>
                  <td className="px-3 py-2 text-right font-mono">{r.quarantined}</td>
                  <td className="px-3 py-2 text-right font-mono text-[#7A1C30]">{r.damaged}</td>
                  <td className="px-3 py-2 text-right font-mono">{r.rejected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'RESERVATIONS' && (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E0D8] bg-[#F5F2ED] text-[#6B655E] font-mono uppercase">
                <th className="px-3 py-2">Reservation #</th>
                <th className="px-3 py-2">SKU</th>
                <th className="px-3 py-2">WH / Pool</th>
                <th className="px-3 py-2 text-right">Qty</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Order Ref</th>
              </tr>
            </thead>
            <tbody>
              {reservations.map((r) => (
                <tr key={r.id} className="border-b border-[#E5E0D8]">
                  <td className="px-3 py-2 font-mono">{r.reservationNumber}</td>
                  <td className="px-3 py-2 font-mono">{r.sku}</td>
                  <td className="px-3 py-2 font-mono">{r.warehouseCode} / {r.pool}</td>
                  <td className="px-3 py-2 text-right font-mono font-semibold">{r.quantity}</td>
                  <td className="px-3 py-2">
                    <span className={`px-2 py-0.5 border text-[10px] font-mono ${getStatusBadgeClass(r.status)}`}>{r.status}</span>
                  </td>
                  <td className="px-3 py-2 font-mono">{r.orderNumber || 'CHECKOUT_HOLD'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default function InventoryAlertsPage() {
  return (
    <WorkerShell>
      <AlertsContent />
    </WorkerShell>
  );
}
