'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, MoreHorizontal, Lock } from 'lucide-react';
import type { DashboardOrderRowDTO } from '@riverridge/shared-types';

interface RecentOrdersTableProps {
  orders: DashboardOrderRowDTO[];
  loading: boolean;
  isRestricted: boolean;
}

export function RecentOrdersTable({
  orders,
  loading,
  isRestricted,
}: RecentOrdersTableProps) {
  if (loading) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-5 sm:p-6 rounded-[4px] shadow-none h-72 animate-pulse flex flex-col justify-between">
        <div className="w-36 h-5 bg-[#E5E0D8] rounded" />
        <div className="w-full h-44 bg-[#F5F2ED] rounded" />
      </div>
    );
  }

  if (isRestricted) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-6 rounded-[4px] shadow-none h-72 flex flex-col items-center justify-center text-center">
        <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-800 flex items-center justify-center mb-3">
          <Lock size={18} />
        </div>
        <h3 className="text-sm font-semibold text-[#141414]">Recent Orders Restricted</h3>
        <p className="text-xs text-[#6B6862] mt-1 max-w-xs">
          Requires ORDERS_READ authority to view retail and wholesale customer purchase transactions.
        </p>
      </div>
    );
  }

  const getStatusPill = (status: string) => {
    switch (status) {
      case 'DELIVERED':
        return 'bg-emerald-50 text-emerald-900 border-emerald-200';
      case 'SHIPPED':
        return 'bg-sky-50 text-sky-900 border-sky-200';
      case 'PROCESSING':
      case 'CONFIRMED':
        return 'bg-amber-50 text-amber-900 border-amber-200';
      case 'CANCELLED':
      case 'RETURNED':
        return 'bg-rose-50 text-rose-900 border-rose-200';
      default:
        return 'bg-slate-50 text-slate-800 border-slate-200';
    }
  };

  return (
    <div className="bg-white border border-[#E5E0D8] p-5 sm:p-6 rounded-[4px] shadow-none flex flex-col justify-between">
      <div className="flex items-baseline justify-between mb-4">
        <div>
          <h2 className="font-serif text-lg text-[#141414] font-normal tracking-tight">
            Recent Orders
          </h2>
          <span className="text-[11px] text-[#6B6862]">
            Omnichannel retail direct and wholesale fulfillment stream
          </span>
        </div>
        <Link
          href="/orders"
          className="text-xs font-sans text-[#7A1C30] hover:underline flex items-center gap-1 font-medium"
        >
          <span>View All</span>
          <ArrowRight size={12} />
        </Link>
      </div>

      {/* High Contrast Table with Container Scroll */}
      <div className="overflow-x-auto w-full border border-[#E2E8F0] rounded-[2px]">
        <table className="w-full text-left text-xs min-w-[500px]">
          <thead>
            <tr className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-[#334155] font-semibold text-[11px] uppercase tracking-wider">
              <th className="py-2.5 px-3">Order ID</th>
              <th className="py-2.5 px-3">Customer / Channel</th>
              <th className="py-2.5 px-3">Amount</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Placed On</th>
              <th className="py-2.5 px-3 text-right"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {orders.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs text-[#8A8A8A]">
                  No orders recorded yet. Place an order on the customer storefront to see it live here!
                </td>
              </tr>
            ) : (
              orders.slice(0, 5).map((ord) => (
                <tr key={`${ord.orderType}-${ord.id}`} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="py-3 px-3 font-mono font-bold text-[#7A1C30]">
                    <div className="flex items-center gap-1.5">
                      <span>{ord.orderNumber}</span>
                      {ord.orderType === 'WHOLESALE' && (
                        <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300">
                          B2B
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-[#0F172A] font-medium">
                    {ord.customerOrBuyer}
                  </td>
                  <td className="py-3 px-3 font-semibold text-[#0F172A] tnum">
                    {ord.amountInr}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-[2px] text-[10px] font-bold uppercase tracking-wider border ${getStatusPill(
                        ord.status
                      )}`}
                    >
                      {ord.status}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[#475569] text-[11px] tnum">
                    {ord.date}
                  </td>
                  <td className="py-3 px-3 text-right text-[#64748B] hover:text-[#0F172A] cursor-pointer">
                    <Link href={`/orders`} aria-label={`View order ${ord.orderNumber}`}>
                      <MoreHorizontal size={14} />
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
