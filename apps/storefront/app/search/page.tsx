import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Search } from 'lucide-react';
import { StorefrontLayout } from '@/components/StorefrontLayout';
import { ProductCard } from '@/components/ProductCard';
import { FilterPanel } from '@/components/FilterPanel';
import { SortSelector } from '@/components/SortSelector';
import { Pagination } from '@/components/Pagination';
import { searchProducts, getFilterOptions } from '@/lib/api';

export const revalidate = 0;

interface SearchPageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    color?: string;
    size?: string;
    fit?: string;
    sort?: string;
    page?: string;
  }>;
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const resolved = await searchParams;
  const q = resolved.q || '';
  return {
    title: q ? `Search: "${q}" — RIVERRIDGE Menswear` : 'Search Catalogue — RIVERRIDGE Menswear',
    description: `Search results for "${q}" across the RIVERRIDGE menswear catalogue.`,
  };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const resolvedSearchParams = await searchParams;
  const query = (resolvedSearchParams.q || '').trim();
  const page = resolvedSearchParams.page ? parseInt(resolvedSearchParams.page, 10) : 1;

  const [searchResult, filterOptions] = await Promise.all([
    query
      ? searchProducts(query, {
          category: resolvedSearchParams.category,
          color: resolvedSearchParams.color,
          size: resolvedSearchParams.size,
          sort: resolvedSearchParams.sort || 'newest',
          page,
          limit: 12,
        })
      : Promise.resolve({ products: [], totalItems: 0, totalPages: 1, page: 1 }),
    getFilterOptions(resolvedSearchParams.category),
  ]);

  const { products, totalItems, totalPages } = searchResult;

  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-8 sm:py-12">
        {/* Search Header */}
        <div className="pb-8 border-b border-[#E5E0D8]">
          <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-3">
            <Link href="/" className="hover:text-[#7A1C30] transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-[#141414] font-semibold">Search</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#141414] font-normal tracking-tight">
                {query ? `Search: “${query}”` : 'Search Catalogue'}
              </h1>
              <p className="text-xs text-[#6B6862] font-sans mt-1">
                {query
                  ? `Found ${totalItems} ${totalItems === 1 ? 'garment' : 'garments'} matching your query.`
                  : 'Enter keywords, fabric names, or product types in the search bar above.'}
              </p>
            </div>

            {query && (
              <span className="text-xs font-mono uppercase text-[#7A1C30] tracking-wider shrink-0">
                {totalItems} Search Results
              </span>
            )}
          </div>
        </div>

        {/* Layout: Filter + Results */}
        {query ? (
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
                    No results found for “{query}”
                  </h3>
                  <p className="text-xs text-[#6B6862] max-w-md mx-auto mb-6">
                    Check your spelling or try exploring popular categories like Oxford Shirts, Pleated Trousers, or Riviera Polos.
                  </p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <Link
                      href="/category/shirts"
                      className="border border-[#141414] px-4 py-2 text-xs font-mono uppercase hover:bg-[#141414] hover:text-white transition-colors"
                    >
                      Shirts
                    </Link>
                    <Link
                      href="/category/trousers"
                      className="border border-[#141414] px-4 py-2 text-xs font-mono uppercase hover:bg-[#141414] hover:text-white transition-colors"
                    >
                      Trousers
                    </Link>
                    <Link
                      href="/category/t-shirts"
                      className="border border-[#141414] px-4 py-2 text-xs font-mono uppercase hover:bg-[#141414] hover:text-white transition-colors"
                    >
                      T-Shirts
                    </Link>
                  </div>
                </div>
              )}

              <Pagination
                currentPage={page}
                totalPages={totalPages}
                totalItems={totalItems}
              />
            </section>
          </div>
        ) : (
          <div className="py-20 text-center">
            <Search size={32} className="mx-auto text-[#6B6862] mb-4" />
            <h3 className="font-serif text-2xl text-[#141414] font-normal mb-2">
              Explore Our Entire Collection
            </h3>
            <p className="text-xs text-[#6B6862] max-w-md mx-auto mb-6">
              Search by garment name, weave, colour (e.g. "Oxford", "Pleat", "Olive", "Supima").
            </p>
            <Link
              href="/products"
              className="inline-block bg-[#141414] text-white px-6 py-3 text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors"
            >
              Browse Complete Catalogue
            </Link>
          </div>
        )}
      </div>
    </StorefrontLayout>
  );
}
