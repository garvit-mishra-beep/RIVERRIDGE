import React from 'react';
import { IconButton } from './IconButton';

export interface SheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  side?: 'left' | 'right';
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: 'sm' | 'md' | 'lg';
}

export const Sheet: React.FC<SheetProps> = ({
  isOpen,
  onClose,
  title,
  side = 'right',
  children,
  footer,
  width = 'md',
}) => {
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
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

  let widthClass = 'w-96';
  if (width === 'sm') widthClass = 'w-80';
  if (width === 'lg') widthClass = 'w-[480px]';

  const isRight = side === 'right';

  return (
    <div 
      className="fixed inset-0 z-50 flex bg-black/60 backdrop-blur-none transition-opacity"
      role="dialog"
      aria-modal="true"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div 
        className={`relative z-10 h-full ${widthClass} max-w-full bg-white shadow-2xl flex flex-col ${
          isRight ? 'ml-auto border-l' : 'mr-auto border-r'
        } border-[#E5E0D8] animate-in slide-in-from-${side} duration-200`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E0D8]">
          <h2 className="text-base font-semibold text-[#0F172A]">{title || ''}</h2>
          <IconButton
            size="sm"
            variant="ghost"
            aria-label="Close panel"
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
        <div className="flex-1 p-6 overflow-y-auto">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="p-4 bg-[#F8FAFC] border-t border-[#E5E0D8]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
