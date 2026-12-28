'use client';

import React from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems?: number;
}

export function Pagination({ currentPage, totalPages }: PaginationProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  if (totalPages <= 1) return null;

  const navigateToPage = (page: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', page.toString());
    router.push(`${pathname}?${params.toString()}`);
  };

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav aria-label="Pagination" className="mt-12 pt-6 border-t border-[#E5E0D8] flex items-center justify-between">
      {/* Previous Button */}
      <button
        type="button"
        disabled={currentPage <= 1}
        onClick={() => navigateToPage(currentPage - 1)}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono uppercase border border-[#CBD5E1] text-[#141414] hover:bg-[#141414] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
      >
        <ChevronLeft size={14} />
        <span className="hidden sm:inline">Previous</span>
      </button>

      {/* Page Numbers */}
      <div className="flex items-center space-x-1 sm:space-x-2">
        {pages.map((p) => {
          const isCurrent = p === currentPage;
          return (
            <button
              key={p}
              type="button"
              aria-current={isCurrent ? 'page' : undefined}
              onClick={() => navigateToPage(p)}
              className={`w-8 h-8 flex items-center justify-center text-xs font-mono transition-colors ${
                isCurrent
                  ? 'bg-[#7A1C30] text-white font-bold'
                  : 'bg-white border border-[#CBD5E1] text-[#141414] hover:border-[#141414]'
              }`}
            >
              {p}
            </button>
          );
        })}
      </div>

      {/* Next Button */}
      <button
        type="button"
        disabled={currentPage >= totalPages}
        onClick={() => navigateToPage(currentPage + 1)}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono uppercase border border-[#CBD5E1] text-[#141414] hover:bg-[#141414] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
      >
        <span className="hidden sm:inline">Next</span>
        <ChevronRight size={14} />
      </button>
    </nav>
  );
}
