import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { StorefrontLayout } from '@/components/StorefrontLayout';
import { ProductCard } from '@/components/ProductCard';
import { getCollectionBySlug } from '@/lib/api';

export const revalidate = 0;

interface CollectionDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: CollectionDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCollectionBySlug(slug);

  if (!data) {
    return { title: 'Collection Not Found — RIVERRIDGE' };
  }

  return {
    title: `${data.collection.name} Collection — RIVERRIDGE Menswear`,
    description: data.collection.description || `Explore the ${data.collection.name} collection.`,
  };
}

export default async function CollectionDetailPage({ params }: CollectionDetailPageProps) {
  const { slug } = await params;
  const data = await getCollectionBySlug(slug);

  if (!data) {
    notFound();
  }

  const { collection, products } = data;

  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-8 sm:py-12">
        {/* Collection Header Banner */}
        <div className="pb-8 border-b border-[#E5E0D8]">
          <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-3">
            <Link href="/" className="hover:text-[#7A1C30] transition-colors">
              Home
            </Link>
            <span>/</span>
            <Link href="/collections" className="hover:text-[#7A1C30] transition-colors">
              Collections
            </Link>
            <span>/</span>
            <span className="text-[#141414] font-semibold">{collection.name}</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8">
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#7A1C30] font-semibold block mb-1">
                Curated Series
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#141414] font-normal tracking-tight">
                {collection.name}
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] font-sans leading-relaxed mt-3 max-w-2xl">
                {collection.description || 'A cohesive curation of tailoring pieces designed to be worn in harmonious succession.'}
              </p>
            </div>

            <div className="lg:col-span-4 lg:text-right">
              <span className="inline-block border border-[#141414] px-4 py-2 text-xs font-mono uppercase tracking-wider text-[#141414]">
                {products.length} Garments in Collection
              </span>
            </div>
          </div>
        </div>

        {/* Products Grid */}
        <div className="mt-10">
          {products.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <div className="py-20 text-center border border-[#E5E0D8] bg-white p-8">
              <h3 className="font-serif text-xl text-[#141414] font-normal mb-2">
                Garments being prepared for this series
              </h3>
              <p className="text-xs text-[#6B6862] max-w-md mx-auto mb-6">
                Our workshop is currently finishing the batch for this curated collection.
              </p>
              <Link
                href="/collections"
                className="inline-block bg-[#141414] text-white px-6 py-2.5 text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors"
              >
                Back to All Collections
              </Link>
            </div>
          )}
        </div>
      </div>
    </StorefrontLayout>
  );
}
