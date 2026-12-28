import React from 'react';
import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import { StorefrontLayout } from '@/components/StorefrontLayout';
import { ProductCard } from '@/components/ProductCard';
import { getFeaturedProducts, getNewInProducts, getCategories, getMerchandisingConfig } from '@/lib/api';

export const revalidate = 0; // Always fetch fresh database records

export default async function StorefrontHomePage() {
  const [featuredProducts, newInProducts, categories, merchandising] = await Promise.all([
    getFeaturedProducts(4),
    getNewInProducts(4),
    getCategories(),
    getMerchandisingConfig(),
  ]);

  const primaryCategories = [
    {
      id: 'shirts',
      slug: 'shirts',
      title: 'Shirts',
      subtitle: 'Oxford, poplin & relaxed linen',
      img: '/images/cat-shirts.jpg',
      count: categories.find((c) => c.slug === 'shirts')?.productCount || 20,
    },
    {
      id: 'trousers',
      slug: 'trousers',
      title: 'Trousers',
      subtitle: 'Tailored pleat & structured wool',
      img: '/images/cat-trousers.jpg',
      count: categories.find((c) => c.slug === 'trousers')?.productCount || 20,
    },
    {
      id: 't-shirts',
      slug: 't-shirts',
      title: 'T-Shirts & Polos',
      subtitle: 'Heavyweight Supima & fine piqué',
      img: '/images/cat-tshirts.jpg',
      count: categories.find((c) => c.slug === 't-shirts')?.productCount || 20,
    },
  ];

  return (
    <StorefrontLayout>
      {/* Campaign Banner from Merchandising Admin */}
      {merchandising.campaignBannerActive && merchandising.campaignBannerTitle && (
        <div
          data-testid="storefront-campaign-banner"
          className="w-full bg-[#141414] text-[#F5F2ED] border-b border-[#2E2D2B] px-4 py-2 text-center text-[11px] font-mono uppercase tracking-[0.16em]"
        >
          <span>{merchandising.campaignBannerTitle}</span>
          {merchandising.campaignBannerSubtitle && (
            <span className="ml-2 text-[#D6CFC4]">— {merchandising.campaignBannerSubtitle}</span>
          )}
        </div>
      )}

      {/* 1. Photography-Led Editorial Hero Banner */}
      <section className="relative w-full border-b border-[#E5E0D8] bg-[#EFE9DF] overflow-hidden">
        <div className="max-w-[1440px] mx-auto min-h-[500px] lg:min-h-[560px] grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Editorial Copy Block */}
          <div className="lg:col-span-5 px-6 sm:px-12 py-12 sm:py-20 flex flex-col justify-center bg-[#E6DFD3] z-10">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#7A1C30] font-semibold">
                {merchandising.heroEyebrow || 'Direct From Atelier'}
              </span>
            </div>

            <h1
              data-testid="storefront-hero-title"
              className="font-serif text-3xl sm:text-4xl lg:text-[44px] leading-[1.12] tracking-tight text-[#141414] font-normal"
            >
              {merchandising.heroTitle}
            </h1>
            
            <div className="w-12 h-[2px] bg-[#7A1C30] mt-5 mb-5" />

            <p className="font-sans text-sm sm:text-base text-[#57534E] leading-relaxed max-w-sm mb-8">
              {merchandising.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                href={merchandising.heroCtaHref || '/new-in'}
                className="inline-flex items-center gap-3 bg-[#141414] text-white px-7 py-3.5 text-xs font-mono uppercase tracking-[0.18em] hover:bg-[#7A1C30] transition-colors rounded-none select-none cursor-pointer"
              >
                <span>{merchandising.heroCtaLabel || 'Shop New In'}</span>
                <ArrowRight size={14} />
              </Link>
              <Link
                href="/products"
                className="inline-flex items-center gap-2 border border-[#141414] text-[#141414] px-6 py-3.5 text-xs font-mono uppercase tracking-[0.18em] hover:bg-[#141414] hover:text-white transition-colors"
              >
                <span>All Garments</span>
              </Link>
            </div>
          </div>

          {/* Right Clean Quiet Luxury Hero Photography */}
          <div className="lg:col-span-7 relative min-h-[360px] sm:min-h-[460px] bg-[#D8D0C2] overflow-hidden">
            <img
              src="/images/hero-model.jpg"
              alt="Refined tailored menswear in architectural setting"
              width={1200}
              height={900}
              fetchPriority="high"
              className="w-full h-full object-cover object-top sm:object-center"
            />
          </div>
        </div>
      </section>

      {/* 2. Shop by Category Section */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-12 sm:py-16 border-b border-[#E5E0D8]">
        <div className="flex items-baseline justify-between mb-8">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl text-[#141414] font-normal tracking-tight">
              Shop by Category
            </h2>
            <p className="text-xs text-[#6B6862] font-sans mt-1">
              Refined foundations crafted in our dedicated workshops.
            </p>
          </div>
          <Link
            href="/products"
            className="text-xs uppercase tracking-wider font-sans text-[#141414] hover:text-[#7A1C30] transition-colors flex items-center gap-1.5 font-medium"
          >
            <span>View All</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        {/* 3-Card Category Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-6">
          {primaryCategories.map((cat) => (
            <Link
              key={cat.id}
              href={`/category/${cat.slug}`}
              className="group relative aspect-[4/5] overflow-hidden bg-[#E5E0D8] border border-[#E5E0D8] block hover:border-[#141414] transition-colors"
            >
              <img
                src={cat.img}
                alt={cat.title}
                width={600}
                height={750}
                className="w-full h-full object-cover object-center group-hover:scale-104 transition-transform duration-500"
              />
              {/* Bottom typography scrim */}
              <div className="absolute inset-x-0 bottom-0 bg-black/50 p-5 pt-10 flex flex-col justify-end">
                <div className="flex items-baseline justify-between">
                  <span className="font-serif text-lg sm:text-xl font-normal text-white tracking-wide">
                    {cat.title}
                  </span>
                  <span className="text-[10px] font-mono text-white/80 uppercase">
                    {cat.count} Pieces
                  </span>
                </div>
                <span className="text-[11px] text-white/80 font-sans mt-0.5">
                  {cat.subtitle}
                </span>
              </div>
            </Link>
          ))}
        </div>

        {/* Curated Merchandising Perspectives */}
        <div className="mt-8 pt-5 border-t border-[#E5E0D8] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono uppercase tracking-[0.15em] text-[#6B6862]">
          <span>Curated Perspectives:</span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/new-in" className="text-[#141414] hover:text-[#7A1C30] transition-colors font-medium">
              New In (Autumn 26) →
            </Link>
            <Link href="/collections" className="text-[#141414] hover:text-[#7A1C30] transition-colors font-medium">
              Curated Collections (10 Series) →
            </Link>
          </div>
        </div>
      </section>

      {/* 3. Featured This Season Section (Live Database Products) */}
      <section id="featured" className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-12 sm:py-16 border-b border-[#E5E0D8]">
        <div className="flex items-baseline justify-between mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles size={14} className="text-[#7A1C30]" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#7A1C30] font-semibold">
                Curated Selection
              </span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl text-[#141414] font-normal tracking-tight">
              Featured This Season
            </h2>
            <p className="text-xs text-[#6B6862] font-sans mt-1">
              Essential pieces for daily distinction, live from our inventory.
            </p>
          </div>
          <Link
            href="/products"
            className="text-xs uppercase tracking-wider font-sans text-[#141414] hover:text-[#7A1C30] transition-colors flex items-center gap-1.5 font-medium"
          >
            <span>View All</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        {/* 4-Column Product Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {featuredProducts.length > 0 ? (
            featuredProducts.map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))
          ) : (
            <div className="col-span-full py-12 text-center text-xs text-[#6B6862]">
              Loading featured catalogue items...
            </div>
          )}
        </div>
      </section>

      {/* 4. Craftsmanship Narrative Banner */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-12 sm:py-16 border-b border-[#E5E0D8]">
        <div className="border border-[#E5E0D8] bg-[#F7F4EE] grid grid-cols-1 md:grid-cols-12 items-stretch overflow-hidden">
          <div className="md:col-span-5 relative min-h-[260px] bg-[#222]">
            <img
              src="/images/craftsmanship-sewing.jpg"
              alt="Artisan tailor sewing bespoke menswear on heavy machine"
              className="w-full h-full object-cover object-center grayscale contrast-125"
            />
          </div>

          <div className="md:col-span-7 p-6 sm:p-12 lg:p-14 flex flex-col justify-center">
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#7A1C30] font-semibold mb-2 block">
              Vertical Production Model
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl text-[#141414] font-normal tracking-tight mb-3">
              Made in Our Own Factory
            </h2>
            <p className="font-sans text-xs sm:text-sm text-[#57534E] leading-relaxed max-w-lg mb-6">
              From raw fabric inspection to final steam press, every garment is crafted in-house. Our integrated manufacturing MES tracks fabric batches, pattern cut records, and artisan inspection checkpoints.
            </p>
            <div>
              <Link
                href="/craftsmanship"
                className="inline-flex items-center gap-2 border border-[#141414] text-[#141414] px-6 py-2.5 text-xs font-mono uppercase tracking-[0.15em] hover:bg-[#141414] hover:text-white transition-colors"
              >
                <span>Our Craftsmanship</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. New In Arrivals Section */}
      {newInProducts.length > 0 && (
        <section className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-12 sm:py-16">
          <div className="flex items-baseline justify-between mb-8">
            <div>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#141414] font-normal tracking-tight">
                Fresh From The Workshop
              </h2>
              <p className="text-xs text-[#6B6862] font-sans mt-1">
                Recent tailoring dispatches across Shirts, Trousers, and Supima cottons.
              </p>
            </div>
            <Link
              href="/new-in"
              className="text-xs uppercase tracking-wider font-sans text-[#141414] hover:text-[#7A1C30] transition-colors flex items-center gap-1.5 font-medium"
            >
              <span>Explore New In</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {newInProducts.map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>
        </section>
      )}
    </StorefrontLayout>
  );
}
