import React from 'react';
import { ProductPrice } from './ProductPrice';
import { ColourSwatch, ColourSwatchItem } from './ColourSwatch';
import { Heart } from 'lucide-react';

export interface ProductCardProps {
  id: string;
  title: string;
  category: string;
  pricePaise: number | bigint;
  mrpPaise?: number | bigint;
  imageUrl?: string;
  altText?: string;
  colors?: ColourSwatchItem[];
  selectedColorId?: string;
  onColorChange?: (colorId: string) => void;
  isWishlisted?: boolean;
  onToggleWishlist?: (id: string) => void;
  badgeText?: string;
  onClick?: (id: string) => void;
  className?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  id,
  title,
  category,
  pricePaise,
  mrpPaise,
  imageUrl,
  altText,
  colors,
  selectedColorId,
  onColorChange,
  isWishlisted = false,
  onToggleWishlist,
  badgeText,
  onClick,
  className = '',
}) => {
  return (
    <div 
      className={`group flex flex-col cursor-pointer ${className}`}
      onClick={() => onClick?.(id)}
    >
      {/* 3:4 Aspect Ratio Image Container */}
      <div className="relative aspect-[3/4] w-full bg-[#EFE9DF] overflow-hidden rounded-none border border-[#E5E0D8] group-hover:border-[#141414] transition-colors">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={altText || title}
            className="w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[#9E9E9E] bg-[#EFE9DF]">
            <span className="font-serif text-sm italic">{title}</span>
          </div>
        )}

        {/* Badge (e.g. "NEW IN", "BESTSELLER") */}
        {badgeText && (
          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase bg-[#141414] text-white">
            {badgeText}
          </span>
        )}

        {/* Wishlist Button */}
        <button
          type="button"
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist?.(id);
          }}
          className="absolute top-2.5 right-2.5 p-1.5 bg-white/80 hover:bg-white text-[#141414] transition-colors focus:outline-none"
        >
          <Heart 
            size={16} 
            className={isWishlisted ? "fill-[#7A1C30] text-[#7A1C30]" : "text-[#141414]"} 
          />
        </button>
      </div>

      {/* Product Metadata */}
      <div className="flex flex-col pt-3 gap-1">
        <span className="text-[11px] uppercase tracking-wider text-[#6B6862]">
          {category}
        </span>

        <h3 className="font-serif text-sm font-medium text-[#141414] group-hover:text-[#7A1C30] transition-colors line-clamp-1">
          {title}
        </h3>

        <ProductPrice pricePaise={pricePaise} mrpPaise={mrpPaise} size="sm" />

        {/* Color Swatches */}
        {colors && colors.length > 0 && (
          <div className="pt-1.5" onClick={(e) => e.stopPropagation()}>
            <ColourSwatch
              colors={colors}
              selectedId={selectedColorId || colors[0].id}
              onSelect={(cid) => onColorChange?.(cid)}
              size="sm"
            />
          </div>
        )}
      </div>
    </div>
  );
};
