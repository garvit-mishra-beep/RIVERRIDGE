'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Plus } from 'lucide-react';
import { WorkerShell } from '../../../components/layout/WorkerShell';
import { useWorker } from '../../../components/layout/WorkerContext';
import { InventorySubNav } from '../../../components/inventory/InventorySubNav';
import { workerInventoryFetch, hasPerm, getStatusBadgeClass } from '../../../lib/inventory-api';
import type { StockCountDTO, StockPositionRowDTO, WarehouseDTO } from '@riverridge/shared-types';

function CountsContent() {
  const { worker, csrfToken } = useWorker();
  const canExecute = hasPerm(worker.permissions, worker.roles, 'INVENTORY_COUNT_EXECUTE');
  const canApprove = hasPerm(worker.permissions, worker.roles, 'INVENTORY_COUNT_APPROVE');

  const [counts, setCounts] = useState<StockCountDTO[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseDTO[]>([]);
  const [stockOptions, setStockOptions] = useState<StockPositionRowDTO[]>([]);
  const [activeCount, setActiveCount] = useState<StockCountDTO | null>(null);
  const [countedMap, setCountedMap] = useState<Record<string, number>>({});
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [warehouseId, setWarehouseId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [countType, setCountType] = useState<'CYCLE' | 'FULL_PHYSICAL' | 'SPOT'>('CYCLE');

  const load = useCallback(async () => {
    try {
      const [cList, whList, stockRes] = await Promise.all([
        workerInventoryFetch<StockCountDTO[]>('/api/v1/worker/inventory/counts'),
        workerInventoryFetch<WarehouseDTO[]>('/api/v1/worker/warehouses'),
        workerInventoryFetch<{ items: StockPositionRowDTO[] }>('/api/v1/worker/inventory/stock?page=1&pageSize=25'),
      ]);
      setCounts(cList);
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    try {
      const created = await workerInventoryFetch<StockCountDTO>('/api/v1/worker/inventory/counts', {
        method: 'POST',
        csrfToken,
        body: JSON.stringify({
          warehouseId,
          countType,
          variantIds: [variantId],
        }),
      });
      setMessage({ type: 'ok', text: `Cycle count ${created.countNumber} created with cutoff snapshot.` });
      openCount(created);
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const openCount = (c: StockCountDTO) => {
    setActiveCount(c);
    const map: Record<string, number> = {};
    for (const i of c.items) {
      map[i.id] = i.countedQty ?? i.expectedQtyAtCutoff;
    }
    setCountedMap(map);
  };

  const handleSaveItems = async () => {
    if (!activeCount) return;
    setMessage(null);
    try {
      const updated = await workerInventoryFetch<StockCountDTO>(`/api/v1/worker/inventory/counts/${activeCount.id}/items`, {
        method: 'POST',
        csrfToken,
        body: JSON.stringify({
          items: activeCount.items.map((i) => ({ countItemId: i.id, countedQty: countedMap[i.id] ?? 0 })),
        }),
      });
      setActiveCount(updated);
      setMessage({ type: 'ok', text: 'Physical counts saved.' });
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const handleSubmit = async (id: string) => {
    setMessage(null);
    try {
      const updated = await workerInventoryFetch<StockCountDTO>(`/api/v1/worker/inventory/counts/${id}/submit`, {
        method: 'POST',
        csrfToken,
      });
      setActiveCount(updated);
      setMessage({ type: 'ok', text: 'Count submitted for supervisor approval.' });
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const handleApprove = async (id: string) => {
    setMessage(null);
    try {
      const updated = await workerInventoryFetch<StockCountDTO>(`/api/v1/worker/inventory/counts/${id}/approve`, {
        method: 'POST',
        csrfToken,
      });
      setActiveCount(updated);
      setMessage({ type: 'ok', text: 'Count approved & movement-aware reconciliation posted to ledger.' });
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="mb-4">
        <p className="text-[11px] font-mono uppercase tracking-widest text-[#6B655E]">
          INVENTORY / PHYSICAL & CYCLE AUDITS
        </p>
        <h1 className="text-2xl font-semibold text-[#141414] tracking-tight">
          Physical & Cycle Stock Counts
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
        <form onSubmit={handleCreate} className="border border-[#E5E0D8] bg-[#FFFFFF] p-5 space-y-3 h-fit">
          <div className="flex items-center gap-2 border-b border-[#E5E0D8] pb-2">
            <Plus className="w-4 h-4" />
            <h2 className="text-sm font-semibold uppercase tracking-wider">Start Count Session</h2>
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
            <label className="block text-xs font-medium mb-1">Count Type</label>
            <select value={countType} onChange={(e) => setCountType(e.target.value as any)} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]">
              <option value="CYCLE">CYCLE</option>
              <option value="SPOT">SPOT</option>
              <option value="FULL_PHYSICAL">FULL_PHYSICAL</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Target SKU</label>
            <select value={variantId} onChange={(e) => setVariantId(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]">
              {Array.from(new Map(stockOptions.map((s) => [s.variantId, s])).values()).map((s) => (
                <option key={s.variantId} value={s.variantId}>{s.sku} — {s.productName}</option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={!canExecute || !variantId}
            className="w-full px-4 py-2.5 bg-[#141414] text-[#F5F2ED] text-xs font-medium uppercase tracking-wider hover:bg-[#7A1C30] disabled:opacity-40"
          >
            Create Count Session
          </button>
        </form>

        <div className="lg:col-span-2 space-y-6">
          <div className="border border-[#E5E0D8] bg-[#FFFFFF] overflow-x-auto">
            <div className="px-4 py-3 border-b border-[#E5E0D8] bg-[#F5F2ED]">
              <h2 className="text-xs font-semibold uppercase tracking-wider">Count Sessions ({counts.length})</h2>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E0D8] text-[#6B655E] font-mono uppercase">
                  <th className="px-3 py-2">Count #</th>
                  <th className="px-3 py-2">WH / Type</th>
                  <th className="px-3 py-2">Cutoff</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {counts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-[#6B655E]">No count sessions yet.</td>
                  </tr>
                ) : (
                  counts.map((c) => (
                    <tr key={c.id} className="border-b border-[#E5E0D8]">
                      <td className="px-3 py-2 font-mono font-medium">{c.countNumber}</td>
                      <td className="px-3 py-2 font-mono">{c.warehouseCode} / {c.countType}</td>
                      <td className="px-3 py-2 font-mono text-[11px]">{new Date(c.cutoffAt).toLocaleString('en-IN')}</td>
                      <td className="px-3 py-2">
                        <span className={`px-2 py-0.5 border text-[10px] font-mono ${getStatusBadgeClass(c.status)}`}>{c.status}</span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button onClick={() => openCount(c)} className="px-2 py-1 border border-[#141414] text-xs">
                          Open
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {activeCount && (
            <div className="border border-[#141414] bg-[#FFFFFF] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D8] pb-3 mb-3">
                <div>
                  <h3 className="text-sm font-semibold font-mono">{activeCount.countNumber} — {activeCount.warehouseCode}</h3>
                  <p className="text-xs text-[#6B655E]">Status: {activeCount.status}</p>
                </div>
                <div className="flex gap-2">
                  {canExecute && ['DRAFT', 'IN_PROGRESS'].includes(activeCount.status) && (
                    <>
                      <button onClick={handleSaveItems} className="px-3 py-1.5 border border-[#141414] text-xs">Save Counts</button>
                      <button onClick={() => handleSubmit(activeCount.id)} className="px-3 py-1.5 bg-[#141414] text-[#F5F2ED] text-xs">Submit for Approval</button>
                    </>
                  )}
                  {canApprove && activeCount.status === 'SUBMITTED' && (
                    <button onClick={() => handleApprove(activeCount.id)} className="px-3 py-1.5 bg-[#1D5E3A] text-[#FFFFFF] text-xs">Approve & Reconcile</button>
                  )}
                </div>
              </div>

              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E0D8] text-[#6B655E] font-mono uppercase">
                    <th className="px-2 py-2">SKU</th>
                    <th className="px-2 py-2">Pool</th>
                    <th className="px-2 py-2 text-right">Expected @ Cutoff</th>
                    <th className="px-2 py-2 text-right">Physical Count</th>
                    <th className="px-2 py-2 text-right">Variance</th>
                  </tr>
                </thead>
                <tbody>
                  {activeCount.items.map((item) => (
                    <tr key={item.id} className="border-b border-[#E5E0D8]">
                      <td className="px-2 py-2 font-mono">{item.sku}</td>
                      <td className="px-2 py-2 font-mono">{item.pool}</td>
                      <td className="px-2 py-2 text-right font-mono">{item.expectedQtyAtCutoff}</td>
                      <td className="px-2 py-2 text-right">
                        {['DRAFT', 'IN_PROGRESS'].includes(activeCount.status) ? (
                          <input
                            type="number"
                            min={0}
                            value={countedMap[item.id] ?? 0}
                            onChange={(e) => setCountedMap({ ...countedMap, [item.id]: Math.max(0, Number(e.target.value)) })}
                            className="w-20 px-2 py-1 text-right font-mono border border-[#141414] bg-[#F5F2ED]"
                          />
                        ) : (
                          <span className="font-mono">{item.countedQty ?? '-'}</span>
                        )}
                      </td>
                      <td className="px-2 py-2 text-right font-mono font-semibold">{item.varianceQty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function InventoryCountsPage() {
  return (
    <WorkerShell>
      <CountsContent />
    </WorkerShell>
  );
}
