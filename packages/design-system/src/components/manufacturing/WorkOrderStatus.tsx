import React from 'react';
import { Badge } from '../../primitives/Badge';

export type WorkOrderStatusType = 'QUEUED' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'REWORK';

export interface WorkOrderStatusProps {
  status: WorkOrderStatusType;
  className?: string;
}

export const WorkOrderStatus: React.FC<WorkOrderStatusProps> = ({ status, className = '' }) => {
  switch (status) {
    case 'QUEUED':
      return <Badge variant="draft" size="sm" dot className={className}>Queued</Badge>;
    case 'IN_PROGRESS':
      return <Badge variant="info" size="sm" dot className={className}>In Progress</Badge>;
    case 'PAUSED':
      return <Badge variant="warning" size="sm" dot className={className}>Paused</Badge>;
    case 'COMPLETED':
      return <Badge variant="success" size="sm" dot className={className}>Completed</Badge>;
    case 'REWORK':
      return <Badge variant="error" size="sm" dot className={className}>Rework Required</Badge>;
    default:
      return <Badge variant="neutral" size="sm" className={className}>{status}</Badge>;
  }
};
