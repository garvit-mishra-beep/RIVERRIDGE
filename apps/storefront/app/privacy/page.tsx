import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { StorefrontLayout } from '@/components/StorefrontLayout';

export const metadata: Metadata = {
  title: 'Privacy Policy — RIVERRIDGE Menswear',
  description: 'Our data protection commitments and customer privacy principles.',
};

export default function PrivacyPage() {
  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-16">
        <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-6">
          <Link href="/" className="hover:text-[#7A1C30] transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-[#141414] font-semibold">Privacy Policy</span>
        </div>

        <div className="max-w-3xl space-y-8 text-xs sm:text-sm text-[#57534E] leading-relaxed">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#141414] font-normal tracking-tight mb-4">
              Privacy & Data Protection Policy
            </h1>
            <p className="font-mono text-xs text-[#7A1C30]">
              Effective Date: January 2026 · Version 1.0
            </p>
          </div>

          <section className="space-y-3">
            <h3 className="font-serif text-xl text-[#141414]">1. Core Principles</h3>
            <p>
              RIVERRIDGE treats your personal data with the same integrity and restraint that governs our garments. We collect only what is necessary to fulfill orders, facilitate deliveries, and communicate relevant seasonal perspectives.
            </p>
          </section>

          <section className="space-y-3">
            <h3 className="font-serif text-xl text-[#141414]">2. Information We Collect</h3>
            <p>
              • Contact Information: Name, delivery address, telephone number, and email.
            </p>
            <p>
              • Transaction Data: Simulated payment records, order references, and garment sizing preferences.
            </p>
            <p>
              • Technical Data: IP address, browser type, and navigation logs used strictly for site performance and security diagnostics.
            </p>
          </section>

          <section className="space-y-3">
            <h3 className="font-serif text-xl text-[#141414]">3. Zero Commercial Data Brokering</h3>
            <p>
              RIVERRIDGE will never sell, rent, monetize, or disclose your personal information to third-party data brokers, advertising networks, or external marketers.
            </p>
          </section>

          <section className="space-y-3">
            <h3 className="font-serif text-xl text-[#141414]">4. Your Rights</h3>
            <p>
              You have the right to request access to the personal data we hold about you, request corrections, or request deletion of your customer records by contacting privacy@riverridge.internal.
            </p>
          </section>
        </div>
      </div>
    </StorefrontLayout>
  );
}
