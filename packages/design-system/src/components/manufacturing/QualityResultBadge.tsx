import React from 'react';
import { Badge } from '../../primitives/Badge';

export type QualityResultType = 'APPROVED' | 'REWORK' | 'QUARANTINE' | 'REJECTED';

export interface QualityResultBadgeProps {
  result: QualityResultType;
  className?: string;
}

export const QualityResultBadge: React.FC<QualityResultBadgeProps> = ({ result, className = '' }) => {
  switch (result) {
    case 'APPROVED':
      return <Badge variant="success" size="sm" dot className={className}>QC Approved</Badge>;
    case 'REWORK':
      return <Badge variant="warning" size="sm" dot className={className}>Rework Required</Badge>;
    case 'QUARANTINE':
      return <Badge variant="error" size="sm" dot className={className}>Quarantined</Badge>;
    case 'REJECTED':
      return <Badge variant="error" size="sm" dot className={className}>Rejected</Badge>;
    default:
      return <Badge variant="neutral" size="sm" className={className}>{result}</Badge>;
  }
};
