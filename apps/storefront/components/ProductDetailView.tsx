'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronRight, ShieldCheck, Truck, RotateCcw, Scissors } from 'lucide-react';
import type { PublicProductDetail } from '@riverridge/shared-types';
import { ProductImageGallery } from './ProductImageGallery';
import { VariantSelector } from './VariantSelector';
import { ProductCard } from './ProductCard';

interface ProductDetailViewProps {
  product: PublicProductDetail;
}

export function ProductDetailView({ product }: ProductDetailViewProps) {
  const [activeTab, setActiveTab] = useState<'fabric' | 'fit' | 'care' | 'dispatch'>('fabric');

  const primaryPrice = product.variants[0]?.priceInr || '₹0';
  const mrpPrice = product.variants[0]?.mrpInr;
  const hasDiscount = Boolean(mrpPrice && mrpPrice !== primaryPrice);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-6 sm:py-10">
      {/* 1. Breadcrumbs */}
      <nav aria-label="Breadcrumbs" className="mb-6 flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862]">
        <Link href="/" className="hover:text-[#7A1C30] transition-colors">
          Home
        </Link>
        <ChevronRight size={12} />
        <Link href="/products" className="hover:text-[#7A1C30] transition-colors">
          Catalogue
        </Link>
        <ChevronRight size={12} />
        <Link href={`/category/${product.category.slug}`} className="hover:text-[#7A1C30] transition-colors">
          {product.category.name}
        </Link>
        <ChevronRight size={12} />
        <span className="text-[#141414] font-semibold truncate max-w-[200px] sm:max-w-none">
          {product.name}
        </span>
      </nav>

      {/* 2. Main PDP Grid: Gallery on left, Details on right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 pb-16 border-b border-[#E5E0D8]">
        {/* Left Column: Image Gallery (Col 7) */}
        <div className="lg:col-span-7">
          <ProductImageGallery
            images={product.images}
            productName={product.name}
          />
        </div>

        {/* Right Column: Information, Pricing, Variants (Col 5) */}
        <div className="lg:col-span-5 flex flex-col justify-start">
          {/* Category & Brand Tag */}
          <div className="flex items-center justify-between text-xs font-mono uppercase tracking-[0.18em] text-[#7A1C30] mb-2">
            <span>{product.brand} · {product.category.name}</span>
            <span className="text-[#8C887F] font-sans">Indian Atelier</span>
          </div>

          {/* Product Title */}
          <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl text-[#141414] font-normal tracking-tight leading-tight mb-3">
            {product.name}
          </h1>

          {/* Pricing & MRP */}
          <div className="flex items-baseline gap-3 mb-6 pb-6 border-b border-[#E5E0D8]">
            <span className="font-sans text-xl sm:text-2xl text-[#141414] font-semibold tnum">
              {primaryPrice}
            </span>
            {hasDiscount && mrpPrice && (
              <span className="text-sm text-[#8C887F] line-through font-sans tnum">
                {mrpPrice}
              </span>
            )}
            <span className="text-[11px] text-[#6B6862] font-sans">
              (Inclusive of all taxes)
            </span>
          </div>

          {/* Editorial Description */}
          <div className="text-xs sm:text-sm text-[#57534E] leading-relaxed mb-8">
            <p>{product.description}</p>
          </div>

          {/* Interactive Variant Selection */}
          <VariantSelector
            productId={product.id}
            variants={product.variants}
            colors={product.colors}
            sizes={product.sizes}
            sizeGuide={product.sizeGuide}
            categoryName={product.category.name}
            productName={product.name}
          />

          {/* Value Propositions / Brand Assurance */}
          <div className="mt-8 pt-6 border-t border-[#E5E0D8] grid grid-cols-2 gap-4 text-xs text-[#57534E]">
            <div className="flex items-center gap-2.5">
              <Scissors size={16} className="text-[#7A1C30] shrink-0" />
              <span>Dedicated In-House Workshop</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Truck size={16} className="text-[#7A1C30] shrink-0" />
              <span>Complimentary Courier Across India</span>
            </div>
            <div className="flex items-center gap-2.5">
              <RotateCcw size={16} className="text-[#7A1C30] shrink-0" />
              <span>14-Day Tailoring Exchange</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck size={16} className="text-[#7A1C30] shrink-0" />
              <span>Ethical Traceable Craftsmanship</span>
            </div>
          </div>

          {/* Sartorial Details Tabs */}
          <div className="mt-10 border-t border-[#E5E0D8] pt-6">
            <div className="flex border-b border-[#E5E0D8] text-xs font-mono uppercase tracking-wider">
              <button
                type="button"
                onClick={() => setActiveTab('fabric')}
                className={`py-2 px-3 border-b-2 font-medium transition-colors cursor-pointer ${
                  activeTab === 'fabric'
                    ? 'border-[#7A1C30] text-[#7A1C30]'
                    : 'border-transparent text-[#6B6862] hover:text-[#141414]'
                }`}
              >
                Fabric
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('fit')}
                className={`py-2 px-3 border-b-2 font-medium transition-colors cursor-pointer ${
                  activeTab === 'fit'
                    ? 'border-[#7A1C30] text-[#7A1C30]'
                    : 'border-transparent text-[#6B6862] hover:text-[#141414]'
                }`}
              >
                Cut & Fit
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('care')}
                className={`py-2 px-3 border-b-2 font-medium transition-colors cursor-pointer ${
                  activeTab === 'care'
                    ? 'border-[#7A1C30] text-[#7A1C30]'
                    : 'border-transparent text-[#6B6862] hover:text-[#141414]'
                }`}
              >
                Care
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('dispatch')}
                className={`py-2 px-3 border-b-2 font-medium transition-colors cursor-pointer ${
                  activeTab === 'dispatch'
                    ? 'border-[#7A1C30] text-[#7A1C30]'
                    : 'border-transparent text-[#6B6862] hover:text-[#141414]'
                }`}
              >
                Dispatch
              </button>
            </div>

            <div className="py-4 text-xs text-[#57534E] leading-relaxed">
              {activeTab === 'fabric' && (
                <div>
                  <p className="font-medium text-[#141414] mb-1">
                    {product.fabricInfo || '100% Long-Staple Natural Cotton'}
                  </p>
                  <p>
                    Woven on precision looms for exceptional breathability, hand-feel, and structural integrity. Untreated with artificial stiffeners.
                  </p>
                </div>
              )}
              {activeTab === 'fit' && (
                <div>
                  <p className="font-medium text-[#141414] mb-1">
                    {product.fit || 'Contemporary Tailored Fit'}
                  </p>
                  <p>
                    Engineered with balanced shoulder pitch, generous back pleats for mobility, and a refined waist taper. Fits true to size.
                  </p>
                </div>
              )}
              {activeTab === 'care' && (
                <div>
                  <p className="font-medium text-[#141414] mb-1">
                    Garment Care Instructions
                  </p>
                  <p>
                    {product.careInstructions || 'Dry clean or gentle cold wash at 30°C. Line dry in shade. Warm iron while slightly damp.'}
                  </p>
                </div>
              )}
              {activeTab === 'dispatch' && (
                <div>
                  <p className="font-medium text-[#141414] mb-1">
                    Direct Dispatch From Factory
                  </p>
                  <p>
                    Each piece undergoes individual garment inspection before dispatch. Standard transit is 2–4 business days across India.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Related Products / Curated Pairings */}
      {product.relatedProducts && product.relatedProducts.length > 0 && (
        <section className="pt-16">
          <div className="flex items-baseline justify-between mb-8">
            <div>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#141414] font-normal tracking-tight">
                Curated Pairings
              </h2>
              <p className="text-xs text-[#6B6862] font-sans mt-1">
                Complementary garments from the RIVERRIDGE collection.
              </p>
            </div>
            <Link
              href={`/category/${product.category.slug}`}
              className="text-xs uppercase tracking-wider font-sans text-[#141414] hover:text-[#7A1C30] transition-colors font-medium"
            >
              View More in {product.category.name} →
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {product.relatedProducts.map((relProduct) => (
              <ProductCard key={relProduct.id} product={relProduct} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
