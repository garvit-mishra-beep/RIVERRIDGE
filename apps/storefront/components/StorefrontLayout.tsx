import React from 'react';
import { StorefrontHeader } from './StorefrontHeader';
import { StorefrontFooter } from './StorefrontFooter';

interface StorefrontLayoutProps {
  children: React.ReactNode;
}

export function StorefrontLayout({ children }: StorefrontLayoutProps) {
  return (
    <div className="min-h-screen bg-[#F5F2ED] text-[#141414] font-sans antialiased selection:bg-[#7A1C30] selection:text-white m-0 p-0 flex flex-col justify-between">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-[#141414] focus:text-white focus:px-4 focus:py-2 focus:text-xs focus:font-mono focus:uppercase"
      >
        Skip to main content
      </a>
      <StorefrontHeader />
      <main id="main-content" className="flex-1 w-full">
        {children}
      </main>
      <StorefrontFooter />
    </div>
  );
}
