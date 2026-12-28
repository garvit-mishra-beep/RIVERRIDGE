'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { getCsrfToken } from '../lib/csrf';
import type { PublicProductListItem } from '@riverridge/shared-types';

interface ProductCardProps {
  product: PublicProductListItem;
  className?: string;
}

export function ProductCard({ product, className = '' }: ProductCardProps) {
  const [selectedColor, setSelectedColor] = useState(product.colors[0]?.name || '');
  const [isWishlisted, setIsWishlisted] = useState(false);

  return (
    <div className={`group flex flex-col ${className}`}>
      {/* 3:4 Portrait Image Container */}
      <div className="relative aspect-[3/4] w-full bg-[#E5E0D8] overflow-hidden border border-[#E5E0D8] group-hover:border-[#141414] transition-colors">
        <Link href={`/products/${product.slug}`} className="block w-full h-full">
          <img
            src={product.primaryImage}
            alt={product.name}
            width={600}
            height={800}
            className="w-full h-full object-cover object-center group-hover:scale-103 transition-transform duration-500"
            loading="lazy"
          />
        </Link>

        {/* Wishlist Heart Button (Min 44px accessible touch target) */}
        <button
          type="button"
          aria-label={`Wishlist ${product.name}`}
          aria-pressed={isWishlisted}
          onClick={async (e) => {
            e.stopPropagation();
            const nextState = !isWishlisted;
            setIsWishlisted(nextState);

            try {
              const csrfToken = await getCsrfToken();
              let res: Response;
              if (nextState) {
                res = await fetch('/api/proxy/api/v1/customer/wishlist/items', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-Token': csrfToken,
                  },
                  body: JSON.stringify({ productId: product.id }),
                });
              } else {
                res = await fetch(`/api/proxy/api/v1/customer/wishlist/items/${product.id}`, {
                  method: 'DELETE',
                  headers: { 'X-CSRF-Token': csrfToken },
                });
              }
              if (!res.ok) {
                setIsWishlisted(!nextState);
                return;
              }
              window.dispatchEvent(new CustomEvent('wishlist-updated'));
            } catch {
              setIsWishlisted(!nextState); // Rollback on failure
            }
          }}
          className="absolute top-2.5 right-2.5 p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center bg-white/90 hover:bg-white text-[#141414] hover:text-[#7A1C30] transition-colors cursor-pointer border border-[#E5E0D8] z-10"
        >
          <Heart
            size={15}
            strokeWidth={1.5}
            className={isWishlisted ? 'fill-[#7A1C30] text-[#7A1C30]' : 'text-[#6B6862]'}
          />
        </button>

        {/* Out of Stock / Low Stock Indicator */}
        {!product.isInStock && (
          <div className="absolute bottom-2 left-2 bg-[#141414]/90 text-white text-[10px] font-mono uppercase px-2 py-0.5 tracking-wider">
            Sold Out
          </div>
        )}
      </div>

      {/* Product Information */}
      <div className="mt-3 flex flex-col flex-1">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
          <Link href={`/products/${product.slug}`} className="group-hover:text-[#7A1C30] transition-colors">
            <h3 className="font-sans text-xs sm:text-sm font-medium text-[#141414] line-clamp-1">
              {product.name}
            </h3>
          </Link>
          <div className="flex items-baseline gap-1.5 shrink-0">
            <span className="font-sans text-xs sm:text-sm text-[#141414] tnum font-semibold">
              {product.priceInr}
            </span>
            {product.hasDiscount && product.mrpInr && (
              <span className="text-[11px] text-[#8C887F] line-through tnum">
                {product.mrpInr}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between mt-0.5">
          <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#736F68] font-medium">
            {product.category.name}
          </span>
          {product.discountPercent && (
            <span className="text-[10px] font-mono text-[#7A1C30] font-semibold">
              Save {product.discountPercent}%
            </span>
          )}
        </div>

        {/* Interactive Colour Swatches */}
        {product.colors.length > 0 && (
          <div className="mt-2.5 flex items-center space-x-1.5">
            {product.colors.map((color) => {
              const isSelected = selectedColor === color.name;
              return (
                <button
                  key={color.name}
                  type="button"
                  aria-label={`Select ${color.name} color`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedColor(color.name);
                  }}
                  className={`w-3.5 h-3.5 rounded-full border transition-all cursor-pointer ${
                    isSelected ? 'ring-1 ring-[#141414] ring-offset-1 border-[#141414]' : 'border-[#CBD5E1]'
                  }`}
                  style={{ backgroundColor: color.hex }}
                  title={color.name}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
