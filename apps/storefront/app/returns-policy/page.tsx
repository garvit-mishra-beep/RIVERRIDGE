import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { RotateCcw, CheckCircle2, ShieldAlert } from 'lucide-react';
import { StorefrontLayout } from '@/components/StorefrontLayout';

export const metadata: Metadata = {
  title: 'Returns & Exchanges Policy — RIVERRIDGE Menswear',
  description: 'Our 14-day tailoring exchange and return policy.',
};

export default function ReturnsPolicyPage() {
  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-16">
        <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-6">
          <Link href="/" className="hover:text-[#7A1C30] transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-[#141414] font-semibold">Returns & Exchanges</span>
        </div>

        <div className="max-w-3xl mb-12">
          <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#7A1C30] font-semibold block mb-2">
            Satisfaction Guarantee
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#141414] font-normal tracking-tight leading-tight mb-4">
            14-Day Complimentary Exchange
          </h1>
          <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
            We want your RIVERRIDGE garments to fit with absolute precision. If a size or cut does not meet your expectations, we offer effortless exchanges.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-16 border-b border-[#E5E0D8]">
          <div className="border border-[#CBD5E1] bg-white p-6 space-y-3">
            <RotateCcw size={20} className="text-[#7A1C30]" />
            <h3 className="font-serif text-xl text-[#141414]">14-Day Window</h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Exchanges or return requests can be initiated within 14 calendar days of delivery receipt.
            </p>
          </div>

          <div className="border border-[#CBD5E1] bg-white p-6 space-y-3">
            <CheckCircle2 size={20} className="text-[#7A1C30]" />
            <h3 className="font-serif text-xl text-[#141414]">Original Condition</h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Garments must be unworn, unwashed, unaltered, and accompanied by all original atelier tags and cotton garment covers.
            </p>
          </div>

          <div className="border border-[#CBD5E1] bg-white p-6 space-y-3">
            <ShieldAlert size={20} className="text-[#7A1C30]" />
            <h3 className="font-serif text-xl text-[#141414]">Complimentary Pickup</h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Our courier will collect the package from your address at no additional shipping cost for exchanges.
            </p>
          </div>
        </div>

        <div className="pt-16 max-w-3xl space-y-6 text-xs text-[#57534E] leading-relaxed">
          <h3 className="font-serif text-2xl text-[#141414]">Return Process</h3>
          <p>
            1. <strong>Initiate:</strong> Contact our concierge desk or access your customer account (Phase 05) with your order number.
          </p>
          <p>
            2. <strong>Inspection:</strong> Once received back at our workshop, our quality control team inspects the garment within 48 hours.
          </p>
          <p>
            3. <strong>Resolution:</strong> Replacement size is dispatched promptly, or refund is credited back to your original payment method.
          </p>
        </div>
      </div>
    </StorefrontLayout>
  );
}
