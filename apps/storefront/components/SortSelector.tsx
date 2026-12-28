'use client';

import React from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';

interface SortSelectorProps {
  currentSort?: string;
  totalItems: number;
}

export function SortSelector({ currentSort = 'featured', totalItems }: SortSelectorProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const handleSortChange = (newSort: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('sort', newSort);
    params.set('page', '1'); // Reset to page 1 on sort change
    router.push(`${pathname}?${params.toString()}`);
  };

  const sortOptions = [
    { value: 'featured', label: 'Featured' },
    { value: 'newest', label: 'Newest Arrivals' },
    { value: 'price-asc', label: 'Price: Low to High' },
    { value: 'price-desc', label: 'Price: High to Low' },
    { value: 'name-asc', label: 'Name: A to Z' },
  ];

  return (
    <div className="flex items-center justify-between text-xs py-3 border-b border-[#E5E0D8]">
      <span className="font-mono uppercase text-[#6B6862] text-[11px]">
        {totalItems} {totalItems === 1 ? 'Garment' : 'Garments'} Found
      </span>

      <div className="flex items-center gap-2">
        <label htmlFor="catalogue-sort" className="font-mono uppercase text-[#8C887F] text-[11px] hidden sm:inline">
          Sort by:
        </label>
        <select
          id="catalogue-sort"
          value={currentSort}
          onChange={(e) => handleSortChange(e.target.value)}
          className="bg-white border border-[#CBD5E1] text-[#141414] px-2.5 py-1.5 text-xs font-sans rounded-none focus:outline-none focus:border-[#7A1C30] cursor-pointer"
        >
          {sortOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
