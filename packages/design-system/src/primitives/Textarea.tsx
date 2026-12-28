import React from 'react';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
  context?: 'storefront' | 'worker';
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({
  label,
  error,
  helperText,
  context = 'storefront',
  className = '',
  disabled,
  id,
  rows = 3,
  ...props
}, ref) => {
  const generatedId = React.useId();
  const textareaId = id || generatedId;
  const isStorefront = context === 'storefront';

  const radiusClass = isStorefront ? 'rounded-none' : 'rounded-[2px]';
  const borderClass = error 
    ? 'border-[#A61B1B] focus:border-[#A61B1B] focus:ring-[#A61B1B]' 
    : 'border-[#CBD5E1] focus:border-[#7A1C30] focus:ring-[#7A1C30]';

  return (
    <div className="w-full flex flex-col gap-1">
      {label && (
        <label htmlFor={textareaId} className="text-xs font-medium text-[#1A1918] select-none">
          {label}
        </label>
      )}

      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        disabled={disabled}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? `${textareaId}-error` : helperText ? `${textareaId}-help` : undefined}
        className={`w-full bg-white text-[#0F172A] border p-3 text-sm placeholder:text-[#94A3B8] transition-colors focus:outline-none focus:ring-1 ${radiusClass} ${borderClass} ${disabled ? 'bg-[#F8FAFC] opacity-60 cursor-not-allowed' : ''} ${className}`}
        {...props}
      />

      {error ? (
        <p id={`${textareaId}-error`} className="text-xs text-[#A61B1B] font-medium" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p id={`${textareaId}-help`} className="text-xs text-[#64748B]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
});

Textarea.displayName = 'Textarea';
