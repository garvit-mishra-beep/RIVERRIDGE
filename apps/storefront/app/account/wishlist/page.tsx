'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Heart, ShoppingBag, Trash2, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { getCsrfToken } from '../../../lib/csrf';
import type { WishlistSummaryDTO, WishlistItemDTO } from '@riverridge/shared-types';

export default function AccountWishlistPage() {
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
    <div className="space-y-6">
      <div className="bg-white border border-[#E5E0D8] p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-4">
          <div>
            <h2 className="font-serif text-2xl text-[#141414]">Curated Wishlist</h2>
            <p className="text-xs text-[#6B6862] font-sans mt-0.5">
              Garments saved for future acquisition. Stock is verified live prior to bag migration.
            </p>
          </div>
          <span className="font-mono text-xs text-[#7A1C30] font-bold">
            {wishlist?.itemCount ?? 0} {wishlist?.itemCount === 1 ? 'Item' : 'Items'}
          </span>
        </div>

        {notice && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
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
          <div className="p-4 bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
            <AlertCircle size={16} className="text-red-600 shrink-0" />
            <span>{errorNotice}</span>
          </div>
        )}

        {loading ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-6 h-6 border-2 border-[#141414] border-t-transparent animate-spin mx-auto" />
            <p className="font-mono text-xs uppercase text-[#6B6862]">Loading Wishlist...</p>
          </div>
        ) : wishlist && wishlist.items.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {wishlist.items.map((item) => (
              <div
                key={item.id}
                className="border border-[#E5E0D8] p-4 flex flex-col justify-between hover:border-[#141414] transition-colors bg-white group"
              >
                <div className="relative aspect-[3/4] w-full bg-[#E5E0D8] overflow-hidden mb-3">
                  <Link href={`/products/${item.slug}`} className="block w-full h-full">
                    <img
                      src={item.primaryImageUrl}
                      alt={item.productName}
                      className="w-full h-full object-cover object-center group-hover:scale-103 transition-transform duration-500"
                      loading="lazy"
                    />
                  </Link>
                  <button
                    type="button"
                    aria-label={`Remove ${item.productName}`}
                    onClick={() => handleRemove(item.productId)}
                    className="absolute top-2 right-2 p-1.5 bg-white/90 hover:bg-white text-[#141414] hover:text-red-700 transition-colors cursor-pointer border border-[#E5E0D8]"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div className="space-y-2">
                  <div>
                    <span className="font-mono text-[10px] uppercase text-[#8C887F] block">
                      {item.categorySlug}
                    </span>
                    <Link
                      href={`/products/${item.slug}`}
                      className="font-serif text-sm text-[#141414] hover:text-[#7A1C30] font-medium line-clamp-1"
                    >
                      {item.productName}
                    </Link>
                    <div className="font-mono text-xs font-bold text-[#141414] mt-0.5">
                      {item.currentPriceInr}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!item.isAvailable || movingToBag}
                    onClick={() => handleOpenMoveToBag(item)}
                    className={`w-full py-2 px-3 text-xs font-mono uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                      item.isAvailable
                        ? 'bg-[#141414] text-white hover:bg-[#7A1C30]'
                        : 'bg-[#E5E0D8] text-[#8C887F] cursor-not-allowed'
                    }`}
                  >
                    <ShoppingBag size={12} />
                    <span>{item.isAvailable ? 'Move to Bag' : 'Sold Out'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 px-4 space-y-4 bg-[#FAF7F2] border border-dashed border-[#CBD5E1]">
            <Heart size={36} className="text-[#8C887F] mx-auto stroke-1" />
            <div className="space-y-1">
              <h3 className="font-serif text-lg text-[#141414]">No Items Saved in Wishlist</h3>
              <p className="text-xs text-[#6B6862] max-w-sm mx-auto leading-relaxed">
                Save pieces as you explore our shirts, trousers, and knitwear to track availability.
              </p>
            </div>
            <Link
              href="/products"
              className="inline-block py-2.5 px-6 bg-[#141414] text-white text-xs font-mono uppercase tracking-widest hover:bg-[#7A1C30] transition-colors"
            >
              Explore Products
            </Link>
          </div>
        )}
      </div>

      {/* Size Picker Modal */}
      {sizePickerItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="bg-[#FAF7F2] border border-[#141414] p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
              <h4 className="font-serif text-lg text-[#141414]">Select Workshop Size</h4>
              <button
                type="button"
                onClick={() => setSizePickerItem(null)}
                className="p-1 text-[#6B6862] hover:text-[#141414]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {sizePickerItem.availableSizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setSelectedSize(size)}
                  className={`py-2 px-3 text-xs font-mono border transition-all ${
                    selectedSize === size
                      ? 'bg-[#141414] text-white font-bold'
                      : 'bg-white text-[#141414] border-[#CBD5E1] hover:border-[#141414]'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSizePickerItem(null)}
                className="py-2 px-3 bg-white border border-[#CBD5E1] text-xs font-mono uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedSize || movingToBag}
                onClick={() => executeMoveToBag(sizePickerItem, selectedSize)}
                className="py-2 px-4 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30]"
              >
                {movingToBag ? 'Adding...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
