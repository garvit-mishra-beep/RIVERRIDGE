'use client';

import React, { useState } from 'react';
import type { PublicProductImage } from '@riverridge/shared-types';

interface ProductImageGalleryProps {
  images: PublicProductImage[];
  fallbackImage?: string;
  productName: string;
}

export function ProductImageGallery({ images, fallbackImage, productName }: ProductImageGalleryProps) {
  const displayImages = images.length > 0
    ? images
    : [{ id: 'fallback', url: fallbackImage || '/images/prod-oxford-shirt.jpg', altText: productName, isPrimary: true }];

  const [activeIndex, setActiveIndex] = useState(0);
  const currentImage = displayImages[activeIndex] || displayImages[0];

  return (
    <div className="flex flex-col-reverse md:flex-row gap-4">
      {/* Thumbnails Column */}
      {displayImages.length > 1 && (
        <div className="flex md:flex-col gap-2.5 overflow-x-auto md:overflow-y-auto shrink-0 py-1">
          {displayImages.map((img, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <button
                key={img.id || idx}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`View photo ${idx + 1} of ${productName}`}
                className={`relative w-16 h-20 md:w-20 md:h-24 bg-[#E5E0D8] shrink-0 border transition-all cursor-pointer ${
                  isSelected ? 'border-[#141414] ring-1 ring-[#141414]' : 'border-[#CBD5E1] hover:border-[#141414]'
                }`}
              >
                <img
                  src={img.url}
                  alt={img.altText}
                  className="w-full h-full object-cover object-center"
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Main Image Container (3:4 portrait) */}
      <div className="relative aspect-[3/4] w-full flex-1 bg-[#E5E0D8] border border-[#E5E0D8] overflow-hidden">
        <img
          src={currentImage.url}
          alt={currentImage.altText || productName}
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute bottom-3 right-3 bg-[#141414]/75 text-white text-[10px] font-mono px-2 py-0.5 uppercase tracking-wider">
          Studio View {activeIndex + 1}/{displayImages.length}
        </div>
      </div>
    </div>
  );
}
