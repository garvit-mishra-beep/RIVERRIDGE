import React from 'react';
import { Badge } from '../../primitives/Badge';

export type StockStatusType = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'COMMITTED';

export interface StockIndicatorProps {
  available: number;
  lowStockThreshold?: number;
  className?: string;
}

export const StockIndicator: React.FC<StockIndicatorProps> = ({
  available,
  lowStockThreshold = 10,
  className = '',
}) => {
  let status: StockStatusType = 'IN_STOCK';
  if (available <= 0) {
    status = 'OUT_OF_STOCK';
  } else if (available <= lowStockThreshold) {
    status = 'LOW_STOCK';
  }

  switch (status) {
    case 'IN_STOCK':
      return (
        <Badge variant="success" size="sm" dot className={className}>
          {available} in stock
        </Badge>
      );
    case 'LOW_STOCK':
      return (
        <Badge variant="warning" size="sm" dot className={className}>
          Low stock ({available})
        </Badge>
      );
    case 'OUT_OF_STOCK':
      return (
        <Badge variant="error" size="sm" dot className={className}>
          Out of stock
        </Badge>
      );
    default:
      return (
        <Badge variant="neutral" size="sm" className={className}>
          {available} units
        </Badge>
      );
  }
};
