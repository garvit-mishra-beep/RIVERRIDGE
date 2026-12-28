'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Search, User, ShoppingBag, Heart, ArrowRight, Menu, X } from 'lucide-react';

export default function StorefrontPreviewPage() {
  const [wishlist, setWishlist] = useState<Record<string, boolean>>({
    'prod-1': false,
    'prod-2': true,
    'prod-3': false,
    'prod-4': false,
  });

  const [selectedColors, setSelectedColors] = useState<Record<string, string>>({
    'prod-1': 'ecru',
    'prod-2': 'charcoal',
    'prod-3': 'olive',
    'prod-4': 'navy',
  });

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const toggleWishlist = (id: string) => {
    setWishlist(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleColorSelect = (prodId: string, colorKey: string) => {
    setSelectedColors(prev => ({ ...prev, [prodId]: colorKey }));
  };

  const primaryCategories = [
    {
      id: 'shirts',
      title: 'Shirts',
      subtitle: 'Oxford, poplin & relaxed linen',
      img: '/images/cat-shirts.jpg',
    },
    {
      id: 'trousers',
      title: 'Trousers',
      subtitle: 'Tailored pleat & structured wool',
      img: '/images/cat-trousers.jpg',
    },
    {
      id: 'tshirts',
      title: 'T-Shirts & Polos',
      subtitle: 'Heavyweight Supima & fine piqué',
      img: '/images/cat-tshirts.jpg',
    },
  ];

  const featuredProducts = [
    {
      id: 'prod-1',
      title: 'Classic Oxford Shirt',
      price: '₹3,490',
      img: '/images/prod-oxford-shirt.jpg',
      category: 'Shirts',
      swatches: [
        { key: 'ecru', name: 'Raw Ecru', hex: '#F5F2ED' },
        { key: 'sky', name: 'Pale Blue', hex: '#D6E2E8' },
        { key: 'stripe', name: 'Bengal Stripe', hex: '#9AAEC4' },
      ],
    },
    {
      id: 'prod-2',
      title: 'Tailored Pleat Trouser',
      price: '₹4,290',
      img: '/images/prod-pleat-trouser.jpg',
      category: 'Trousers',
      swatches: [
        { key: 'charcoal', name: 'Ink Charcoal', hex: '#1C1B1A' },
        { key: 'tobacco', name: 'Dark Tobacco', hex: '#3E2A20' },
        { key: 'olive', name: 'Olive Drab', hex: '#414B3E' },
      ],
    },
    {
      id: 'prod-3',
      title: 'Supima Heavyweight T-Shirt',
      price: '₹2,290',
      img: '/images/prod-heavyweight-tee.jpg',
      category: 'T-Shirts',
      swatches: [
        { key: 'olive', name: 'Sage Olive', hex: '#586255' },
        { key: 'ecru', name: 'Raw Cotton', hex: '#EBE5D8' },
        { key: 'black', name: 'Deep Black', hex: '#111111' },
      ],
    },
    {
      id: 'prod-4',
      title: 'Riviera Polo',
      price: '₹3,290',
      img: '/images/prod-riviera-polo.jpg',
      category: 'T-Shirts',
      annotation: 'For plans, and unplanned plans. *',
      swatches: [
        { key: 'navy', name: 'Midnight Navy', hex: '#1E2530' },
        { key: 'burgundy', name: 'Deep Burgundy', hex: '#7A1C30' },
        { key: 'ecru', name: 'Ecru', hex: '#F5F2ED' },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-[#F5F2ED] text-[#141414] font-sans antialiased selection:bg-[#7A1C30] selection:text-white m-0 p-0 relative overflow-x-hidden">
      {/* 1. Burgundy Announcement Bar (Compact neutral brand messaging, zero top margin) */}
      <div className="w-full bg-[#7A1C30] text-white py-2 px-3 text-center text-[11px] sm:text-xs tracking-wider uppercase font-sans flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
        <span>Crafted in our own workshops</span>
        <span className="opacity-60 hidden xs:inline">·</span>
        <span>Timeless menswear for everyday distinction</span>
      </div>

      {/* 2. Global Navigation Header */}
      <header className="border-b border-[#E5E0D8] bg-[#F5F2ED] sticky top-0 z-30 transition-colors">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-8 lg:px-12 h-16 sm:h-20 flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Mobile Hamburger Button */}
            <button
              type="button"
              aria-label="Open Navigation Menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#141414] hover:text-[#7A1C30] transition-colors cursor-pointer"
            >
              <Menu size={22} />
            </button>

            {/* Brand Wordmark (No trademark symbol) */}
            <Link href="/preview" className="flex items-center group">
              <span className="font-serif text-xl sm:text-3xl tracking-[0.16em] sm:tracking-[0.2em] font-normal text-[#141414] uppercase">
                RIVERRIDGE
              </span>
            </Link>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-9 text-xs uppercase tracking-[0.15em] font-medium text-[#141414]">
            <Link href="#new-in" className="hover:text-[#7A1C30] transition-colors py-1">New In</Link>
            <Link href="#men" className="hover:text-[#7A1C30] transition-colors py-1">Men</Link>
            <Link href="#shirts" className="hover:text-[#7A1C30] transition-colors py-1">Shirts</Link>
            <Link href="#trousers" className="hover:text-[#7A1C30] transition-colors py-1">Trousers</Link>
            <Link href="#tshirts" className="hover:text-[#7A1C30] transition-colors py-1">T-Shirts</Link>
            <Link href="#collections" className="hover:text-[#7A1C30] transition-colors py-1">Collections</Link>
          </nav>

          {/* Utility Icons */}
          <div className="flex items-center space-x-4 sm:space-x-6 text-[#141414]">
            <button
              type="button"
              aria-label="Search collection"
              className="hover:text-[#7A1C30] transition-colors cursor-pointer p-1.5"
            >
              <Search size={18} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              aria-label="Customer Account"
              className="hover:text-[#7A1C30] transition-colors cursor-pointer p-1.5 hidden sm:block"
            >
              <User size={18} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              aria-label="Shopping Bag (0 items)"
              className="relative hover:text-[#7A1C30] transition-colors cursor-pointer p-1.5"
            >
              <ShoppingBag size={18} strokeWidth={1.75} />
              <span className="absolute -top-0.5 -right-1 w-4 h-4 bg-[#7A1C30] text-white rounded-full text-[9px] font-sans flex items-center justify-center font-bold">
                0
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Pane */}
          <div className="fixed inset-y-0 left-0 w-80 max-w-[85vw] bg-[#F5F2ED] text-[#141414] shadow-2xl z-50 flex flex-col justify-between overflow-y-auto">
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

              <nav className="p-5 space-y-4 text-sm uppercase tracking-[0.15em] font-medium">
                <Link
                  href="#new-in"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2 text-[#7A1C30] border-b border-[#E5E0D8]/60"
                >
                  New In
                </Link>
                <Link
                  href="#men"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2 hover:text-[#7A1C30] transition-colors border-b border-[#E5E0D8]/60"
                >
                  Men
                </Link>
                <Link
                  href="#shirts"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2 hover:text-[#7A1C30] transition-colors border-b border-[#E5E0D8]/60"
                >
                  Shirts
                </Link>
                <Link
                  href="#trousers"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2 hover:text-[#7A1C30] transition-colors border-b border-[#E5E0D8]/60"
                >
                  Trousers
                </Link>
                <Link
                  href="#tshirts"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2 hover:text-[#7A1C30] transition-colors border-b border-[#E5E0D8]/60"
                >
                  T-Shirts
                </Link>
                <Link
                  href="#collections"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2 hover:text-[#7A1C30] transition-colors"
                >
                  Collections
                </Link>
              </nav>
            </div>

            <div className="p-5 border-t border-[#E5E0D8] space-y-2.5 bg-[#EFE9DF]">
              <div className="flex items-center gap-2.5 text-xs uppercase tracking-wider text-[#6B6862]">
                <User size={15} />
                <span>Customer Account</span>
              </div>
              <p className="text-[11px] text-[#8C887F] font-sans">
                Made in our own factory, always.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3. Photography-Led Editorial Hero Banner (Proper quiet luxury styling) */}
      <section className="relative w-full border-b border-[#E5E0D8] bg-[#EFE9DF] overflow-hidden">
        <div className="max-w-[1440px] mx-auto min-h-[500px] lg:min-h-[560px] grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Editorial Copy Block */}
          <div className="lg:col-span-5 px-6 sm:px-12 py-12 sm:py-20 flex flex-col justify-center bg-[#E6DFD3] z-10">
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[44px] leading-[1.12] tracking-tight text-[#141414] font-normal">
              Refined Menswear<br />for Everyday Distinction
            </h1>

            <div className="w-12 h-[2px] bg-[#7A1C30] mt-5 mb-5" />

            <p className="font-sans text-sm sm:text-base text-[#57534E] leading-relaxed max-w-sm mb-8">
              Timeless pieces, thoughtfully made.
            </p>

            <div>
              <Link
                href="#featured"
                className="inline-flex items-center gap-3 bg-[#141414] text-white px-7 py-3.5 text-xs font-mono uppercase tracking-[0.18em] hover:bg-[#7A1C30] transition-colors rounded-none select-none cursor-pointer"
              >
                <span>Shop New In</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>

          {/* Right Clean Quiet Luxury Hero Photography (Tailored shirt & trousers, architectural background) */}
          <div className="lg:col-span-7 relative min-h-[360px] sm:min-h-[460px] bg-[#D8D0C2] overflow-hidden">
            <img
              src="/images/hero-model.jpg"
              alt="Refined tailored menswear in architectural setting"
              className="w-full h-full object-cover object-top sm:object-center"
            />
          </div>
        </div>
      </section>

      {/* 4. Shop by Category Section (3 Primary Product Categories) */}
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
            href="#categories"
            className="text-xs uppercase tracking-wider font-sans text-[#141414] hover:text-[#7A1C30] transition-colors flex items-center gap-1.5 font-medium"
          >
            <span>View All</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        {/* 3-Card Category Grid: Shirts, Trousers, T-Shirts */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-6">
          {primaryCategories.map((cat) => (
            <Link
              key={cat.id}
              href={`#${cat.id}`}
              className="group relative aspect-[4/5] overflow-hidden bg-[#E5E0D8] border border-[#E5E0D8] block hover:border-[#141414] transition-colors"
            >
              <img
                src={cat.img}
                alt={cat.title}
                className="w-full h-full object-cover object-center group-hover:scale-104 transition-transform duration-500"
              />
              {/* Clean bottom typography scrim */}
              <div className="absolute inset-x-0 bottom-0 bg-black/45 p-4 pt-8 flex flex-col justify-end">
                <span className="font-serif text-lg sm:text-xl font-normal text-white tracking-wide">
                  {cat.title}
                </span>
                <span className="text-[11px] text-white/80 font-sans mt-0.5">
                  {cat.subtitle}
                </span>
              </div>
            </Link>
          ))}
        </div>

        {/* Curated Merchandising Perspectives: New In & Permanent Collection */}
        <div className="mt-8 pt-5 border-t border-[#E5E0D8] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono uppercase tracking-[0.15em] text-[#6B6862]">
          <span>Curated Perspectives:</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link href="#new-in" className="text-[#141414] hover:text-[#7A1C30] transition-colors font-medium">
              New In (Autumn 26) →
            </Link>
            <Link href="#collections" className="text-[#141414] hover:text-[#7A1C30] transition-colors font-medium">
              Permanent Collection →
            </Link>
          </div>
        </div>
      </section>

      {/* 5. Featured This Season Section (3:4 portrait product cards, 2 columns on mobile, swatches) */}
      <section id="featured" className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-12 sm:py-16 border-b border-[#E5E0D8]">
        <div className="flex items-baseline justify-between mb-8">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl text-[#141414] font-normal tracking-tight">
              Featured This Season
            </h2>
            <p className="text-xs text-[#6B6862] font-sans mt-1">
              Essential pieces for daily distinction.
            </p>
          </div>
          <Link
            href="#all"
            className="text-xs uppercase tracking-wider font-sans text-[#141414] hover:text-[#7A1C30] transition-colors flex items-center gap-1.5 font-medium"
          >
            <span>View All</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        {/* 4-Column Product Grid (2 columns on mobile, 4 on desktop) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {featuredProducts.map((prod) => (
            <div key={prod.id} className="group flex flex-col">
              {/* 3:4 Portrait Image Container */}
              <div className="relative aspect-[3/4] w-full bg-[#E5E0D8] overflow-hidden border border-[#E5E0D8] group-hover:border-[#141414] transition-colors">
                <img
                  src={prod.img}
                  alt={prod.title}
                  className="w-full h-full object-cover object-center group-hover:scale-103 transition-transform duration-500"
                />

                {/* Wishlist Heart Button (Min 44px accessible touch target) */}
                <button
                  type="button"
                  aria-label={`Wishlist ${prod.title}`}
                  onClick={() => toggleWishlist(prod.id)}
                  className="absolute top-2.5 right-2.5 p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center bg-white/90 hover:bg-white text-[#141414] hover:text-[#7A1C30] transition-colors cursor-pointer border border-[#E5E0D8]"
                >
                  <Heart
                    size={15}
                    strokeWidth={1.5}
                    className={wishlist[prod.id] ? 'fill-[#7A1C30] text-[#7A1C30]' : 'text-[#6B6862]'}
                  />
                </button>
              </div>

              {/* Title, Category & Price */}
              <div className="mt-3 flex flex-col">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1">
                  <h3 className="font-sans text-xs sm:text-sm font-medium text-[#141414] line-clamp-1">
                    {prod.title}
                  </h3>
                  <span className="font-sans text-xs sm:text-sm text-[#141414] tnum font-semibold">
                    {prod.price}
                  </span>
                </div>

                <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#736F68] font-medium mt-0.5">
                  {prod.category}
                </span>

                {/* Colour Swatches (Accessible touch targets) */}
                <div className="mt-2.5 flex items-center space-x-1.5">
                  {prod.swatches.map((swatch) => {
                    const isSelected = selectedColors[prod.id] === swatch.key;
                    return (
                      <button
                        key={swatch.key}
                        type="button"
                        aria-label={`Select ${swatch.name}`}
                        onClick={() => handleColorSelect(prod.id, swatch.key)}
                        className={`w-3.5 h-3.5 rounded-full border transition-all cursor-pointer ${isSelected ? 'ring-1 ring-[#141414] ring-offset-1 border-[#141414]' : 'border-[#CBD5E1]'
                          }`}
                        style={{ backgroundColor: swatch.hex }}
                        title={swatch.name}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Restrained Quirky Editorial Micro-Copy */}
              {prod.annotation && (
                <div className="mt-3 pt-1 text-right">
                  <p className="font-serif italic text-xs text-[#7A1C30] tracking-wide">
                    {prod.annotation}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 6. Craftsmanship Narrative Banner (Preserved) */}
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
            <h2 className="font-serif text-2xl sm:text-3xl text-[#141414] font-normal tracking-tight mb-3">
              Made in Our Own Factory
            </h2>
            <p className="font-sans text-xs sm:text-sm text-[#57534E] leading-relaxed max-w-lg mb-6">
              From fabric to final stitch, every piece is crafted in-house for exceptional quality, fit, and longevity.
            </p>
            <div>
              <Link
                href="#craftsmanship"
                className="inline-flex items-center gap-2 border border-[#141414] text-[#141414] px-6 py-2.5 text-xs font-mono uppercase tracking-[0.15em] hover:bg-[#141414] hover:text-white transition-colors"
              >
                <span>Our Craftsmanship</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Luxury Editorial Footer (No trademark symbol, neutral brand info) */}
      <footer className="max-w-[1440px] mx-auto">
        <div className="px-4 sm:px-8 lg:px-12 py-12 flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="flex items-center">
            <span className="font-serif text-xl sm:text-2xl tracking-[0.2em] font-normal text-[#141414] uppercase">
              RIVERRIDGE
            </span>
          </div>

          <div className="flex flex-wrap justify-center gap-6 text-xs uppercase tracking-wider text-[#6B6862] font-medium">
            <Link href="#about" className="hover:text-[#141414] transition-colors">About Us</Link>
            <Link href="#factory" className="hover:text-[#141414] transition-colors">Our Factory</Link>
            <Link href="#stores" className="hover:text-[#141414] transition-colors">Stores</Link>
            <Link href="#contact" className="hover:text-[#141414] transition-colors">Contact</Link>
            <Link href="#faqs" className="hover:text-[#141414] transition-colors">FAQs</Link>
          </div>

          <div className="flex items-center space-x-5">
            <div className="flex items-center border-b border-[#141414] pb-1">
              <input
                type="email"
                placeholder="Join our newsletter"
                aria-label="Join our newsletter"
                className="bg-transparent text-xs text-[#141414] placeholder-[#6B6862] focus:outline-none w-36 sm:w-44 tracking-wide"
              />
              <button type="button" aria-label="Subscribe to newsletter" className="text-[#141414] hover:text-[#7A1C30] cursor-pointer ml-1">
                <ArrowRight size={14} />
              </button>
            </div>

            <div className="flex items-center space-x-3 text-[#141414]">
              <a href="#instagram" aria-label="Instagram" className="hover:text-[#7A1C30] transition-colors">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </a>
              <a href="#youtube" aria-label="YouTube" className="hover:text-[#7A1C30] transition-colors">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
                  <polygon points="10 15 15 12 10 9 10 15" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        <div className="border-t border-[#E5E0D8]/60 py-4 px-4 sm:px-12 text-center text-[11px] text-[#8C887F] font-sans">
          <span>© 2026 RIVERRIDGE Menswear · High-Fidelity Concept Preview · Fictional retail fixtures · No live transactions</span>
        </div>
      </footer>
    </div>
  );
}
