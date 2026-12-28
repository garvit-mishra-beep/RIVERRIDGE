import React from 'react';
import { IconButton } from './IconButton';

export interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl';
  context?: 'storefront' | 'worker';
}

export const Dialog: React.FC<DialogProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidth = 'md',
  context = 'storefront',
}) => {
  const titleId = React.useId();
  const descId = React.useId();

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  let maxWidthClass = 'max-w-md';
  if (maxWidth === 'sm') maxWidthClass = 'max-w-sm';
  if (maxWidth === 'lg') maxWidthClass = 'max-w-xl';
  if (maxWidth === 'xl') maxWidthClass = 'max-w-2xl';

  const isStorefront = context === 'storefront';
  const radiusClass = isStorefront ? 'rounded-none' : 'rounded-[4px]';

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-none transition-opacity"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
    >
      <div 
        className="fixed inset-0" 
        onClick={onClose} 
        aria-hidden="true" 
      />

      <div className={`relative z-10 w-full ${maxWidthClass} bg-white border border-[#CBD5E1] shadow-xl ${radiusClass} overflow-hidden flex flex-col`}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E0D8]">
          <div className="flex flex-col">
            <h2 id={titleId} className="text-lg font-semibold text-[#0F172A]">
              {title}
            </h2>
            {description && (
              <p id={descId} className="text-xs text-[#64748B] mt-0.5">
                {description}
              </p>
            )}
          </div>

          <IconButton
            size="sm"
            variant="ghost"
            aria-label="Close dialog"
            onClick={onClose}
            icon={
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            }
          />
        </div>

        {/* Content */}
        <div className="p-6 text-sm text-[#334155] overflow-y-auto max-h-[70vh]">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="px-6 py-3.5 bg-[#F8FAFC] border-t border-[#E5E0D8] flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
