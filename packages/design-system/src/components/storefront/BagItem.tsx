import React from 'react';
import { formatINR } from './ProductPrice';
import { QuantityStepper } from './QuantityStepper';
import { Trash2 } from 'lucide-react';

export interface BagItemProps {
  id: string;
  title: string;
  size: string;
  color: string;
  pricePaise: number | bigint;
  quantity: number;
  imageUrl?: string;
  onQuantityChange?: (qty: number) => void;
  onRemove?: () => void;
}

export const BagItem: React.FC<BagItemProps> = ({
  id: _id,
  title,
  size,
  color,
  pricePaise,
  quantity,
  imageUrl,
  onQuantityChange,
  onRemove,
}) => {
  return (
    <div className="flex gap-4 py-4 border-b border-[#E5E0D8]">
      {/* Thumbnail */}
      <div className="w-20 h-24 bg-[#EFE9DF] shrink-0 border border-[#E5E0D8] overflow-hidden">
        {imageUrl ? (
          <img src={imageUrl} alt={title} className="w-full h-full object-cover object-center" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[10px] text-[#9E9E9E]">
            RIVERRIDGE
          </div>
        )}
      </div>

      {/* Details */}
      <div className="flex-1 flex flex-col justify-between">
        <div className="flex justify-between items-start">
          <div className="flex flex-col">
            <h4 className="font-serif text-sm font-medium text-[#141414] line-clamp-1">{title}</h4>
            <span className="text-xs text-[#6B6862] mt-0.5">
              Size: {size} · Color: {color}
            </span>
          </div>

          <span className="text-sm font-semibold text-[#141414] tnum">
            {formatINR(Number(pricePaise) * quantity)}
          </span>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between mt-3">
          <QuantityStepper
            value={quantity}
            onChange={(q) => onQuantityChange?.(q)}
          />

          <button
            type="button"
            aria-label="Remove item"
            onClick={onRemove}
            className="text-xs text-[#94A3B8] hover:text-[#A61B1B] transition-colors inline-flex items-center gap-1 cursor-pointer"
          >
            <Trash2 size={13} />
            <span>Remove</span>
          </button>
        </div>
      </div>
    </div>
  );
};
