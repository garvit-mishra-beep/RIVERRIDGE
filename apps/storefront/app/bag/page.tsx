'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { StorefrontLayout } from '@/components/StorefrontLayout';
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  ChevronRight,
  ShieldCheck,
  Tag,
  AlertCircle,
  Truck,
  RotateCcw,
} from 'lucide-react';
import type { CartSummaryDTO } from '@riverridge/shared-types';
import { getCsrfToken } from '@/lib/csrf';

export default function ShoppingBagPage() {
  const [cart, setCart] = useState<CartSummaryDTO | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState<string>('');
  const [couponLoading, setCouponLoading] = useState<boolean>(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);

  const fetchCart = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/proxy/api/v1/customer/cart');
      const data = await res.json();
      if (res.ok && data?.success) {
        setCart(data.data);
      } else {
        setError(data?.error?.message || 'Failed to load shopping bag.');
      }
    } catch {
      setError('Network error while loading shopping bag.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCart();
  }, []);

  const handleUpdateQuantity = async (itemId: string, newQuantity: number) => {
    if (newQuantity < 1 || newQuantity > 10) return;
    setUpdatingItemId(itemId);
    try {
      const csrfToken = await getCsrfToken();
      const res = await fetch(`/api/proxy/api/v1/customer/cart/items/${itemId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({ quantity: newQuantity }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setCart(data.data);
        window.dispatchEvent(new CustomEvent('cart-updated'));
      } else {
        alert(data?.error?.message || 'Could not update quantity.');
      }
    } catch {
      alert('Network error updating item quantity.');
    } finally {
      setUpdatingItemId(null);
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    setUpdatingItemId(itemId);
    try {
      const csrfToken = await getCsrfToken();
      const res = await fetch(`/api/proxy/api/v1/customer/cart/items/${itemId}`, {
        method: 'DELETE',
        headers: {
          'X-CSRF-Token': csrfToken,
        },
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setCart(data.data);
        window.dispatchEvent(new CustomEvent('cart-updated'));
      } else {
        alert(data?.error?.message || 'Could not remove item.');
      }
    } catch {
      alert('Network error removing item.');
    } finally {
      setUpdatingItemId(null);
    }
  };

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;

    setCouponLoading(true);
    setCouponError(null);
    try {
      const csrfToken = await getCsrfToken();
      const res = await fetch('/api/proxy/api/v1/customer/cart/coupon', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({ code: couponCode.trim() }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setCart(data.data);
        setCouponCode('');
      } else {
        setCouponError(data?.error?.message || 'Invalid coupon code.');
      }
    } catch {
      setCouponError('Network error applying coupon.');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = async () => {
    setCouponLoading(true);
    setCouponError(null);
    try {
      const csrfToken = await getCsrfToken();
      const res = await fetch('/api/proxy/api/v1/customer/cart/coupon', {
        method: 'DELETE',
        headers: {
          'X-CSRF-Token': csrfToken,
        },
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setCart(data.data);
      }
    } catch {
      setCouponError('Network error removing coupon.');
    } finally {
      setCouponLoading(false);
    }
  };

  const isEmpty = !cart || cart.items.length === 0;

  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-8 sm:py-12">
        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumbs" className="mb-8 flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862]">
          <Link href="/" className="hover:text-[#7A1C30] transition-colors">Home</Link>
          <ChevronRight size={12} />
          <span className="text-[#141414] font-semibold">Shopping Bag</span>
        </nav>

        <div className="border-b border-[#E5E0D8] pb-6 mb-8 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <h1 className="font-serif text-3xl sm:text-4xl text-[#141414] font-normal tracking-tight">
            Shopping Bag
          </h1>
          <span className="font-mono text-xs uppercase tracking-wider text-[#6B6862]">
            {cart ? `${cart.totalQuantity} ${cart.totalQuantity === 1 ? 'item' : 'items'}` : '0 items'}
          </span>
        </div>

        {loading ? (
          <div className="py-24 text-center">
            <div className="inline-block w-8 h-8 border-2 border-[#7A1C30] border-t-transparent rounded-full animate-spin mb-4" />
            <p className="font-serif text-lg text-[#57534E]">Loading your shopping bag...</p>
          </div>
        ) : error ? (
          <div className="p-6 bg-red-50 border border-red-200 text-red-800 text-sm max-w-xl mx-auto text-center my-12">
            <p className="font-medium mb-3">{error}</p>
            <button
              onClick={fetchCart}
              className="px-4 py-2 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30]"
            >
              Retry Loading Bag
            </button>
          </div>
        ) : isEmpty ? (
          <div className="py-20 text-center max-w-md mx-auto">
            <div className="w-16 h-16 mx-auto mb-6 flex items-center justify-center rounded-full bg-[#EFE9DF] text-[#7A1C30]">
              <ShoppingBag size={28} strokeWidth={1.5} />
            </div>
            <h2 className="font-serif text-2xl text-[#141414] mb-3">Your shopping bag is empty</h2>
            <p className="text-xs text-[#6B6862] leading-relaxed mb-8">
              Explore our sartorial creations crafted from pure Supima cotton, Irish linen, and worsted wool.
            </p>
            <Link
              href="/products"
              className="inline-flex items-center gap-2 px-8 py-4 bg-[#141414] text-white text-xs font-mono uppercase tracking-[0.2em] hover:bg-[#7A1C30] transition-colors"
            >
              <span>Explore Catalogue</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14">
            {/* Left Column: Items List (Col 8) */}
            <div className="lg:col-span-8 space-y-6">
              {cart.items.map((item) => (
                <div
                  key={item.id}
                  className="p-4 sm:p-6 bg-white border border-[#E5E0D8] flex flex-col sm:flex-row gap-5 items-start sm:items-center justify-between"
                >
                  <div className="flex gap-4 sm:gap-6 items-center">
                    <div className="relative w-20 h-28 sm:w-24 sm:h-32 bg-[#EFE9DF] shrink-0 border border-[#E5E0D8] overflow-hidden">
                      <Image
                        src={item.primaryImage}
                        alt={item.productName}
                        fill
                        sizes="96px"
                        className="object-cover"
                      />
                    </div>
                    <div>
                      <Link
                        href={`/products/${item.productSlug}`}
                        className="font-serif text-base sm:text-lg text-[#141414] hover:text-[#7A1C30] transition-colors font-medium"
                      >
                        {item.productName}
                      </Link>
                      <div className="text-xs text-[#6B6862] font-sans mt-1 space-y-0.5">
                        <p>Colour: <strong className="text-[#141414] font-medium">{item.color}</strong></p>
                        <p>Size: <strong className="text-[#141414] font-medium">{item.size}</strong></p>
                        <p className="font-mono text-[11px] text-[#8C887F]">SKU: {item.sku}</p>
                      </div>
                      <div className="mt-2 text-sm font-semibold text-[#141414] tnum">
                        {item.unitPriceInr}
                      </div>
                    </div>
                  </div>

                  <div className="w-full sm:w-auto flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-4 pt-4 sm:pt-0 border-t sm:border-t-0 border-[#E5E0D8]">
                    {/* Quantity Selector */}
                    <div className="flex items-center border border-[#CBD5E1] bg-[#FAF7F2]">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={item.quantity <= 1 || updatingItemId === item.id}
                        onClick={() => handleUpdateQuantity(item.id, item.quantity - 1)}
                        className="p-1.5 sm:p-2 text-[#57534E] hover:text-[#141414] disabled:opacity-30 cursor-pointer"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="w-8 text-center text-xs font-mono font-medium text-[#141414] tnum">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={item.quantity >= 10 || item.quantity >= item.availableQuantity || updatingItemId === item.id}
                        onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                        className="p-1.5 sm:p-2 text-[#57534E] hover:text-[#141414] disabled:opacity-30 cursor-pointer"
                      >
                        <Plus size={14} />
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-sans text-sm sm:text-base font-semibold text-[#141414] tnum">
                        {item.itemSubtotalInr}
                      </span>
                      <button
                        type="button"
                        aria-label="Remove item"
                        disabled={updatingItemId === item.id}
                        onClick={() => handleRemoveItem(item.id)}
                        className="text-[#8C887F] hover:text-red-700 transition-colors p-1"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              <div className="flex justify-between items-center pt-4">
                <Link
                  href="/products"
                  className="font-mono text-xs uppercase tracking-wider text-[#7A1C30] hover:underline flex items-center gap-1 font-semibold"
                >
                  ← Continue Shopping
                </Link>
              </div>
            </div>

            {/* Right Column: Order Summary & Coupon (Col 4) */}
            <div className="lg:col-span-4 space-y-6">
              {/* Coupon Box */}
              <div className="p-6 bg-white border border-[#E5E0D8]">
                <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-[#141414] font-semibold mb-3 flex items-center gap-2">
                  <Tag size={14} className="text-[#7A1C30]" />
                  <span>Promotional Code</span>
                </h2>

                {cart.pricing.appliedCoupon ? (
                  <div className="p-3 bg-[#EAE4D8] border border-[#CBD5E1] flex items-center justify-between text-xs">
                    <div>
                      <span className="font-mono font-bold text-[#7A1C30] block">
                        {cart.pricing.appliedCoupon.code}
                      </span>
                      <span className="text-[11px] text-[#57534E]">
                        Discount: -{cart.pricing.appliedCoupon.discountAmountInr}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={couponLoading}
                      onClick={handleRemoveCoupon}
                      className="text-xs font-mono uppercase text-[#7A1C30] hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCoupon} className="space-y-2">
                    <div className="flex">
                      <input
                        type="text"
                        placeholder="e.g. RIVERRIDGE10, WELCOME15"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        className="w-full px-3 py-2 text-xs border border-r-0 border-[#CBD5E1] uppercase font-mono tracking-wider focus:outline-none focus:border-[#141414] bg-[#FAF7F2]"
                      />
                      <button
                        type="submit"
                        disabled={couponLoading || !couponCode.trim()}
                        className="px-4 py-2 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30] disabled:bg-[#A8A29E] transition-colors"
                      >
                        {couponLoading ? '...' : 'Apply'}
                      </button>
                    </div>
                    {couponError && (
                      <p className="text-[11px] text-red-700 flex items-center gap-1 mt-1">
                        <AlertCircle size={12} className="shrink-0" />
                        <span>{couponError}</span>
                      </p>
                    )}
                  </form>
                )}
              </div>

              {/* Price Breakdown Card */}
              <div className="p-6 bg-white border border-[#E5E0D8] space-y-4">
                <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-[#141414] font-semibold pb-3 border-b border-[#E5E0D8]">
                  Order Summary
                </h2>

                <div className="space-y-2.5 text-xs text-[#57534E]">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-medium text-[#141414] tnum">{cart.pricing.subtotalInr}</span>
                  </div>

                  {cart.pricing.discountPaise > 0 && (
                    <div className="flex justify-between text-[#7A1C30]">
                      <span>Coupon Discount</span>
                      <span className="font-medium tnum">-{cart.pricing.discountInr}</span>
                    </div>
                  )}

                  <div className="flex justify-between">
                    <span>Estimated GST (12% Demonstration)</span>
                    <span className="font-medium text-[#141414] tnum">{cart.pricing.taxInr}</span>
                  </div>

                  <div className="flex justify-between">
                    <span>Shipping</span>
                    <span className="font-medium text-[#141414] tnum">
                      {cart.pricing.shippingChargePaise === 0 ? (
                        <strong className="text-emerald-700 uppercase font-mono text-[11px]">Complimentary</strong>
                      ) : (
                        cart.pricing.shippingChargeInr
                      )}
                    </span>
                  </div>
                </div>

                {/* Free shipping threshold reminder */}
                {cart.pricing.shippingChargePaise > 0 && (
                  <div className="p-2.5 bg-[#FAF7F2] border border-[#E5E0D8] text-[11px] text-[#6B6862] flex items-center gap-2">
                    <Truck size={14} className="text-[#7A1C30] shrink-0" />
                    <span>Complimentary delivery on net orders above ₹2,000.</span>
                  </div>
                )}

                <div className="pt-3 border-t border-[#E5E0D8] flex justify-between items-baseline">
                  <span className="font-serif text-base text-[#141414]">Total Payable</span>
                  <span className="font-sans text-xl font-bold text-[#141414] tnum">
                    {cart.pricing.totalPayableInr}
                  </span>
                </div>

                <Link
                  href="/checkout"
                  className="w-full mt-4 py-4 px-6 bg-[#141414] text-white flex items-center justify-center gap-2 text-xs font-mono uppercase tracking-[0.2em] hover:bg-[#7A1C30] transition-colors"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight size={14} />
                </Link>

                <div className="pt-4 border-t border-[#E5E0D8] space-y-2 text-[11px] text-[#6B6862]">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={14} className="text-[#7A1C30] shrink-0" />
                    <span>15-Minute Transactional Stock Reservation at Checkout</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <RotateCcw size={14} className="text-[#7A1C30] shrink-0" />
                    <span>14-Day Complimentary In-Person Returns</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </StorefrontLayout>
  );
}
