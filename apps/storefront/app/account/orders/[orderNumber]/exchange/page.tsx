'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChevronLeft, CheckCircle2, AlertCircle, Info, ShieldCheck } from 'lucide-react';
import type { ReturnEligibilityDTO, ReturnEligibilityItemDTO, ReturnRequestDTO } from '@riverridge/shared-types';
import { getCsrfToken } from '@/lib/csrf';

const EXCHANGE_REASONS = [
  { value: 'FIT_TOO_SMALL', label: 'Size too small — Need larger size' },
  { value: 'FIT_TOO_LARGE', label: 'Size too large — Need smaller size' },
  { value: 'SIZING_PREFERENCE', label: 'Alternative sizing or fit preference' },
];

export default function OrderExchangePage() {
  const params = useParams();
  const orderNumber = (params?.orderNumber as string) || '';

  const [eligibility, setEligibility] = useState<ReturnEligibilityDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [replacementVariantId, setReplacementVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [reason, setReason] = useState<string>('FIT_TOO_SMALL');
  const [comments, setComments] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [createdExchange, setCreatedExchange] = useState<ReturnRequestDTO | null>(null);

  useEffect(() => {
    if (!orderNumber) return;

    fetch(`/api/proxy/api/v1/customer/orders/${orderNumber}/returns/eligibility`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.data) {
          setEligibility(data.data);
          const firstEligible = data.data.items.find((i: ReturnEligibilityItemDTO) => i.isEligible);
          if (firstEligible) {
            setSelectedItemId(firstEligible.orderItemId);
            // Default replacement size to first alternative size if available
            const alt = firstEligible.availableSizes?.find(
              (s: any) => s.size !== firstEligible.size && s.isAvailable
            );
            if (alt) setReplacementVariantId(alt.variantId);
          }
        } else {
          setErrorNotice(data?.error?.message || 'Order exchange eligibility could not be verified.');
        }
      })
      .catch(() => setErrorNotice('Failed to communicate with exchange assessment server.'))
      .finally(() => setLoading(false));
  }, [orderNumber]);

  const selectedItem = eligibility?.items.find((i) => i.orderItemId === selectedItemId);

  const handleSelectItem = (orderItemId: string) => {
    setSelectedItemId(orderItemId);
    const item = eligibility?.items.find((i) => i.orderItemId === orderItemId);
    if (item) {
      setQuantity(1);
      const alt = item.availableSizes?.find((s) => s.size !== item.size && s.isAvailable);
      setReplacementVariantId(alt ? alt.variantId : '');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorNotice(null);

    if (!selectedItemId) {
      setErrorNotice('Please select a garment unit to exchange.');
      setSubmitting(false);
      return;
    }

    if (!replacementVariantId) {
      setErrorNotice('Please select your preferred replacement size.');
      setSubmitting(false);
      return;
    }

    try {
      const csrfToken = await getCsrfToken();
      const res = await fetch(`/api/proxy/api/v1/customer/orders/${orderNumber}/exchanges`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          orderItemId: selectedItemId,
          replacementVariantId,
          quantity,
          reason,
          comments: comments.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorNotice(data?.error?.message || 'Failed to submit exchange request.');
        return;
      }

      setCreatedExchange(data.data);
    } catch {
      setErrorNotice('Network communication failure. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-12 text-center space-y-3">
        <div className="w-6 h-6 border-2 border-[#141414] border-t-transparent animate-spin mx-auto" />
        <p className="font-mono text-xs uppercase text-[#6B6862]">Verifying Exchange Window & Sizing Availability...</p>
      </div>
    );
  }

  if (createdExchange) {
    const exchangeDetail = createdExchange.items[0]?.exchange;

    return (
      <div className="space-y-6">
        <div className="bg-white border border-[#E5E0D8] p-8 sm:p-12 text-center space-y-6">
          <div className="w-12 h-12 bg-[#FAF7F2] border border-[#E5E0D8] rounded-full flex items-center justify-center mx-auto text-[#7A1C30]">
            <CheckCircle2 size={24} />
          </div>
          <div className="space-y-2 max-w-lg mx-auto">
            <span className="font-mono text-[10px] uppercase text-[#7A1C30] font-bold tracking-wider">
              Exchange Request Registered
            </span>
            <h2 className="font-serif text-2xl text-[#141414]">Exchange Reference {createdExchange.returnNumber}</h2>
            <p className="text-xs text-[#6B6862] leading-relaxed">
              Your exchange request for order <span className="font-mono font-medium text-[#141414]">{orderNumber}</span> has been logged under status{' '}
              <span className="font-mono text-[10px] bg-[#FAF7F2] border border-[#E5E0D8] px-1.5 py-0.5 text-[#141414] uppercase">
                {createdExchange.status}
              </span>.
            </p>
            {exchangeDetail && (
              <p className="font-mono text-xs text-[#141414] mt-2">
                Requested Replacement: Size <span className="font-bold">{exchangeDetail.replacementSize}</span> ({exchangeDetail.replacementSku})
              </p>
            )}
          </div>

          <div className="bg-[#FAF7F2] border border-[#E5E0D8] p-4 max-w-md mx-auto text-left text-xs space-y-2 text-[#3D3B38]">
            <p className="font-medium text-[#141414] flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-[#7A1C30]" /> Next Steps & Instructions
            </p>
            <ul className="list-disc pl-4 space-y-1 text-[11px] text-[#6B6862]">
              <li>Keep original garment unworn with all tags and protective sleeves attached.</li>
              <li>Pickup courier will be assigned once our concierge reviews the request.</li>
              <li>Replacement garment will be prepared for dispatch upon physical receipt and verification at our warehouse.</li>
            </ul>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href={`/account/returns/${createdExchange.returnNumber}`}
              className="w-full sm:w-auto px-6 py-2.5 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#333] transition-colors"
            >
              View Exchange Specification
            </Link>
            <Link
              href="/account/orders"
              className="w-full sm:w-auto px-6 py-2.5 bg-white border border-[#E5E0D8] text-[#141414] text-xs font-mono uppercase tracking-wider hover:bg-[#FAF7F2] transition-colors"
            >
              Return to Order Dossier
            </Link>
          </div>
        </div>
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
            After-Sales Service — Complimentary Size Exchange
          </span>
          <h2 className="font-serif text-2xl text-[#141414]">Request Size Exchange for {orderNumber}</h2>
          <p className="text-xs text-[#6B6862] font-sans mt-0.5">
            Exchanges are available for alternative sizes of the same product within 7 days of delivery at no extra cost.
          </p>
        </div>

        {errorNotice && (
          <div className="p-4 bg-[#FFF5F5] border border-[#FED7D7] flex items-start gap-2.5 text-xs text-[#C53030]">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Exchange Request Notice</p>
              <p className="mt-0.5">{errorNotice}</p>
            </div>
          </div>
        )}

        {!eligibility?.isEligibleForReturn ? (
          <div className="p-6 bg-[#FAF7F2] border border-[#E5E0D8] text-center space-y-3">
            <Info size={24} className="mx-auto text-[#6B6862]" />
            <h3 className="font-serif text-lg text-[#141414]">Order Currently Ineligible for Size Exchange</h3>
            <p className="text-xs text-[#6B6862] max-w-md mx-auto leading-relaxed">
              This order status is currently <span className="font-mono text-[#141414]">{eligibility?.orderStatus}</span>. 
              Exchanges require verified courier delivery and must be submitted within the 7-day post-delivery inspection window.
            </p>
            <div className="pt-2">
              <Link
                href={`/account/orders/${orderNumber}`}
                className="inline-block px-4 py-2 border border-[#E5E0D8] text-xs font-mono uppercase text-[#141414] hover:bg-white"
              >
                Inspect Order Timeline
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-3">
              <span className="font-mono text-xs uppercase tracking-wider text-[#6B6862] block">
                1. Select Garment to Exchange
              </span>

              <div className="border border-[#E5E0D8] divide-y divide-[#E5E0D8]">
                {eligibility.items.map((item) => {
                  const isSelected = selectedItemId === item.orderItemId;

                  return (
                    <div
                      key={item.orderItemId}
                      onClick={() => item.isEligible && handleSelectItem(item.orderItemId)}
                      className={`p-4 transition-colors cursor-pointer ${
                        item.isEligible
                          ? isSelected
                            ? 'bg-[#FAF7F2] ring-1 ring-[#141414]'
                            : 'bg-white hover:bg-[#FAF7F2]'
                          : 'bg-[#FAFAFA] opacity-50 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="radio"
                          name="selectedOrderItem"
                          id={`radio-${item.orderItemId}`}
                          disabled={!item.isEligible}
                          checked={isSelected}
                          onChange={() => handleSelectItem(item.orderItemId)}
                          className="mt-1 h-4 w-4 border-[#E5E0D8] text-[#141414] focus:ring-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                            <span className="font-medium text-xs text-[#141414]">
                              {item.productName}
                            </span>
                            <span className="font-mono text-xs text-[#141414] font-medium">
                              {item.unitPriceInr}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] font-mono text-[#6B6862] mt-0.5">
                            <span>SKU: {item.sku}</span>
                            <span>•</span>
                            <span className="text-[#141414] font-semibold">Current Size: {item.size}</span>
                            <span>•</span>
                            <span>Color: {item.color}</span>
                          </div>

                          {!item.isEligible && (
                            <p className="text-[11px] text-[#C53030] mt-1 font-sans">
                              {item.ineligibilityReason}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {selectedItem && (
              <div className="space-y-4 pt-2">
                <span className="font-mono text-xs uppercase tracking-wider text-[#6B6862] block">
                  2. Choose Replacement Size for {selectedItem.productName}
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {selectedItem.availableSizes?.map((sizeOption) => {
                    const isCurrentSize = sizeOption.size === selectedItem.size;
                    const isChosen = replacementVariantId === sizeOption.variantId;

                    return (
                      <button
                        key={sizeOption.variantId}
                        type="button"
                        disabled={!sizeOption.isAvailable || isCurrentSize}
                        onClick={() => setReplacementVariantId(sizeOption.variantId)}
                        className={`p-3 text-left border text-xs font-mono transition-all ${
                          isChosen
                            ? 'border-[#141414] bg-[#141414] text-white'
                            : sizeOption.isAvailable && !isCurrentSize
                            ? 'border-[#E5E0D8] bg-white text-[#141414] hover:border-[#141414]'
                            : 'border-[#E5E0D8] bg-[#F5F5F5] text-[#999] cursor-not-allowed opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold">{sizeOption.size}</span>
                          {isCurrentSize ? (
                            <span className="text-[9px] uppercase tracking-wider">Current</span>
                          ) : !sizeOption.isAvailable ? (
                            <span className="text-[9px] uppercase tracking-wider">Out of Stock</span>
                          ) : (
                            <span className="text-[9px] uppercase tracking-wider text-[#2E7D32]">Available</span>
                          )}
                        </div>
                        <div className="text-[10px] mt-1 opacity-80">{sizeOption.sku}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-mono uppercase tracking-wider text-[#6B6862]">
                      Exchange Reason *
                    </label>
                    <select
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="w-full border border-[#E5E0D8] bg-white px-3 py-2 text-xs font-mono text-[#141414] rounded-none focus:outline-none focus:border-[#141414]"
                    >
                      {EXCHANGE_REASONS.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-mono uppercase tracking-wider text-[#6B6862]">
                      Quantity to Exchange
                    </label>
                    <select
                      value={quantity}
                      onChange={(e) => setQuantity(parseInt(e.target.value, 10))}
                      className="w-full border border-[#E5E0D8] bg-white px-3 py-2 text-xs font-mono text-[#141414] rounded-none focus:outline-none focus:border-[#141414]"
                    >
                      {Array.from({ length: selectedItem.eligibleQuantity }, (_, idx) => idx + 1).map((n) => (
                        <option key={n} value={n}>
                          {n} Unit{n > 1 ? 's' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-mono uppercase tracking-wider text-[#6B6862]">
                    Fit Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    placeholder="Specify any fit details or body measurement context..."
                    className="w-full border border-[#E5E0D8] bg-white p-3 text-xs text-[#141414] rounded-none focus:outline-none focus:border-[#141414]"
                  />
                </div>
              </div>
            )}

            <div className="p-4 bg-[#FAF7F2] border border-[#E5E0D8] text-xs space-y-1.5 text-[#6B6862]">
              <p className="font-mono text-[10px] uppercase text-[#141414] font-bold">
                Exchange Policy & Allocation
              </p>
              <p>
                Exchanges are strictly size-for-size within the exact same garment pattern. Replacement units are reserved at the warehouse once the returned unit is inspected. No price recalculation or fee is applied.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Link
                href={`/account/orders/${orderNumber}`}
                className="px-4 py-2 text-xs font-mono uppercase text-[#6B6862] hover:text-[#141414]"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={submitting || !replacementVariantId}
                className="px-6 py-2.5 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#333] transition-colors disabled:opacity-50"
              >
                {submitting ? 'Transmitting Request...' : 'Submit Exchange Request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
