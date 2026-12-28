import React from 'react';

export interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  className?: string;
}

export const QuantityStepper: React.FC<QuantityStepperProps> = ({
  value,
  onChange,
  min = 1,
  max = 10,
  disabled = false,
  className = '',
}) => {
  const handleDecrement = () => {
    if (value > min && !disabled) onChange(value - 1);
  };

  const handleIncrement = () => {
    if (value < max && !disabled) onChange(value + 1);
  };

  return (
    <div className={`inline-flex items-center border border-[#CBD5E1] bg-white rounded-none select-none ${disabled ? 'opacity-50' : ''} ${className}`}>
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={value <= min || disabled}
        onClick={handleDecrement}
        className="w-8 h-8 flex items-center justify-center text-sm font-semibold text-[#0F172A] hover:bg-[#F5F2ED] disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed"
      >
        −
      </button>

      <span className="w-9 text-center text-xs font-semibold tnum text-[#0F172A]">
        {value}
      </span>

      <button
        type="button"
        aria-label="Increase quantity"
        disabled={value >= max || disabled}
        onClick={handleIncrement}
        className="w-8 h-8 flex items-center justify-center text-sm font-semibold text-[#0F172A] hover:bg-[#F5F2ED] disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed"
      >
        +
      </button>
    </div>
  );
};
