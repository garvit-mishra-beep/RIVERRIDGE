import React from 'react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
  error?: string;
  helperText?: string;
  context?: 'storefront' | 'worker';
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(({
  label,
  options,
  error,
  helperText,
  context = 'storefront',
  className = '',
  disabled,
  id,
  ...props
}, ref) => {
  const generatedId = React.useId();
  const selectId = id || generatedId;
  const isStorefront = context === 'storefront';

  const radiusClass = isStorefront ? 'rounded-none' : 'rounded-[2px]';
  const borderClass = error 
    ? 'border-[#A61B1B] focus:border-[#A61B1B] focus:ring-[#A61B1B]' 
    : 'border-[#CBD5E1] focus:border-[#7A1C30] focus:ring-[#7A1C30]';

  return (
    <div className="w-full flex flex-col gap-1">
      {label && (
        <label htmlFor={selectId} className="text-xs font-medium text-[#1A1918] select-none">
          {label}
        </label>
      )}

      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          disabled={disabled}
          aria-invalid={error ? 'true' : 'false'}
          className={`w-full h-10 pl-3 pr-8 bg-white text-[#0F172A] border text-sm transition-colors focus:outline-none focus:ring-1 appearance-none cursor-pointer ${radiusClass} ${borderClass} ${disabled ? 'bg-[#F8FAFC] opacity-60 cursor-not-allowed' : ''} ${className}`}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>

        {/* Custom clean dropdown arrow */}
        <span className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-[#64748B]">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </div>

      {error ? (
        <p className="text-xs text-[#A61B1B] font-medium" role="alert">{error}</p>
      ) : helperText ? (
        <p className="text-xs text-[#64748B]">{helperText}</p>
      ) : null}
    </div>
  );
});

Select.displayName = 'Select';
