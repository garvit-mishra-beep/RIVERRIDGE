'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { AlertCircle, Landmark } from 'lucide-react';
import type { RefundRecordDTO } from '@riverridge/shared-types';

export default function AccountRefundsPage() {
  const [refunds, setRefunds] = useState<RefundRecordDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/proxy/api/v1/customer/refunds')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data?.data)) {
          setRefunds(data.data);
        } else {
          setErrorNotice('Failed to load refund disbursement records.');
        }
      })
      .catch(() => setErrorNotice('Network communication failure.'))
      .finally(() => setLoading(false));
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PROCESSED':
        return 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]';
      case 'PENDING':
        return 'bg-[#FFF8E1] text-[#B78103] border-[#FFE082]';
      case 'FAILED':
        return 'bg-[#FFEBEE] text-[#C62828] border-[#FFCDD2]';
      default:
        return 'bg-[#FAF7F2] text-[#6B6862] border-[#E5E0D8]';
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5E0D8] pb-4">
        <span className="font-mono text-[10px] uppercase text-[#7A1C30] font-bold tracking-wider block mb-1">
          Financial Settlements
        </span>
        <h1 className="font-serif text-2xl text-[#141414]">Refund Disbursements</h1>
        <p className="text-xs text-[#6B6862] font-sans mt-0.5">
          History of all settled and pending customer refunds released to original payment sources.
        </p>
      </div>

      {errorNotice && (
        <div className="p-4 bg-[#FFF5F5] border border-[#FED7D7] flex items-center gap-2.5 text-xs text-[#C53030]">
          <AlertCircle size={16} className="shrink-0" />
          <span>{errorNotice}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#E5E0D8] p-12 text-center space-y-3">
          <div className="w-6 h-6 border-2 border-[#141414] border-t-transparent animate-spin mx-auto" />
          <p className="font-mono text-xs uppercase text-[#6B6862]">Retrieving Settlement Records...</p>
        </div>
      ) : refunds.length === 0 ? (
        <div className="bg-white border border-[#E5E0D8] p-12 text-center space-y-4">
          <Landmark size={32} className="mx-auto text-[#6B6862]" />
          <div className="space-y-1">
            <h3 className="font-serif text-lg text-[#141414]">No Refund Records Found</h3>
            <p className="text-xs text-[#6B6862] max-w-sm mx-auto">
              There are no refund transactions logged for your account. Approved returns automatically disburse refunds here.
            </p>
          </div>
          <Link
            href="/account/orders"
            className="inline-block px-4 py-2 border border-[#E5E0D8] text-xs font-mono uppercase text-[#141414] hover:bg-[#FAF7F2]"
          >
            Review Orders
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {refunds.map((rf) => (
            <div
              key={rf.id}
              className="bg-white border border-[#E5E0D8] p-6 space-y-4 hover:border-[#141414] transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#E5E0D8] pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-[#141414]">
                      {rf.refundNumber}
                    </span>
                    <span
                      className={`text-[10px] font-mono uppercase px-2 py-0.5 border ${getStatusBadge(
                        rf.status
                      )}`}
                    >
                      {rf.status}
                    </span>
                  </div>
                  <div className="text-xs text-[#6B6862] font-mono flex items-center gap-2">
                    <span>
                      Order Ref:{' '}
                      <Link
                        href={`/account/orders/${rf.orderNumber}`}
                        className="text-[#141414] underline hover:text-[#7A1C30]"
                      >
                        {rf.orderNumber}
                      </Link>
                    </span>
                    {rf.returnNumber && (
                      <>
                        <span>•</span>
                        <span>
                          Return Ref:{' '}
                          <Link
                            href={`/account/returns/${rf.returnNumber}`}
                            className="text-[#141414] underline hover:text-[#7A1C30]"
                          >
                            {rf.returnNumber}
                          </Link>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="text-left sm:text-right">
                  <span className="font-mono text-lg font-bold text-[#141414] block">
                    {rf.amountInr}
                  </span>
                  <span className="text-[11px] font-mono text-[#6B6862]">
                    Via {rf.refundMethod.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-mono text-[#6B6862]">
                <div>
                  <span className="text-[10px] uppercase block text-[#999]">Initiated At</span>
                  <span className="text-[#141414]">
                    {new Date(rf.initiatedAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase block text-[#999]">Transaction Reference</span>
                  <span className="text-[#141414] truncate block">
                    {rf.transactionReference || 'BANK-DIRECT-TRANSFER'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase block text-[#999]">Disbursement Status</span>
                  <span className="text-[#141414]">
                    {rf.completedAt
                      ? `Settled on ${new Date(rf.completedAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}`
                      : 'Processing with banking partner'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
