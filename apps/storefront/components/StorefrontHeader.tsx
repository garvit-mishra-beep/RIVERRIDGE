'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Search, ShoppingBag, User, Heart } from 'lucide-react';
import { SearchOverlay } from './SearchOverlay';

export function StorefrontHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState<string | null>(null);
  const [bagItemCount, setBagItemCount] = useState<number>(0);
  const [wishlistItemCount, setWishlistItemCount] = useState<number>(0);

  const fetchCart = () => {
    fetch('/api/proxy/api/v1/customer/cart')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.data) {
          setBagItemCount(data.data.totalQuantity ?? data.data.itemCount ?? 0);
        } else {
          setBagItemCount(0);
        }
      })
      .catch(() => setBagItemCount(0));
  };

  const fetchWishlist = () => {
    fetch('/api/proxy/api/v1/customer/wishlist')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.data) {
          setWishlistItemCount(data.data.itemCount ?? 0);
        } else {
          setWishlistItemCount(0);
        }
      })
      .catch(() => setWishlistItemCount(0));
  };

  const fetchAuth = () => {
    fetch('/api/proxy/api/v1/customer/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.data) {
          setCustomerName(data.data.firstName || 'Member');
        } else {
          setCustomerName(null);
        }
      })
      .catch(() => setCustomerName(null));
  };

  useEffect(() => {
    fetchAuth();
    fetchCart();
    fetchWishlist();
    const handleCartUpdate = () => fetchCart();
    const handleWishlistUpdate = () => fetchWishlist();
    const handleAuthUpdate = () => {
      fetchAuth();
      fetchCart();
      fetchWishlist();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        handleAuthUpdate();
      }
    };
    window.addEventListener('cart-updated', handleCartUpdate);
    window.addEventListener('wishlist-updated', handleWishlistUpdate);
    window.addEventListener('auth-updated', handleAuthUpdate);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('cart-updated', handleCartUpdate);
      window.removeEventListener('wishlist-updated', handleWishlistUpdate);
      window.removeEventListener('auth-updated', handleAuthUpdate);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Close mobile menu or search on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mobileMenuOpen) setMobileMenuOpen(false);
        if (searchOpen) setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen, searchOpen]);

  // Lock body scroll when mobile menu or search is open
  useEffect(() => {
    if (mobileMenuOpen || searchOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen, searchOpen]);

  const navLinks = [
    { label: 'New In', href: '/new-in' },
    { label: 'All Products', href: '/products' },
    { label: 'Shirts', href: '/category/shirts' },
    { label: 'Trousers', href: '/category/trousers' },
    { label: 'T-Shirts', href: '/category/t-shirts' },
    { label: 'Collections', href: '/collections' },
  ];

  return (
    <>
      {/* 1. Global Announcement Strip (Craft-focused neutral copy, zero top spacing) */}
      <div className="w-full bg-[#7A1C30] text-white py-2 px-3 text-center text-[11px] sm:text-xs tracking-wider uppercase font-sans flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 select-none z-40 relative">
        <span>Crafted in our own workshops</span>
        <span className="opacity-60 hidden xs:inline">·</span>
        <span>Timeless menswear for everyday distinction</span>
      </div>

      {/* 2. Global Navigation Header */}
      <header className="border-b border-[#E5E0D8] bg-[#F5F2ED] sticky top-0 z-30 transition-colors">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 h-16 sm:h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Mobile Hamburger Toggle */}
            <button
              type="button"
              aria-label="Open Navigation Menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#141414] hover:text-[#7A1C30] transition-colors cursor-pointer"
            >
              <Menu size={22} />
            </button>

            {/* Brand Wordmark (No trademark symbol) */}
            <Link href="/" className="flex items-center group">
              <span className="font-serif text-2xl sm:text-3xl tracking-[0.2em] font-normal text-[#141414] uppercase">
                RIVERRIDGE
              </span>
            </Link>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-7 xl:space-x-9 text-xs uppercase tracking-[0.15em] font-medium text-[#141414]">
            {navLinks.map((link) => {
              const isActive = pathname === link.href || (link.href !== '/' && pathname.startsWith(link.href));
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`py-1 transition-colors ${
                    isActive ? 'text-[#7A1C30] font-semibold border-b-2 border-[#7A1C30]' : 'hover:text-[#7A1C30]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Utility Controls */}
          <div className="flex items-center space-x-3 sm:space-x-5 text-[#141414]">
            {/* Search Trigger */}
            <button
              type="button"
              aria-label="Search collection"
              onClick={() => setSearchOpen(true)}
              className="hover:text-[#7A1C30] transition-colors cursor-pointer p-1.5"
            >
              <Search size={18} strokeWidth={1.75} />
            </button>

            {/* Wishlist Link */}
            <Link
              href="/wishlist"
              aria-label={`Wishlist items (${wishlistItemCount} saved)`}
              className="relative hover:text-[#7A1C30] transition-colors cursor-pointer p-1.5"
            >
              <Heart size={18} strokeWidth={1.75} />
              {wishlistItemCount > 0 && (
                <span className="absolute -top-0.5 -right-1 w-4 h-4 bg-[#7A1C30] text-white rounded-full text-[9px] font-sans flex items-center justify-center font-bold">
                  {wishlistItemCount}
                </span>
              )}
            </Link>

            {/* Customer Account Trigger */}
            <Link
              href={customerName ? '/account' : '/login'}
              aria-label={customerName ? `Account (${customerName})` : 'Customer Account Login'}
              className="hover:text-[#7A1C30] transition-colors cursor-pointer p-1.5 hidden sm:flex items-center space-x-1"
            >
              <User size={18} strokeWidth={1.75} />
              {customerName && (
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#7A1C30] font-semibold">
                  {customerName}
                </span>
              )}
            </Link>

            {/* Shopping Bag Trigger */}
            <Link
              href="/bag"
              aria-label={`Shopping Bag (${bagItemCount} items)`}
              className="relative hover:text-[#7A1C30] transition-colors cursor-pointer p-1.5"
            >
              <ShoppingBag size={18} strokeWidth={1.75} />
              <span className="absolute -top-0.5 -right-1 w-4 h-4 bg-[#7A1C30] text-white rounded-full text-[9px] font-sans flex items-center justify-center font-bold">
                {bagItemCount}
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* 3. Mobile Navigation Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Pane */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
            className="fixed inset-y-0 left-0 w-80 max-w-[85vw] bg-[#F5F2ED] text-[#141414] shadow-2xl z-50 flex flex-col justify-between overflow-y-auto"
          >
            <div>
              <div className="p-5 border-b border-[#E5E0D8] flex items-center justify-between">
                <span className="font-serif text-2xl tracking-[0.2em] font-normal uppercase">
                  RIVERRIDGE
                </span>
                <button
                  type="button"
                  aria-label="Close Navigation Menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 text-[#141414] hover:text-[#7A1C30] cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              <nav className="p-5 space-y-2 text-xs uppercase tracking-[0.15em] font-medium">
                {navLinks.map((link) => {
                  const isActive = pathname === link.href;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`block py-2.5 border-b border-[#E5E0D8]/60 transition-colors ${
                        isActive ? 'text-[#7A1C30] font-semibold' : 'text-[#141414] hover:text-[#7A1C30]'
                      }`}
                    >
                      {link.label}
                    </Link>
                  );
                })}

                {/* Wishlist Mobile Nav Link */}
                <Link
                  href="/wishlist"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2.5 border-b border-[#E5E0D8]/60 transition-colors text-[#141414] hover:text-[#7A1C30] flex items-center justify-between"
                >
                  <span>My Wishlist {wishlistItemCount > 0 ? `(${wishlistItemCount})` : ''}</span>
                  <span className="font-mono text-xs">→</span>
                </Link>

                {/* Account Mobile Nav Link */}
                <Link
                  href={customerName ? '/account' : '/login'}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2.5 border-b border-[#E5E0D8]/60 transition-colors text-[#7A1C30] font-semibold flex items-center justify-between"
                >
                  <span>{customerName ? `My Account (${customerName})` : 'Sign In / Register'}</span>
                  <span className="font-mono text-xs">→</span>
                </Link>
              </nav>
            </div>

            <div className="p-5 border-t border-[#E5E0D8] space-y-3 bg-[#EFE9DF]">
              <div className="flex items-center justify-between text-xs font-mono uppercase text-[#6B6862]">
                <span>Crafted In-House</span>
                <span>Pure Natural Fibres</span>
              </div>
              <p className="text-[11px] text-[#8C887F] font-sans">
                Authentic menswear produced in our dedicated workshop, always.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 4. Interactive Search Overlay Modal */}
      {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}

      {/* 5. Phase Notice Modal (Discreet information pill for future phase affordances) */}
      {noticeMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-[#F5F2ED] border border-[#CBD5E1] p-6 max-w-sm w-full text-center space-y-4 shadow-xl">
            <h4 className="font-serif text-lg text-[#141414] font-normal">RIVERRIDGE Notice</h4>
            <p className="text-xs text-[#57534E] leading-relaxed">{noticeMessage}</p>
            <button
              type="button"
              onClick={() => setNoticeMessage(null)}
              className="w-full bg-[#141414] text-white py-2.5 text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors"
            >
              Understood
            </button>
          </div>
        </div>
      )}
    </>
  );
}
