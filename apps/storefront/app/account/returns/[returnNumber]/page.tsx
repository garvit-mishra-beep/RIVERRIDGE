'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ChevronLeft,
  AlertCircle,
  ShieldCheck,
  CreditCard,
} from 'lucide-react';
import type { ReturnRequestDTO } from '@riverridge/shared-types';

export default function ReturnDetailPage() {
  const params = useParams();
  const returnNumber = (params?.returnNumber as string) || '';

  const [returnReq, setReturnReq] = useState<ReturnRequestDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!returnNumber) return;

    fetch(`/api/proxy/api/v1/customer/returns/${returnNumber}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.data) {
          setReturnReq(data.data);
        } else {
          setErrorNotice('Return record not found or inaccessible.');
        }
      })
      .catch(() => setErrorNotice('Failed to communicate with after-sales server.'))
      .finally(() => setLoading(false));
  }, [returnNumber]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'REQUESTED':
        return 'bg-[#FFF8E1] text-[#B78103] border-[#FFE082]';
      case 'APPROVED':
        return 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]';
      case 'RECEIVED':
      case 'INSPECTED':
        return 'bg-[#E3F2FD] text-[#1565C0] border-[#BBDEFB]';
      case 'REFUNDED':
        return 'bg-[#E8F5E9] text-[#1B5E20] border-[#A5D6A7]';
      case 'REJECTED':
      case 'CANCELLED':
        return 'bg-[#FFEBEE] text-[#C62828] border-[#FFCDD2]';
      default:
        return 'bg-[#FAF7F2] text-[#6B6862] border-[#E5E0D8]';
    }
  };

  const getMilestoneIndex = (status: string) => {
    switch (status) {
      case 'REQUESTED':
        return 0;
      case 'APPROVED':
        return 1;
      case 'RECEIVED':
        return 2;
      case 'INSPECTED':
        return 3;
      case 'REFUNDED':
        return 4;
      default:
        return 0;
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-12 text-center space-y-3">
        <div className="w-6 h-6 border-2 border-[#141414] border-t-transparent animate-spin mx-auto" />
        <p className="font-mono text-xs uppercase text-[#6B6862]">Loading After-Sales Dossier...</p>
      </div>
    );
  }

  if (errorNotice || !returnReq) {
    return (
      <div className="space-y-4">
        <Link
          href="/account/returns"
          className="text-xs font-mono uppercase tracking-wider text-[#6B6862] hover:text-[#141414] flex items-center gap-1.5"
        >
          <ChevronLeft size={14} />
          <span>Back to After-Sales Records</span>
        </Link>
        <div className="bg-white border border-[#E5E0D8] p-8 text-center space-y-3">
          <AlertCircle size={24} className="mx-auto text-[#C53030]" />
          <p className="text-xs text-[#C53030]">{errorNotice || 'Return request not found.'}</p>
        </div>
      </div>
    );
  }

  const activeIndex = getMilestoneIndex(returnReq.status);
  const isExchange = returnReq.returnType === 'EXCHANGE';

  const milestones = [
    { title: 'Request Registered', desc: 'Customer initiated request' },
    { title: 'Pickup Authorized', desc: 'Reverse logistics assigned' },
    { title: 'Arrived at Facility', desc: 'Received at fulfillment center' },
    { title: 'Quality Inspection', desc: 'Garment condition verified' },
    {
      title: isExchange ? 'Replacement Dispatched' : 'Refund Released',
      desc: isExchange ? 'New garment on transit' : 'Credit returned to original source',
    },
  ];

  return (
    <div className="space-y-6">
      <Link
        href="/account/returns"
        className="text-xs font-mono uppercase tracking-wider text-[#6B6862] hover:text-[#141414] flex items-center gap-1.5"
      >
        <ChevronLeft size={14} />
        <span>Back to After-Sales Records</span>
      </Link>

      {/* Header card */}
      <div className="bg-white border border-[#E5E0D8] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5E0D8] pb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono text-[10px] uppercase text-[#7A1C30] font-bold">
                {isExchange ? 'Size Exchange Specification' : 'Return for Refund Specification'}
              </span>
              <span
                className={`text-[10px] font-mono uppercase px-2 py-0.5 border ${getStatusColor(
                  returnReq.status
                )}`}
              >
                {returnReq.status}
              </span>
            </div>
            <h1 className="font-serif text-2xl text-[#141414]">Reference {returnReq.returnNumber}</h1>
            <p className="text-xs text-[#6B6862] font-mono mt-0.5">
              Requested on{' '}
              {new Date(returnReq.requestedAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}{' '}
              for Order{' '}
              <Link
                href={`/account/orders/${returnReq.orderNumber}`}
                className="text-[#141414] underline hover:text-[#7A1C30]"
              >
                {returnReq.orderNumber}
              </Link>
            </p>
          </div>

          <div className="text-left sm:text-right font-mono text-xs text-[#6B6862] space-y-1">
            <p>Reason: <span className="text-[#141414]">{returnReq.reason}</span></p>
          </div>
        </div>

        {/* Milestone Tracker */}
        <div className="py-2">
          <span className="font-mono text-xs uppercase tracking-wider text-[#6B6862] block mb-6">
            Resolution Milestone Progress
          </span>
          <div className="relative">
            <div className="hidden sm:block absolute top-3 left-6 right-6 h-0.5 bg-[#E5E0D8] z-0" />
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-6 sm:gap-2 relative z-10">
              {milestones.map((m, idx) => {
                const isCompleted = idx <= activeIndex;
                const isCurrent = idx === activeIndex;

                return (
                  <div key={m.title} className="flex sm:flex-col items-start sm:items-center gap-3 sm:gap-2 text-left sm:text-center">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border text-[11px] font-mono font-bold ${
                        isCompleted
                          ? 'bg-[#141414] text-white border-[#141414]'
                          : 'bg-white text-[#6B6862] border-[#E5E0D8]'
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <div>
                      <p
                        className={`text-xs font-mono font-medium ${
                          isCurrent ? 'text-[#7A1C30]' : isCompleted ? 'text-[#141414]' : 'text-[#6B6862]'
                        }`}
                      >
                        {m.title}
                      </p>
                      <p className="text-[10px] text-[#6B6862] font-sans mt-0.5">{m.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Garment Items */}
        <div className="space-y-3 pt-4 border-t border-[#E5E0D8]">
          <span className="font-mono text-xs uppercase tracking-wider text-[#6B6862] block">
            Garment Units in Request
          </span>
          <div className="border border-[#E5E0D8] divide-y divide-[#E5E0D8]">
            {returnReq.items.map((item) => (
              <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-medium text-xs text-[#141414]">{item.productName}</p>
                  <p className="font-mono text-[11px] text-[#6B6862]">
                    SKU: {item.sku} • Units: {item.quantity} • Reported: {item.conditionReported || 'UNWORN_WITH_TAGS'}
                  </p>
                </div>
                {item.exchange && (
                  <div className="bg-[#FAF7F2] border border-[#E5E0D8] p-2.5 text-xs font-mono space-y-0.5 sm:text-right">
                    <p className="text-[10px] uppercase text-[#7A1C30] font-bold">Replacement Selection</p>
                    <p className="font-bold text-[#141414]">Size: {item.exchange.replacementSize}</p>
                    <p className="text-[10px] text-[#6B6862]">SKU: {item.exchange.replacementSku}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Refund Tracking (if any) */}
        {returnReq.refund && (
          <div className="space-y-3 pt-4 border-t border-[#E5E0D8]">
            <span className="font-mono text-xs uppercase tracking-wider text-[#6B6862] block">
              Settlement & Refund Transactions
            </span>
            <div className="border border-[#E5E0D8]">
              <div className="p-4 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <CreditCard size={16} className="text-[#6B6862]" />
                  <div>
                    <p className="font-mono font-medium text-[#141414]">{returnReq.refund.refundNumber}</p>
                    <p className="font-mono text-[10px] text-[#6B6862]">
                      Ref: {returnReq.refund.transactionReference || 'PROCESSED'}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono font-bold text-[#141414]">{returnReq.refund.amountInr}</p>
                  <span className="text-[10px] font-mono uppercase text-[#2E7D32] bg-[#E8F5E9] px-1.5 py-0.5 border border-[#C8E6C9]">
                    {returnReq.refund.status}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Patron Concierge Assistance */}
        <div className="p-4 bg-[#FAF7F2] border border-[#E5E0D8] flex items-start gap-3 text-xs text-[#6B6862]">
          <ShieldCheck size={18} className="text-[#7A1C30] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-medium text-[#141414]">Concierge Quality Guarantee</p>
            <p>
              Every return or exchange is handled under our dedicated quality supervision. If you have questions or require expedited courier scheduling, please reach out to our client concierge team at concierge@riverridge.in.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
