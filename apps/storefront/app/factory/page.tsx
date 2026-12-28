import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { StorefrontLayout } from '@/components/StorefrontLayout';

export const metadata: Metadata = {
  title: 'Our Dedicated Factory — RIVERRIDGE Menswear',
  description: 'Inside our integrated manufacturing atelier and connected MES operations.',
};

export default function FactoryPage() {
  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-16">
        <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-6">
          <Link href="/" className="hover:text-[#7A1C30] transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-[#141414] font-semibold">Our Dedicated Factory</span>
        </div>

        {/* Header */}
        <div className="max-w-3xl mb-12">
          <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#7A1C30] font-semibold block mb-2">
            Integrated Manufacturing MES
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#141414] font-normal tracking-tight leading-tight mb-4">
            Where Craft Meets Digital Precision
          </h1>
          <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
            RIVERRIDGE does not merely sell garments; we engineer them. Our workshop combines traditional tailoring benches with a double-entry manufacturing execution platform.
          </p>
        </div>

        {/* Factory Image & Architecture */}
        <div className="relative aspect-[16/7] w-full bg-[#222] border border-[#CBD5E1] mb-16 overflow-hidden">
          <img
            src="/images/craftsmanship-sewing.jpg"
            alt="Artisans inside RIVERRIDGE factory"
            className="w-full h-full object-cover object-center grayscale contrast-125"
          />
        </div>

        {/* Manufacturing Stages */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pb-16 border-b border-[#E5E0D8]">
          <div className="border border-[#E5E0D8] bg-white p-6 space-y-2.5">
            <span className="font-mono text-xs text-[#7A1C30] font-bold">STAGE 01</span>
            <h4 className="font-serif text-lg text-[#141414]">Roll Auditing</h4>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Every bolt of raw fabric is inspected under high-CRI lighting for yarn slubs, dye unevenness, and gram-weight variance.
            </p>
          </div>

          <div className="border border-[#E5E0D8] bg-white p-6 space-y-2.5">
            <span className="font-mono text-xs text-[#7A1C30] font-bold">STAGE 02</span>
            <h4 className="font-serif text-lg text-[#141414]">Precision Cutting</h4>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Multi-ply cut plans are aligned strictly to the fabric grain line to eliminate post-wash twisting or uneven drape.
            </p>
          </div>

          <div className="border border-[#E5E0D8] bg-white p-6 space-y-2.5">
            <span className="font-mono text-xs text-[#7A1C30] font-bold">STAGE 03</span>
            <h4 className="font-serif text-lg text-[#141414]">Artisanal Stitching</h4>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Single-needle seams sewn at 18 stitches per inch. Collars are hand-set to collar bands with reinforced interlining.
            </p>
          </div>

          <div className="border border-[#E5E0D8] bg-white p-6 space-y-2.5">
            <span className="font-mono text-xs text-[#7A1C30] font-bold">STAGE 04</span>
            <h4 className="font-serif text-lg text-[#141414]">Final Inspection</h4>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Every completed piece is measured across 12 critical tolerance dimensions and hand-pressed before bagging.
            </p>
          </div>
        </div>

        {/* Worker Portal & Integrity Callout */}
        <div className="pt-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <h3 className="font-serif text-2xl text-[#141414]">
              Connected Shopfloor Tracking
            </h3>
            <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed max-w-2xl">
              Each garment SKU is tied to work orders within our central database. Machine operators, pattern cutters, and quality auditors log operations in real-time, providing total transparency from fabric roll receipt to final consumer dispatch.
            </p>
          </div>
          <div className="lg:col-span-4 lg:text-right">
            <Link
              href="/craftsmanship"
              className="inline-block border border-[#141414] px-6 py-3 text-xs font-mono uppercase tracking-wider hover:bg-[#141414] hover:text-white transition-colors"
            >
              Explore Craftsmanship →
            </Link>
          </div>
        </div>
      </div>
    </StorefrontLayout>
  );
}
