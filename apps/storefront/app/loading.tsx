import React from 'react';

export default function Loading() {
  return (
    <div className="min-h-screen bg-[#F5F2ED] flex flex-col justify-between">
      {/* Top Header Placeholder */}
      <div className="h-20 border-b border-[#E5E0D8] bg-[#F5F2ED] animate-pulse" />

      {/* Main Skeleton */}
      <main className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-12 flex-1 w-full space-y-8 animate-pulse">
        <div className="h-10 bg-[#E5E0D8] w-1/3" />
        <div className="h-4 bg-[#E5E0D8] w-1/4" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-6">
          <div className="aspect-[3/4] bg-[#E5E0D8]" />
          <div className="aspect-[3/4] bg-[#E5E0D8]" />
          <div className="aspect-[3/4] bg-[#E5E0D8]" />
          <div className="aspect-[3/4] bg-[#E5E0D8]" />
        </div>
      </main>

      {/* Footer Placeholder */}
      <div className="h-40 border-t border-[#E5E0D8] bg-[#F5F2ED] animate-pulse" />
    </div>
  );
}
