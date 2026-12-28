import React from 'react';

export interface CampaignAnnotationProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * 5% Quirky Editorial Handwritten Style Annotation.
 * Strictly non-whimsical, subtle campaign microcopy in deep wine serif script.
 */
export const CampaignAnnotation: React.FC<CampaignAnnotationProps> = ({
  children,
  className = '',
}) => {
  return (
    <div className={`font-serif italic text-sm text-[#7A1C30] tracking-wide select-none ${className}`}>
      {children}
    </div>
  );
};
