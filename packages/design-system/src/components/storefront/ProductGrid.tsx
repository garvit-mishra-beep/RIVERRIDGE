import React from 'react';

export interface ProductGridProps {
  children: React.ReactNode;
  columns?: 2 | 3 | 4;
  className?: string;
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  children,
  columns = 4,
  className = '',
}) => {
  let colClasses = 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4';
  if (columns === 2) colClasses = 'grid-cols-1 sm:grid-cols-2';
  if (columns === 3) colClasses = 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3';

  return (
    <div className={`grid gap-x-6 gap-y-10 ${colClasses} ${className}`}>
      {children}
    </div>
  );
};
