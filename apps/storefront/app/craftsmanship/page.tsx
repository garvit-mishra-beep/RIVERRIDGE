import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { StorefrontLayout } from '@/components/StorefrontLayout';

export const metadata: Metadata = {
  title: 'Tailoring Craftsmanship — RIVERRIDGE Menswear',
  description: 'The architectural tailoring standards, floating canvassing, and hand-finished details of RIVERRIDGE.',
};

export default function CraftsmanshipPage() {
  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-16">
        <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-6">
          <Link href="/" className="hover:text-[#7A1C30] transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-[#141414] font-semibold">Tailoring Craftsmanship</span>
        </div>

        {/* Header */}
        <div className="max-w-3xl mb-12">
          <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#7A1C30] font-semibold block mb-2">
            Sartorial Standards
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#141414] font-normal tracking-tight leading-tight mb-4">
            The Anatomy of a RIVERRIDGE Garment
          </h1>
          <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
            True luxury is not defined by external branding or logos. It resides in the microscopic decisions made at the cutting table, the needle tension of the seamstress, and the behaviour of the cloth over decades of wear.
          </p>
        </div>

        {/* Craft Details Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pb-16 border-b border-[#E5E0D8]">
          <div className="border border-[#CBD5E1] bg-white p-8 space-y-4">
            <span className="text-xs font-mono uppercase tracking-wider text-[#7A1C30] font-semibold">
              Detail 01
            </span>
            <h3 className="font-serif text-2xl text-[#141414]">
              Single-Needle French Seams
            </h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              We insist on 18 stitches per inch sewn with single-needle machines. Raw fabric edges are fully encased within the seam, ensuring a clean interior that never frays, scratches the skin, or puckers after laundering.
            </p>
          </div>

          <div className="border border-[#CBD5E1] bg-white p-8 space-y-4">
            <span className="text-xs font-mono uppercase tracking-wider text-[#7A1C30] font-semibold">
              Detail 02
            </span>
            <h3 className="font-serif text-2xl text-[#141414]">
              Mother-of-Pearl & Horn Trims
            </h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Never plastic or synthetic resin. Our shirt collars and cuffs are fastened with 3.5mm thick Australian mother-of-pearl buttons; our tailored trousers feature genuine horn buttons cross-stitched with thermal-locked threads.
            </p>
          </div>

          <div className="border border-[#CBD5E1] bg-white p-8 space-y-4">
            <span className="text-xs font-mono uppercase tracking-wider text-[#7A1C30] font-semibold">
              Detail 03
            </span>
            <h3 className="font-serif text-2xl text-[#141414]">
              Curved Split Yoke Construction
            </h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              A bespoke tailoring hallmark. By cutting the back yoke in two halves on the bias, the shirt naturally flexes across the wearer’s shoulder blades during movement, providing unmatched freedom without excess fabric volume.
            </p>
          </div>

          <div className="border border-[#CBD5E1] bg-white p-8 space-y-4">
            <span className="text-xs font-mono uppercase tracking-wider text-[#7A1C30] font-semibold">
              Detail 04
            </span>
            <h3 className="font-serif text-2xl text-[#141414]">
              Curtain Waistband & Generous Inseams
            </h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Our trousers are built with a traditional 3-piece curtain waistband to prevent the shirt from untucking. We leave 2 inches of internal seam allowance for future adjustments by your master tailor.
            </p>
          </div>
        </div>

        {/* Bottom Editorial Callout */}
        <div className="pt-16 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="font-serif text-2xl text-[#141414]">
              Discover Our Shirt Collection
            </h3>
            <p className="text-xs text-[#6B6862] mt-1">
              Engineered with classic spread, button-down, and relaxed camp collars.
            </p>
          </div>
          <Link
            href="/category/shirts"
            className="bg-[#141414] text-white px-7 py-3 text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors shrink-0"
          >
            Explore Shirts →
          </Link>
        </div>
      </div>
    </StorefrontLayout>
  );
}
