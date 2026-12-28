'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Package, Filter, ArrowRight, RotateCcw, ChevronLeft, ChevronRight, CheckCircle2, AlertCircle } from 'lucide-react';
import type { RetailOrderSummaryDTO, PaginationMeta } from '@riverridge/shared-types';

export default function OrderHistoryPage() {
  const [orders, setOrders] = useState<RetailOrderSummaryDTO[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Buy Again state
  const [buyingAgain, setBuyingAgain] = useState<string | null>(null);
  const [buyAgainNotice, setBuyAgainNotice] = useState<string | null>(null);
  const [buyAgainError, setBuyAgainError] = useState<string | null>(null);

  const fetchOrders = (page: number, status: string) => {
    setLoading(true);
    const statusParam = status !== 'ALL' ? `&status=${status}` : '';
    fetch(`/api/proxy/api/v1/customer/orders?page=${page}&limit=10${statusParam}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.data) {
          setOrders(data.data);
          setPagination(data.meta?.pagination || null);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchOrders(currentPage, selectedStatus);
  }, [currentPage, selectedStatus]);

  const handleStatusChange = (status: string) => {
    setSelectedStatus(status);
    setCurrentPage(1);
  };

  const handleBuyAgain = async (orderNumber: string) => {
    setBuyingAgain(orderNumber);
    setBuyAgainNotice(null);
    setBuyAgainError(null);

    try {
      const res = await fetch(`/api/proxy/api/v1/customer/orders/${orderNumber}/buy-again`, {
        method: 'POST',
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setBuyAgainError(data?.error?.message || 'Failed to reorder items.');
        return;
      }

      setBuyAgainNotice(`Added ${data.data.totalAddedCount} eligible garments to your shopping bag.`);
      window.dispatchEvent(new CustomEvent('cart-updated'));
    } catch {
      setBuyAgainError('Network communication failure. Please retry.');
    } finally {
      setBuyingAgain(null);
    }
  };

  const statusFilters = ['ALL', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5E0D8] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E5E0D8] pb-4 gap-3">
          <div>
            <h2 className="font-serif text-2xl text-[#141414]">Atelier Order History</h2>
            <p className="text-xs text-[#6B6862] font-sans mt-0.5">
              Review your purchase archive, delivery documentation, and after-sales eligibility.
            </p>
          </div>
          <span className="font-mono text-xs text-[#7A1C30] font-bold">
            {pagination?.totalItems ?? 0} Total Orders
          </span>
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

        {buyAgainError && (
          <div className="p-4 bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
            <AlertCircle size={16} className="text-red-600 shrink-0" />
            <span>{buyAgainError}</span>
          </div>
        )}

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-mono uppercase text-[#8C887F] mr-1 flex items-center gap-1">
            <Filter size={12} />
            <span>Filter:</span>
          </span>
          {statusFilters.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => handleStatusChange(st)}
              className={`py-1.5 px-3 text-[11px] font-mono uppercase tracking-wider transition-all cursor-pointer ${
                selectedStatus === st
                  ? 'bg-[#141414] text-white font-bold'
                  : 'bg-[#FAF7F2] text-[#57534E] border border-[#CBD5E1] hover:border-[#141414]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {/* Orders List */}
        {loading ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-6 h-6 border-2 border-[#141414] border-t-transparent animate-spin mx-auto" />
            <p className="font-mono text-xs uppercase text-[#6B6862]">Retrieving Orders...</p>
          </div>
        ) : orders.length > 0 ? (
          <div className="space-y-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="border border-[#E5E0D8] p-5 space-y-4 hover:border-[#141414] transition-colors bg-white"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[#E5E0D8] gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-sm font-bold text-[#141414] tracking-wider">
                      {order.orderNumber}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 uppercase tracking-wider border border-[#CBD5E1] bg-[#FAF7F2] text-[#141414]">
                      {order.orderStatus}
                    </span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 uppercase tracking-wider ${
                        order.paymentStatus === 'PAID'
                          ? 'bg-[#141414] text-white'
                          : 'bg-[#7A1C30] text-white'
                      }`}
                    >
                      {order.paymentStatus}
                    </span>
                  </div>

                  <div className="text-xs font-mono text-[#8C887F]">
                    {new Date(order.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </div>
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1 text-xs text-[#57534E]">
                    <div className="font-medium text-[#141414]">
                      {order.totalQuantity} {order.totalQuantity === 1 ? 'Garment' : 'Garments'} ·{' '}
                      {order.itemCount} unique {order.itemCount === 1 ? 'style' : 'styles'}
                    </div>
                    <div className="text-[#6B6862] text-[11px] font-sans">
                      {order.items.map((i) => `${i.productName} (${i.size})`).join(', ')}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 pt-2 md:pt-0 border-t md:border-t-0 border-[#E5E0D8]">
                    <div className="text-left md:text-right mr-2">
                      <span className="text-[10px] font-mono uppercase text-[#8C887F] block">Total</span>
                      <span className="font-mono text-sm font-bold text-[#141414]">
                        {order.totalAmountInr}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={buyingAgain === order.orderNumber}
                      onClick={() => handleBuyAgain(order.orderNumber)}
                      className="py-2 px-3 border border-[#CBD5E1] bg-[#FAF7F2] text-[11px] font-mono uppercase tracking-wider text-[#141414] hover:border-[#141414] transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw size={12} />
                      <span>{buyingAgain === order.orderNumber ? 'Adding...' : 'Buy Again'}</span>
                    </button>

                    <Link
                      href={`/account/orders/${order.orderNumber}/tracking`}
                      className="py-2 px-3 border border-[#CBD5E1] bg-[#FAF7F2] text-[11px] font-mono uppercase tracking-wider text-[#141414] hover:border-[#141414] transition-colors"
                    >
                      Track
                    </Link>

                    <Link
                      href={`/account/orders/${order.orderNumber}`}
                      className="py-2 px-4 bg-[#141414] text-white text-[11px] font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors flex items-center gap-1"
                    >
                      <span>Details</span>
                      <ArrowRight size={12} />
                    </Link>
                  </div>
                </div>
              </div>
            ))}

            {/* Pagination Controls */}
            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-6 border-t border-[#E5E0D8]">
                <button
                  type="button"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className={`py-2 px-3 text-xs font-mono uppercase tracking-wider border flex items-center gap-1.5 ${
                    pagination.hasPrevPage
                      ? 'border-[#CBD5E1] bg-white text-[#141414] hover:border-[#141414] cursor-pointer'
                      : 'border-[#E5E0D8] bg-[#FAF7F2] text-[#A8A29E] cursor-not-allowed'
                  }`}
                >
                  <ChevronLeft size={14} />
                  <span>Previous</span>
                </button>

                <span className="font-mono text-xs text-[#57534E]">
                  Page {pagination.page} of {pagination.totalPages}
                </span>

                <button
                  type="button"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setCurrentPage((p) => p + 1)}
                  className={`py-2 px-3 text-xs font-mono uppercase tracking-wider border flex items-center gap-1.5 ${
                    pagination.hasNextPage
                      ? 'border-[#CBD5E1] bg-white text-[#141414] hover:border-[#141414] cursor-pointer'
                      : 'border-[#E5E0D8] bg-[#FAF7F2] text-[#A8A29E] cursor-not-allowed'
                  }`}
                >
                  <span>Next</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-12 px-4 space-y-4 bg-[#FAF7F2] border border-dashed border-[#CBD5E1]">
            <Package size={36} className="text-[#8C887F] mx-auto stroke-1" />
            <div className="space-y-1">
              <h3 className="font-serif text-lg text-[#141414]">No Orders Match Current Filter</h3>
              <p className="text-xs text-[#6B6862] max-w-sm mx-auto leading-relaxed">
                There are currently no orders in status &quot;{selectedStatus}&quot;. Reset your filter to inspect
                all past acquisitions.
              </p>
            </div>
            {selectedStatus !== 'ALL' && (
              <button
                type="button"
                onClick={() => handleStatusChange('ALL')}
                className="py-2 px-4 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
