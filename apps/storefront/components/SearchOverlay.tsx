'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, ArrowRight, Loader2 } from 'lucide-react';
import { getSearchSuggestions } from '../lib/api';
import type { SearchSuggestionItem } from '@riverridge/shared-types';

interface SearchOverlayProps {
  onClose: () => void;
}

export function SearchOverlay({ onClose }: SearchOverlayProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestionItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Auto-focus input and bind Escape key
  useEffect(() => {
    inputRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Debounced search suggestion query
  useEffect(() => {
    if (query.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      const results = await getSearchSuggestions(query.trim());
      setSuggestions(results);
      setLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      onClose();
      router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    }
  };

  const handleSelectSuggestion = (slug: string) => {
    onClose();
    router.push(`/products/${slug}`);
  };

  const popularSearches = [
    'Classic Oxford Shirt',
    'Tailored Pleat Trouser',
    'Supima Heavyweight T-Shirt',
    'Riviera Linen',
    'Savile Row Formals',
  ];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/60 transition-opacity">
      <div className="bg-[#F5F2ED] border-b border-[#E5E0D8] p-4 sm:p-8 w-full shadow-2xl">
        <div className="max-w-4xl mx-auto">
          {/* Header Bar */}
          <div className="flex items-center justify-between pb-4 border-b border-[#E5E0D8]">
            <span className="text-xs uppercase tracking-[0.2em] font-mono text-[#6B6862]">
              Search Collection
            </span>
            <button
              type="button"
              aria-label="Close search"
              onClick={onClose}
              className="p-1.5 text-[#141414] hover:text-[#7A1C30] cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>

          {/* Search Input Form */}
          <form onSubmit={handleSubmit} className="mt-6 flex items-center gap-3">
            <div className="relative flex-1">
              <Search
                size={22}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A8A8A]"
              />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search shirts, trousers, fabrics, collections..."
                aria-label="Search catalogue"
                className="w-full bg-white border border-[#CBD5E1] pl-11 pr-10 py-3.5 text-sm sm:text-base text-[#141414] placeholder-[#9E9E9E] rounded-none focus:outline-none focus:border-[#7A1C30]"
              />
              {loading && (
                <Loader2
                  size={18}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#7A1C30] animate-spin"
                />
              )}
            </div>
            <button
              type="submit"
              className="bg-[#141414] text-white px-6 py-3.5 text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors rounded-none flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <span>Search</span>
              <ArrowRight size={14} />
            </button>
          </form>

          {/* Suggestions Dropdown */}
          {suggestions.length > 0 && (
            <div className="mt-5 border-t border-[#E5E0D8] pt-4">
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#6B6862] block mb-2">
                Suggested Products
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {suggestions.map((item) => (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => handleSelectSuggestion(item.slug)}
                    className="flex items-center gap-3 p-2 bg-white border border-[#E5E0D8] hover:border-[#7A1C30] transition-colors text-left cursor-pointer group"
                  >
                    <img
                      src={item.primaryImage}
                      alt={item.name}
                      className="w-12 h-14 object-cover shrink-0 bg-[#EFE9DF]"
                    />
                    <div className="flex-1 min-w-0">
                      <h5 className="font-serif text-sm text-[#141414] group-hover:text-[#7A1C30] transition-colors truncate">
                        {item.name}
                      </h5>
                      <span className="text-[11px] text-[#6B6862] block mt-0.5">
                        {item.category} · {item.priceInr}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Popular Search Shortcuts */}
          {suggestions.length === 0 && (
            <div className="mt-6 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono uppercase text-[#8C887F] text-[11px] mr-1">
                Popular:
              </span>
              {popularSearches.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setQuery(term);
                    onClose();
                    router.push(`/search?q=${encodeURIComponent(term)}`);
                  }}
                  className="px-3 py-1 bg-white border border-[#E5E0D8] text-[#57534E] hover:border-[#141414] hover:text-[#141414] transition-colors cursor-pointer text-xs"
                >
                  {term}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {/* Click outside to close */}
      <div className="flex-1" onClick={onClose} />
    </div>
  );
}
