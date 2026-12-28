'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChevronLeft, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import type { RetailOrderDetailDTO } from '@riverridge/shared-types';
import { getCsrfToken } from '@/lib/csrf';

export default function CancelOrderPage() {
  const params = useParams();
  const orderNumber = (params?.orderNumber as string) || '';

  const [order, setOrder] = useState<RetailOrderDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [reason, setReason] = useState('Ordered by mistake');
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!orderNumber) return;

    fetch(`/api/proxy/api/v1/customer/orders/${orderNumber}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.data) {
          setOrder(data.data);
        } else {
          setErrorNotice('Order not found or inaccessible.');
        }
      })
      .catch(() => setErrorNotice('Failed to communicate with server.'))
      .finally(() => setLoading(false));
  }, [orderNumber]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorNotice(null);

    try {
      const csrfToken = await getCsrfToken();
      const res = await fetch(`/api/proxy/api/v1/customer/orders/${orderNumber}/cancel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          reason,
          comments: comments.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorNotice(data?.error?.message || 'Failed to submit cancellation request.');
        return;
      }

      setSuccessNotice(data.data.message || 'Cancellation request submitted for review.');
    } catch {
      setErrorNotice('Network communication failure. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const isEligible = order && ['CONFIRMED', 'PROCESSING'].includes(order.orderStatus);

  if (loading) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-12 text-center space-y-3">
        <div className="w-6 h-6 border-2 border-[#141414] border-t-transparent animate-spin mx-auto" />
        <p className="font-mono text-xs uppercase text-[#6B6862]">Validating Cancellation Eligibility...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href={`/account/orders/${orderNumber}`}
        className="text-xs font-mono uppercase tracking-wider text-[#6B6862] hover:text-[#141414] flex items-center gap-1.5"
      >
        <ChevronLeft size={14} />
        <span>Back to Order Specification</span>
      </Link>

      <div className="bg-white border border-[#E5E0D8] p-6 sm:p-8 space-y-6">
        <div className="border-b border-[#E5E0D8] pb-4">
          <span className="font-mono text-[10px] uppercase text-[#7A1C30] font-bold block mb-1">
            Pre-Dispatch Cancellation Workflow
          </span>
          <h2 className="font-serif text-2xl text-[#141414]">Request Cancellation for {orderNumber}</h2>
          <p className="text-xs text-[#6B6862] font-sans mt-0.5">
            Cancellation requests are permitted prior to warehouse packaging and courier dispatch.
          </p>
        </div>

        {successNotice ? (
          <div className="p-6 bg-[#FAF7F2] border border-[#CBD5E1] space-y-4 text-center">
            <CheckCircle2 size={36} className="text-[#7A1C30] mx-auto" />
            <div className="space-y-1">
              <h3 className="font-serif text-xl text-[#141414]">Cancellation Request Recorded</h3>
              <p className="text-xs text-[#57534E] max-w-md mx-auto leading-relaxed">{successNotice}</p>
            </div>
            <div className="pt-2">
              <Link
                href={`/account/orders/${orderNumber}`}
                className="inline-block py-2.5 px-6 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30]"
              >
                Return to Order Details
              </Link>
            </div>
          </div>
        ) : !isEligible ? (
          <div className="p-6 bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-3">
            <div className="flex items-center gap-2 font-bold">
              <AlertCircle size={16} className="text-amber-700" />
              <span>Order Ineligible for Direct Cancellation</span>
            </div>
            <p className="leading-relaxed">
              Order {orderNumber} is currently in status <strong>{order?.orderStatus}</strong>.
              Orders that have entered carrier transit or delivery cannot be cancelled pre-dispatch.
              You may submit a return or exchange request once the shipment is delivered.
            </p>
            <Link
              href={`/account/orders/${orderNumber}`}
              className="inline-block font-mono text-[11px] uppercase tracking-wider text-[#7A1C30] font-bold underline"
            >
              Return to Order
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {errorNotice && (
              <div className="p-4 bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
                <AlertCircle size={16} className="text-red-600 shrink-0" />
                <span>{errorNotice}</span>
              </div>
            )}

            <div className="p-4 bg-[#FAF7F2] border border-[#E5E0D8] flex items-start gap-3 text-xs text-[#57534E]">
              <Info size={16} className="text-[#7A1C30] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="font-bold text-[#141414]">Operational Review Protocol:</span>
                <p className="leading-relaxed">
                  Submitting this request alerts our atelier fulfillment queue. Inventory commitments remain
                  protected until formal review by operations. For prepaid orders, simulated payment reversals
                  will be initiated upon approval.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="cancelReason" className="block text-xs font-mono uppercase tracking-wider text-[#141414] mb-1.5">
                  Reason for Cancellation *
                </label>
                <select
                  id="cancelReason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full p-2.5 text-xs border border-[#CBD5E1] bg-white text-[#141414] focus:outline-none focus:border-[#141414]"
                >
                  <option value="Ordered by mistake">Ordered by mistake</option>
                  <option value="Found alternative product">Found alternative product</option>
                  <option value="Need to change delivery address">Need to change delivery address</option>
                  <option value="Delivery timeframe too long">Delivery timeframe too long</option>
                  <option value="Other reason">Other reason</option>
                </select>
              </div>

              <div>
                <label htmlFor="cancelComments" className="block text-xs font-mono uppercase tracking-wider text-[#141414] mb-1.5">
                  Explanatory Comments (Optional)
                </label>
                <textarea
                  id="cancelComments"
                  rows={4}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Provide additional details for our atelier team..."
                  className="w-full p-2.5 text-xs border border-[#CBD5E1] bg-white text-[#141414] focus:outline-none focus:border-[#141414]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E5E0D8]">
              <Link
                href={`/account/orders/${orderNumber}`}
                className="py-2.5 px-5 bg-white border border-[#CBD5E1] text-xs font-mono uppercase tracking-wider text-[#141414] hover:bg-[#FAF7F2]"
              >
                Back
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="py-2.5 px-6 bg-red-700 text-white text-xs font-mono uppercase tracking-wider hover:bg-red-800 transition-colors cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Cancellation Request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
