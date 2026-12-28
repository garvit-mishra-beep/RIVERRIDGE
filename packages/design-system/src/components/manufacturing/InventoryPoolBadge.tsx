import React from 'react';
import { Badge } from '../../primitives/Badge';

export type InventoryPoolType = 'ONLINE' | 'WHOLESALE' | 'SHARED';

export interface InventoryPoolBadgeProps {
  pool: InventoryPoolType;
  className?: string;
}

export const InventoryPoolBadge: React.FC<InventoryPoolBadgeProps> = ({ pool, className = '' }) => {
  switch (pool) {
    case 'ONLINE':
      return (
        <Badge variant="pool-online" size="sm" dot className={className}>
          Online Storefront
        </Badge>
      );
    case 'WHOLESALE':
      return (
        <Badge variant="pool-wholesale" size="sm" dot className={className}>
          Wholesale B2B
        </Badge>
      );
    case 'SHARED':
      return (
        <Badge variant="pool-shared" size="sm" dot className={className}>
          Shared Buffer
        </Badge>
      );
    default:
      return <Badge variant="neutral" size="sm" className={className}>{pool}</Badge>;
  }
};
