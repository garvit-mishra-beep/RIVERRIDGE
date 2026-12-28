'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';

export function StorefrontFooter() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim() && email.includes('@')) {
      setSubscribed(true);
      setEmail('');
    }
  };

  return (
    <footer className="border-t border-[#E5E0D8] bg-[#F5F2ED] text-[#141414]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12">
          {/* Column 1: Brand & Philosophy */}
          <div className="md:col-span-4 space-y-4">
            <span className="font-serif text-2xl tracking-[0.2em] font-normal uppercase block">
              RIVERRIDGE
            </span>
            <p className="text-xs text-[#57534E] leading-relaxed max-w-sm">
              Tailoring excellence crafted in our dedicated workshops. Pure natural fibres, timeless proportions, and an unyielding commitment to sartorial longevity.
            </p>
            <div className="pt-2 text-xs font-mono uppercase text-[#7A1C30]">
              <span>Direct From Workshop · Established 2024</span>
            </div>
          </div>

          {/* Column 2: Discover & Collections */}
          <div className="md:col-span-2 space-y-3">
            <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-[#6B6862] font-normal">
              Discovery
            </h2>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/new-in" className="hover:text-[#7A1C30] transition-colors">
                  New Arrivals
                </Link>
              </li>
              <li>
                <Link href="/products" className="hover:text-[#7A1C30] transition-colors">
                  Complete Catalogue
                </Link>
              </li>
              <li>
                <Link href="/category/shirts" className="hover:text-[#7A1C30] transition-colors">
                  Shirts
                </Link>
              </li>
              <li>
                <Link href="/category/trousers" className="hover:text-[#7A1C30] transition-colors">
                  Trousers
                </Link>
              </li>
              <li>
                <Link href="/category/t-shirts" className="hover:text-[#7A1C30] transition-colors">
                  T-Shirts & Polos
                </Link>
              </li>
              <li>
                <Link href="/collections" className="hover:text-[#7A1C30] transition-colors">
                  Curated Collections
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: The House */}
          <div className="md:col-span-3 space-y-3">
            <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-[#6B6862] font-normal">
              Craft & House
            </h2>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/about" className="hover:text-[#7A1C30] transition-colors">
                  About RIVERRIDGE
                </Link>
              </li>
              <li>
                <Link href="/factory" className="hover:text-[#7A1C30] transition-colors">
                  Our Dedicated Factory
                </Link>
              </li>
              <li>
                <Link href="/craftsmanship" className="hover:text-[#7A1C30] transition-colors">
                  Tailoring Craftsmanship
                </Link>
              </li>
              <li>
                <Link href="/size-guide" className="hover:text-[#7A1C30] transition-colors">
                  Sartorial Size Guide
                </Link>
              </li>
              <li>
                <Link href="/shipping" className="hover:text-[#7A1C30] transition-colors">
                  Shipping Information
                </Link>
              </li>
              <li>
                <Link href="/returns-policy" className="hover:text-[#7A1C30] transition-colors">
                  Returns & Exchanges Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Newsletter & Direct Circulation */}
          <div className="md:col-span-3 space-y-4">
            <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-[#6B6862] font-normal">
              Private Circulation
            </h2>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Receive private dispatch notes on seasonal releases, fabric arrivals, and tailoring perspectives.
            </p>

            {subscribed ? (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                <Check size={16} />
                <span>Thank you. You are enrolled in our private dispatch list.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="space-y-2">
                <div className="flex items-center border-b border-[#141414] pb-1">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter email address"
                    aria-label="Email for newsletter subscription"
                    required
                    className="bg-transparent text-xs text-[#141414] placeholder-[#8C887F] focus:outline-none w-full tracking-wide py-1"
                  />
                  <button
                    type="submit"
                    aria-label="Subscribe to newsletter"
                    className="text-[#141414] hover:text-[#7A1C30] cursor-pointer ml-2 p-1"
                  >
                    <ArrowRight size={15} />
                  </button>
                </div>
                <span className="text-[10px] text-[#8C887F] font-sans block">
                  Simulated local demonstration · No marketing spam
                </span>
              </form>
            )}

            <div className="pt-2 flex items-center space-x-4 text-xs font-medium">
              <Link href="/contact" className="hover:text-[#7A1C30] transition-colors">
                Contact
              </Link>
              <span>·</span>
              <Link href="/faq" className="hover:text-[#7A1C30] transition-colors">
                FAQs
              </Link>
              <span>·</span>
              <Link href="/privacy" className="hover:text-[#7A1C30] transition-colors">
                Privacy
              </Link>
              <span>·</span>
              <Link href="/terms" className="hover:text-[#7A1C30] transition-colors">
                Terms
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Legal & Copyright Bar */}
        <div className="mt-12 pt-6 border-t border-[#E5E0D8] flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-[#8C887F] font-sans">
          <span>© 2026 RIVERRIDGE Menswear · Functional E-Commerce Prototype · Connected Manufacturing ERP</span>
          <div className="flex items-center space-x-4">
            <Link href="/privacy" className="hover:text-[#141414] transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-[#141414] transition-colors">
              Terms & Conditions
            </Link>
            <Link href="/shipping" className="hover:text-[#141414] transition-colors">
              Shipping Policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
