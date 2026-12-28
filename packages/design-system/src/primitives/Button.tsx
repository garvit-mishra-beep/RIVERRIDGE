import React from 'react';
import { Spinner } from './Spinner';

export type ButtonVariant = 
  | 'primary' 
  | 'secondary' 
  | 'outline' 
  | 'ghost' 
  | 'destructive' 
  | 'approve' 
  | 'reject' 
  | 'editorial-link';

export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonContext = 'storefront' | 'worker';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  context?: ButtonContext;
  isLoading?: boolean;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  fullWidth?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({
  children,
  variant = 'primary',
  size = 'md',
  context = 'storefront',
  isLoading = false,
  leadingIcon,
  trailingIcon,
  fullWidth = false,
  disabled,
  className = '',
  type = 'button',
  ...props
}, ref) => {
  const isStorefront = context === 'storefront';

  // Base sizing and typography
  let sizeClasses = 'h-10 px-4 text-sm font-medium';
  if (size === 'sm') sizeClasses = 'h-8 px-3 text-xs font-medium';
  if (size === 'lg') sizeClasses = 'h-12 px-6 text-base font-medium';

  // Radius: sharp 0px for storefront, 2px for worker
  const radiusClass = isStorefront ? 'rounded-none' : 'rounded-[2px]';

  // Variant styling (strictly zero gradients)
  let variantClasses = '';
  switch (variant) {
    case 'primary':
      variantClasses = isStorefront
        ? 'bg-[#141414] text-white hover:bg-[#2B2A28] active:bg-[#0E0D0C] border border-[#141414]'
        : 'bg-[#7A1C30] text-white hover:bg-[#631425] active:bg-[#54111F] border border-[#7A1C30]';
      break;
    case 'secondary':
      variantClasses = isStorefront
        ? 'bg-[#EFE9DF] text-[#141414] hover:bg-[#E5E0D8] border border-[#E5E0D8]'
        : 'bg-[#F1F5F9] text-[#0F172A] hover:bg-[#E2E8F0] border border-[#CBD5E1]';
      break;
    case 'outline':
      variantClasses = isStorefront
        ? 'bg-transparent text-[#141414] border border-[#141414] hover:bg-[#F5F2ED]'
        : 'bg-transparent text-[#0F172A] border border-[#CBD5E1] hover:bg-[#F8FAFC]';
      break;
    case 'ghost':
      variantClasses = 'bg-transparent text-[#141414] hover:bg-[#F5F2ED] border border-transparent';
      break;
    case 'destructive':
      variantClasses = 'bg-[#A61B1B] text-white hover:bg-[#851515] active:bg-[#681010] border border-[#A61B1B]';
      break;
    case 'approve':
      variantClasses = 'bg-[#2D5A27] text-white hover:bg-[#23471E] border border-[#2D5A27]';
      break;
    case 'reject':
      variantClasses = 'bg-[#FFF8E6] text-[#9A6700] hover:bg-[#FEEFC3] border border-[#F3D89E]';
      break;
    case 'editorial-link':
      variantClasses = 'bg-transparent text-[#141414] underline hover:text-[#7A1C30] p-0 h-auto font-serif';
      break;
  }

  const disabledClasses = (disabled || isLoading) 
    ? 'opacity-50 cursor-not-allowed pointer-events-none' 
    : 'cursor-pointer';

  const widthClass = fullWidth ? 'w-full' : '';

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      className={`inline-flex items-center justify-center gap-2 transition-colors duration-150 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A1C30] focus-visible:ring-offset-1 ${sizeClasses} ${radiusClass} ${variantClasses} ${disabledClasses} ${widthClass} ${className}`}
      {...props}
    >
      {isLoading ? (
        <Spinner size={size === 'sm' ? 14 : size === 'lg' ? 18 : 16} className="text-current" />
      ) : leadingIcon ? (
        <span className="inline-flex shrink-0">{leadingIcon}</span>
      ) : null}
      
      <span>{children}</span>

      {!isLoading && trailingIcon ? (
        <span className="inline-flex shrink-0">{trailingIcon}</span>
      ) : null}
    </button>
  );
});

Button.displayName = 'Button';
