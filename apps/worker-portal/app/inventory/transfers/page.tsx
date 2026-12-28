'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Plus } from 'lucide-react';
import { WorkerShell } from '../../../components/layout/WorkerShell';
import { useWorker } from '../../../components/layout/WorkerContext';
import { InventorySubNav } from '../../../components/inventory/InventorySubNav';
import { workerInventoryFetch, hasPerm, getStatusBadgeClass } from '../../../lib/inventory-api';
import type { InventoryPoolType, StockPositionRowDTO, StockTransferDTO, WarehouseDTO } from '@riverridge/shared-types';

function TransfersContent() {
  const { worker, csrfToken } = useWorker();
  const canTransfer = hasPerm(worker.permissions, worker.roles, 'INVENTORY_TRANSFER');

  const [transfers, setTransfers] = useState<StockTransferDTO[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseDTO[]>([]);
  const [stockOptions, setStockOptions] = useState<StockPositionRowDTO[]>([]);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [sourceWh, setSourceWh] = useState('');
  const [destWh, setDestWh] = useState('');
  const [variantId, setVariantId] = useState('');
  const [sourcePool, setSourcePool] = useState<InventoryPoolType>('SHARED');
  const [destPool, setDestPool] = useState<InventoryPoolType>('SHARED');
  const [qty, setQty] = useState(5);
  const [reason, setReason] = useState('');

  const [receivingTransfer, setReceivingTransfer] = useState<StockTransferDTO | null>(null);
  const [receiveInputs, setReceiveInputs] = useState<Record<string, { receivedQty: number; damagedQty: number }>>({});

  const load = useCallback(async () => {
    try {
      const [trfList, whList, stockRes] = await Promise.all([
        workerInventoryFetch<StockTransferDTO[]>('/api/v1/worker/inventory/transfers'),
        workerInventoryFetch<WarehouseDTO[]>('/api/v1/worker/warehouses'),
        workerInventoryFetch<{ items: StockPositionRowDTO[] }>('/api/v1/worker/inventory/stock?page=1&pageSize=25'),
      ]);
      setTransfers(trfList);
      setWarehouses(whList);
      setStockOptions(stockRes.items);
      if (!sourceWh && whList.length >= 2) {
        setSourceWh(whList[0].id);
        setDestWh(whList[1].id);
      }
      if (!variantId && stockRes.items.length > 0) {
        setVariantId(stockRes.items[0].variantId);
      }
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  }, [sourceWh, variantId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    try {
      await workerInventoryFetch('/api/v1/worker/inventory/transfers', {
        method: 'POST',
        csrfToken,
        body: JSON.stringify({
          sourceWarehouseId: sourceWh,
          destWarehouseId: destWh,
          reason,
          submitImmediately: true,
          items: [{ variantId, sourcePool, destPool, requestedQty: Number(qty) }],
        }),
      });
      setShowCreate(false);
      setReason('');
      setMessage({ type: 'ok', text: 'Inter-warehouse transfer created and requested.' });
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const runAction = async (id: string, action: 'submit' | 'approve' | 'dispatch' | 'cancel') => {
    setMessage(null);
    try {
      await workerInventoryFetch(`/api/v1/worker/inventory/transfers/${id}/${action}`, {
        method: 'POST',
        csrfToken,
      });
      setMessage({ type: 'ok', text: `Transfer ${action} succeeded.` });
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const openReceiveModal = (trf: StockTransferDTO) => {
    const map: Record<string, { receivedQty: number; damagedQty: number }> = {};
    for (const item of trf.items) {
      map[item.id] = { receivedQty: item.dispatchedQty, damagedQty: 0 };
    }
    setReceiveInputs(map);
    setReceivingTransfer(trf);
  };

  const handleReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivingTransfer) return;
    setMessage(null);
    try {
      await workerInventoryFetch(`/api/v1/worker/inventory/transfers/${receivingTransfer.id}/receive`, {
        method: 'POST',
        csrfToken,
        body: JSON.stringify({
          items: receivingTransfer.items.map((item) => ({
            transferItemId: item.id,
            receivedQty: receiveInputs[item.id]?.receivedQty ?? 0,
            damagedQty: receiveInputs[item.id]?.damagedQty ?? 0,
          })),
        }),
      });
      setReceivingTransfer(null);
      setMessage({ type: 'ok', text: 'Transfer received and destination inventory updated.' });
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-[#6B655E]">
            INVENTORY / INTER-WAREHOUSE LOGISTICS
          </p>
          <h1 className="text-2xl font-semibold text-[#141414] tracking-tight">
            Inter-Warehouse Stock Transfers
          </h1>
        </div>
        {canTransfer && (
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141414] text-[#F5F2ED] text-xs font-medium uppercase tracking-wider hover:bg-[#7A1C30]"
          >
            <Plus className="w-4 h-4" /> New Transfer
          </button>
        )}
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

      <div className="border border-[#E5E0D8] bg-[#FFFFFF] overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#E5E0D8] bg-[#F5F2ED] text-[#6B655E] font-mono uppercase">
              <th className="px-3 py-2.5">Transfer #</th>
              <th className="px-3 py-2.5">Route</th>
              <th className="px-3 py-2.5">Items</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5 text-right">Workflow Actions</th>
            </tr>
          </thead>
          <tbody>
            {transfers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#6B655E]">
                  No inter-warehouse transfers recorded yet.
                </td>
              </tr>
            ) : (
              transfers.map((trf) => (
                <tr key={trf.id} className="border-b border-[#E5E0D8]">
                  <td className="px-3 py-2.5 font-mono font-medium">
                    {trf.transferNumber}
                    <span className="block text-[11px] text-[#6B655E] font-sans">{trf.reason}</span>
                  </td>
                  <td className="px-3 py-2.5 font-mono">
                    {trf.sourceWarehouseCode} &rarr; {trf.destWarehouseCode}
                  </td>
                  <td className="px-3 py-2.5">
                    {trf.items.map((i) => (
                      <div key={i.id} className="font-mono text-[11px]">
                        {i.sku}: Req {i.requestedQty} / Disp {i.dispatchedQty} / Rec {i.receivedQty}
                      </div>
                    ))}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className={`px-2 py-0.5 border text-[10px] font-mono ${getStatusBadgeClass(trf.status)}`}>
                      {trf.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right space-x-1">
                    {canTransfer && trf.status === 'DRAFT' && (
                      <button onClick={() => runAction(trf.id, 'submit')} className="px-2 py-1 border border-[#141414]">
                        Submit
                      </button>
                    )}
                    {canTransfer && ['DRAFT', 'REQUESTED'].includes(trf.status) && (
                      <button onClick={() => runAction(trf.id, 'approve')} className="px-2 py-1 border border-[#1D5E3A] text-[#1D5E3A]">
                        Approve
                      </button>
                    )}
                    {canTransfer && trf.status === 'APPROVED' && (
                      <button onClick={() => runAction(trf.id, 'dispatch')} className="px-2 py-1 bg-[#141414] text-[#F5F2ED]">
                        Dispatch
                      </button>
                    )}
                    {canTransfer && ['IN_TRANSIT', 'DISPATCHED'].includes(trf.status) && (
                      <button onClick={() => openReceiveModal(trf)} className="px-2 py-1 bg-[#1D5E3A] text-[#FFFFFF]">
                        Receive
                      </button>
                    )}
                    {canTransfer && ['DRAFT', 'REQUESTED', 'APPROVED'].includes(trf.status) && (
                      <button onClick={() => runAction(trf.id, 'cancel')} className="px-2 py-1 border border-[#7A1C30] text-[#7A1C30]">
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create Transfer Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-[#141414]/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="bg-[#FFFFFF] border border-[#141414] p-5 max-w-md w-full space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#141414]">
              Create Warehouse Transfer
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-mono mb-1">From Warehouse</label>
                <select value={sourceWh} onChange={(e) => setSourceWh(e.target.value)} className="w-full px-2 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]">
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.code}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-mono mb-1">To Warehouse</label>
                <select value={destWh} onChange={(e) => setDestWh(e.target.value)} className="w-full px-2 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]">
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.code}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-mono mb-1">SKU Variant</label>
              <select value={variantId} onChange={(e) => setVariantId(e.target.value)} className="w-full px-2 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]">
                {Array.from(new Map(stockOptions.map((s) => [s.variantId, s])).values()).map((s) => (
                  <option key={s.variantId} value={s.variantId}>
                    {s.sku} — {s.productName}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select value={sourcePool} onChange={(e) => setSourcePool(e.target.value as InventoryPoolType)} className="px-2 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]">
                <option value="SHARED">SHARED</option>
                <option value="ONLINE">ONLINE</option>
                <option value="WHOLESALE">WHOLESALE</option>
              </select>
              <select value={destPool} onChange={(e) => setDestPool(e.target.value as InventoryPoolType)} className="px-2 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]">
                <option value="SHARED">SHARED</option>
                <option value="ONLINE">ONLINE</option>
                <option value="WHOLESALE">WHOLESALE</option>
              </select>
              <input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="px-2 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]" />
            </div>
            <input required placeholder="Transfer reason..." value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-2 text-xs border border-[#E5E0D8]">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs bg-[#141414] text-[#F5F2ED] uppercase tracking-wider">Create Transfer</button>
            </div>
          </form>
        </div>
      )}

      {/* Receive Transfer Modal */}
      {receivingTransfer && (
        <div className="fixed inset-0 z-50 bg-[#141414]/50 flex items-center justify-center p-4">
          <form onSubmit={handleReceive} className="bg-[#FFFFFF] border border-[#141414] p-5 max-w-lg w-full space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#141414]">
              Receive Transfer — {receivingTransfer.transferNumber}
            </h3>
            {receivingTransfer.items.map((item) => (
              <div key={item.id} className="border border-[#E5E0D8] p-3 text-xs space-y-2">
                <p className="font-mono font-semibold">{item.sku} (Dispatched: {item.dispatchedQty})</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-[#6B655E]">Received Good Qty</label>
                    <input
                      type="number"
                      min={0}
                      max={item.dispatchedQty}
                      value={receiveInputs[item.id]?.receivedQty ?? 0}
                      onChange={(e) =>
                        setReceiveInputs({
                          ...receiveInputs,
                          [item.id]: { ...receiveInputs[item.id], receivedQty: Number(e.target.value) },
                        })
                      }
                      className="w-full px-2 py-1.5 border border-[#E5E0D8] bg-[#F5F2ED]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#6B655E]">Damaged In Transit</label>
                    <input
                      type="number"
                      min={0}
                      max={item.dispatchedQty}
                      value={receiveInputs[item.id]?.damagedQty ?? 0}
                      onChange={(e) =>
                        setReceiveInputs({
                          ...receiveInputs,
                          [item.id]: { ...receiveInputs[item.id], damagedQty: Number(e.target.value) },
                        })
                      }
                      className="w-full px-2 py-1.5 border border-[#E5E0D8] bg-[#F5F2ED]"
                    />
                  </div>
                </div>
              </div>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReceivingTransfer(null)} className="px-3 py-2 text-xs border border-[#E5E0D8]">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs bg-[#1D5E3A] text-[#FFFFFF] uppercase tracking-wider">Confirm Receipt</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function InventoryTransfersPage() {
  return (
    <WorkerShell>
      <TransfersContent />
    </WorkerShell>
  );
}
