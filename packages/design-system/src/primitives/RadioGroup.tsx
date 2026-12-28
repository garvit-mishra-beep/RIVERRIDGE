import React from 'react';

export interface RadioOption {
  value: string;
  label: React.ReactNode;
  description?: string;
  disabled?: boolean;
}

export interface RadioGroupProps {
  name: string;
  options: RadioOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  label?: string;
  error?: string;
  className?: string;
  disabled?: boolean;
}

export const RadioGroup: React.FC<RadioGroupProps> = ({
  name,
  options,
  value,
  defaultValue,
  onChange,
  label,
  error,
  className = '',
  disabled = false,
}) => {
  const [internalValue, setInternalValue] = React.useState(defaultValue || options[0]?.value);
  const currentValue = value !== undefined ? value : internalValue;

  const handleChange = (val: string) => {
    if (value === undefined) setInternalValue(val);
    onChange?.(val);
  };

  return (
    <div className={`flex flex-col gap-2 ${className}`} role="radiogroup" aria-label={label}>
      {label && <span className="text-xs font-medium text-[#1A1918] select-none">{label}</span>}

      <div className="flex flex-col gap-2">
        {options.map((opt) => {
          const isSelected = currentValue === opt.value;
          const isDisabled = disabled || opt.disabled;

          return (
            <label
              key={opt.value}
              className={`flex items-start gap-2.5 p-2 rounded-[2px] transition-colors border ${
                isSelected ? 'border-[#7A1C30] bg-[#F7EAEF]/20' : 'border-[#CBD5E1] bg-white'
              } ${isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-[#94A3B8]'}`}
            >
              <input
                type="radio"
                name={name}
                value={opt.value}
                checked={isSelected}
                disabled={isDisabled}
                onChange={() => handleChange(opt.value)}
                className="mt-0.5 w-4 h-4 text-[#7A1C30] border-[#CBD5E1] focus:ring-2 focus:ring-[#7A1C30] cursor-pointer"
              />
              <div className="flex flex-col text-sm select-none">
                <span className="font-medium text-[#0F172A]">{opt.label}</span>
                {opt.description && <span className="text-xs text-[#64748B]">{opt.description}</span>}
              </div>
            </label>
          );
        })}
      </div>

      {error && <p className="text-xs text-[#A61B1B] font-medium" role="alert">{error}</p>}
    </div>
  );
};
