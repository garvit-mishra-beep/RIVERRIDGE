'use client';

import React, { useState } from 'react';
import { Ruler, CheckCircle2, AlertCircle, ShoppingBag, Heart } from 'lucide-react';
import type {
  PublicProductVariant,
  PublicColorOption,
  PublicSizeGuide,
} from '@riverridge/shared-types';
import { SizeGuideModal } from './SizeGuideModal';
import { getCsrfToken } from '../lib/csrf';

interface VariantSelectorProps {
  productId?: string;
  variants: PublicProductVariant[];
  colors: PublicColorOption[];
  sizes: string[];
  sizeGuide?: PublicSizeGuide | null;
  categoryName: string;
  productName: string;
}

export function VariantSelector({
  productId,
  variants,
  colors,
  sizes,
  sizeGuide,
  categoryName,
  productName,
}: VariantSelectorProps) {
  // Default to first color and first size that exists
  const initialColor = colors[0]?.name || variants[0]?.color || '';
  const initialSize = sizes[0] || variants[0]?.size || '';

  const [selectedColor, setSelectedColor] = useState(initialColor);
  const [selectedSize, setSelectedSize] = useState(initialSize);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [addedNotice, setAddedNotice] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(false);

  const handleToggleWishlist = async () => {
    if (!productId || wishlistLoading) return;
    setWishlistLoading(true);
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
          body: JSON.stringify({
            productId,
            variantId: activeVariant?.id,
          }),
        });
      } else {
        res = await fetch(`/api/proxy/api/v1/customer/wishlist/items/${productId}`, {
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
      setIsWishlisted(!nextState);
    } finally {
      setWishlistLoading(false);
    }
  };

  // Find active variant
  const activeVariant = variants.find(
    (v) => v.color.toLowerCase() === selectedColor.toLowerCase() && v.size === selectedSize
  ) || variants.find((v) => v.color.toLowerCase() === selectedColor.toLowerCase()) || variants[0];

  // When color changes, check if selected size is available in that color; if not, keep selected size
  const isSelectedVariantInStock = activeVariant ? activeVariant.isInStock : false;

  const handleAddToBag = async () => {
    if (!activeVariant || !isSelectedVariantInStock || isAdding) return;

    setIsAdding(true);
    setErrorNotice(null);

    try {
      const csrfToken = await getCsrfToken();
      const res = await fetch('/api/proxy/api/v1/customer/cart/items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          variantId: activeVariant.id,
          quantity: 1,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data?.error?.message || 'Failed to add item to bag.');
      }

      setAddedNotice(true);
      window.dispatchEvent(new CustomEvent('cart-updated'));

      setTimeout(() => {
        setAddedNotice(false);
      }, 5000);
    } catch (err: any) {
      setErrorNotice(err.message || 'Could not add to bag.');
      setTimeout(() => {
        setErrorNotice(null);
      }, 5000);
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Color Selection */}
      <div>
        <div className="flex items-center justify-between text-xs mb-2.5">
          <span className="font-mono uppercase tracking-wider text-[#6B6862]">
            Colour: <strong className="text-[#141414] font-medium">{selectedColor}</strong>
          </span>
          <span className="text-[11px] text-[#8C887F]">
            {colors.length} {colors.length === 1 ? 'shade' : 'shades'} available
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {colors.map((color) => {
            const isSelected = selectedColor.toLowerCase() === color.name.toLowerCase();
            return (
              <button
                key={color.name}
                type="button"
                onClick={() => setSelectedColor(color.name)}
                aria-label={`Select color ${color.name}`}
                className={`flex items-center gap-2 px-3 py-2 border text-xs transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[#141414] bg-[#EFE9DF] text-[#141414] font-medium'
                    : 'border-[#CBD5E1] bg-white text-[#57534E] hover:border-[#141414]'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                  style={{ backgroundColor: color.hex }}
                />
                <span>{color.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Size Selection & Size Guide Modal Trigger */}
      <div>
        <div className="flex items-center justify-between text-xs mb-2.5">
          <span className="font-mono uppercase tracking-wider text-[#6B6862]">
            Size: <strong className="text-[#141414] font-medium">{selectedSize || 'Select'}</strong>
          </span>
          <button
            type="button"
            onClick={() => setIsSizeGuideOpen(true)}
            className="flex items-center gap-1.5 text-xs text-[#7A1C30] hover:text-[#5A1424] font-medium underline underline-offset-4 cursor-pointer"
          >
            <Ruler size={14} />
            <span>Sartorial Size Guide</span>
          </button>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {sizes.map((size) => {
            const isSelected = selectedSize === size;
            // Check stock for this size in current selected color
            const variantForSize = variants.find(
              (v) => v.color.toLowerCase() === selectedColor.toLowerCase() && v.size === size
            );
            const inStock = variantForSize ? variantForSize.isInStock : true;

            return (
              <button
                key={size}
                type="button"
                onClick={() => setSelectedSize(size)}
                aria-label={`Select size ${size}${!inStock ? ' (Sold Out)' : ''}`}
                className={`py-2.5 px-3 text-xs font-mono text-center border transition-all cursor-pointer relative ${
                  isSelected
                    ? 'border-[#141414] bg-[#141414] text-white font-bold'
                    : inStock
                    ? 'border-[#CBD5E1] bg-white text-[#141414] hover:border-[#141414]'
                    : 'border-[#E5E0D8] bg-[#F5F2ED] text-[#A8A29E] line-through'
                }`}
              >
                {size}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Real-Time Inventory & Dispatch Badge */}
      <div className="pt-1 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          {activeVariant?.availability === 'IN_STOCK' ? (
            <>
              <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
              <span className="text-emerald-800 font-medium">In Stock · Ready for workshop dispatch</span>
            </>
          ) : activeVariant?.availability === 'LOW_STOCK' ? (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
              <span className="text-amber-800 font-medium">Limited Quantity · Crafting next batch</span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
              <span className="text-red-700 font-medium">Sold Out in this configuration</span>
            </>
          )}
        </div>
        {activeVariant?.sku && (
          <span className="text-[11px] font-mono text-[#8C887F]">
            SKU: {activeVariant.sku}
          </span>
        )}
      </div>

      {/* 4. Add to Bag & Wishlist Affordances */}
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!isSelectedVariantInStock || isAdding}
            onClick={handleAddToBag}
            className={`flex-1 py-4 px-6 flex items-center justify-center gap-3 text-xs font-mono uppercase tracking-[0.2em] transition-all cursor-pointer ${
              isSelectedVariantInStock && !isAdding
                ? 'bg-[#141414] text-white hover:bg-[#7A1C30]'
                : 'bg-[#D6D3D1] text-[#78716C] cursor-not-allowed'
            }`}
          >
            <ShoppingBag size={16} />
            <span>
              {isAdding
                ? 'Adding to Bag...'
                : isSelectedVariantInStock
                ? 'Add to Bag'
                : 'Currently Unavailable'}
            </span>
          </button>

          {productId && (
            <button
              type="button"
              aria-label={isWishlisted ? 'Remove from Wishlist' : 'Save to Wishlist'}
              onClick={handleToggleWishlist}
              disabled={wishlistLoading}
              className={`p-4 border min-w-[52px] min-h-[52px] flex items-center justify-center transition-colors cursor-pointer ${
                isWishlisted
                  ? 'border-[#7A1C30] bg-[#7A1C30] text-white'
                  : 'border-[#141414] bg-white text-[#141414] hover:border-[#7A1C30] hover:text-[#7A1C30]'
              }`}
            >
              <Heart size={18} className={isWishlisted ? 'fill-white text-white' : ''} />
            </button>
          )}
        </div>

        {addedNotice && (
          <div className="p-3 bg-[#EAE4D8] border border-[#CBD5E1] text-xs text-[#141414] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-[#7A1C30] shrink-0" />
              <span>
                <strong>{productName}</strong> ({selectedColor}, {selectedSize}) added to bag.
              </span>
            </div>
            <a
              href="/bag"
              className="font-mono text-[11px] uppercase tracking-wider text-[#7A1C30] hover:underline font-semibold"
            >
              View Shopping Bag →
            </a>
          </div>
        )}

        {errorNotice && (
          <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
            <AlertCircle size={16} className="text-red-600 shrink-0" />
            <span>{errorNotice}</span>
          </div>
        )}
      </div>

      {/* 5. Size Guide Modal */}
      <SizeGuideModal
        isOpen={isSizeGuideOpen}
        onClose={() => setIsSizeGuideOpen(false)}
        sizeGuide={sizeGuide}
        categoryName={categoryName}
      />
    </div>
  );
}
