import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { StorefrontLayout } from '@/components/StorefrontLayout';

export const metadata: Metadata = {
  title: 'Terms & Conditions — RIVERRIDGE Menswear',
  description: 'Legal terms and conditions governing the use of the RIVERRIDGE platform.',
};

export default function TermsPage() {
  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-16">
        <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-6">
          <Link href="/" className="hover:text-[#7A1C30] transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-[#141414] font-semibold">Terms & Conditions</span>
        </div>

        <div className="max-w-3xl space-y-8 text-xs sm:text-sm text-[#57534E] leading-relaxed">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#141414] font-normal tracking-tight mb-4">
              Terms & Conditions
            </h1>
            <p className="font-mono text-xs text-[#7A1C30]">
              Effective Date: January 2026 · Prototype Edition
            </p>
          </div>

          <section className="space-y-3">
            <h3 className="font-serif text-xl text-[#141414]">1. Platform Scope</h3>
            <p>
              This digital platform serves as the direct-to-consumer storefront for RIVERRIDGE, connected to our proprietary manufacturing execution system. All commercial offerings, prices, and inventory levels are subject to workshop availability.
            </p>
          </section>

          <section className="space-y-3">
            <h3 className="font-serif text-xl text-[#141414]">2. Prototype Notice</h3>
            <p>
              This application is an engineering demonstration platform. During Phase 04, customer browsing, catalog discovery, and stock checks are active. Financial checkouts and real currency payments are simulated and will be enabled in Phase 06.
            </p>
          </section>

          <section className="space-y-3">
            <h3 className="font-serif text-xl text-[#141414]">3. Intellectual Property</h3>
            <p>
              All garment designs, pattern cuts, editorial photography, typography layouts, and brand assets are the exclusive intellectual property of RIVERRIDGE. Unauthorised reproduction or commercial copying is strictly prohibited.
            </p>
          </section>

          <section className="space-y-3">
            <h3 className="font-serif text-xl text-[#141414]">4. Governing Jurisdiction</h3>
            <p>
              These terms are governed in accordance with the laws of India. Any disputes arising in connection with orders or services shall be subject to the exclusive jurisdiction of the courts of Bengaluru, Karnataka.
            </p>
          </section>
        </div>
      </div>
    </StorefrontLayout>
  );
}
