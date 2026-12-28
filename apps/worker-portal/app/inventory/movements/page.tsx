'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { WorkerShell } from '../../../components/layout/WorkerShell';
import { InventorySubNav } from '../../../components/inventory/InventorySubNav';
import { workerInventoryFetch } from '../../../lib/inventory-api';
import type { StockMovementDTO } from '@riverridge/shared-types';

function MovementsContent() {
  const [items, setItems] = useState<StockMovementDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [movementType, setMovementType] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: '30' });
      if (search.trim()) qs.set('search', search.trim());
      if (movementType) qs.set('movementType', movementType);
      const res = await workerInventoryFetch<{
        items: StockMovementDTO[];
        total: number;
        totalPages: number;
      }>(`/api/v1/worker/inventory/movements?${qs.toString()}`);
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } finally {
      setLoading(false);
    }
  }, [page, search, movementType]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="mb-4">
        <p className="text-[11px] font-mono uppercase tracking-widest text-[#6B655E]">
          INVENTORY / IMMUTABLE AUDIT LEDGER
        </p>
        <h1 className="text-2xl font-semibold text-[#141414] tracking-tight">
          Stock Movement Ledger ({total.toLocaleString('en-IN')})
        </h1>
      </div>

      <InventorySubNav />

      <div className="border border-[#E5E0D8] bg-[#FFFFFF] p-4 mb-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-[#6B655E] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search movement #, SKU, or reason..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
          />
        </div>
        <select
          value={movementType}
          onChange={(e) => {
            setMovementType(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
        >
          <option value="">All Movement Types</option>
          <option value="OPENING_BALANCE">OPENING_BALANCE</option>
          <option value="RESERVATION">RESERVATION</option>
          <option value="RESERVATION_RELEASE">RESERVATION_RELEASE</option>
          <option value="COMMITMENT">COMMITMENT</option>
          <option value="DISPATCH">DISPATCH</option>
          <option value="INTER_POOL_TRANSFER">INTER_POOL_TRANSFER</option>
          <option value="WAREHOUSE_TRANSFER_DISPATCH">WAREHOUSE_TRANSFER_DISPATCH</option>
          <option value="WAREHOUSE_TRANSFER_RECEIPT">WAREHOUSE_TRANSFER_RECEIPT</option>
          <option value="STOCK_ADJUSTMENT">STOCK_ADJUSTMENT</option>
          <option value="QUARANTINE">QUARANTINE</option>
          <option value="QC_RELEASE">QC_RELEASE</option>
          <option value="DAMAGE">DAMAGE</option>
          <option value="CORRECTION">CORRECTION</option>
          <option value="REVERSAL">REVERSAL</option>
        </select>
      </div>

      <div className="border border-[#E5E0D8] bg-[#FFFFFF] overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#E5E0D8] bg-[#F5F2ED] text-[#6B655E] font-mono uppercase">
              <th className="px-3 py-2">Movement #</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">SKU</th>
              <th className="px-3 py-2">From &rarr; To</th>
              <th className="px-3 py-2 text-right">Qty</th>
              <th className="px-3 py-2">Reason</th>
              <th className="px-3 py-2 text-right">Timestamp (UTC)</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[#6B655E]">Loading ledger...</td>
              </tr>
            ) : (
              items.map((m) => (
                <tr key={m.id} className="border-b border-[#E5E0D8]">
                  <td className="px-3 py-2 font-mono">{m.movementNumber}</td>
                  <td className="px-3 py-2 font-mono text-[10px]">{m.movementType}</td>
                  <td className="px-3 py-2 font-mono font-medium">{m.sku}</td>
                  <td className="px-3 py-2 font-mono text-[11px]">
                    {m.sourceWarehouseCode || 'EXT'}:{m.sourcePool || '-'} &rarr; {m.destWarehouseCode || 'EXT'}:{m.destPool || '-'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-semibold">{m.quantity}</td>
                  <td className="px-3 py-2 text-[#6B655E] max-w-xs truncate">{m.reason || '-'}</td>
                  <td className="px-3 py-2 text-right font-mono text-[11px]">{m.createdAt.slice(0, 19).replace('T', ' ')}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between mt-4 text-xs text-[#6B655E]">
        <span>Page {page} of {totalPages}</span>
        <div className="flex gap-2">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 border border-[#E5E0D8] bg-[#FFFFFF] disabled:opacity-40">
            <ChevronLeft className="w-3.5 h-3.5 inline" /> Prev
          </button>
          <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 border border-[#E5E0D8] bg-[#FFFFFF] disabled:opacity-40">
            Next <ChevronRight className="w-3.5 h-3.5 inline" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function InventoryMovementsPage() {
  return (
    <WorkerShell>
      <MovementsContent />
    </WorkerShell>
  );
}
