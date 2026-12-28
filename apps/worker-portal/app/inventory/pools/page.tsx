'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { ArrowRightLeft, Check, X } from 'lucide-react';
import { WorkerShell } from '../../../components/layout/WorkerShell';
import { useWorker } from '../../../components/layout/WorkerContext';
import { InventorySubNav } from '../../../components/inventory/InventorySubNav';
import { workerInventoryFetch, hasPerm, getStatusBadgeClass } from '../../../lib/inventory-api';
import type {
  InventoryPoolType,
  PoolReallocationRequestDTO,
  StockPositionRowDTO,
  WarehouseDTO,
} from '@riverridge/shared-types';

function PoolAllocationContent() {
  const { worker, csrfToken } = useWorker();
  const canTransfer = hasPerm(worker.permissions, worker.roles, 'INVENTORY_TRANSFER');
  const canApprove = hasPerm(worker.permissions, worker.roles, 'INVENTORY_ADJUST_APPROVE');

  const [warehouses, setWarehouses] = useState<WarehouseDTO[]>([]);
  const [reallocations, setReallocations] = useState<PoolReallocationRequestDTO[]>([]);
  const [skuSearch, setSkuSearch] = useState('');
  const [stockOptions, setStockOptions] = useState<StockPositionRowDTO[]>([]);

  const [warehouseId, setWarehouseId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [sourcePool, setSourcePool] = useState<InventoryPoolType>('SHARED');
  const [destPool, setDestPool] = useState<InventoryPoolType>('ONLINE');
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState('');
  const [requireApproval, setRequireApproval] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [whs, reqs] = await Promise.all([
        workerInventoryFetch<WarehouseDTO[]>('/api/v1/worker/warehouses'),
        workerInventoryFetch<PoolReallocationRequestDTO[]>('/api/v1/worker/inventory/reallocations'),
      ]);
      setWarehouses(whs);
      if (!warehouseId && whs.length > 0) setWarehouseId(whs[0].id);
      setReallocations(reqs);
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  }, [warehouseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const qs = new URLSearchParams({ page: '1', pageSize: '15' });
    if (skuSearch.trim()) qs.set('search', skuSearch.trim());
    if (warehouseId) qs.set('warehouseId', warehouseId);
    workerInventoryFetch<{ items: StockPositionRowDTO[] }>(`/api/v1/worker/inventory/stock?${qs.toString()}`)
      .then((res) => {
        setStockOptions(res.items);
        if (!variantId && res.items.length > 0) {
          setVariantId(res.items[0].variantId);
        }
      })
      .catch(() => {});
  }, [skuSearch, warehouseId, variantId]);

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      const res = await workerInventoryFetch<{ mode: string }>('/api/v1/worker/inventory/pools/transfer', {
        method: 'POST',
        csrfToken,
        body: JSON.stringify({
          warehouseId,
          variantId,
          sourcePool,
          destPool,
          quantity: Number(quantity),
          reason,
          requireApproval,
        }),
      });
      setMessage({
        type: 'ok',
        text:
          res.mode === 'APPROVAL_REQUEST'
            ? 'Pool reallocation request submitted for approval.'
            : 'Inter-pool transfer executed atomically and recorded in stock ledger.',
      });
      setReason('');
      await loadData();
    } catch (err: unknown) {
      setMessage({ type: 'err', text: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await workerInventoryFetch(`/api/v1/worker/inventory/reallocations/${id}/approve`, {
        method: 'POST',
        csrfToken,
      });
      setMessage({ type: 'ok', text: 'Reallocation request approved and applied.' });
      await loadData();
    } catch (err: unknown) {
      setMessage({ type: 'err', text: (err as Error).message });
    }
  };

  const handleReject = async (id: string) => {
    try {
      await workerInventoryFetch(`/api/v1/worker/inventory/reallocations/${id}/reject`, {
        method: 'POST',
        csrfToken,
        body: JSON.stringify({ rejectionReason: 'Rejected by inventory supervisor' }),
      });
      setMessage({ type: 'ok', text: 'Reallocation request rejected.' });
      await loadData();
    } catch (err: unknown) {
      setMessage({ type: 'err', text: (err as Error).message });
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="mb-4">
        <p className="text-[11px] font-mono uppercase tracking-widest text-[#6B655E]">
          INVENTORY / HYBRID 3-POOL ALLOCATION
        </p>
        <h1 className="text-2xl font-semibold text-[#141414] tracking-tight">
          3-Pool Allocation & Reallocation
        </h1>
      </div>

      <InventorySubNav />

      {message && (
        <div
          className={`border px-4 py-3 text-xs mb-4 ${
            message.type === 'ok'
              ? 'border-[#1D5E3A] bg-[#1D5E3A]/10 text-[#1D5E3A]'
              : 'border-[#7A1C30] bg-[#7A1C30]/10 text-[#7A1C30]'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Transfer Form */}
        <form onSubmit={handleTransfer} className="border border-[#E5E0D8] bg-[#FFFFFF] p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E5E0D8] pb-2">
            <ArrowRightLeft className="w-4 h-4 text-[#141414]" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#141414]">
              Inter-Pool Stock Transfer
            </h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#141414] mb-1">Warehouse</label>
            <select
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.code} — {w.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#141414] mb-1">Filter SKU</label>
            <input
              type="text"
              value={skuSearch}
              onChange={(e) => setSkuSearch(e.target.value)}
              placeholder="Search SKU code (e.g. RR-SHIRT-01)..."
              className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED] mb-2"
            />
            <select
              value={variantId}
              onChange={(e) => setVariantId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
            >
              {Array.from(new Map(stockOptions.map((s) => [s.variantId, s])).values()).map((s) => (
                <option key={s.variantId} value={s.variantId}>
                  {s.sku} — {s.productName} (Avail: {s.available} in {s.pool})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#141414] mb-1">Source Pool</label>
              <select
                value={sourcePool}
                onChange={(e) => setSourcePool(e.target.value as InventoryPoolType)}
                className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
              >
                <option value="SHARED">SHARED</option>
                <option value="ONLINE">ONLINE</option>
                <option value="WHOLESALE">WHOLESALE</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#141414] mb-1">Destination Pool</label>
              <select
                value={destPool}
                onChange={(e) => setDestPool(e.target.value as InventoryPoolType)}
                className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
              >
                <option value="ONLINE">ONLINE</option>
                <option value="WHOLESALE">WHOLESALE</option>
                <option value="SHARED">SHARED</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#141414] mb-1">Quantity (Available Units Only)</label>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
              className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#141414] mb-1">Operational Reason</label>
            <input
              type="text"
              required
              minLength={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Storefront campaign replenishment"
              className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[#141414]">
            <input
              type="checkbox"
              checked={requireApproval}
              onChange={(e) => setRequireApproval(e.target.checked)}
            />
            Submit as Approval Request (instead of immediate execution)
          </label>

          <button
            type="submit"
            disabled={!canTransfer || submitting || !variantId}
            className="w-full px-4 py-2.5 bg-[#141414] text-[#F5F2ED] text-xs font-medium uppercase tracking-wider hover:bg-[#7A1C30] disabled:opacity-40"
          >
            {submitting ? 'Processing...' : requireApproval ? 'Submit Reallocation Request' : 'Execute Pool Transfer'}
          </button>
        </form>

        {/* Reallocation Requests Table */}
        <div className="lg:col-span-2 border border-[#E5E0D8] bg-[#FFFFFF] overflow-x-auto">
          <div className="px-4 py-3 border-b border-[#E5E0D8] bg-[#F5F2ED]">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#141414]">
              Pool Reallocation Requests ({reallocations.length})
            </h2>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E0D8] text-[#6B655E] font-mono uppercase">
                <th className="px-3 py-2">Req #</th>
                <th className="px-3 py-2">SKU / WH</th>
                <th className="px-3 py-2">Move</th>
                <th className="px-3 py-2 text-right">Qty</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {reallocations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#6B655E]">
                    No pool reallocation approval requests found.
                  </td>
                </tr>
              ) : (
                reallocations.map((r) => (
                  <tr key={r.id} className="border-b border-[#E5E0D8]">
                    <td className="px-3 py-2 font-mono">{r.requestNumber}</td>
                    <td className="px-3 py-2">
                      <span className="font-mono font-medium block">{r.sku}</span>
                      <span className="text-[11px] text-[#6B655E]">{r.warehouseCode}</span>
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {r.sourcePool} &rarr; {r.destPool}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">{r.quantity}</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 border text-[10px] font-mono ${getStatusBadgeClass(r.status)}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      {r.status === 'PENDING_APPROVAL' && canApprove ? (
                        <div className="inline-flex gap-1">
                          <button
                            onClick={() => handleApprove(r.id)}
                            className="p-1 border border-[#1D5E3A] text-[#1D5E3A] hover:bg-[#1D5E3A] hover:text-white"
                            title="Approve"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleReject(r.id)}
                            className="p-1 border border-[#7A1C30] text-[#7A1C30] hover:bg-[#7A1C30] hover:text-white"
                            title="Reject"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[#6B655E]">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function InventoryPoolsPage() {
  return (
    <WorkerShell>
      <PoolAllocationContent />
    </WorkerShell>
  );
}
