import React from 'react';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode;
  description?: string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(({
  label,
  description,
  disabled,
  className = '',
  id,
  ...props
}, ref) => {
  const generatedId = React.useId();
  const checkboxId = id || generatedId;

  return (
    <div className={`flex items-start gap-2.5 ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'} ${className}`}>
      <div className="flex items-center h-5">
        <input
          ref={ref}
          id={checkboxId}
          type="checkbox"
          disabled={disabled}
          className="w-4 h-4 rounded-[2px] border border-[#CBD5E1] text-[#7A1C30] focus:ring-2 focus:ring-[#7A1C30] focus:ring-offset-1 transition-colors cursor-pointer"
          {...props}
        />
      </div>

      {(label || description) && (
        <div className="flex flex-col text-sm select-none">
          {label && (
            <label htmlFor={checkboxId} className="font-medium text-[#0F172A] cursor-pointer">
              {label}
            </label>
          )}
          {description && (
            <p className="text-xs text-[#64748B]">{description}</p>
          )}
        </div>
      )}
    </div>
  );
});

Checkbox.displayName = 'Checkbox';
