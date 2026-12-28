import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '../../primitives/Button';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Operational Error Encountered',
  message,
  onRetry,
  className = '',
}) => {
  return (
    <div className={`p-6 bg-[#FDF0F0] border border-[#F5B8B8] rounded-[4px] flex flex-col items-start gap-3 ${className}`}>
      <div className="flex items-center gap-2 text-[#A61B1B]">
        <AlertCircle size={18} />
        <h4 className="text-sm font-semibold">{title}</h4>
      </div>

      <p className="text-xs text-[#851515] leading-relaxed max-w-md">
        {message}
      </p>

      {onRetry && (
        <Button
          size="sm"
          variant="outline"
          onClick={onRetry}
          leadingIcon={<RefreshCw size={12} />}
          className="mt-1 border-[#A61B1B] text-[#A61B1B] hover:bg-[#FBE4E4]"
        >
          Retry Operation
        </Button>
      )}
    </div>
  );
};
