import React from 'react';

export interface ColourSwatchItem {
  id: string;
  name: string;
  hex: string;
  inStock?: boolean;
}

export interface ColourSwatchProps {
  colors: ColourSwatchItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  size?: 'sm' | 'md';
  className?: string;
}

export const ColourSwatch: React.FC<ColourSwatchProps> = ({
  colors,
  selectedId,
  onSelect,
  size = 'md',
  className = '',
}) => {
  const sizeClasses = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  return (
    <div className={`flex items-center gap-1.5 ${className}`} role="radiogroup" aria-label="Select color">
      {colors.map((c) => {
        const isSelected = selectedId === c.id;

        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={c.name}
            title={c.name}
            disabled={c.inStock === false}
            onClick={() => onSelect(c.id)}
            className={`relative rounded-full transition-transform cursor-pointer p-0.5 focus:outline-none focus:ring-1 focus:ring-[#7A1C30] ${
              isSelected ? 'ring-1 ring-[#141414] scale-110' : 'hover:scale-105'
            } ${c.inStock === false ? 'opacity-40 cursor-not-allowed' : ''}`}
          >
            <span
              className={`block rounded-full border border-black/10 ${sizeClasses}`}
              style={{ backgroundColor: c.hex }}
            />
          </button>
        );
      })}
    </div>
  );
};
