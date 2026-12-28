import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { StorefrontLayout } from '@/components/StorefrontLayout';
import { ProductCard } from '@/components/ProductCard';
import { FilterPanel } from '@/components/FilterPanel';
import { SortSelector } from '@/components/SortSelector';
import { Pagination } from '@/components/Pagination';
import { getFilterOptions, getProducts } from '@/lib/api';

export const revalidate = 0;

export const metadata: Metadata = {
  title: 'New In — Recent Dispatches — RIVERRIDGE Menswear',
  description: 'The latest sartorial dispatches from our workshop. Fresh arrivals across shirts, trousers, and cottons.',
};

interface NewInPageProps {
  searchParams: Promise<{
    category?: string;
    color?: string;
    size?: string;
    fit?: string;
    minPrice?: string;
    maxPrice?: string;
    sort?: string;
    page?: string;
  }>;
}

export default async function NewInPage({ searchParams }: NewInPageProps) {
  const resolvedSearchParams = await searchParams;

  const page = resolvedSearchParams.page ? parseInt(resolvedSearchParams.page, 10) : 1;
  const minPrice = resolvedSearchParams.minPrice ? parseInt(resolvedSearchParams.minPrice, 10) : undefined;
  const maxPrice = resolvedSearchParams.maxPrice ? parseInt(resolvedSearchParams.maxPrice, 10) : undefined;

  const [productsData, filterOptions] = await Promise.all([
    getProducts({
      category: resolvedSearchParams.category,
      color: resolvedSearchParams.color,
      size: resolvedSearchParams.size,
      fit: resolvedSearchParams.fit,
      minPrice,
      maxPrice,
      sort: resolvedSearchParams.sort || 'newest',
      page,
      limit: 12,
    }),
    getFilterOptions(resolvedSearchParams.category),
  ]);

  const { products, totalItems, totalPages } = productsData;

  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-8 sm:py-12">
        {/* Page Header */}
        <div className="pb-8 border-b border-[#E5E0D8]">
          <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-3">
            <Link href="/" className="hover:text-[#7A1C30] transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-[#141414] font-semibold">New Arrivals</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#7A1C30] font-semibold block mb-1">
                Autumn 2026 Season
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#141414] font-normal tracking-tight">
                New Arrivals
              </h1>
              <p className="text-xs text-[#6B6862] font-sans mt-1 max-w-xl">
                The newest pieces to leave our cutting tables and finishing presses. Fresh weaves, seasonal colourways, and refined silhouettes.
              </p>
            </div>

            <span className="text-xs font-mono uppercase text-[#7A1C30] tracking-wider shrink-0">
              Showing {products.length} of {totalItems} Garments
            </span>
          </div>
        </div>

        {/* Layout: Sidebar Filter + Product Grid */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <aside className="lg:col-span-3">
            <FilterPanel filterOptions={filterOptions} />
          </aside>

          <section className="lg:col-span-9">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E0D8] mb-6">
              <span className="text-xs font-mono uppercase text-[#6B6862]">
                Page {page} of {totalPages}
              </span>
              <SortSelector currentSort={resolvedSearchParams.sort} totalItems={totalItems} />
            </div>

            {products.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="py-20 text-center border border-[#E5E0D8] bg-white p-8">
                <h3 className="font-serif text-xl text-[#141414] font-normal mb-2">
                  No new arrivals match your selected criteria
                </h3>
                <p className="text-xs text-[#6B6862] max-w-md mx-auto mb-6">
                  Try adjusting filters to view the full workshop catalogue.
                </p>
                <Link
                  href="/products"
                  className="inline-block bg-[#141414] text-white px-6 py-2.5 text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors"
                >
                  View All Garments
                </Link>
              </div>
            )}

            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={totalItems}
            />
          </section>
        </div>
      </div>
    </StorefrontLayout>
  );
}
