'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { StorefrontLayout } from '@/components/StorefrontLayout';
import {
  CheckCircle2,
  Truck,
  ShieldCheck,
  MapPin,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import type { RetailOrderDetailDTO } from '@riverridge/shared-types';

export default function OrderConfirmationPage() {
  const params = useParams();
  const orderNumber = typeof params?.orderNumber === 'string' ? params.orderNumber : '';

  const [order, setOrder] = useState<RetailOrderDetailDTO | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderNumber) return;

    async function fetchOrder() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(`/api/proxy/api/v1/customer/orders/${orderNumber}`);
        const data = await res.json();

        if (res.ok && data?.success) {
          setOrder(data.data);
        } else {
          setError(data?.error?.message || 'Order confirmation not found or unauthorized.');
        }
      } catch {
        setError('Network error fetching order details.');
      } finally {
        setLoading(false);
      }
    }

    fetchOrder();
  }, [orderNumber]);

  if (loading) {
    return (
      <StorefrontLayout>
        <div className="max-w-[1440px] mx-auto px-4 py-24 text-center">
          <div className="inline-block w-8 h-8 border-2 border-[#7A1C30] border-t-transparent rounded-full animate-spin mb-4" />
          <p className="font-serif text-lg text-[#57534E]">Retrieving verified order confirmation...</p>
        </div>
      </StorefrontLayout>
    );
  }

  if (error || !order) {
    return (
      <StorefrontLayout>
        <div className="max-w-[1440px] mx-auto px-4 py-20 text-center">
          <div className="p-8 bg-red-50 border border-red-200 text-red-800 text-sm max-w-md mx-auto">
            <AlertCircle size={28} className="mx-auto mb-3 text-red-600" />
            <h1 className="font-serif text-xl font-normal mb-2 text-[#141414]">Order Unavailable</h1>
            <p className="text-xs text-[#57534E] mb-6 leading-relaxed">
              {error || 'This order could not be located or does not belong to your authenticated customer account.'}
            </p>
            <Link
              href="/"
              className="px-6 py-3 bg-[#141414] text-white text-xs font-mono uppercase tracking-[0.2em] hover:bg-[#7A1C30]"
            >
              Return Home
            </Link>
          </div>
        </div>
      </StorefrontLayout>
    );
  }

  const isCod = order.paymentMethod === 'COD';

  return (
    <StorefrontLayout>
      <div className="max-w-[1024px] mx-auto px-4 sm:px-8 py-10 sm:py-16">
        {/* Success Banner */}
        <div className="text-center pb-8 border-b border-[#E5E0D8]">
          <div className="w-16 h-16 rounded-full bg-[#EFE9DF] text-[#7A1C30] flex items-center justify-center mx-auto mb-4 border border-[#E5E0D8]">
            <CheckCircle2 size={32} />
          </div>
          <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#7A1C30] font-semibold block mb-2">
            Purchase Confirmed
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#141414] mb-3">
            Thank you for choosing RIVERRIDGE
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E] max-w-lg mx-auto leading-relaxed">
            Your sartorial order <strong className="font-mono text-[#141414]">{order.orderNumber}</strong> has been confirmed. Our in-house workshop is preparing your garment batch.
          </p>
        </div>

        {/* Order Meta Ribbon */}
        <div className="my-8 p-4 sm:p-6 bg-white border border-[#E5E0D8] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="font-mono uppercase text-[#8C887F] block text-[10px]">Order Number</span>
            <strong className="font-mono text-sm text-[#141414]">{order.orderNumber}</strong>
          </div>
          <div>
            <span className="font-mono uppercase text-[#8C887F] block text-[10px]">Order Status</span>
            <strong className="font-mono text-xs uppercase px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 inline-block mt-0.5">
              {order.orderStatus}
            </strong>
          </div>
          <div>
            <span className="font-mono uppercase text-[#8C887F] block text-[10px]">Payment Status</span>
            <strong className="font-mono text-xs uppercase px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 inline-block mt-0.5">
              {order.paymentStatus}
            </strong>
          </div>
          <div>
            <span className="font-mono uppercase text-[#8C887F] block text-[10px]">Payment Method</span>
            <strong className="font-mono text-sm text-[#141414]">{order.paymentMethod}</strong>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          {/* Purchased Items (Col 7) */}
          <div className="md:col-span-7 space-y-4">
            <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-[#141414] font-semibold pb-2 border-b border-[#E5E0D8]">
              Purchased Garments ({order.items.length})
            </h2>

            <div className="space-y-3">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="p-4 bg-white border border-[#E5E0D8] flex justify-between items-center text-xs"
                >
                  <div>
                    <h3 className="font-serif text-base font-medium text-[#141414]">{item.productName}</h3>
                    <div className="text-[#6B6862] text-[11px] mt-0.5 space-x-2">
                      <span>Colour: <strong>{item.color}</strong></span>
                      <span>·</span>
                      <span>Size: <strong>{item.size}</strong></span>
                      <span>·</span>
                      <span>Qty: <strong>{item.quantity}</strong></span>
                    </div>
                    <span className="font-mono text-[10px] text-[#8C887F] block mt-0.5">
                      SKU: {item.sku}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-sans text-sm font-semibold text-[#141414] tnum block">
                      {item.totalAmountInr}
                    </span>
                    <span className="text-[10px] text-[#8C887F] tnum">
                      {item.unitPriceInr} each
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Delivery Details Snapshot */}
            <div className="p-4 bg-white border border-[#E5E0D8] text-xs space-y-1.5 mt-6">
              <div className="flex items-center gap-1.5 font-mono uppercase tracking-wider text-[#7A1C30] font-semibold mb-2">
                <MapPin size={14} />
                <span>Shipping Address Snapshot</span>
              </div>
              <p className="font-medium text-[#141414]">
                {order.shippingAddress.recipientName} ({order.shippingAddress.phone})
              </p>
              <p className="text-[#57534E]">
                {order.shippingAddress.addressLine1} {order.shippingAddress.addressLine2}
              </p>
              <p className="text-[#57534E]">
                {order.shippingAddress.city}, {order.shippingAddress.state} — {order.shippingAddress.postalCode}
              </p>
            </div>
          </div>

          {/* Financial Breakdown (Col 5) */}
          <div className="md:col-span-5 space-y-6">
            <div className="p-6 bg-white border border-[#E5E0D8] space-y-3">
              <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-[#141414] font-semibold pb-2 border-b border-[#E5E0D8]">
                Settlement Summary
              </h2>

              <div className="space-y-2 text-xs text-[#57534E]">
                <div className="flex justify-between">
                  <span>Gross Subtotal</span>
                  <span className="font-medium text-[#141414] tnum">{order.subtotalInr}</span>
                </div>

                {order.discountPaise > 0 && (
                  <div className="flex justify-between text-[#7A1C30]">
                    <span>Promotional Discount</span>
                    <span className="font-medium tnum">-{order.discountInr}</span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span>GST (12% Demonstration)</span>
                  <span className="font-medium text-[#141414] tnum">{order.taxInr}</span>
                </div>

                <div className="flex justify-between">
                  <span>Shipping Fee</span>
                  <span className="font-medium text-[#141414] tnum">
                    {order.shippingChargePaise === 0 ? 'Complimentary' : order.shippingChargeInr}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5E0D8] flex justify-between items-baseline">
                <span className="font-serif text-base text-[#141414]">
                  {isCod ? 'Total Payable on Delivery' : 'Total Paid'}
                </span>
                <span className="font-sans text-xl font-bold text-[#141414] tnum">
                  {order.totalAmountInr}
                </span>
              </div>
            </div>

            {/* Atelier Assurance */}
            <div className="p-4 bg-[#FAF7F2] border border-[#E5E0D8] space-y-2 text-[11px] text-[#6B6862]">
              <div className="flex items-center gap-2">
                <ShieldCheck size={14} className="text-[#7A1C30] shrink-0" />
                <span>Physical dispatch will occur within 2 business days</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck size={14} className="text-[#7A1C30] shrink-0" />
                <span>Physical inventory deduction occurs exclusively upon handover</span>
              </div>
            </div>

            <Link
              href="/products"
              className="w-full py-3.5 px-6 bg-[#141414] text-white flex items-center justify-center gap-2 text-xs font-mono uppercase tracking-[0.2em] hover:bg-[#7A1C30] transition-colors"
            >
              <span>Continue Browsing</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </StorefrontLayout>
  );
}
