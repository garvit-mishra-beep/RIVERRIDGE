import React from 'react';
import Link from 'next/link';
import { StorefrontLayout } from '@/components/StorefrontLayout';

export default function NotFound() {
  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-24 sm:py-32 text-center">
        <span className="font-mono text-xs uppercase tracking-[0.25em] text-[#7A1C30] font-semibold block mb-3">
          404 / ARCHIVE DISCONTINUED
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl text-[#141414] font-normal tracking-tight mb-4">
          This Garment Does Not Exist
        </h1>
        <p className="text-xs sm:text-sm text-[#57534E] max-w-md mx-auto leading-relaxed mb-8">
          The page or product you requested cannot be located in our workshop registry. It may have been archived or the URL may be imprecise.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/products"
            className="bg-[#141414] text-white px-7 py-3 text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors"
          >
            Browse Catalogue
          </Link>
          <Link
            href="/"
            className="border border-[#141414] text-[#141414] px-7 py-3 text-xs font-mono uppercase tracking-wider hover:bg-[#141414] hover:text-white transition-colors"
          >
            Return Home
          </Link>
        </div>
      </div>
    </StorefrontLayout>
  );
}
