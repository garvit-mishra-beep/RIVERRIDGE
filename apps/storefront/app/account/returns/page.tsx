'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { RotateCcw, ArrowLeftRight, ChevronRight, Package, AlertCircle } from 'lucide-react';
import type { ReturnRequestDTO } from '@riverridge/shared-types';

export default function AccountReturnsPage() {
  const [returns, setReturns] = useState<ReturnRequestDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'ALL' | 'RETURN' | 'EXCHANGE'>('ALL');

  useEffect(() => {
    fetch('/api/proxy/api/v1/customer/returns')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data?.data)) {
          setReturns(data.data);
        } else {
          setErrorNotice('Failed to load after-sales records.');
        }
      })
      .catch(() => setErrorNotice('Network communication failure.'))
      .finally(() => setLoading(false));
  }, []);

  const filteredReturns = returns.filter((r) => {
    if (activeTab === 'RETURN') return r.returnType === 'RETURN_FOR_REFUND';
    if (activeTab === 'EXCHANGE') return r.returnType === 'EXCHANGE';
    return true;
  });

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5E0D8] pb-4">
        <div>
          <span className="font-mono text-[10px] uppercase text-[#7A1C30] font-bold tracking-wider block mb-1">
            Post-Purchase Concierge
          </span>
          <h1 className="font-serif text-2xl text-[#141414]">After-Sales Requests</h1>
          <p className="text-xs text-[#6B6862] font-sans mt-0.5">
            Track garment returns, size exchanges, inspection reports and refund disbursements.
          </p>
        </div>
        <Link
          href="/account/orders"
          className="self-start sm:self-auto px-4 py-2 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#333] transition-colors"
        >
          View Eligible Orders
        </Link>
      </div>

      {errorNotice && (
        <div className="p-4 bg-[#FFF5F5] border border-[#FED7D7] flex items-center gap-2.5 text-xs text-[#C53030]">
          <AlertCircle size={16} className="shrink-0" />
          <span>{errorNotice}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E5E0D8] pb-2 text-xs font-mono">
        <button
          onClick={() => setActiveTab('ALL')}
          className={`px-3 py-1.5 transition-colors ${
            activeTab === 'ALL'
              ? 'bg-[#141414] text-white'
              : 'text-[#6B6862] hover:text-[#141414] bg-[#FAF7F2]'
          }`}
        >
          All Requests ({returns.length})
        </button>
        <button
          onClick={() => setActiveTab('RETURN')}
          className={`px-3 py-1.5 transition-colors ${
            activeTab === 'RETURN'
              ? 'bg-[#141414] text-white'
              : 'text-[#6B6862] hover:text-[#141414] bg-[#FAF7F2]'
          }`}
        >
          Returns ({returns.filter((r) => r.returnType === 'RETURN_FOR_REFUND').length})
        </button>
        <button
          onClick={() => setActiveTab('EXCHANGE')}
          className={`px-3 py-1.5 transition-colors ${
            activeTab === 'EXCHANGE'
              ? 'bg-[#141414] text-white'
              : 'text-[#6B6862] hover:text-[#141414] bg-[#FAF7F2]'
          }`}
        >
          Size Exchanges ({returns.filter((r) => r.returnType === 'EXCHANGE').length})
        </button>
      </div>

      {loading ? (
        <div className="bg-white border border-[#E5E0D8] p-12 text-center space-y-3">
          <div className="w-6 h-6 border-2 border-[#141414] border-t-transparent animate-spin mx-auto" />
          <p className="font-mono text-xs uppercase text-[#6B6862]">Retrieving After-Sales Records...</p>
        </div>
      ) : filteredReturns.length === 0 ? (
        <div className="bg-white border border-[#E5E0D8] p-12 text-center space-y-4">
          <Package size={32} className="mx-auto text-[#6B6862]" />
          <div className="space-y-1">
            <h3 className="font-serif text-lg text-[#141414]">No After-Sales Requests Recorded</h3>
            <p className="text-xs text-[#6B6862] max-w-sm mx-auto">
              You have no active returns or size exchange requests. Need to return or exchange an item from a delivered order?
            </p>
          </div>
          <Link
            href="/account/orders"
            className="inline-block px-4 py-2 border border-[#E5E0D8] text-xs font-mono uppercase text-[#141414] hover:bg-[#FAF7F2]"
          >
            Review Delivered Orders
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReturns.map((req) => (
            <div
              key={req.id}
              className="bg-white border border-[#E5E0D8] p-6 space-y-4 hover:border-[#141414] transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#E5E0D8] pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-[#141414]">
                      {req.returnNumber}
                    </span>
                    <span
                      className={`text-[10px] font-mono uppercase px-2 py-0.5 border ${getStatusColor(
                        req.status
                      )}`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <div className="text-xs text-[#6B6862] font-mono flex items-center gap-2">
                    <span>
                      Order Ref:{' '}
                      <Link
                        href={`/account/orders/${req.orderNumber}`}
                        className="text-[#141414] underline hover:text-[#7A1C30]"
                      >
                        {req.orderNumber}
                      </Link>
                    </span>
                    <span>•</span>
                    <span>{new Date(req.requestedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono uppercase text-[#6B6862] flex items-center gap-1">
                    {req.returnType === 'EXCHANGE' ? (
                      <>
                        <ArrowLeftRight size={13} className="text-[#141414]" /> Size Exchange
                      </>
                    ) : (
                      <>
                        <RotateCcw size={13} className="text-[#7A1C30]" /> Return for Refund
                      </>
                    )}
                  </span>
                  <Link
                    href={`/account/returns/${req.returnNumber}`}
                    className="p-1 text-[#6B6862] hover:text-[#141414]"
                    title="View Request Details"
                  >
                    <ChevronRight size={18} />
                  </Link>
                </div>
              </div>

              {/* Items summary */}
              <div className="space-y-2">
                {req.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between text-xs">
                    <div className="space-y-0.5">
                      <p className="font-medium text-[#141414]">{item.productName}</p>
                      <p className="font-mono text-[11px] text-[#6B6862]">
                        SKU: {item.sku} • Qty: {item.quantity} • Reason: {item.reason}
                      </p>
                    </div>
                    {item.exchange && (
                      <span className="text-right font-mono text-[11px] text-[#141414] bg-[#FAF7F2] px-2 py-1 border border-[#E5E0D8]">
                        Replacement: Size {item.exchange.replacementSize}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[#E5E0D8] flex items-center justify-between text-[11px] font-mono text-[#6B6862]">
                <span>
                  {req.status === 'REQUESTED' && 'Awaiting concierge authorization & pickup scheduling.'}
                  {req.status === 'APPROVED' && 'Pickup authorized. Courier will collect your package.'}
                  {req.status === 'RECEIVED' && 'Package arrived at facility. Inspection in progress.'}
                  {req.status === 'INSPECTED' && 'Inspection complete. Processing settlement.'}
                  {req.status === 'REFUNDED' && 'Refund released to original payment source.'}
                </span>
                <Link
                  href={`/account/returns/${req.returnNumber}`}
                  className="text-[#141414] font-medium hover:underline uppercase tracking-wider"
                >
                  Inspect Timeline →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
