import React from 'react';

export interface CategoryItem {
  id: string;
  name: string;
  count?: number;
}

export interface CategoryStripProps {
  categories: CategoryItem[];
  selectedId?: string;
  onSelect: (id: string) => void;
  className?: string;
}

export const CategoryStrip: React.FC<CategoryStripProps> = ({
  categories,
  selectedId,
  onSelect,
  className = '',
}) => {
  return (
    <div className={`w-full overflow-x-auto scrollbar-none border-b border-[#E5E0D8] bg-[#F5F2ED] ${className}`}>
      <div className="flex items-center gap-6 px-6 py-3 min-w-max">
        {categories.map((cat) => {
          const isSelected = selectedId === cat.id;

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelect(cat.id)}
              className={`text-xs uppercase tracking-[0.15em] font-medium transition-colors cursor-pointer select-none pb-1 border-b-2 ${
                isSelected
                  ? 'border-[#7A1C30] text-[#7A1C30] font-semibold'
                  : 'border-transparent text-[#6B6862] hover:text-[#141414]'
              }`}
            >
              <span>{cat.name}</span>
              {cat.count !== undefined && (
                <span className="text-[10px] text-[#A8A59E] ml-1.5 font-normal">
                  ({cat.count})
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
