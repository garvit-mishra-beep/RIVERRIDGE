import React from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

export type AlertVariant = 'info' | 'success' | 'warning' | 'error';

export interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: React.ReactNode;
  onDismiss?: () => void;
  className?: string;
}

export const Alert: React.FC<AlertProps> = ({
  variant = 'info',
  title,
  children,
  onDismiss,
  className = '',
}) => {
  let styleClasses = 'bg-[#EEF3F8] text-[#2B4C6F] border-[#BED2E8]';
  let IconComponent = Info;

  if (variant === 'success') {
    styleClasses = 'bg-[#EBF2EA] text-[#2D5A27] border-[#B7D9B4]';
    IconComponent = CheckCircle2;
  } else if (variant === 'warning') {
    styleClasses = 'bg-[#FFF8E6] text-[#9A6700] border-[#F3D89E]';
    IconComponent = AlertTriangle;
  } else if (variant === 'error') {
    styleClasses = 'bg-[#FDF0F0] text-[#A61B1B] border-[#F5B8B8]';
    IconComponent = AlertCircle;
  }

  return (
    <div className={`p-4 rounded-[2px] border flex items-start gap-3 text-xs ${styleClasses} ${className}`} role="alert">
      <IconComponent size={16} className="shrink-0 mt-0.5" />
      <div className="flex-1 flex flex-col gap-0.5">
        {title && <span className="font-semibold text-sm">{title}</span>}
        <div className="leading-relaxed">{children}</div>
      </div>
      {onDismiss && (
        <button
          type="button"
          aria-label="Dismiss alert"
          onClick={onDismiss}
          className="text-current opacity-70 hover:opacity-100 p-0.5 focus:outline-none"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
};
