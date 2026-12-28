'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Check, X, Package, ShieldCheck, Banknote } from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { useWorker } from '../../components/layout/WorkerContext';
import { workerInventoryFetch, hasPerm, getStatusBadgeClass } from '../../lib/inventory-api';
import type { WarehouseDTO, WorkerReturnRequestDTO } from '@riverridge/shared-types';

function LogisticsAndReturnsContent() {
  const { worker, csrfToken } = useWorker();
  const canManageReturns = hasPerm(worker.permissions, worker.roles, 'RETURNS_MANAGE');
  const canRefund = hasPerm(worker.permissions, worker.roles, 'REFUNDS_EXECUTE');

  const [returns, setReturns] = useState<WorkerReturnRequestDTO[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseDTO[]>([]);
  const [selectedReturn, setSelectedReturn] = useState<WorkerReturnRequestDTO | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [warehouseId, setWarehouseId] = useState('');
  const [restockQty, setRestockQty] = useState(1);
  const [damagedQty, setDamagedQty] = useState(0);
  const [disposition, setDisposition] = useState<'RESTOCK_SHARED' | 'RESTOCK_ONLINE' | 'SCRAP'>('RESTOCK_SHARED');

  const load = useCallback(async () => {
    try {
      const [retList, whList] = await Promise.all([
        workerInventoryFetch<WorkerReturnRequestDTO[]>('/api/v1/worker/returns'),
        workerInventoryFetch<WarehouseDTO[]>('/api/v1/worker/warehouses'),
      ]);
      setReturns(retList);
      setWarehouses(whList);
      if (!warehouseId && whList.length > 0) setWarehouseId(whList[0].id);
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  }, [warehouseId]);

  useEffect(() => {
    load();
  }, [load]);

  const runAction = async (id: string, action: 'approve' | 'reject' | 'refund') => {
    setMessage(null);
    try {
      const updated = await workerInventoryFetch<WorkerReturnRequestDTO>(`/api/v1/worker/returns/${id}/${action}`, {
        method: 'POST',
        csrfToken,
        body: action === 'reject'
          ? JSON.stringify({ rejectionReason: 'Outside return policy window' })
          : undefined,
      });
      setSelectedReturn(updated);
      setMessage({ type: 'ok', text: `Return ${updated.returnNumber} ${action} completed.` });
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const handleReceive = async (ret: WorkerReturnRequestDTO) => {
    setMessage(null);
    try {
      const totalQty = ret.items.reduce((s, i) => s + i.quantity, 0);
      const updated = await workerInventoryFetch<WorkerReturnRequestDTO>(
        `/api/v1/worker/returns/${ret.id}/receive`,
        {
          method: 'POST',
          csrfToken,
          body: JSON.stringify({ warehouseId, receivedQuantity: totalQty }),
        }
      );
      setSelectedReturn(updated);
      setMessage({ type: 'ok', text: `Return ${ret.returnNumber} received into Quarantine.` });
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const handleInspect = async (ret: WorkerReturnRequestDTO) => {
    if (ret.items.length === 0) return;
    setMessage(null);
    try {
      const updated = await workerInventoryFetch<WorkerReturnRequestDTO>(
        `/api/v1/worker/returns/${ret.id}/inspect`,
        {
          method: 'POST',
          csrfToken,
          body: JSON.stringify({
            returnItemId: ret.items[0].id,
            restockApprovedQuantity: Number(restockQty),
            damagedQuantity: Number(damagedQty),
            scrapQuantity: 0,
            disposition,
          }),
        }
      );
      setSelectedReturn(updated);
      setMessage({ type: 'ok', text: `Return ${ret.returnNumber} inspected & dispositioned.` });
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="mb-4">
        <p className="text-[11px] font-mono uppercase tracking-widest text-[#6B655E]">
          SUPPLY CHAIN / LOGISTICS, RETURNS & REFUNDS
        </p>
        <h1 className="text-2xl font-semibold text-[#141414] tracking-tight">
          Logistics, Return Receiving & Refund Queue ({returns.length})
        </h1>
      </div>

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
        <div className="lg:col-span-2 border border-[#E5E0D8] bg-[#FFFFFF] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E0D8] bg-[#F5F2ED] text-[#6B655E] font-mono uppercase">
                <th className="px-3 py-2">Return #</th>
                <th className="px-3 py-2">Order / Customer</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {returns.map((r) => (
                <tr key={r.id} className="border-b border-[#E5E0D8] hover:bg-[#F5F2ED]/50">
                  <td className="px-3 py-2 font-mono font-medium">
                    <button onClick={() => setSelectedReturn(r)} className="text-[#7A1C30] hover:underline">
                      {r.returnNumber}
                    </button>
                  </td>
                  <td className="px-3 py-2">
                    <span className="font-mono">{r.orderNumber}</span>
                    <span className="block text-[11px] text-[#6B655E]">{r.customerName}</span>
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px]">{r.returnType}</td>
                  <td className="px-3 py-2">
                    <span className={`px-2 py-0.5 border text-[10px] font-mono ${getStatusBadgeClass(r.status)}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button onClick={() => setSelectedReturn(r)} className="px-2 py-1 border border-[#141414]">
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="border border-[#E5E0D8] bg-[#FFFFFF] p-4 h-fit">
          {!selectedReturn ? (
            <p className="text-xs text-[#6B655E]">Select a return request to approve, receive into quarantine, inspect, or refund.</p>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="border-b border-[#E5E0D8] pb-3">
                <h2 className="text-sm font-semibold font-mono">{selectedReturn.returnNumber}</h2>
                <p className="text-[#6B655E]">
                  Order {selectedReturn.orderNumber} · {selectedReturn.customerName}
                </p>
                <p className="mt-1 font-mono">Status: {selectedReturn.status}</p>
              </div>

              <div className="space-y-1">
                {selectedReturn.items.map((i) => (
                  <div key={i.id} className="border border-[#E5E0D8] p-2 font-mono">
                    {i.sku} × {i.quantity} — {i.reason}
                  </div>
                ))}
              </div>

              {canManageReturns && selectedReturn.status === 'REQUESTED' && (
                <div className="flex gap-2">
                  <button onClick={() => runAction(selectedReturn.id, 'approve')} className="px-3 py-1.5 bg-[#1D5E3A] text-[#FFFFFF]">
                    <Check className="w-3.5 h-3.5 inline mr-1" /> Approve Return
                  </button>
                  <button onClick={() => runAction(selectedReturn.id, 'reject')} className="px-3 py-1.5 border border-[#7A1C30] text-[#7A1C30]">
                    <X className="w-3.5 h-3.5 inline mr-1" /> Reject
                  </button>
                </div>
              )}

              {canManageReturns && selectedReturn.status === 'APPROVED' && (
                <div className="space-y-2 border-t border-[#E5E0D8] pt-3">
                  <label className="block font-medium">Receive into Quarantine Warehouse</label>
                  <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="w-full px-2 py-1.5 border border-[#E5E0D8] bg-[#F5F2ED]">
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>{w.code} — {w.name}</option>
                    ))}
                  </select>
                  <button onClick={() => handleReceive(selectedReturn)} className="w-full px-3 py-2 bg-[#141414] text-[#F5F2ED]">
                    <Package className="w-3.5 h-3.5 inline mr-1" /> Receive Package (Quarantine)
                  </button>
                </div>
              )}

              {canManageReturns && selectedReturn.status === 'RECEIVED' && (
                <div className="space-y-2 border-t border-[#E5E0D8] pt-3">
                  <label className="block font-medium">Return Quality Inspection</label>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[11px] text-[#6B655E]">Restock Qty</span>
                      <input type="number" min={0} value={restockQty} onChange={(e) => setRestockQty(Number(e.target.value))} className="w-full px-2 py-1 border border-[#E5E0D8] bg-[#F5F2ED]" />
                    </div>
                    <div>
                      <span className="text-[11px] text-[#6B655E]">Damaged Qty</span>
                      <input type="number" min={0} value={damagedQty} onChange={(e) => setDamagedQty(Number(e.target.value))} className="w-full px-2 py-1 border border-[#E5E0D8] bg-[#F5F2ED]" />
                    </div>
                  </div>
                  <select value={disposition} onChange={(e) => setDisposition(e.target.value as any)} className="w-full px-2 py-1.5 border border-[#E5E0D8] bg-[#F5F2ED]">
                    <option value="RESTOCK_SHARED">RESTOCK_SHARED</option>
                    <option value="RESTOCK_ONLINE">RESTOCK_ONLINE</option>
                    <option value="SCRAP">SCRAP</option>
                  </select>
                  <button onClick={() => handleInspect(selectedReturn)} className="w-full px-3 py-2 bg-[#141414] text-[#F5F2ED]">
                    <ShieldCheck className="w-3.5 h-3.5 inline mr-1" /> Complete Inspection
                  </button>
                </div>
              )}

              {canRefund && ['INSPECTED', 'RECEIVED', 'APPROVED'].includes(selectedReturn.status) && selectedReturn.refunds.length === 0 && (
                <button
                  onClick={() => runAction(selectedReturn.id, 'refund')}
                  className="w-full px-3 py-2 bg-[#1D5E3A] text-[#FFFFFF]"
                >
                  <Banknote className="w-3.5 h-3.5 inline mr-1" /> Authorize & Execute Refund
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LogisticsPage() {
  return (
    <WorkerShell>
      <LogisticsAndReturnsContent />
    </WorkerShell>
  );
}
