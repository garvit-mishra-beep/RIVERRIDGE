'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Shirt,
  FolderTree,
  Layers,
  Palette,
  Ruler,
  Sparkles,
  Tag,
} from 'lucide-react';

const CATALOGUE_TABS = [
  { href: '/products', label: 'Products & SKUs', icon: Shirt },
  { href: '/categories', label: 'Categories', icon: FolderTree },
  { href: '/collections', label: 'Collections', icon: Layers },
  { href: '/attributes', label: 'Colours & Sizes', icon: Palette },
  { href: '/size-guides', label: 'Size Guides', icon: Ruler },
  { href: '/merchandising', label: 'Merchandising', icon: Sparkles },
  { href: '/coupons', label: 'Coupons', icon: Tag },
];

export function CatalogueSubNav() {
  const pathname = usePathname();

  return (
    <div className="mb-5 border-b border-[#E5E0D8] bg-white px-2 pt-2 flex flex-wrap items-center gap-1 overflow-x-auto">
      {CATALOGUE_TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive =
          tab.href === '/products'
            ? pathname === '/products' || pathname.startsWith('/products/')
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
              isActive
                ? 'border-[#7A1C30] text-[#141414] bg-[#F5F2ED]/60'
                : 'border-transparent text-[#64748B] hover:text-[#141414] hover:border-[#CBD5E1]'
            }`}
          >
            <Icon size={13} className={isActive ? 'text-[#7A1C30]' : 'text-[#64748B]'} />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
