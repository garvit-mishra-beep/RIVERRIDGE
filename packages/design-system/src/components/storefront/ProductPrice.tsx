import React from 'react';

export interface ProductPriceProps {
  pricePaise: number | bigint;
  mrpPaise?: number | bigint;
  currency?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function formatINR(paise: number | bigint): string {
  const rupees = Number(paise) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(rupees);
}

export const ProductPrice: React.FC<ProductPriceProps> = ({
  pricePaise,
  mrpPaise,
  currency: _currency = 'INR',
  className = '',
  size = 'md',
}) => {
  const isDiscounted = mrpPaise && Number(mrpPaise) > Number(pricePaise);
  const discountPercent = isDiscounted 
    ? Math.round(((Number(mrpPaise) - Number(pricePaise)) / Number(mrpPaise)) * 100) 
    : 0;

  let textSize = 'text-sm';
  if (size === 'sm') textSize = 'text-xs';
  if (size === 'lg') textSize = 'text-lg font-semibold';

  return (
    <div className={`inline-flex items-baseline gap-2 font-medium ${textSize} ${className}`}>
      <span className="text-[#141414] tnum font-semibold">
        {formatINR(pricePaise)}
      </span>

      {isDiscounted && (
        <>
          <span className="text-[#94A3B8] line-through text-xs tnum">
            {formatINR(mrpPaise!)}
          </span>
          <span className="text-[#7A1C30] text-[11px] font-semibold">
            {discountPercent}% OFF
          </span>
        </>
      )}
    </div>
  );
};
