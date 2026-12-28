import React from 'react';
import { Button, ButtonProps } from './Button';

export interface IconButtonProps extends Omit<ButtonProps, 'children' | 'leadingIcon' | 'trailingIcon' | 'fullWidth'> {
  icon: React.ReactNode;
  'aria-label': string;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(({
  icon,
  size = 'md',
  className = '',
  'aria-label': ariaLabel,
  ...props
}, ref) => {
  let sizeClasses = 'w-10 h-10 p-0';
  if (size === 'sm') sizeClasses = 'w-8 h-8 p-0';
  if (size === 'lg') sizeClasses = 'w-12 h-12 p-0';

  return (
    <Button
      ref={ref}
      size={size}
      aria-label={ariaLabel}
      className={`${sizeClasses} ${className}`}
      {...props}
    >
      <span className="inline-flex items-center justify-center">{icon}</span>
    </Button>
  );
});

IconButton.displayName = 'IconButton';
