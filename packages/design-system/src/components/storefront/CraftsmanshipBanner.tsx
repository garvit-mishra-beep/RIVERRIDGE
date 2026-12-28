import React from 'react';
import { Button } from '../../primitives/Button';

export interface CraftsmanshipBannerProps {
  headline?: string;
  storyText?: string;
  onReadManifesto?: () => void;
  imageUrl?: string;
}

export const CraftsmanshipBanner: React.FC<CraftsmanshipBannerProps> = ({
  headline = 'THE RIVER RIDGE ATELIER IN BANGALORE',
  storyText = 'Every garment originates in our integrated vertical workshop. From raw Giza cotton to hand-inspected finishing, we control each cut, stitch, and press.',
  onReadManifesto,
  imageUrl,
}) => {
  return (
    <section className="w-full bg-[#141414] text-white border-y border-[#2A2A2A] overflow-hidden">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2">
        {/* Left: Artisan B&W Image */}
        <div className="relative aspect-[4/3] md:aspect-auto min-h-[300px] bg-[#1E1E1E]">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt="Artisan tailoring at Riverridge Mill"
              className="w-full h-full object-cover filter grayscale contrast-125"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[#555555] p-6 text-center">
              <span className="font-serif italic text-sm">
                [ Artisan Tailoring Hands — Riverridge Vertical Atelier ]
              </span>
            </div>
          )}
        </div>

        {/* Right: Story */}
        <div className="p-8 md:p-16 flex flex-col justify-center items-start gap-6">
          <span className="text-[11px] uppercase tracking-[0.2em] text-[#C8BBA9]">
            VERTICAL MANUFACTURING
          </span>

          <h2 className="font-serif text-2xl md:text-3xl font-normal leading-snug tracking-tight text-[#F5F2ED]">
            {headline}
          </h2>

          <p className="text-sm text-[#A8A59E] leading-relaxed max-w-md">
            {storyText}
          </p>

          <Button
            variant="outline"
            size="md"
            context="storefront"
            onClick={onReadManifesto}
            className="text-[#F5F2ED] border-[#C8BBA9] hover:bg-[#F5F2ED] hover:text-[#141414]"
          >
            READ OUR MANUFACTURING MANIFESTO →
          </Button>
        </div>
      </div>
    </section>
  );
};
