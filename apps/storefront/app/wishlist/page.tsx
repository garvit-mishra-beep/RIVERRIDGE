'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { StorefrontLayout } from '../../components/StorefrontLayout';
import { Heart, ShoppingBag, Trash2, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { getCsrfToken } from '../../lib/csrf';
import type { WishlistSummaryDTO, WishlistItemDTO } from '@riverridge/shared-types';

export default function WishlistPage() {
  const [wishlist, setWishlist] = useState<WishlistSummaryDTO | null>(null);
  const [loading, setLoading] = useState(true);

  // Size Picker Modal state for "Move to Bag"
  const [sizePickerItem, setSizePickerItem] = useState<WishlistItemDTO | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [movingToBag, setMovingToBag] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const fetchWishlist = () => {
    fetch('/api/proxy/api/v1/customer/wishlist')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.data) {
          setWishlist(data.data);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchWishlist();
  }, []);

  const handleRemove = async (productId: string) => {
    try {
      const csrfToken = await getCsrfToken();
      const res = await fetch(`/api/proxy/api/v1/customer/wishlist/items/${productId}`, {
        method: 'DELETE',
        headers: { 'X-CSRF-Token': csrfToken },
      });
      const data = await res.json();
      if (data?.success) {
        setWishlist(data.data);
        window.dispatchEvent(new CustomEvent('wishlist-updated'));
      }
    } catch {
      setErrorNotice('Failed to remove item from wishlist.');
    }
  };

  const handleOpenMoveToBag = async (item: WishlistItemDTO) => {
    setNotice(null);
    setErrorNotice(null);

    // If item only has 1 size or already has variant resolved
    if (item.availableSizes.length === 1) {
      await executeMoveToBag(item, item.availableSizes[0]);
    } else if (item.availableSizes.length > 1) {
      setSelectedSize(item.availableSizes[0]);
      setSizePickerItem(item);
    } else {
      setErrorNotice(`${item.productName} is currently sold out in all sizes.`);
    }
  };

  const executeMoveToBag = async (item: WishlistItemDTO, size: string) => {
    setMovingToBag(true);
    setErrorNotice(null);

    try {
      // First fetch product to find variant ID for this size
      const prodRes = await fetch(`/api/proxy/api/v1/public/products/${item.slug}`);
      const prodData = await prodRes.json();
      const variant = prodData?.data?.variants?.find((v: any) => v.size === size);

      if (!variant) {
        setErrorNotice(`Could not locate active SKU for size ${size}.`);
        setMovingToBag(false);
        return;
      }

      const csrfToken = await getCsrfToken();
      const res = await fetch('/api/proxy/api/v1/customer/wishlist/move-to-bag', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          productId: item.productId,
          variantId: variant.id,
          quantity: 1,
          removeFromWishlist: true,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorNotice(data?.error?.message || 'Failed to move item to shopping bag.');
        return;
      }

      setNotice(`${item.productName} (Size ${size}) added to your shopping bag.`);
      setSizePickerItem(null);
      fetchWishlist();
      window.dispatchEvent(new CustomEvent('cart-updated'));
      window.dispatchEvent(new CustomEvent('wishlist-updated'));
    } catch {
      setErrorNotice('Network communication failure. Please retry.');
    } finally {
      setMovingToBag(false);
    }
  };

  return (
    <StorefrontLayout>
      <div className="min-h-screen bg-[#FAF7F2] text-[#141414] py-8 sm:py-12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
          {/* Header */}
          <div className="border-b border-[#E5E0D8] pb-6 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#7A1C30] font-semibold">
                Saved Curations
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#141414] tracking-tight mt-1">
                Your Atelier Wishlist
              </h1>
              <p className="text-xs text-[#6B6862] font-sans mt-0.5">
                {wishlist?.itemCount ?? 0} {wishlist?.itemCount === 1 ? 'garment' : 'garments'} saved for future acquisition.
              </p>
            </div>
            <Link
              href="/products"
              className="py-2.5 px-4 bg-white border border-[#CBD5E1] text-xs font-mono uppercase tracking-wider text-[#141414] hover:border-[#141414] transition-colors"
            >
              Continue Exploring
            </Link>
          </div>

          {notice && (
            <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span>{notice}</span>
              </div>
              <Link
                href="/bag"
                className="font-mono text-[11px] uppercase tracking-wider text-[#7A1C30] hover:underline font-bold"
              >
                View Shopping Bag →
              </Link>
            </div>
          )}

          {errorNotice && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
              <AlertCircle size={16} className="text-red-600 shrink-0" />
              <span>{errorNotice}</span>
            </div>
          )}

          {loading ? (
            <div className="bg-white border border-[#E5E0D8] p-12 text-center space-y-3">
              <div className="w-6 h-6 border-2 border-[#141414] border-t-transparent animate-spin mx-auto" />
              <p className="font-mono text-xs uppercase text-[#6B6862]">Retrieving Saved Wishlist...</p>
            </div>
          ) : wishlist && wishlist.items.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {wishlist.items.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-[#E5E0D8] hover:border-[#141414] transition-all flex flex-col justify-between group relative"
                >
                  <div className="relative aspect-[3/4] w-full bg-[#E5E0D8] overflow-hidden">
                    <Link href={`/products/${item.slug}`} className="block w-full h-full">
                      <img
                        src={item.primaryImageUrl}
                        alt={item.productName}
                        className="w-full h-full object-cover object-center group-hover:scale-103 transition-transform duration-500"
                        loading="lazy"
                      />
                    </Link>

                    {/* Quick Remove Button */}
                    <button
                      type="button"
                      aria-label={`Remove ${item.productName} from wishlist`}
                      onClick={() => handleRemove(item.productId)}
                      className="absolute top-2.5 right-2.5 p-2 bg-white/90 hover:bg-white text-[#141414] hover:text-red-700 transition-colors cursor-pointer border border-[#E5E0D8] z-10"
                    >
                      <Trash2 size={14} />
                    </button>

                    {/* Stock Badge */}
                    {!item.isAvailable && (
                      <div className="absolute bottom-2 left-2 bg-[#141414]/90 text-white text-[10px] font-mono uppercase px-2 py-0.5 tracking-wider">
                        Sold Out
                      </div>
                    )}
                  </div>

                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-widest text-[#8C887F] block mb-1">
                        {item.categorySlug}
                      </span>
                      <Link
                        href={`/products/${item.slug}`}
                        className="font-serif text-base text-[#141414] hover:text-[#7A1C30] transition-colors line-clamp-1"
                      >
                        {item.productName}
                      </Link>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="font-mono text-xs font-bold text-[#141414]">
                          {item.currentPriceInr}
                        </span>
                        {item.mrpPaise > item.currentPricePaise && (
                          <span className="font-mono text-[11px] text-[#A8A29E] line-through">
                            {item.mrpInr}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!item.isAvailable || movingToBag}
                      onClick={() => handleOpenMoveToBag(item)}
                      className={`w-full py-2.5 px-4 text-xs font-mono uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                        item.isAvailable
                          ? 'bg-[#141414] text-white hover:bg-[#7A1C30]'
                          : 'bg-[#E5E0D8] text-[#8C887F] cursor-not-allowed'
                      }`}
                    >
                      <ShoppingBag size={13} />
                      <span>{item.isAvailable ? 'Move to Bag' : 'Sold Out'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-16 px-4 space-y-4 bg-white border border-[#E5E0D8]">
              <Heart size={40} className="text-[#8C887F] mx-auto stroke-1" />
              <div className="space-y-1">
                <h3 className="font-serif text-2xl text-[#141414]">Your Wishlist is Empty</h3>
                <p className="text-xs text-[#6B6862] max-w-sm mx-auto leading-relaxed">
                  Save pieces while exploring our bespoke collections to monitor size availability, workshop
                  batches, and seasonal drops.
                </p>
              </div>
              <Link
                href="/products"
                className="inline-block py-3 px-8 bg-[#141414] text-white text-xs font-mono uppercase tracking-widest hover:bg-[#7A1C30] transition-colors"
              >
                Discover Collection
              </Link>
            </div>
          )}

          {/* Size Selection Modal */}
          {sizePickerItem && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
              <div className="bg-[#FAF7F2] border border-[#141414] p-6 max-w-sm w-full space-y-5 shadow-2xl">
                <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
                  <div>
                    <span className="font-mono text-[10px] uppercase text-[#7A1C30] font-bold">Select Size</span>
                    <h4 className="font-serif text-lg text-[#141414]">{sizePickerItem.productName}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSizePickerItem(null)}
                    className="p-1 text-[#6B6862] hover:text-[#141414] cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="space-y-3">
                  <span className="text-xs font-mono uppercase text-[#141414] block">
                    Available Workshop Sizes:
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {sizePickerItem.availableSizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`py-2 px-3 text-xs font-mono border transition-all cursor-pointer ${
                          selectedSize === size
                            ? 'bg-[#141414] text-white border-[#141414] font-bold'
                            : 'bg-white text-[#141414] border-[#CBD5E1] hover:border-[#141414]'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setSizePickerItem(null)}
                    className="py-2.5 px-4 bg-white border border-[#CBD5E1] text-xs font-mono uppercase tracking-wider text-[#141414]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!selectedSize || movingToBag}
                    onClick={() => executeMoveToBag(sizePickerItem, selectedSize)}
                    className="py-2.5 px-6 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors"
                  >
                    {movingToBag ? 'Moving...' : 'Add to Bag'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </StorefrontLayout>
  );
}
