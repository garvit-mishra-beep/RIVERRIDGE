import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { StorefrontLayout } from '@/components/StorefrontLayout';

export const metadata: Metadata = {
  title: 'About The House — RIVERRIDGE Menswear',
  description: 'The philosophy, heritage, and architectural tailoring vision behind RIVERRIDGE.',
};

export default function AboutPage() {
  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-16">
        {/* Breadcrumb */}
        <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-6">
          <Link href="/" className="hover:text-[#7A1C30] transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-[#141414] font-semibold">About RIVERRIDGE</span>
        </div>

        {/* Hero Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center pb-16 border-b border-[#E5E0D8]">
          <div className="lg:col-span-7 space-y-6">
            <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#7A1C30] font-semibold block">
              Architectural Tailoring · Indian Atelier
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#141414] font-normal tracking-tight leading-tight">
              Quiet Elegance Built from Seed to Garment
            </h1>
            <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
              RIVERRIDGE was conceived around a single foundational conviction: exceptional menswear requires uncompromising control over the physical means of production.
            </p>
            <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
              Unlike traditional fashion labels that outsource assembly across fragmented subcontractors, RIVERRIDGE operates its own dedicated cutting, tailoring, and garment finishing facilities. This vertical integration allows us to insist on floating canvas chest pieces, hand-turned collar points, and pure horn buttons without commercial dilution.
            </p>
          </div>

          <div className="lg:col-span-5 relative aspect-[4/5] bg-[#E5E0D8] border border-[#CBD5E1] overflow-hidden">
            <img
              src="/images/hero-model.jpg"
              alt="Tailoring atelier"
              className="w-full h-full object-cover object-center"
            />
          </div>
        </div>

        {/* 3 Pillars of RIVERRIDGE */}
        <div className="py-16 border-b border-[#E5E0D8] grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-3">
            <span className="font-mono text-xs text-[#7A1C30] font-bold">01 / FIBRE PROVENANCE</span>
            <h3 className="font-serif text-xl text-[#141414]">Natural Raw Materials</h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              We weave exclusively with long-staple Indian Supima cottons, breathable Irish linens, and superfine Australian Merino wools. Every yard is audited for tensile strength and hand-feel before cutting.
            </p>
          </div>

          <div className="space-y-3">
            <span className="font-mono text-xs text-[#7A1C30] font-bold">02 / VERTICAL EXECUTION</span>
            <h3 className="font-serif text-xl text-[#141414]">Dedicated Workshops</h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Our factory operates as a modern manufacturing execution system. Double-entry inventory controls ensure that every roll of fabric and finished batch is accounted for with artisanal precision.
            </p>
          </div>

          <div className="space-y-3">
            <span className="font-mono text-xs text-[#7A1C30] font-bold">03 / HONEST PRICING</span>
            <h3 className="font-serif text-xl text-[#141414]">Direct-to-Wardrobe</h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              By removing brand agents, retail distributors, and middleman markups, we deliver bespoke-grade garments at an honest, transparent commercial valuation.
            </p>
          </div>
        </div>

        {/* CTA */}
        <div className="pt-16 text-center space-y-6 max-w-xl mx-auto">
          <h2 className="font-serif text-2xl sm:text-3xl text-[#141414]">
            Experience The Collection
          </h2>
          <p className="text-xs text-[#6B6862] leading-relaxed">
            Discover our complete catalogue of shirts, trousers, and knitwear engineered for daily distinction.
          </p>
          <div>
            <Link
              href="/products"
              className="inline-block bg-[#141414] text-white px-8 py-3.5 text-xs font-mono uppercase tracking-widest hover:bg-[#7A1C30] transition-colors"
            >
              Explore Catalogue
            </Link>
          </div>
        </div>
      </div>
    </StorefrontLayout>
  );
}
