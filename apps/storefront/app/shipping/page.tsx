import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Truck, ShieldCheck, Clock } from 'lucide-react';
import { StorefrontLayout } from '@/components/StorefrontLayout';

export const metadata: Metadata = {
  title: 'Shipping & Delivery — RIVERRIDGE Menswear',
  description: 'Dispatch timelines, domestic shipping details, and garment handling standards.',
};

export default function ShippingPage() {
  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-16">
        <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-6">
          <Link href="/" className="hover:text-[#7A1C30] transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-[#141414] font-semibold">Shipping Information</span>
        </div>

        <div className="max-w-3xl mb-12">
          <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#7A1C30] font-semibold block mb-2">
            Logistics & Handling
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#141414] font-normal tracking-tight leading-tight mb-4">
            Direct Dispatch From Atelier
          </h1>
          <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
            Every garment ordered from RIVERRIDGE is packed in breathable unbleached cotton garment covers and dispatched directly from our workshop.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-16 border-b border-[#E5E0D8]">
          <div className="border border-[#CBD5E1] bg-white p-6 space-y-3">
            <Truck size={20} className="text-[#7A1C30]" />
            <h3 className="font-serif text-xl text-[#141414]">Complimentary Delivery</h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              We offer complimentary courier transit on all orders across India. No hidden handling or packaging surcharges.
            </p>
          </div>

          <div className="border border-[#CBD5E1] bg-white p-6 space-y-3">
            <Clock size={20} className="text-[#7A1C30]" />
            <h3 className="font-serif text-xl text-[#141414]">24-Hour Inspection</h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              In-stock pieces undergo final steam pressing and dimensional audit within 24 hours of order confirmation before handover to our courier.
            </p>
          </div>

          <div className="border border-[#CBD5E1] bg-white p-6 space-y-3">
            <ShieldCheck size={20} className="text-[#7A1C30]" />
            <h3 className="font-serif text-xl text-[#141414]">Insured Transit</h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              All dispatches are fully insured during transit with tamper-evident security sealing. Tracking links are provided upon handover.
            </p>
          </div>
        </div>

        <div className="pt-16 max-w-3xl space-y-6 text-xs text-[#57534E] leading-relaxed">
          <h3 className="font-serif text-2xl text-[#141414]">Estimated Transit Schedules</h3>
          <p>
            • <strong>Metropolitan Hubs (Delhi NCR, Mumbai, Bengaluru, Chennai, Kolkata):</strong> 2 to 3 business days from dispatch.
          </p>
          <p>
            • <strong>Tier 2 and Regional Centers:</strong> 3 to 5 business days from dispatch.
          </p>
          <p>
            • <strong>Pre-Order or Tailoring Modifications:</strong> Estimated dispatch timeline will be confirmed upon reservation.
          </p>
        </div>
      </div>
    </StorefrontLayout>
  );
}
