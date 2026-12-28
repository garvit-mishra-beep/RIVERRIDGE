'use client';

import React, { useState } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { SlidersHorizontal, X, RotateCcw } from 'lucide-react';
import type { PublicFilterOptions } from '@riverridge/shared-types';

interface FilterPanelProps {
  filterOptions: PublicFilterOptions | null;
  activeCategory?: string;
  className?: string;
}

export function FilterPanel({ filterOptions, activeCategory, className = '' }: FilterPanelProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  if (!filterOptions) return null;

  const currentCategory = activeCategory || searchParams.get('category') || '';
  const currentColor = searchParams.get('color') || '';
  const currentSize = searchParams.get('size') || '';
  const currentFit = searchParams.get('fit') || '';
  const currentMinPrice = searchParams.get('minPrice') || '';
  const currentMaxPrice = searchParams.get('maxPrice') || '';

  // Count active applied filters
  const activeFilterCount = [
    currentCategory && !activeCategory,
    currentColor,
    currentSize,
    currentFit,
    currentMinPrice || currentMaxPrice,
  ].filter(Boolean).length;

  const updateParam = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.set('page', '1');
    router.push(`${pathname}?${params.toString()}`);
  };

  const clearAllFilters = () => {
    const params = new URLSearchParams();
    if (activeCategory) {
      params.set('category', activeCategory);
    }
    const sort = searchParams.get('sort');
    if (sort) params.set('sort', sort);
    router.push(`${pathname}?${params.toString()}`);
  };

  const FilterContent = () => (
    <div className="space-y-6 text-xs text-[#141414]">
      {/* Active Filter Chips */}
      {activeFilterCount > 0 && (
        <div className="pb-4 border-b border-[#E5E0D8] space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono uppercase text-[#6B6862] text-[11px]">Applied ({activeFilterCount})</span>
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-[11px] text-[#7A1C30] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw size={11} />
              <span>Reset All</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {currentColor && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-[#CBD5E1] text-[#141414] text-[11px]">
                Color: {currentColor}
                <button type="button" onClick={() => updateParam('color', null)} className="hover:text-[#7A1C30]">
                  <X size={12} />
                </button>
              </span>
            )}
            {currentSize && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-[#CBD5E1] text-[#141414] text-[11px]">
                Size: {currentSize}
                <button type="button" onClick={() => updateParam('size', null)} className="hover:text-[#7A1C30]">
                  <X size={12} />
                </button>
              </span>
            )}
            {currentFit && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-[#CBD5E1] text-[#141414] text-[11px]">
                Fit: {currentFit}
                <button type="button" onClick={() => updateParam('fit', null)} className="hover:text-[#7A1C30]">
                  <X size={12} />
                </button>
              </span>
            )}
            {(currentMinPrice || currentMaxPrice) && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-[#CBD5E1] text-[#141414] text-[11px]">
                Price Filter
                <button
                  type="button"
                  onClick={() => {
                    updateParam('minPrice', null);
                    updateParam('maxPrice', null);
                  }}
                  className="hover:text-[#7A1C30]"
                >
                  <X size={12} />
                </button>
              </span>
            )}
          </div>
        </div>
      )}

      {/* 1. Category Filter (If not already locked to category route) */}
      {!activeCategory && filterOptions.categories.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-mono uppercase text-[11px] tracking-wider text-[#6B6862]">Category</h4>
          <div className="space-y-1.5">
            {filterOptions.categories.map((cat) => {
              const isSelected = currentCategory === cat.slug;
              return (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => updateParam('category', isSelected ? null : cat.slug)}
                  className={`w-full flex items-center justify-between text-left py-1 px-1.5 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#7A1C30] text-white font-medium' : 'hover:bg-black/5 text-[#141414]'
                  }`}
                >
                  <span>{cat.name}</span>
                  <span className={isSelected ? 'text-white/80' : 'text-[#8C887F]'}>({cat.count})</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Size Filter */}
      {filterOptions.sizes.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[#E5E0D8]">
          <h4 className="font-mono uppercase text-[11px] tracking-wider text-[#6B6862]">Size</h4>
          <div className="grid grid-cols-4 gap-1.5">
            {filterOptions.sizes.map((sz) => {
              const isSelected = currentSize === sz;
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => updateParam('size', isSelected ? null : sz)}
                  className={`py-1.5 text-center font-mono text-xs border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#141414] text-white border-[#141414]'
                      : 'bg-white text-[#141414] border-[#CBD5E1] hover:border-[#141414]'
                  }`}
                >
                  {sz}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Colour Filter */}
      {filterOptions.colors.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[#E5E0D8]">
          <h4 className="font-mono uppercase text-[11px] tracking-wider text-[#6B6862]">Colour Palette</h4>
          <div className="grid grid-cols-2 gap-1.5">
            {filterOptions.colors.map((col) => {
              const isSelected = currentColor.toLowerCase() === col.name.toLowerCase();
              return (
                <button
                  key={col.name}
                  type="button"
                  onClick={() => updateParam('color', isSelected ? null : col.name)}
                  className={`flex items-center gap-2 p-1.5 border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#7A1C30] bg-[#7A1C30]/5 text-[#7A1C30] font-semibold'
                      : 'border-[#E5E0D8] bg-white text-[#141414] hover:border-[#CBD5E1]'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                    style={{ backgroundColor: col.hex }}
                  />
                  <span className="truncate text-[11px]">{col.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Fit Filter */}
      {filterOptions.fits.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[#E5E0D8]">
          <h4 className="font-mono uppercase text-[11px] tracking-wider text-[#6B6862]">Tailored Fit</h4>
          <div className="space-y-1">
            {filterOptions.fits.map((fit) => {
              const isSelected = currentFit === fit;
              return (
                <button
                  key={fit}
                  type="button"
                  onClick={() => updateParam('fit', isSelected ? null : fit)}
                  className={`w-full text-left py-1 px-1.5 text-xs transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#7A1C30] text-white font-medium' : 'hover:bg-black/5 text-[#141414]'
                  }`}
                >
                  {fit}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. Price Brackets Filter */}
      <div className="space-y-2 pt-2 border-t border-[#E5E0D8]">
        <h4 className="font-mono uppercase text-[11px] tracking-wider text-[#6B6862]">Price Bracket</h4>
        <div className="space-y-1 text-xs">
          {[
            { label: 'Under ₹2,500', min: null, max: 250000 },
            { label: '₹2,500 – ₹4,000', min: 250000, max: 400000 },
            { label: '₹4,000 – ₹5,500', min: 400000, max: 550000 },
            { label: 'Above ₹5,500', min: 550000, max: null },
          ].map((bracket) => {
            const isSelected =
              (bracket.min === null ? !currentMinPrice : currentMinPrice === bracket.min.toString()) &&
              (bracket.max === null ? !currentMaxPrice : currentMaxPrice === bracket.max.toString());

            return (
              <button
                key={bracket.label}
                type="button"
                onClick={() => {
                  if (isSelected) {
                    updateParam('minPrice', null);
                    updateParam('maxPrice', null);
                  } else {
                    const params = new URLSearchParams(searchParams.toString());
                    if (bracket.min) params.set('minPrice', bracket.min.toString());
                    else params.delete('minPrice');
                    if (bracket.max) params.set('maxPrice', bracket.max.toString());
                    else params.delete('maxPrice');
                    params.set('page', '1');
                    router.push(`${pathname}?${params.toString()}`);
                  }
                }}
                className={`w-full text-left py-1 px-1.5 transition-colors cursor-pointer ${
                  isSelected ? 'bg-[#7A1C30] text-white font-medium' : 'hover:bg-black/5 text-[#141414]'
                }`}
              >
                {bracket.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Filter Panel */}
      <aside className={`hidden lg:block w-64 shrink-0 bg-[#F5F2ED] border-r border-[#E5E0D8] p-5 ${className}`}>
        <div className="sticky top-24">
          <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D8] mb-4">
            <span className="font-mono uppercase tracking-[0.18em] text-xs font-semibold text-[#141414]">
              Refine Collection
            </span>
          </div>
          <FilterContent />
        </div>
      </aside>

      {/* Mobile Filter Trigger Button */}
      <div className="lg:hidden w-full py-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 border border-[#CBD5E1] bg-white text-xs font-mono uppercase text-[#141414] hover:border-[#141414] transition-colors cursor-pointer"
        >
          <SlidersHorizontal size={14} />
          <span>Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}</span>
        </button>
      </div>

      {/* Mobile Filter Drawer Overlay */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-black/60">
          <div className="bg-[#F5F2ED] max-h-[85vh] overflow-y-auto p-5 border-t border-[#E5E0D8] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D8]">
              <span className="font-mono uppercase text-xs tracking-wider font-semibold text-[#141414]">
                Refine Selection {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1.5 text-[#141414] hover:text-[#7A1C30] cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <FilterContent />

            <div className="pt-4 border-t border-[#E5E0D8] flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  clearAllFilters();
                  setMobileDrawerOpen(false);
                }}
                className="w-1/3 py-2.5 border border-[#CBD5E1] text-xs font-mono uppercase text-[#141414] text-center"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="w-2/3 py-2.5 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider text-center"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
