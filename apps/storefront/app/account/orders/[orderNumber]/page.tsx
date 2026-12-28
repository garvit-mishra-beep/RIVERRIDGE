'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Truck,
  RotateCcw,
  Ban,
  Printer,
  ChevronLeft,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  MapPin,
} from 'lucide-react';
import type { RetailOrderDetailDTO } from '@riverridge/shared-types';

export default function OrderDetailPage() {
  const params = useParams();
  const orderNumber = (params?.orderNumber as string) || '';

  const [order, setOrder] = useState<RetailOrderDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [buyAgainNotice, setBuyAgainNotice] = useState<string | null>(null);
  const [buyingAgain, setBuyingAgain] = useState(false);

  useEffect(() => {
    if (!orderNumber) return;

    fetch(`/api/proxy/api/v1/customer/orders/${orderNumber}`)
      .then((res) => {
        if (res.status === 404) {
          setErrorNotice('Order not found or does not belong to your account.');
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data?.success && data?.data) {
          setOrder(data.data);
        } else if (!errorNotice) {
          setErrorNotice(data?.error?.message || 'Failed to retrieve order details.');
        }
      })
      .catch(() => setErrorNotice('Failed to communicate with server.'))
      .finally(() => setLoading(false));
  }, [orderNumber]);

  const handleBuyAgain = async () => {
    if (!order) return;
    setBuyingAgain(true);
    setBuyAgainNotice(null);

    try {
      const res = await fetch(`/api/proxy/api/v1/customer/orders/${order.orderNumber}/buy-again`, {
        method: 'POST',
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorNotice(data?.error?.message || 'Failed to reorder items.');
        return;
      }

      setBuyAgainNotice(`Added ${data.data.totalAddedCount} eligible garments to your shopping bag.`);
      window.dispatchEvent(new CustomEvent('cart-updated'));
    } catch {
      setErrorNotice('Network communication failure. Please retry.');
    } finally {
      setBuyingAgain(false);
    }
  };

  const isCancellable = order && ['CONFIRMED', 'PROCESSING'].includes(order.orderStatus);
  const isReturnEligible = order && order.orderStatus === 'DELIVERED';

  if (loading) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-12 text-center space-y-3">
        <div className="w-6 h-6 border-2 border-[#141414] border-t-transparent animate-spin mx-auto" />
        <p className="font-mono text-xs uppercase text-[#6B6862]">Loading Order Specification...</p>
      </div>
    );
  }

  if (errorNotice || !order) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-12 text-center space-y-4">
        <AlertCircle size={36} className="text-[#7A1C30] mx-auto stroke-1" />
        <h2 className="font-serif text-2xl text-[#141414]">Order Record Unavailable</h2>
        <p className="text-xs text-[#57534E] max-w-md mx-auto">{errorNotice}</p>
        <Link
          href="/account/orders"
          className="inline-block py-2.5 px-6 bg-[#141414] text-white text-xs font-mono uppercase tracking-widest hover:bg-[#7A1C30]"
        >
          Return to Order History
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back Link */}
      <div className="flex items-center justify-between">
        <Link
          href="/account/orders"
          className="text-xs font-mono uppercase tracking-wider text-[#6B6862] hover:text-[#141414] flex items-center gap-1.5"
        >
          <ChevronLeft size={14} />
          <span>Back to All Orders</span>
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="py-1.5 px-3 border border-[#CBD5E1] bg-white text-xs font-mono uppercase text-[#141414] hover:border-[#141414] flex items-center gap-1.5 cursor-pointer"
        >
          <Printer size={13} />
          <span>Print Summary</span>
        </button>
      </div>

      {buyAgainNotice && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span>{buyAgainNotice}</span>
          </div>
          <Link
            href="/bag"
            className="font-mono text-[11px] uppercase tracking-wider text-[#7A1C30] hover:underline font-bold"
          >
            View Shopping Bag →
          </Link>
        </div>
      )}

      {/* Main Order Dossier */}
      <div className="bg-white border border-[#E5E0D8] p-6 sm:p-8 space-y-8">
        {/* Header Ribbon */}
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-[#E5E0D8] gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-lg font-bold text-[#141414] tracking-wider">
                {order.orderNumber}
              </span>
              <span className="text-[11px] font-mono px-2 py-0.5 uppercase tracking-wider border border-[#CBD5E1] bg-[#FAF7F2] text-[#141414]">
                {order.orderStatus}
              </span>
              <span
                className={`text-[11px] font-mono px-2 py-0.5 uppercase tracking-wider ${
                  order.paymentStatus === 'PAID' ? 'bg-[#141414] text-white' : 'bg-[#7A1C30] text-white'
                }`}
              >
                {order.paymentStatus}
              </span>
            </div>
            <p className="text-xs text-[#6B6862] font-sans">
              Placed on{' '}
              {new Date(order.createdAt).toLocaleDateString('en-IN', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}{' '}
              via {order.paymentMethod}
            </p>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/account/orders/${order.orderNumber}/tracking`}
              className="py-2.5 px-4 bg-[#FAF7F2] border border-[#CBD5E1] text-xs font-mono uppercase tracking-wider text-[#141414] hover:border-[#141414] flex items-center gap-1.5"
            >
              <Truck size={14} />
              <span>Track Courier</span>
            </Link>

            <button
              type="button"
              disabled={buyingAgain}
              onClick={handleBuyAgain}
              className="py-2.5 px-4 bg-[#FAF7F2] border border-[#CBD5E1] text-xs font-mono uppercase tracking-wider text-[#141414] hover:border-[#141414] flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw size={14} />
              <span>{buyingAgain ? 'Adding...' : 'Buy Again'}</span>
            </button>

            {isCancellable && (
              <Link
                href={`/account/orders/${order.orderNumber}/cancel`}
                className="py-2.5 px-4 bg-white border border-red-300 text-xs font-mono uppercase tracking-wider text-red-700 hover:bg-red-50 flex items-center gap-1.5"
              >
                <Ban size={14} />
                <span>Cancel Order</span>
              </Link>
            )}

            {isReturnEligible && (
              <Link
                href={`/account/orders/${order.orderNumber}/return`}
                className="py-2.5 px-4 bg-[#7A1C30] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#5C1524] flex items-center gap-1.5"
              >
                <RotateCcw size={14} />
                <span>Return / Exchange</span>
              </Link>
            )}
          </div>
        </div>

        {/* Garment Line Items Table */}
        <div className="space-y-4">
          <h3 className="font-serif text-lg text-[#141414]">Purchased Garments</h3>
          <div className="border border-[#E5E0D8] divide-y divide-[#E5E0D8]">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="font-serif text-base text-[#141414] font-medium">
                    {item.productName}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#57534E]">
                    <span>
                      Colour: <strong>{item.color}</strong>
                    </span>
                    <span>·</span>
                    <span>
                      Size: <strong>{item.size}</strong>
                    </span>
                    <span>·</span>
                    <span className="font-mono text-[#8C887F]">SKU: {item.sku}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-6 text-right">
                  <div className="text-left sm:text-right">
                    <span className="text-[10px] font-mono uppercase text-[#8C887F] block">Price</span>
                    <span className="font-mono text-xs">{item.unitPriceInr}</span>
                  </div>

                  <div className="text-center">
                    <span className="text-[10px] font-mono uppercase text-[#8C887F] block">Qty</span>
                    <span className="font-mono text-xs font-bold">{item.quantity}</span>
                  </div>

                  <div className="text-right min-w-[80px]">
                    <span className="text-[10px] font-mono uppercase text-[#8C887F] block">Line Total</span>
                    <span className="font-mono text-sm font-bold text-[#141414]">
                      {item.totalAmountInr}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Addresses & Settlement Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t border-[#E5E0D8]">
          {/* Address Snapshots */}
          <div className="space-y-6">
            <div className="border border-[#E5E0D8] p-5 space-y-2 bg-[#FAF7F2]">
              <span className="font-mono text-[10px] uppercase text-[#7A1C30] font-bold block flex items-center gap-1.5">
                <MapPin size={12} />
                <span>Delivery Address Snapshot</span>
              </span>
              <div className="text-xs text-[#57534E] space-y-0.5">
                <div className="font-bold text-[#141414] text-sm">{order.shippingAddress?.recipientName}</div>
                <div>{order.shippingAddress?.addressLine1}</div>
                {order.shippingAddress?.addressLine2 && <div>{order.shippingAddress.addressLine2}</div>}
                <div>
                  {order.shippingAddress?.city}, {order.shippingAddress?.state} — {order.shippingAddress?.postalCode}
                </div>
                <div>India</div>
                <div className="font-mono text-[11px] text-[#8C887F] pt-1">
                  Tel: {order.shippingAddress?.phone}
                </div>
              </div>
            </div>

            <div className="border border-[#E5E0D8] p-5 space-y-2 bg-[#FAF7F2]">
              <span className="font-mono text-[10px] uppercase text-[#6B6862] font-bold block flex items-center gap-1.5">
                <CreditCard size={12} />
                <span>Billing Specification</span>
              </span>
              <div className="text-xs text-[#57534E] space-y-0.5">
                <div className="font-medium text-[#141414]">Method: {order.paymentMethod}</div>
                <div className="font-mono text-[11px] text-[#8C887F]">
                  Ref: {order.payment?.transactionReference || 'Local Transaction Simulated'}
                </div>
                <div className="text-[11px] text-[#6B6862] pt-1">
                  Status: <strong>{order.paymentStatus}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Financial Breakdown */}
          <div className="border border-[#141414] p-6 space-y-4 bg-white flex flex-col justify-between">
            <div className="space-y-3">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#7A1C30] font-bold block">
                Settlement Statement
              </span>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-[#57534E]">
                  <span>Item Subtotal</span>
                  <span className="font-mono">{order.subtotalInr}</span>
                </div>
                {order.discountPaise > 0 && (
                  <div className="flex justify-between text-emerald-800">
                    <span>Atelier Coupon Discount</span>
                    <span className="font-mono">- {order.discountInr}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#57534E]">
                  <span>Demonstration GST (12%)</span>
                  <span className="font-mono">{order.taxInr}</span>
                </div>
                <div className="flex justify-between text-[#57534E]">
                  <span>Complimentary Shipping</span>
                  <span className="font-mono">
                    {order.shippingChargePaise === 0 ? 'FREE' : order.shippingChargeInr}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#141414]">
              <div className="flex justify-between items-baseline">
                <div>
                  <span className="font-serif text-base text-[#141414] font-medium block">Total Settled</span>
                  <span className="text-[10px] text-[#8C887F] font-sans">Inclusive of all local demonstration taxes</span>
                </div>
                <span className="font-mono text-xl font-bold text-[#141414]">
                  {order.totalAmountInr}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
