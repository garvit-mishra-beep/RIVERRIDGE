'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChevronLeft, CheckCircle2, AlertCircle, Info, ShieldCheck } from 'lucide-react';
import type { ReturnEligibilityDTO, ReturnRequestDTO } from '@riverridge/shared-types';
import { getCsrfToken } from '@/lib/csrf';

const RETURN_REASONS = [
  { value: 'FIT_TOO_SMALL', label: 'Size too small / tight fit' },
  { value: 'FIT_TOO_LARGE', label: 'Size too large / loose fit' },
  { value: 'STYLE_NOT_AS_EXPECTED', label: 'Style or fabric not as expected' },
  { value: 'DEFECTIVE_OR_DAMAGED', label: 'Manufacturing defect or fabric flaw' },
  { value: 'WRONG_ITEM_SENT', label: 'Incorrect item or size received' },
  { value: 'CHANGED_MIND', label: 'Changed preference' },
];

export default function OrderReturnPage() {
  const params = useParams();
  const orderNumber = (params?.orderNumber as string) || '';

  const [eligibility, setEligibility] = useState<ReturnEligibilityDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [selectedItems, setSelectedItems] = useState<
    Record<string, { selected: boolean; quantity: number; reason: string }>
  >({});
  const [generalReason, setGeneralReason] = useState('FIT_TOO_SMALL');
  const [generalComments, setGeneralComments] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdReturn, setCreatedReturn] = useState<ReturnRequestDTO | null>(null);

  useEffect(() => {
    if (!orderNumber) return;

    fetch(`/api/proxy/api/v1/customer/orders/${orderNumber}/returns/eligibility`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.data) {
          setEligibility(data.data);
          const initialSelection: Record<string, { selected: boolean; quantity: number; reason: string }> = {};
          data.data.items.forEach((item: any) => {
            initialSelection[item.orderItemId] = {
              selected: false,
              quantity: item.eligibleQuantity > 0 ? 1 : 0,
              reason: 'FIT_TOO_SMALL',
            };
          });
          setSelectedItems(initialSelection);
        } else {
          setErrorNotice(data?.error?.message || 'Order return eligibility could not be verified.');
        }
      })
      .catch(() => setErrorNotice('Failed to communicate with return assessment server.'))
      .finally(() => setLoading(false));
  }, [orderNumber]);

  const handleToggleItem = (orderItemId: string) => {
    setSelectedItems((prev) => ({
      ...prev,
      [orderItemId]: {
        ...prev[orderItemId],
        selected: !prev[orderItemId]?.selected,
      },
    }));
  };

  const handleQuantityChange = (orderItemId: string, qty: number) => {
    setSelectedItems((prev) => ({
      ...prev,
      [orderItemId]: {
        ...prev[orderItemId],
        quantity: qty,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorNotice(null);

    const itemsToSubmit = Object.entries(selectedItems)
      .filter(([_, val]) => val.selected && val.quantity > 0)
      .map(([orderItemId, val]) => ({
        orderItemId,
        quantity: val.quantity,
        reason: val.reason || generalReason,
        conditionReported: 'UNWORN_WITH_TAGS',
      }));

    if (itemsToSubmit.length === 0) {
      setErrorNotice('Please select at least one garment unit for return.');
      setSubmitting(false);
      return;
    }

    try {
      const csrfToken = await getCsrfToken();
      const res = await fetch(`/api/proxy/api/v1/customer/orders/${orderNumber}/returns`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          reason: generalReason,
          comments: generalComments.trim() || undefined,
          items: itemsToSubmit,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorNotice(data?.error?.message || 'Failed to submit return request.');
        return;
      }

      setCreatedReturn(data.data);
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
        <p className="font-mono text-xs uppercase text-[#6B6862]">Verifying Return Window & Eligibility...</p>
      </div>
    );
  }

  if (createdReturn) {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-[#E5E0D8] p-8 sm:p-12 text-center space-y-6">
          <div className="w-12 h-12 bg-[#FAF7F2] border border-[#E5E0D8] rounded-full flex items-center justify-center mx-auto text-[#7A1C30]">
            <CheckCircle2 size={24} />
          </div>
          <div className="space-y-2 max-w-lg mx-auto">
            <span className="font-mono text-[10px] uppercase text-[#7A1C30] font-bold tracking-wider">
              Return Request Registered
            </span>
            <h2 className="font-serif text-2xl text-[#141414]">Return Reference {createdReturn.returnNumber}</h2>
            <p className="text-xs text-[#6B6862] leading-relaxed">
              Your return request for order <span className="font-mono font-medium text-[#141414]">{orderNumber}</span> has been logged under review status{' '}
              <span className="font-mono text-[10px] bg-[#FAF7F2] border border-[#E5E0D8] px-1.5 py-0.5 text-[#141414] uppercase">
                {createdReturn.status}
              </span>.
            </p>
          </div>

          <div className="bg-[#FAF7F2] border border-[#E5E0D8] p-4 max-w-md mx-auto text-left text-xs space-y-2 text-[#3D3B38]">
            <p className="font-medium text-[#141414] flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-[#7A1C30]" /> Next Steps & Instructions
            </p>
            <ul className="list-disc pl-4 space-y-1 text-[11px] text-[#6B6862]">
              <li>Keep garments folded in original packaging with all security tags intact.</li>
              <li>Our dispatch concierge will review and provide pickup authorization within 24-48 business hours.</li>
              <li>You can inspect live progress in your after-sales dashboard.</li>
            </ul>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href={`/account/returns/${createdReturn.returnNumber}`}
              className="w-full sm:w-auto px-6 py-2.5 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#333] transition-colors"
            >
              View Return Specification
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
            After-Sales Service — 7-Day Window
          </span>
          <h2 className="font-serif text-2xl text-[#141414]">Request Return for {orderNumber}</h2>
          <p className="text-xs text-[#6B6862] font-sans mt-0.5">
            Eligible unworn garments may be returned within 7 calendar days of verified courier delivery.
          </p>
        </div>

        {errorNotice && (
          <div className="p-4 bg-[#FFF5F5] border border-[#FED7D7] flex items-start gap-2.5 text-xs text-[#C53030]">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Return Request Notice</p>
              <p className="mt-0.5">{errorNotice}</p>
            </div>
          </div>
        )}

        {!eligibility?.isEligibleForReturn ? (
          <div className="p-6 bg-[#FAF7F2] border border-[#E5E0D8] text-center space-y-3">
            <Info size={24} className="mx-auto text-[#6B6862]" />
            <h3 className="font-serif text-lg text-[#141414]">Order Currently Ineligible for Returns</h3>
            <p className="text-xs text-[#6B6862] max-w-md mx-auto leading-relaxed">
              This order status is currently <span className="font-mono text-[#141414]">{eligibility?.orderStatus}</span>. 
              Returns require verified delivery status and must fall within the 7-day post-delivery inspection window.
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
                Select Garments for Return
              </span>

              <div className="border border-[#E5E0D8] divide-y divide-[#E5E0D8]">
                {eligibility.items.map((item) => {
                  const isChecked = !!selectedItems[item.orderItemId]?.selected;
                  const currentQty = selectedItems[item.orderItemId]?.quantity || 1;

                  return (
                    <div
                      key={item.orderItemId}
                      className={`p-4 transition-colors ${
                        item.isEligible ? (isChecked ? 'bg-[#FAF7F2]' : 'bg-white') : 'bg-[#FAFAFA] opacity-60'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          id={`item-${item.orderItemId}`}
                          disabled={!item.isEligible}
                          checked={isChecked}
                          onChange={() => handleToggleItem(item.orderItemId)}
                          className="mt-1 h-4 w-4 rounded-none border-[#E5E0D8] text-[#141414] focus:ring-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                            <label
                              htmlFor={`item-${item.orderItemId}`}
                              className="font-medium text-xs text-[#141414] cursor-pointer"
                            >
                              {item.productName}
                            </label>
                            <span className="font-mono text-xs text-[#141414] font-medium">
                              {item.unitPriceInr}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] font-mono text-[#6B6862] mt-0.5">
                            <span>SKU: {item.sku}</span>
                            <span>•</span>
                            <span>Size: {item.size}</span>
                            <span>•</span>
                            <span>Color: {item.color}</span>
                          </div>

                          {!item.isEligible ? (
                            <p className="text-[11px] text-[#C53030] mt-1 font-sans">
                              {item.ineligibilityReason}
                            </p>
                          ) : (
                            <div className="mt-2 flex items-center gap-4 text-xs">
                              <span className="text-[#6B6862]">
                                Eligible units: <span className="font-mono text-[#141414]">{item.eligibleQuantity}</span>
                              </span>
                              {isChecked && item.eligibleQuantity > 1 && (
                                <div className="flex items-center gap-1.5">
                                  <label htmlFor={`qty-${item.orderItemId}`} className="text-[#6B6862]">
                                    Return Quantity:
                                  </label>
                                  <select
                                    id={`qty-${item.orderItemId}`}
                                    value={currentQty}
                                    onChange={(e) => handleQuantityChange(item.orderItemId, parseInt(e.target.value, 10))}
                                    className="border border-[#E5E0D8] bg-white px-2 py-0.5 text-xs font-mono rounded-none"
                                  >
                                    {Array.from({ length: item.eligibleQuantity }, (_, idx) => idx + 1).map((n) => (
                                      <option key={n} value={n}>
                                        {n}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-mono uppercase tracking-wider text-[#6B6862]">
                  Primary Return Reason *
                </label>
                <select
                  value={generalReason}
                  onChange={(e) => setGeneralReason(e.target.value)}
                  className="w-full border border-[#E5E0D8] bg-white px-3 py-2 text-xs font-mono text-[#141414] rounded-none focus:outline-none focus:border-[#141414]"
                >
                  {RETURN_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-mono uppercase tracking-wider text-[#6B6862]">
                  Additional Inspection Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  value={generalComments}
                  onChange={(e) => setGeneralComments(e.target.value)}
                  placeholder="Provide any details regarding garment condition or specific issues observed..."
                  className="w-full border border-[#E5E0D8] bg-white p-3 text-xs text-[#141414] rounded-none focus:outline-none focus:border-[#141414]"
                />
              </div>
            </div>

            <div className="p-4 bg-[#FAF7F2] border border-[#E5E0D8] text-xs space-y-1.5 text-[#6B6862]">
              <p className="font-mono text-[10px] uppercase text-[#141414] font-bold">
                Return Condition Guidelines
              </p>
              <p>
                Returned items must remain unwashed, unworn, and unaltered with all original tags attached. Upon receipt at our facility, garments undergo a formal physical inspection before refund release.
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
                disabled={submitting}
                className="px-6 py-2.5 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#333] transition-colors disabled:opacity-50"
              >
                {submitting ? 'Transmitting Request...' : 'Submit Return Request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
