'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ShoppingBag, MapPin, Heart, RotateCcw, ArrowRight, PackageCheck } from 'lucide-react';
import type { CustomerDashboardDTO } from '@riverridge/shared-types';

export default function AccountOverviewPage() {
  const [dashboard, setDashboard] = useState<CustomerDashboardDTO | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/proxy/api/v1/customer/profile/dashboard')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.data) {
          setDashboard(data.data);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-8 text-center space-y-3">
        <div className="w-6 h-6 border-2 border-[#141414] border-t-transparent animate-spin mx-auto" />
        <p className="font-mono text-xs uppercase text-[#6B6862]">Loading Account Records...</p>
      </div>
    );
  }

  const statCards = [
    {
      title: 'Total Orders',
      value: dashboard?.totalOrdersCount ?? 0,
      href: '/account/orders',
      icon: ShoppingBag,
      sub: 'Archived & Active Purchases',
    },
    {
      title: 'Saved Addresses',
      value: dashboard?.savedAddressesCount ?? 0,
      href: '/account/addresses',
      icon: MapPin,
      sub: 'Verified Shipping Destinations',
    },
    {
      title: 'Saved in Wishlist',
      value: dashboard?.wishlistItemCount ?? 0,
      href: '/account/wishlist',
      icon: Heart,
      sub: 'Curated Wardrobe Pieces',
    },
    {
      title: 'Active Requests',
      value: dashboard?.activeReturnsCount ?? 0,
      href: '/account/returns',
      icon: RotateCcw,
      sub: 'Returns & Exchange Inquiries',
    },
  ];

  return (
    <div className="space-y-8">
      {/* 1. Metric Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              href={card.href}
              className="bg-white border border-[#E5E0D8] p-5 hover:border-[#141414] transition-all group cursor-pointer"
            >
              <div className="flex items-center justify-between text-[#7A1C30] mb-3">
                <Icon size={18} strokeWidth={1.5} />
                <ArrowRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <div className="font-serif text-3xl text-[#141414] font-normal">{card.value}</div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#141414] font-medium mt-1">
                {card.title}
              </div>
              <div className="text-[10px] text-[#8C887F] font-sans mt-0.5 truncate">{card.sub}</div>
            </Link>
          );
        })}
      </div>

      {/* 2. Recent Purchases & Status */}
      <div className="bg-white border border-[#E5E0D8] p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-4">
          <div>
            <h2 className="font-serif text-xl sm:text-2xl text-[#141414]">Recent Atelier Orders</h2>
            <p className="text-xs text-[#6B6862] font-sans mt-0.5">
              Live tracking and order histories sourced directly from the central database.
            </p>
          </div>
          <Link
            href="/account/orders"
            className="text-xs font-mono uppercase tracking-wider text-[#7A1C30] hover:underline font-semibold flex items-center gap-1"
          >
            <span>View All ({dashboard?.totalOrdersCount ?? 0})</span>
            <span>→</span>
          </Link>
        </div>

        {dashboard?.recentOrders && dashboard.recentOrders.length > 0 ? (
          <div className="space-y-4">
            {dashboard.recentOrders.map((order) => (
              <div
                key={order.id}
                className="border border-[#E5E0D8] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-[#141414] transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#141414] tracking-wider">
                      {order.orderNumber}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 uppercase tracking-wider border border-[#CBD5E1] bg-[#FAF7F2] text-[#141414]">
                      {order.orderStatus}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 uppercase tracking-wider bg-[#141414] text-white">
                      {order.paymentStatus}
                    </span>
                  </div>
                  <div className="text-xs text-[#57534E]">
                    {new Date(order.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}{' '}
                    · {order.totalQuantity} {order.totalQuantity === 1 ? 'garment' : 'garments'}
                  </div>
                  <div className="text-xs text-[#6B6862] font-sans truncate max-w-lg">
                    {order.items.map((i) => `${i.productName} (${i.size})`).join(', ')}
                  </div>
                </div>

                <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-t-0 pt-3 md:pt-0 border-[#E5E0D8]">
                  <div className="text-right">
                    <span className="text-[10px] font-mono uppercase text-[#8C887F] block">Amount Paid</span>
                    <span className="font-mono text-sm font-bold text-[#141414]">{order.totalAmountInr}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/account/orders/${order.orderNumber}/tracking`}
                      className="py-2 px-3 bg-[#FAF7F2] border border-[#CBD5E1] text-[11px] font-mono uppercase tracking-wider text-[#141414] hover:border-[#141414] transition-colors"
                    >
                      Track
                    </Link>
                    <Link
                      href={`/account/orders/${order.orderNumber}`}
                      className="py-2 px-3 bg-[#141414] text-white text-[11px] font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors"
                    >
                      Details
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 px-4 space-y-4 bg-[#FAF7F2] border border-dashed border-[#CBD5E1]">
            <PackageCheck size={36} className="text-[#8C887F] mx-auto stroke-1" />
            <div className="space-y-1">
              <h3 className="font-serif text-lg text-[#141414]">No Purchases Recorded Yet</h3>
              <p className="text-xs text-[#6B6862] max-w-sm mx-auto leading-relaxed">
                When you acquire garments from our atelier collections, your order receipts, delivery milestones,
                and care documentation will appear here.
              </p>
            </div>
            <Link
              href="/products"
              className="inline-block py-2.5 px-6 bg-[#141414] text-white text-xs font-mono uppercase tracking-widest hover:bg-[#7A1C30] transition-colors"
            >
              Curate Your First Order
            </Link>
          </div>
        )}
      </div>

      {/* 3. Atelier Patron Assurance Strip */}
      <div className="bg-[#FAF7F2] border border-[#E5E0D8] p-6 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-[#57534E]">
        <div className="space-y-1">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#7A1C30] font-bold block">
            Craftsmanship Warranty
          </span>
          <p className="leading-relaxed">
            Every garment is tailored in our own workshops using long-staple natural fibres and inspected by master tailors.
          </p>
        </div>
        <div className="space-y-1">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#7A1C30] font-bold block">
            7-Day Complimentary Exchange
          </span>
          <p className="leading-relaxed">
            Eligible delivered garments may be exchanged for alternative sizes with complimentary courier return.
          </p>
        </div>
        <div className="space-y-1">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#7A1C30] font-bold block">
            Data Ownership & Privacy
          </span>
          <p className="leading-relaxed">
            Your personal information, delivery snapshots, and measurements remain strictly encrypted and confidential.
          </p>
        </div>
      </div>
    </div>
  );
}
