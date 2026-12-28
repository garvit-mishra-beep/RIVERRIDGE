import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, Layers } from 'lucide-react';
import { StorefrontLayout } from '@/components/StorefrontLayout';
import { getCollections } from '@/lib/api';

export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Curated Collections — RIVERRIDGE Menswear',
  description: 'Themed sartorial collections across formal tailoring, linen essentials, and weekend leisure.',
};

export default async function CollectionsPage() {
  const collections = await getCollections();

  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-8 sm:py-16">
        {/* Page Header */}
        <div className="pb-10 border-b border-[#E5E0D8]">
          <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-3">
            <Link href="/" className="hover:text-[#7A1C30] transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-[#141414] font-semibold">Collections</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Layers size={16} className="text-[#7A1C30]" />
                <span className="text-xs font-mono uppercase tracking-widest text-[#7A1C30] font-semibold">
                  Curated Series
                </span>
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#141414] font-normal tracking-tight">
                Curated Collections
              </h1>
              <p className="text-xs sm:text-sm text-[#6B6862] font-sans mt-1 max-w-xl">
                Thematic groupings of our finest garments. Cohesive wardrobes built around specific occasions, climates, and sartorial sensibilities.
              </p>
            </div>

            <span className="text-xs font-mono uppercase text-[#7A1C30] tracking-wider shrink-0">
              {collections.length} Series Available
            </span>
          </div>
        </div>

        {/* Collections Grid (2 columns on md, 3 columns on xl) */}
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {collections.map((col) => (
            <Link
              key={col.id}
              href={`/collections/${col.slug}`}
              className="group border border-[#E5E0D8] bg-white flex flex-col justify-between hover:border-[#141414] transition-colors"
            >
              {/* Collection Image */}
              <div className="relative aspect-[16/10] bg-[#E5E0D8] overflow-hidden">
                <img
                  src={col.heroImage || '/images/hero-model.jpg'}
                  alt={col.name}
                  className="w-full h-full object-cover object-center group-hover:scale-104 transition-transform duration-500"
                />
                <div className="absolute top-3 right-3 bg-[#141414]/85 text-white text-[10px] font-mono px-2 py-0.5 uppercase tracking-wider">
                  {col.productCount} Garments
                </div>
              </div>

              {/* Collection Details */}
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-serif text-xl sm:text-2xl text-[#141414] font-normal group-hover:text-[#7A1C30] transition-colors">
                    {col.name}
                  </h3>
                  <p className="text-xs text-[#57534E] font-sans leading-relaxed mt-2 line-clamp-2">
                    {col.description || 'Curated tailoring ensemble engineered for distinct sartorial presence.'}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[#E5E0D8] flex items-center justify-between text-xs font-mono uppercase tracking-wider text-[#141414] group-hover:text-[#7A1C30]">
                  <span>Explore Series</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </StorefrontLayout>
  );
}
