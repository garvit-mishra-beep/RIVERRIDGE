import React from 'react';

export interface SizeOption {
  id: string;
  label: string;
  inStock: boolean;
}

export interface SizeSelectorProps {
  sizes: SizeOption[];
  selectedId?: string;
  onSelect: (id: string) => void;
  className?: string;
}

export const SizeSelector: React.FC<SizeSelectorProps> = ({
  sizes,
  selectedId,
  onSelect,
  className = '',
}) => {
  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`} role="radiogroup" aria-label="Select size">
      {sizes.map((s) => {
        const isSelected = selectedId === s.id;

        return (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={`Size ${s.label}`}
            disabled={!s.inStock}
            onClick={() => onSelect(s.id)}
            className={`min-w-10 h-10 px-2.5 flex items-center justify-center text-xs font-medium border transition-colors select-none rounded-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#7A1C30] ${
              isSelected
                ? 'bg-[#141414] text-white border-[#141414]'
                : s.inStock
                ? 'bg-white text-[#141414] border-[#E5E0D8] hover:border-[#141414]'
                : 'bg-[#F5F2ED] text-[#94A3B8] border-[#E5E0D8] cursor-not-allowed line-through'
            }`}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
};
