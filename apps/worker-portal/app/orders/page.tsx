'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Search, Truck, PackageCheck, Banknote, XCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { useWorker } from '../../components/layout/WorkerContext';
import { workerInventoryFetch, hasPerm, getStatusBadgeClass } from '../../lib/inventory-api';
import type {
  WarehouseDTO,
  WorkerRetailOrderDetailDTO,
  WorkerRetailOrderSummaryDTO,
} from '@riverridge/shared-types';

function RetailOrdersContent() {
  const { worker, csrfToken } = useWorker();
  const canPickPack = hasPerm(worker.permissions, worker.roles, 'FULFILMENT_PICK_PACK');
  const canDispatch = hasPerm(worker.permissions, worker.roles, 'FULFILMENT_DISPATCH');
  const canCollectCod = hasPerm(worker.permissions, worker.roles, 'COD_COLLECT');
  const canCancel = hasPerm(worker.permissions, worker.roles, 'ORDERS_WRITE');

  const [orders, setOrders] = useState<WorkerRetailOrderSummaryDTO[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<WorkerRetailOrderDetailDTO | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [dispatchTarget, setDispatchTarget] = useState<WorkerRetailOrderSummaryDTO | null>(null);
  const [warehouseId, setWarehouseId] = useState('');
  const [carrierName, setCarrierName] = useState('BlueDart Express');
  const [shippingMethod, setShippingMethod] = useState<'STANDARD' | 'EXPRESS'>('STANDARD');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: '20' });
      if (statusFilter) qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await workerInventoryFetch<{
        items: WorkerRetailOrderSummaryDTO[];
        total: number;
        totalPages: number;
      }>(`/api/v1/worker/fulfilment/orders?${qs.toString()}`);
      setOrders(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search]);

  useEffect(() => {
    workerInventoryFetch<WarehouseDTO[]>('/api/v1/worker/warehouses')
      .then((whs) => {
        setWarehouses(whs);
        if (whs.length > 0) setWarehouseId(whs[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openDetail = async (id: string) => {
    try {
      const detail = await workerInventoryFetch<WorkerRetailOrderDetailDTO>(`/api/v1/worker/fulfilment/orders/${id}`);
      setSelectedOrder(detail);
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const handlePickPack = async (id: string, stage: 'PICKING' | 'PACKED') => {
    setMessage(null);
    try {
      const updated = await workerInventoryFetch<WorkerRetailOrderDetailDTO>(
        `/api/v1/worker/fulfilment/orders/${id}/pick-pack`,
        {
          method: 'POST',
          csrfToken,
          body: JSON.stringify({ warehouseId, stage }),
        }
      );
      setSelectedOrder(updated);
      setMessage({ type: 'ok', text: `Order ${updated.orderNumber} marked ${stage} (physical stock preserved until dispatch).` });
      await loadOrders();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchTarget) return;
    setMessage(null);
    try {
      const updated = await workerInventoryFetch<WorkerRetailOrderDetailDTO>(
        `/api/v1/worker/fulfilment/orders/${dispatchTarget.id}/dispatch`,
        {
          method: 'POST',
          csrfToken,
          body: JSON.stringify({ warehouseId, carrierName, shippingMethod }),
        }
      );
      setDispatchTarget(null);
      setSelectedOrder(updated);
      setMessage({
        type: 'ok',
        text: `Order ${updated.orderNumber} dispatched (${updated.trackingNumber}). Physical inventory deducted atomically.`,
      });
      await loadOrders();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const handleDeliver = async (shipmentId: string, orderId: string) => {
    setMessage(null);
    try {
      await workerInventoryFetch(`/api/v1/worker/fulfilment/shipments/${shipmentId}/deliver`, {
        method: 'POST',
        csrfToken,
        body: JSON.stringify({
          location: 'Customer Doorstep',
          description: 'Delivered and signed by recipient',
        }),
      });
      await openDetail(orderId);
      await loadOrders();
      setMessage({ type: 'ok', text: 'Shipment marked DELIVERED.' });
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const handleCollectCod = async (order: WorkerRetailOrderDetailDTO) => {
    setMessage(null);
    try {
      const updated = await workerInventoryFetch<WorkerRetailOrderDetailDTO>(
        `/api/v1/worker/fulfilment/orders/${order.id}/cod-collect`,
        {
          method: 'POST',
          csrfToken,
          body: JSON.stringify({ amountPaise: order.totalAmountPaise }),
        }
      );
      setSelectedOrder(updated);
      await loadOrders();
      setMessage({ type: 'ok', text: `COD payment collected for ${order.orderNumber}.` });
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const handleCancel = async (orderId: string) => {
    setMessage(null);
    try {
      const updated = await workerInventoryFetch<WorkerRetailOrderDetailDTO>(
        `/api/v1/worker/fulfilment/orders/${orderId}/cancel`,
        {
          method: 'POST',
          csrfToken,
          body: JSON.stringify({ reason: 'Cancelled by operations team prior to dispatch' }),
        }
      );
      setSelectedOrder(updated);
      await loadOrders();
      setMessage({ type: 'ok', text: `Order ${updated.orderNumber} cancelled and committed stock released.` });
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="mb-4">
        <p className="text-[11px] font-mono uppercase tracking-widest text-[#6B655E]">
          COMMERCE / RETAIL FULFILMENT QUEUE
        </p>
        <h1 className="text-2xl font-semibold text-[#141414] tracking-tight">
          Retail Orders & Fulfilment ({total.toLocaleString('en-IN')})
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

      {/* Filters */}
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
            placeholder="Search order #, customer name, or email..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
        >
          <option value="">All Order Statuses</option>
          <option value="CONFIRMED">CONFIRMED</option>
          <option value="PROCESSING">PROCESSING</option>
          <option value="SHIPPED">SHIPPED</option>
          <option value="DELIVERED">DELIVERED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 border border-[#E5E0D8] bg-[#FFFFFF] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E0D8] bg-[#F5F2ED] text-[#6B655E] font-mono uppercase">
                <th className="px-3 py-2">Order #</th>
                <th className="px-3 py-2">Customer</th>
                <th className="px-3 py-2">Payment</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Total</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#6B655E]">Loading orders...</td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="border-b border-[#E5E0D8] hover:bg-[#F5F2ED]/50">
                    <td className="px-3 py-2 font-mono font-medium">
                      <button onClick={() => openDetail(o.id)} className="text-[#7A1C30] hover:underline">
                        {o.orderNumber}
                      </button>
                      {o.trackingNumber && (
                        <span className="block text-[10px] text-[#6B655E]">{o.trackingNumber}</span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {o.customerName}
                      <span className="block text-[11px] text-[#6B655E]">{o.customerEmail}</span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px]">
                      {o.paymentMethod} · {o.paymentStatus}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 border text-[10px] font-mono ${getStatusBadgeClass(o.orderStatus)}`}>
                        {o.orderStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">{o.totalAmountInr}</td>
                    <td className="px-3 py-2 text-right space-x-1">
                      <button onClick={() => openDetail(o.id)} className="px-2 py-1 border border-[#141414]">
                        Inspect
                      </button>
                      {canDispatch && ['CONFIRMED', 'PROCESSING'].includes(o.orderStatus) && (
                        <button
                          onClick={() => setDispatchTarget(o)}
                          className="px-2 py-1 bg-[#141414] text-[#F5F2ED]"
                        >
                          Dispatch
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <div className="flex items-center justify-between px-4 py-3 border-t border-[#E5E0D8] text-xs text-[#6B655E]">
            <span>Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-2 py-1 border border-[#E5E0D8] disabled:opacity-40">
                <ChevronLeft className="w-3.5 h-3.5 inline" /> Prev
              </button>
              <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-2 py-1 border border-[#E5E0D8] disabled:opacity-40">
                Next <ChevronRight className="w-3.5 h-3.5 inline" />
              </button>
            </div>
          </div>
        </div>

        {/* Order Detail Panel */}
        <div className="border border-[#E5E0D8] bg-[#FFFFFF] p-4 h-fit">
          {!selectedOrder ? (
            <p className="text-xs text-[#6B655E]">Select an order to view items, pick/pack, dispatch, or COD controls.</p>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="border-b border-[#E5E0D8] pb-3">
                <h2 className="text-sm font-semibold font-mono text-[#141414]">{selectedOrder.orderNumber}</h2>
                <p className="text-[#6B655E] mt-0.5">
                  {selectedOrder.customerName} · {selectedOrder.paymentMethod} ({selectedOrder.paymentStatus})
                </p>
                <p className="font-mono font-semibold text-[#141414] mt-1">
                  Total: {selectedOrder.totalAmountInr} · Status: {selectedOrder.orderStatus}
                </p>
              </div>

              <div>
                <p className="font-mono uppercase text-[10px] text-[#6B655E] mb-1">Line Items</p>
                <div className="divide-y divide-[#E5E0D8] border border-[#E5E0D8]">
                  {selectedOrder.items.map((item) => (
                    <div key={item.id} className="p-2 flex justify-between">
                      <div>
                        <p className="font-mono font-medium">{item.sku}</p>
                        <p className="text-[11px] text-[#6B655E]">{item.productName}</p>
                      </div>
                      <div className="text-right font-mono">
                        <span>Qty: {item.quantity}</span>
                        <span className="block text-[10px] text-[#6B655E]">Fulfilled: {item.fulfilledQuantity}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {canPickPack && ['CONFIRMED', 'PROCESSING'].includes(selectedOrder.orderStatus) && (
                  <>
                    <button onClick={() => handlePickPack(selectedOrder.id, 'PICKING')} className="px-3 py-1.5 border border-[#141414]">
                      Mark Picking
                    </button>
                    <button onClick={() => handlePickPack(selectedOrder.id, 'PACKED')} className="px-3 py-1.5 border border-[#141414] bg-[#F5F2ED]">
                      <PackageCheck className="w-3.5 h-3.5 inline mr-1" /> Mark Packed
                    </button>
                  </>
                )}
                {canDispatch && ['CONFIRMED', 'PROCESSING'].includes(selectedOrder.orderStatus) && (
                  <button
                    onClick={() => setDispatchTarget(selectedOrder)}
                    className="px-3 py-1.5 bg-[#141414] text-[#F5F2ED]"
                  >
                    <Truck className="w-3.5 h-3.5 inline mr-1" /> Dispatch Handover
                  </button>
                )}
                {canCollectCod && selectedOrder.paymentMethod === 'COD' && selectedOrder.paymentStatus !== 'PAID' && (
                  <button
                    onClick={() => handleCollectCod(selectedOrder)}
                    className="px-3 py-1.5 bg-[#1D5E3A] text-[#FFFFFF]"
                  >
                    <Banknote className="w-3.5 h-3.5 inline mr-1" /> Collect COD
                  </button>
                )}
                {canCancel && !['SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED'].includes(selectedOrder.orderStatus) && (
                  <button
                    onClick={() => handleCancel(selectedOrder.id)}
                    className="px-3 py-1.5 border border-[#7A1C30] text-[#7A1C30]"
                  >
                    <XCircle className="w-3.5 h-3.5 inline mr-1" /> Cancel Order
                  </button>
                )}
              </div>

              {selectedOrder.fulfilments.flatMap((f) => f.shipments).length > 0 && (
                <div>
                  <p className="font-mono uppercase text-[10px] text-[#6B655E] mb-1">Shipments & Tracking</p>
                  {selectedOrder.fulfilments
                    .flatMap((f) => f.shipments)
                    .map((s) => (
                      <div key={s.id} className="border border-[#E5E0D8] p-2.5 space-y-1">
                        <div className="flex justify-between font-mono">
                          <span className="font-semibold">{s.trackingNumber}</span>
                          <span>{s.status}</span>
                        </div>
                        <p className="text-[11px] text-[#6B655E]">{s.carrierName} ({s.shippingMethod})</p>
                        {canDispatch && s.status !== 'DELIVERED' && (
                          <button
                            onClick={() => handleDeliver(s.id, selectedOrder.id)}
                            className="mt-1 px-2 py-1 bg-[#1D5E3A] text-[#FFFFFF] text-[11px]"
                          >
                            Confirm Delivered
                          </button>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Dispatch Modal */}
      {dispatchTarget && (
        <div className="fixed inset-0 z-50 bg-[#141414]/50 flex items-center justify-center p-4">
          <form onSubmit={handleDispatch} className="bg-[#FFFFFF] border border-[#141414] p-5 max-w-md w-full space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider">
              Carrier Dispatch Handover — {dispatchTarget.orderNumber}
            </h3>
            <p className="text-xs text-[#6B655E]">
              This will generate a tracking number and deduct physical on-hand stock from the selected warehouse.
            </p>
            <div>
              <label className="block text-xs font-medium mb-1">Dispatch Warehouse</label>
              <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]">
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.code} — {w.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Carrier Name</label>
              <input required value={carrierName} onChange={(e) => setCarrierName(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Shipping Method</label>
              <select value={shippingMethod} onChange={(e) => setShippingMethod(e.target.value as any)} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]">
                <option value="STANDARD">STANDARD</option>
                <option value="EXPRESS">EXPRESS</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDispatchTarget(null)} className="px-3 py-2 text-xs border border-[#E5E0D8]">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs bg-[#141414] text-[#F5F2ED] uppercase tracking-wider">Confirm Dispatch</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function RetailOrdersPage() {
  return (
    <WorkerShell>
      <RetailOrdersContent />
    </WorkerShell>
  );
}
