'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Truck, ChevronLeft, CheckCircle2, AlertCircle } from 'lucide-react';
import type { OrderTrackingDTO } from '@riverridge/shared-types';

export default function OrderTrackingPage() {
  const params = useParams();
  const orderNumber = (params?.orderNumber as string) || '';

  const [tracking, setTracking] = useState<OrderTrackingDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!orderNumber) return;

    fetch(`/api/proxy/api/v1/customer/orders/${orderNumber}/tracking`)
      .then((res) => {
        if (res.status === 404) {
          setErrorNotice('Order not found or tracking records unavailable.');
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data?.success && data?.data) {
          setTracking(data.data);
        } else if (!errorNotice) {
          setErrorNotice(data?.error?.message || 'Failed to retrieve courier tracking.');
        }
      })
      .catch(() => setErrorNotice('Network communication failure.'))
      .finally(() => setLoading(false));
  }, [orderNumber]);

  if (loading) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-12 text-center space-y-3">
        <div className="w-6 h-6 border-2 border-[#141414] border-t-transparent animate-spin mx-auto" />
        <p className="font-mono text-xs uppercase text-[#6B6862]">Retrieving Carrier Milestones...</p>
      </div>
    );
  }

  if (errorNotice || !tracking) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-12 text-center space-y-4">
        <AlertCircle size={36} className="text-[#7A1C30] mx-auto stroke-1" />
        <h2 className="font-serif text-2xl text-[#141414]">Tracking Dossier Unavailable</h2>
        <p className="text-xs text-[#57534E] max-w-md mx-auto">{errorNotice}</p>
        <Link
          href={`/account/orders/${orderNumber}`}
          className="inline-block py-2.5 px-6 bg-[#141414] text-white text-xs font-mono uppercase tracking-widest hover:bg-[#7A1C30]"
        >
          Return to Order
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back Link */}
      <Link
        href={`/account/orders/${orderNumber}`}
        className="text-xs font-mono uppercase tracking-wider text-[#6B6862] hover:text-[#141414] flex items-center gap-1.5"
      >
        <ChevronLeft size={14} />
        <span>Back to Order Specification</span>
      </Link>

      <div className="bg-white border border-[#E5E0D8] p-6 sm:p-8 space-y-8">
        {/* Header Ribbon */}
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-[#E5E0D8] gap-4">
          <div>
            <span className="font-mono text-[10px] uppercase text-[#7A1C30] font-bold block mb-1">
              Live Fulfillment Dossier
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl text-[#141414]">
              Tracking Order {tracking.orderNumber}
            </h2>
            <p className="text-xs text-[#6B6862] font-sans mt-0.5">
              Courier milestones sourced in real-time from the central warehouse management system.
            </p>
          </div>

          <div className="p-4 bg-[#FAF7F2] border border-[#CBD5E1] text-xs space-y-1 min-w-[240px]">
            <div className="flex justify-between">
              <span className="text-[#6B6862]">Carrier:</span>
              <span className="font-bold text-[#141414]">{tracking.carrierName || 'Express Logistics'}</span>
            </div>
            <div className="flex justify-between font-mono">
              <span className="text-[#6B6862]">Tracking No:</span>
              <span className="font-bold text-[#141414]">{tracking.trackingNumber || 'PENDING-ALLOCATION'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B6862]">Status:</span>
              <span className="font-mono text-[#7A1C30] font-bold">{tracking.orderStatus}</span>
            </div>
          </div>
        </div>

        {/* Milestone Timeline */}
        <div className="py-4">
          <div className="relative border-l-2 border-[#E5E0D8] ml-4 sm:ml-6 space-y-8 pb-4">
            {tracking.timeline.map((step) => {
              const isCompleted = step.status === 'COMPLETED';
              const isCurrent = step.status === 'CURRENT';

              return (
                <div key={step.stage} className="relative pl-6 sm:pl-8 group">
                  {/* Timeline Node Icon */}
                  <div
                    className={`absolute -left-[11px] top-0 w-5 h-5 rounded-full flex items-center justify-center border-2 transition-colors ${
                      isCompleted
                        ? 'bg-[#141414] border-[#141414] text-white'
                        : isCurrent
                        ? 'bg-[#7A1C30] border-[#7A1C30] text-white animate-pulse'
                        : 'bg-white border-[#CBD5E1] text-[#CBD5E1]'
                    }`}
                  >
                    {isCompleted ? (
                      <CheckCircle2 size={12} strokeWidth={2.5} />
                    ) : (
                      <div className="w-1.5 h-1.5 rounded-full bg-current" />
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-serif text-base font-medium ${
                          isCompleted || isCurrent ? 'text-[#141414]' : 'text-[#8C887F]'
                        }`}
                      >
                        {step.title}
                      </span>
                      {step.timestamp && (
                        <span className="text-[11px] font-mono text-[#8C887F]">
                          {new Date(step.timestamp).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                      {isCurrent && (
                        <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 bg-[#7A1C30] text-white font-bold">
                          Current Stage
                        </span>
                      )}
                    </div>

                    <p
                      className={`text-xs leading-relaxed max-w-xl ${
                        isCompleted || isCurrent ? 'text-[#57534E]' : 'text-[#A8A29E]'
                      }`}
                    >
                      {step.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Courier Assurance Strip */}
        <div className="bg-[#FAF7F2] border border-[#E5E0D8] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#57534E]">
          <div className="flex items-center gap-2">
            <Truck size={16} className="text-[#7A1C30] shrink-0" />
            <span>Dedicated courier handling with climate-controlled dispatch.</span>
          </div>
          <span className="font-mono text-[11px] text-[#8C887F]">Local Demonstration Tracking Simulator</span>
        </div>
      </div>
    </div>
  );
}
