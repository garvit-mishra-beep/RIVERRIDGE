'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  X,
  ShoppingBag,
  Shirt,
  Factory,
  Users,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import type { GlobalSearchResultDTO } from '@riverridge/shared-types';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GlobalSearchModal({ isOpen, onClose }: GlobalSearchModalProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<GlobalSearchResultDTO[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    } else {
      setQuery('');
      setResults([]);
      setHasSearched(false);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) {
          onClose();
        }
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!query.trim() || query.trim().length < 2) {
      setResults([]);
      setLoading(false);
      setHasSearched(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/proxy/api/v1/worker/dashboard/search?q=${encodeURIComponent(query.trim())}`);
        if (res.ok) {
          const json = await res.json();
          if (json?.success && json?.data?.results) {
            setResults(json.data.results);
          }
        }
      } catch {
        // Quiet
      } finally {
        setLoading(false);
        setHasSearched(true);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  if (!isOpen) return null;

  const handleSelect = (url: string) => {
    onClose();
    router.push(url);
  };

  const getDomainIcon = (domain: string) => {
    switch (domain) {
      case 'ORDERS':
        return <ShoppingBag size={14} className="text-[#7A1C30]" />;
      case 'PRODUCTS':
        return <Shirt size={14} className="text-[#2D5A27]" />;
      case 'BATCHES':
        return <Factory size={14} className="text-[#1E293B]" />;
      case 'WORKERS':
        return <Users size={14} className="text-[#9A3412]" />;
      default:
        return <Search size={14} className="text-[#64748B]" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-2xl bg-white border border-[#CBD5E1] shadow-2xl rounded-[4px] overflow-hidden z-10 flex flex-col max-h-[80vh]">
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-[#E5E0D8] bg-[#FDFCFB]">
          <Search size={18} className="text-[#8A8A8A] shrink-0 mr-3" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search orders, products, manufacturing batches, workers..."
            className="w-full text-sm bg-transparent border-none text-[#141414] placeholder-[#8A8A8A] focus:outline-none"
            aria-label="Global search query"
          />
          {loading && <Loader2 size={16} className="animate-spin text-[#7A1C30] shrink-0 ml-2" />}
          {query && !loading && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 text-[#8A8A8A] hover:text-[#141414] cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
          <kbd className="hidden sm:inline-block ml-3 text-[10px] font-mono text-[#8A8A8A] border border-[#CBD5E1] px-1.5 py-0.5 rounded bg-[#F8FAFC]">
            ESC
          </kbd>
        </div>

        {/* Results Container */}
        <div className="overflow-y-auto p-2 divide-y divide-[#F1EFEA]">
          {loading && results.length === 0 && (
            <div className="py-8 text-center text-xs text-[#8A8A8A]">
              Searching across operational records...
            </div>
          )}

          {!loading && hasSearched && results.length === 0 && (
            <div className="py-8 text-center">
              <p className="text-xs font-medium text-[#141414]">No records found</p>
              <p className="text-[11px] text-[#8A8A8A] mt-1">
                No matching orders, products, batches, or workers found for "{query}".
              </p>
            </div>
          )}

          {!hasSearched && !loading && (
            <div className="py-6 px-4 text-center">
              <p className="text-xs text-[#6B6862]">
                Type at least 2 characters to search across live ERP databases.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 mt-3 text-[11px] text-[#8A8A8A]">
                <span className="inline-flex items-center gap-1 bg-[#F5F2ED] px-2 py-0.5 rounded border border-[#E5E0D8]">
                  <ShoppingBag size={11} /> Orders (RR-...)
                </span>
                <span className="inline-flex items-center gap-1 bg-[#F5F2ED] px-2 py-0.5 rounded border border-[#E5E0D8]">
                  <Shirt size={11} /> Products (Linen, Oxford...)
                </span>
                <span className="inline-flex items-center gap-1 bg-[#F5F2ED] px-2 py-0.5 rounded border border-[#E5E0D8]">
                  <Factory size={11} /> Batches (CUT-, STITCH-)
                </span>
                <span className="inline-flex items-center gap-1 bg-[#F5F2ED] px-2 py-0.5 rounded border border-[#E5E0D8]">
                  <Users size={11} /> Workers (WRK-...)
                </span>
              </div>
            </div>
          )}

          {results.length > 0 && (
            <div className="space-y-1">
              {results.map((item) => (
                <button
                  key={`${item.domain}-${item.id}`}
                  type="button"
                  onClick={() => handleSelect(item.url)}
                  className="w-full flex items-center justify-between p-3 text-left rounded hover:bg-[#F5F2ED] transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-7 h-7 rounded bg-[#F8FAFC] border border-[#CBD5E1] flex items-center justify-center shrink-0">
                      {getDomainIcon(item.domain)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#141414] truncate">
                          {item.title}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[#EBE7DF] text-[#57534E] uppercase">
                          {item.domain}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6B6862] truncate mt-0.5">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    {item.status && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-[#CBD5E1] bg-white text-[#475569]">
                        {item.status}
                      </span>
                    )}
                    <ChevronRight size={14} className="text-[#CBD5E1] group-hover:text-[#7A1C30] transition-colors" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-4 py-2 bg-[#F8FAFC] border-t border-[#E5E0D8] flex items-center justify-between text-[11px] text-[#8A8A8A]">
          <span>Permissions filter applied in real time</span>
          <span>{results.length} results</span>
        </div>
      </div>
    </div>
  );
}
