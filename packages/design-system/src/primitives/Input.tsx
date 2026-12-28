import React from 'react';

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  error?: string;
  helperText?: string;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
  context?: 'storefront' | 'worker';
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({
  label,
  error,
  helperText,
  leadingIcon,
  trailingIcon,
  size = 'md',
  context = 'storefront',
  className = '',
  disabled,
  id,
  ...props
}, ref) => {
  const generatedId = React.useId();
  const inputId = id || generatedId;
  const isStorefront = context === 'storefront';

  let heightClass = 'h-10 px-3 text-sm';
  if (size === 'sm') heightClass = 'h-8 px-2 text-xs';
  if (size === 'lg') heightClass = 'h-12 px-4 text-base';

  const radiusClass = isStorefront ? 'rounded-none' : 'rounded-[2px]';

  const borderClass = error 
    ? 'border-[#A61B1B] focus:border-[#A61B1B] focus:ring-[#A61B1B]' 
    : 'border-[#CBD5E1] focus:border-[#7A1C30] focus:ring-[#7A1C30]';

  return (
    <div className="w-full flex flex-col gap-1">
      {label && (
        <label htmlFor={inputId} className="text-xs font-medium text-[#1A1918] select-none flex items-center justify-between">
          <span>{label}</span>
        </label>
      )}

      <div className="relative flex items-center w-full">
        {leadingIcon && (
          <span className="absolute left-3 text-[#64748B] pointer-events-none inline-flex items-center">
            {leadingIcon}
          </span>
        )}

        <input
          ref={ref}
          id={inputId}
          disabled={disabled}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? `${inputId}-error` : helperText ? `${inputId}-help` : undefined}
          className={`w-full bg-white text-[#0F172A] border placeholder:text-[#94A3B8] transition-colors focus:outline-none focus:ring-1 ${heightClass} ${radiusClass} ${borderClass} ${leadingIcon ? 'pl-9' : ''} ${trailingIcon ? 'pr-9' : ''} ${disabled ? 'bg-[#F8FAFC] opacity-60 cursor-not-allowed' : ''} ${className}`}
          {...props}
        />

        {trailingIcon && (
          <span className="absolute right-3 text-[#64748B] pointer-events-none inline-flex items-center">
            {trailingIcon}
          </span>
        )}
      </div>

      {error ? (
        <p id={`${inputId}-error`} className="text-xs text-[#A61B1B] font-medium" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p id={`${inputId}-help`} className="text-xs text-[#64748B]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
});

Input.displayName = 'Input';
