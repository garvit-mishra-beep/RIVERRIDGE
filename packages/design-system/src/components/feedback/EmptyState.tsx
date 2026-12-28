import React from 'react';
import { PackageOpen } from 'lucide-react';
import { Button } from '../../primitives/Button';

export interface EmptyStateProps {
  title: string;
  description: string;
  actionText?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionText,
  onAction,
  icon,
  className = '',
}) => {
  return (
    <div className={`flex flex-col items-center justify-center p-12 text-center bg-white border border-[#E5E0D8] rounded-[2px] ${className}`}>
      <div className="w-12 h-12 rounded-full bg-[#F5F2ED] flex items-center justify-center text-[#7A1C30] mb-4">
        {icon || <PackageOpen size={24} />}
      </div>

      <h3 className="font-serif text-base font-semibold text-[#141414] mb-1">
        {title}
      </h3>

      <p className="text-xs text-[#6B6862] max-w-sm leading-relaxed mb-6">
        {description}
      </p>

      {actionText && onAction && (
        <Button
          size="sm"
          variant="outline"
          onClick={onAction}
        >
          {actionText}
        </Button>
      )}
    </div>
  );
};
