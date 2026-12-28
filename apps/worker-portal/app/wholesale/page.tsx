'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Check, Truck, Banknote } from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { useWorker } from '../../components/layout/WorkerContext';
import { workerInventoryFetch, hasPerm, getStatusBadgeClass } from '../../lib/inventory-api';
import type {
  StockPositionRowDTO,
  WarehouseDTO,
  WholesaleBuyerDTO,
  WholesaleOrderDTO,
} from '@riverridge/shared-types';

function WholesaleContent() {
  const { worker, csrfToken } = useWorker();
  const canWrite = hasPerm(worker.permissions, worker.roles, 'WHOLESALE_WRITE');
  const canApprove = hasPerm(worker.permissions, worker.roles, 'WHOLESALE_APPROVE');
  const canDispatch = hasPerm(worker.permissions, worker.roles, 'FULFILMENT_DISPATCH');

  const [tab, setTab] = useState<'ORDERS' | 'BUYERS'>('ORDERS');
  const [buyers, setBuyers] = useState<WholesaleBuyerDTO[]>([]);
  const [orders, setOrders] = useState<WholesaleOrderDTO[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseDTO[]>([]);
  const [stockOptions, setStockOptions] = useState<StockPositionRowDTO[]>([]);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [showNewOrder, setShowNewOrder] = useState(false);
  const [buyerId, setBuyerId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [quantity, setQuantity] = useState(5);

  const [showNewBuyer, setShowNewBuyer] = useState(false);
  const [buyerForm, setBuyerForm] = useState({
    buyerCode: '',
    businessName: '',
    contactName: '',
    email: '',
    phone: '',
    billingAddress: '',
    shippingAddress: '',
    buyerTier: 'TIER_1',
  });

  const load = useCallback(async () => {
    try {
      const [bList, oList, whList, sRes] = await Promise.all([
        workerInventoryFetch<WholesaleBuyerDTO[]>('/api/v1/worker/wholesale/buyers'),
        workerInventoryFetch<WholesaleOrderDTO[]>('/api/v1/worker/wholesale/orders'),
        workerInventoryFetch<WarehouseDTO[]>('/api/v1/worker/warehouses'),
        workerInventoryFetch<{ items: StockPositionRowDTO[] }>('/api/v1/worker/inventory/stock?pool=WHOLESALE&page=1&pageSize=25'),
      ]);
      setBuyers(bList);
      setOrders(oList);
      setWarehouses(whList);
      setStockOptions(sRes.items);
      if (!buyerId && bList.length > 0) setBuyerId(bList[0].id);
      if (!variantId && sRes.items.length > 0) setVariantId(sRes.items[0].variantId);
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  }, [buyerId, variantId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    try {
      await workerInventoryFetch('/api/v1/worker/wholesale/orders', {
        method: 'POST',
        csrfToken,
        body: JSON.stringify({ buyerId, items: [{ variantId, quantity: Number(quantity) }] }),
      });
      setShowNewOrder(false);
      setMessage({ type: 'ok', text: 'Wholesale order created in DRAFT.' });
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const handleCreateBuyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    try {
      await workerInventoryFetch('/api/v1/worker/wholesale/buyers', {
        method: 'POST',
        csrfToken,
        body: JSON.stringify(buyerForm),
      });
      setShowNewBuyer(false);
      setMessage({ type: 'ok', text: 'Wholesale buyer registered.' });
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const handleConfirm = async (id: string) => {
    setMessage(null);
    try {
      await workerInventoryFetch(`/api/v1/worker/wholesale/orders/${id}/confirm`, { method: 'POST', csrfToken });
      setMessage({ type: 'ok', text: 'Wholesale order confirmed (WHOLESALE + SHARED stock committed).' });
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const handleDispatch = async (id: string) => {
    if (warehouses.length === 0) return;
    setMessage(null);
    try {
      await workerInventoryFetch(`/api/v1/worker/wholesale/orders/${id}/dispatch`, {
        method: 'POST',
        csrfToken,
        body: JSON.stringify({ warehouseId: warehouses[0].id, carrierName: 'Riverridge Freight', shippingMethod: 'FREIGHT' }),
      });
      setMessage({ type: 'ok', text: 'Wholesale order dispatched and physical stock deducted.' });
      await load();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const handlePayment = async (o: WholesaleOrderDTO) => {
    setMessage(null);
    try {
      await workerInventoryFetch(`/api/v1/worker/wholesale/orders/${o.id}/payment`, {
        method: 'POST',
        csrfToken,
        body: JSON.stringify({ amountPaise: o.totalAmountPaise, reference: `NEFT-${o.orderNumber}` }),
      });
      setMessage({ type: 'ok', text: `Payment recorded for ${o.orderNumber}.` });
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
            COMMERCE / B2B WHOLESALE OPERATIONS
          </p>
          <h1 className="text-2xl font-semibold text-[#141414] tracking-tight">
            Wholesale Buyers & Bulk Orders
          </h1>
        </div>
        <div className="flex gap-2">
          {canWrite && (
            <>
              <button onClick={() => setShowNewBuyer(true)} className="px-3 py-2 border border-[#141414] bg-[#FFFFFF] text-xs font-medium uppercase">
                + Register Buyer
              </button>
              <button onClick={() => setShowNewOrder(true)} className="px-4 py-2 bg-[#141414] text-[#F5F2ED] text-xs font-medium uppercase">
                <Plus className="w-3.5 h-3.5 inline mr-1" /> New Bulk Order
              </button>
            </>
          )}
        </div>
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

      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setTab('ORDERS')}
          className={`px-3 py-2 text-xs font-mono uppercase border ${
            tab === 'ORDERS' ? 'bg-[#141414] text-[#F5F2ED] border-[#141414]' : 'bg-[#FFFFFF] border-[#E5E0D8]'
          }`}
        >
          Wholesale Orders ({orders.length})
        </button>
        <button
          onClick={() => setTab('BUYERS')}
          className={`px-3 py-2 text-xs font-mono uppercase border ${
            tab === 'BUYERS' ? 'bg-[#141414] text-[#F5F2ED] border-[#141414]' : 'bg-[#FFFFFF] border-[#E5E0D8]'
          }`}
        >
          B2B Buyers Directory ({buyers.length})
        </button>
      </div>

      {tab === 'ORDERS' ? (
        <div className="border border-[#E5E0D8] bg-[#FFFFFF] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E0D8] bg-[#F5F2ED] text-[#6B655E] font-mono uppercase">
                <th className="px-3 py-2">Order #</th>
                <th className="px-3 py-2">Buyer</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Payment</th>
                <th className="px-3 py-2 text-right">Total</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-[#E5E0D8]">
                  <td className="px-3 py-2 font-mono font-medium">
                    {o.orderNumber}
                    {o.trackingNumber && <span className="block text-[10px] text-[#6B655E]">{o.trackingNumber}</span>}
                  </td>
                  <td className="px-3 py-2">
                    {o.businessName}
                    <span className="block text-[11px] font-mono text-[#6B655E]">{o.buyerCode} · {o.buyerTier}</span>
                  </td>
                  <td className="px-3 py-2">
                    <span className={`px-2 py-0.5 border text-[10px] font-mono ${getStatusBadgeClass(o.orderStatus)}`}>
                      {o.orderStatus}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px]">{o.paymentStatus}</td>
                  <td className="px-3 py-2 text-right font-mono font-semibold">{o.totalAmountInr}</td>
                  <td className="px-3 py-2 text-right space-x-1">
                    {canApprove && o.orderStatus === 'DRAFT' && (
                      <button onClick={() => handleConfirm(o.id)} className="px-2 py-1 border border-[#1D5E3A] text-[#1D5E3A]">
                        <Check className="w-3 h-3 inline mr-0.5" /> Confirm
                      </button>
                    )}
                    {canDispatch && o.orderStatus === 'CONFIRMED' && (
                      <button onClick={() => handleDispatch(o.id)} className="px-2 py-1 bg-[#141414] text-[#F5F2ED]">
                        <Truck className="w-3 h-3 inline mr-0.5" /> Dispatch
                      </button>
                    )}
                    {canWrite && o.paymentStatus !== 'PAID' && o.orderStatus !== 'CANCELLED' && (
                      <button onClick={() => handlePayment(o)} className="px-2 py-1 border border-[#141414]">
                        <Banknote className="w-3 h-3 inline mr-0.5" /> Mark Paid
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="border border-[#E5E0D8] bg-[#FFFFFF] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E0D8] bg-[#F5F2ED] text-[#6B655E] font-mono uppercase">
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Business Name</th>
                <th className="px-3 py-2">Contact</th>
                <th className="px-3 py-2">Tier</th>
                <th className="px-3 py-2 text-right">Credit Limit</th>
              </tr>
            </thead>
            <tbody>
              {buyers.map((b) => (
                <tr key={b.id} className="border-b border-[#E5E0D8]">
                  <td className="px-3 py-2 font-mono font-medium">{b.buyerCode}</td>
                  <td className="px-3 py-2">{b.businessName}</td>
                  <td className="px-3 py-2">{b.contactName} · {b.email}</td>
                  <td className="px-3 py-2 font-mono">{b.buyerTier}</td>
                  <td className="px-3 py-2 text-right font-mono">{b.creditLimitInr}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showNewOrder && (
        <div className="fixed inset-0 z-50 bg-[#141414]/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateOrder} className="bg-[#FFFFFF] border border-[#141414] p-5 max-w-md w-full space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider">Create Bulk Wholesale Order</h3>
            <select value={buyerId} onChange={(e) => setBuyerId(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]">
              {buyers.map((b) => (
                <option key={b.id} value={b.id}>{b.buyerCode} — {b.businessName}</option>
              ))}
            </select>
            <select value={variantId} onChange={(e) => setVariantId(e.target.value)} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]">
              {Array.from(new Map(stockOptions.map((s) => [s.variantId, s])).values()).map((s) => (
                <option key={s.variantId} value={s.variantId}>{s.sku} — {s.productName} (WS Avail: {s.available})</option>
              ))}
            </select>
            <input type="number" min={1} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNewOrder(false)} className="px-3 py-2 text-xs border border-[#E5E0D8]">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs bg-[#141414] text-[#F5F2ED] uppercase">Create Draft</button>
            </div>
          </form>
        </div>
      )}

      {showNewBuyer && (
        <div className="fixed inset-0 z-50 bg-[#141414]/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateBuyer} className="bg-[#FFFFFF] border border-[#141414] p-5 max-w-md w-full space-y-2.5">
            <h3 className="text-sm font-semibold uppercase tracking-wider">Register Wholesale Buyer</h3>
            <input required placeholder="Buyer Code (e.g. WB-MUM-99)" value={buyerForm.buyerCode} onChange={(e) => setBuyerForm({ ...buyerForm, buyerCode: e.target.value.toUpperCase() })} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]" />
            <input required placeholder="Business Name" value={buyerForm.businessName} onChange={(e) => setBuyerForm({ ...buyerForm, businessName: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]" />
            <input required placeholder="Contact Name" value={buyerForm.contactName} onChange={(e) => setBuyerForm({ ...buyerForm, contactName: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]" />
            <input required type="email" placeholder="Email" value={buyerForm.email} onChange={(e) => setBuyerForm({ ...buyerForm, email: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]" />
            <input required placeholder="Phone" value={buyerForm.phone} onChange={(e) => setBuyerForm({ ...buyerForm, phone: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]" />
            <input required placeholder="Billing Address" value={buyerForm.billingAddress} onChange={(e) => setBuyerForm({ ...buyerForm, billingAddress: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]" />
            <input required placeholder="Shipping Address" value={buyerForm.shippingAddress} onChange={(e) => setBuyerForm({ ...buyerForm, shippingAddress: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNewBuyer(false)} className="px-3 py-2 text-xs border border-[#E5E0D8]">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs bg-[#141414] text-[#F5F2ED] uppercase">Register</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function WholesalePage() {
  return (
    <WorkerShell>
      <WholesaleContent />
    </WorkerShell>
  );
}
