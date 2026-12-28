'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Check, X, RotateCcw, Plus } from 'lucide-react';
import { WorkerShell } from '../../../components/layout/WorkerShell';
import { useWorker } from '../../../components/layout/WorkerContext';
import { InventorySubNav } from '../../../components/inventory/InventorySubNav';
import { workerInventoryFetch, hasPerm, getStatusBadgeClass } from '../../../lib/inventory-api';
import type { InventoryPoolType, StockAdjustmentDTO, StockPositionRowDTO, WarehouseDTO } from '@riverridge/shared-types';

function AdjustmentsContent() {
  const { worker, csrfToken } = useWorker();
  const canRequest =
    hasPerm(worker.permissions, worker.roles, 'INVENTORY_ADJUST_REQUEST') ||
    hasPerm(worker.permissions, worker.roles, 'INVENTORY_QUARANTINE_MANAGE');
  const canApprove = hasPerm(worker.permissions, worker.roles, 'INVENTORY_ADJUST_APPROVE');

  const [adjustments, setAdjustments] = useState<StockAdjustmentDTO[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseDTO[]>([]);
  const [stockOptions, setStockOptions] = useState<StockPositionRowDTO[]>([]);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [warehouseId, setWarehouseId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [pool, setPool] = useState<InventoryPoolType>('ONLINE');
  const [adjustmentType, setAdjustmentType] = useState('QUARANTINE_MOVE');
  const [quantityDelta, setQuantityDelta] = useState(1);
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    try {
      const [adjList, whList, stockRes] = await Promise.all([
        workerInventoryFetch<StockAdjustmentDTO[]>('/api/v1/worker/inventory/adjustments'),
        workerInventoryFetch<WarehouseDTO[]>('/api/v1/worker/warehouses'),
        workerInventoryFetch<{ items: StockPositionRowDTO[] }>('/api/v1/worker/inventory/stock?page=1&pageSize=25'),
      ]);
      setAdjustments(adjList);
      setWarehouses(whList);
      setStockOptions(stockRes.items);
      if (!warehouseId && whList.length > 0) setWarehouseId(whList[0].id);
      if (!variantId && stockRes.items.length > 0) setVariantId(stockRes.items[0].variantId);
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  }, [warehouseId, variantId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    try {
      await workerInventoryFetch('/api/v1/worker/inventory/adjustments', {
        method: 'POST',
        csrfToken,
        body: JSON.stringify({
          warehouseId,
          variantId,
          pool,
          adjustmentType,
          quantityDelta: adjustmentType === 'DECREASE' ? -Math.abs(quantityDelta) : Math.abs(quantityDelta),
          reason,
        }),
      });
      setReason('');
      setMessage({ type: 'ok', text: 'Adjustment / disposition request created (pending approval).' });
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const handleAction = async (id: string, action: 'approve' | 'reject' | 'reverse') => {
    setMessage(null);
    try {
      await workerInventoryFetch(`/api/v1/worker/inventory/adjustments/${id}/${action}`, {
        method: 'POST',
        csrfToken,
        body: action === 'reject'
          ? JSON.stringify({ rejectionReason: 'Rejected by supervisor' })
          : action === 'reverse'
          ? JSON.stringify({ reason: 'Compensating reversal requested' })
          : undefined,
      });
      setMessage({ type: 'ok', text: `Adjustment ${action} completed.` });
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="mb-4">
        <p className="text-[11px] font-mono uppercase tracking-widest text-[#6B655E]">
          INVENTORY / ADJUSTMENTS & NON-SALEABLE SEGREGATION
        </p>
        <h1 className="text-2xl font-semibold text-[#141414] tracking-tight">
          Stock Adjustments, Quarantine & QC Disposition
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
        <form onSubmit={handleRequest} className="border border-[#E5E0D8] bg-[#FFFFFF] p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-[#E5E0D8] pb-2">
            <Plus className="w-4 h-4 text-[#141414]" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#141414]">
              New Adjustment / Disposition
            </h2>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Warehouse</label>
            <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]">
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.code} — {w.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">SKU Variant</label>
            <select value={variantId} onChange={(e) => setVariantId(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]">
              {Array.from(new Map(stockOptions.map((s) => [s.variantId, s])).values()).map((s) => (
                <option key={s.variantId} value={s.variantId}>{s.sku} — {s.productName}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Pool</label>
              <select value={pool} onChange={(e) => setPool(e.target.value as InventoryPoolType)} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]">
                <option value="ONLINE">ONLINE</option>
                <option value="WHOLESALE">WHOLESALE</option>
                <option value="SHARED">SHARED</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Quantity</label>
              <input type="number" min={1} value={quantityDelta} onChange={(e) => setQuantityDelta(Math.max(1, Number(e.target.value)))} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Operation Type</label>
            <select value={adjustmentType} onChange={(e) => setAdjustmentType(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]">
              <option value="QUARANTINE_MOVE">Move Saleable &rarr; Quarantine</option>
              <option value="QC_RELEASE">QC Release (Quarantine &rarr; Saleable)</option>
              <option value="DAMAGE_WRITE_OFF">Mark Damaged (Non-Saleable)</option>
              <option value="REJECT_WRITE_OFF">Mark Rejected (Non-Saleable)</option>
              <option value="SCRAP">Scrap Non-Saleable Units</option>
              <option value="INCREASE">Stock Increase (+)</option>
              <option value="DECREASE">Stock Decrease (-)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Reason / Audit Reference</label>
            <input required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Water stain inspection hold" className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]" />
          </div>

          <button
            type="submit"
            disabled={!canRequest || !variantId}
            className="w-full px-4 py-2.5 bg-[#141414] text-[#F5F2ED] text-xs font-medium uppercase tracking-wider hover:bg-[#7A1C30] disabled:opacity-40"
          >
            Submit Adjustment Request
          </button>
        </form>

        <div className="lg:col-span-2 border border-[#E5E0D8] bg-[#FFFFFF] overflow-x-auto">
          <div className="px-4 py-3 border-b border-[#E5E0D8] bg-[#F5F2ED]">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#141414]">
              Adjustment & Disposition Queue ({adjustments.length})
            </h2>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E0D8] text-[#6B655E] font-mono uppercase">
                <th className="px-3 py-2">Adj #</th>
                <th className="px-3 py-2">SKU / WH</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2 text-right">Qty</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {adjustments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#6B655E]">
                    No adjustment requests recorded yet.
                  </td>
                </tr>
              ) : (
                adjustments.map((a) => (
                  <tr key={a.id} className="border-b border-[#E5E0D8]">
                    <td className="px-3 py-2 font-mono">
                      {a.adjustmentNumber}
                      <span className="block text-[11px] font-sans text-[#6B655E]">{a.reason}</span>
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {a.sku}
                      <span className="block text-[11px] text-[#6B655E]">{a.warehouseCode} / {a.pool}</span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px]">{a.adjustmentType}</td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">{a.quantityDelta}</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 border text-[10px] font-mono ${getStatusBadgeClass(a.status)}`}>
                        {a.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      {a.status === 'PENDING_APPROVAL' && canApprove && (
                        <div className="inline-flex gap-1">
                          <button onClick={() => handleAction(a.id, 'approve')} className="p-1 border border-[#1D5E3A] text-[#1D5E3A]" title="Approve">
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleAction(a.id, 'reject')} className="p-1 border border-[#7A1C30] text-[#7A1C30]" title="Reject">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                      {a.status === 'APPLIED' && canApprove && ['INCREASE', 'DECREASE'].includes(a.adjustmentType) && (
                        <button onClick={() => handleAction(a.id, 'reverse')} className="inline-flex items-center gap-1 px-2 py-1 border border-[#141414] text-[10px]" title="Compensating Reversal">
                          <RotateCcw className="w-3 h-3" /> Reverse
                        </button>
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

export default function InventoryAdjustmentsPage() {
  return (
    <WorkerShell>
      <AdjustmentsContent />
    </WorkerShell>
  );
}
