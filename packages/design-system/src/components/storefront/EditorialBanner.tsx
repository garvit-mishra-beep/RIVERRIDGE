import React from 'react';
import { Button } from '../../primitives/Button';

export interface EditorialBannerProps {
  headline: string;
  subheadline?: string;
  bodyText: string;
  ctaText?: string;
  onCtaClick?: () => void;
  imageUrl?: string;
  imageAlt?: string;
  className?: string;
}

export const EditorialBanner: React.FC<EditorialBannerProps> = ({
  headline,
  subheadline,
  bodyText,
  ctaText = 'EXPLORE COLLECTION',
  onCtaClick,
  imageUrl,
  imageAlt,
  className = '',
}) => {
  return (
    <section className={`relative w-full bg-[#F5F2ED] border-y border-[#E5E0D8] overflow-hidden ${className}`}>
      <div className="max-w-7xl mx-auto px-6 py-16 md:py-24 grid grid-cols-1 md:grid-cols-12 gap-10 items-center">
        {/* Left Column: Editorial Typography */}
        <div className="md:col-span-7 flex flex-col items-start gap-6">
          {subheadline && (
            <span className="text-xs uppercase tracking-[0.2em] text-[#7A1C30] font-semibold">
              {subheadline}
            </span>
          )}

          <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#141414] leading-[1.15] tracking-tight">
            {headline}
          </h1>

          <p className="text-sm md:text-base text-[#6B6862] max-w-lg leading-relaxed">
            {bodyText}
          </p>

          <Button
            size="lg"
            variant="primary"
            context="storefront"
            onClick={onCtaClick}
            className="mt-2"
          >
            {ctaText}
          </Button>
        </div>

        {/* Right Column: Portrait Visual */}
        <div className="md:col-span-5 relative aspect-[3/4] bg-[#C8BBA9] overflow-hidden border border-[#E5E0D8]">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={imageAlt || headline}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-center p-6 bg-[#C8BBA9]">
              <span className="font-serif text-xl italic text-[#141414]">
                A Study in Form & Restraint
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
