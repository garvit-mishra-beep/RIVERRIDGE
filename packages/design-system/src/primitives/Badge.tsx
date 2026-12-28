import React from 'react';

export type BadgeVariant = 
  | 'success' 
  | 'warning' 
  | 'error' 
  | 'info' 
  | 'draft' 
  | 'neutral'
  | 'burgundy'
  | 'pool-online'
  | 'pool-wholesale'
  | 'pool-shared';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  icon?: React.ReactNode;
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'md',
  icon,
  dot = false,
  className = '',
  ...props
}) => {
  const sizeClasses = size === 'sm' 
    ? 'px-1.5 py-0.5 text-[11px] leading-none' 
    : 'px-2 py-1 text-xs leading-none';

  let variantClasses = '';
  let dotColor = '';

  switch (variant) {
    case 'success':
      variantClasses = 'bg-[#EBF2EA] text-[#2D5A27] border border-[#B7D9B4]';
      dotColor = 'bg-[#2D5A27]';
      break;
    case 'warning':
      variantClasses = 'bg-[#FFF8E6] text-[#9A6700] border border-[#F3D89E]';
      dotColor = 'bg-[#9A6700]';
      break;
    case 'error':
      variantClasses = 'bg-[#FDF0F0] text-[#A61B1B] border border-[#F5B8B8]';
      dotColor = 'bg-[#A61B1B]';
      break;
    case 'info':
      variantClasses = 'bg-[#EEF3F8] text-[#2B4C6F] border border-[#BED2E8]';
      dotColor = 'bg-[#2B4C6F]';
      break;
    case 'draft':
      variantClasses = 'bg-[#F0EFEB] text-[#555555] border border-[#D8D6D0]';
      dotColor = 'bg-[#777777]';
      break;
    case 'burgundy':
      variantClasses = 'bg-[#F7EAEF] text-[#7A1C30] border border-[#E8BFCE]';
      dotColor = 'bg-[#7A1C30]';
      break;
    case 'pool-online':
      variantClasses = 'bg-[#F7EAEF] text-[#54111F] border border-[#E8BFCE]';
      dotColor = 'bg-[#7A1C30]';
      break;
    case 'pool-wholesale':
      variantClasses = 'bg-[#F5F3FF] text-[#4C1D95] border border-[#DDD6FE]';
      dotColor = 'bg-[#6D28D9]';
      break;
    case 'pool-shared':
      variantClasses = 'bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]';
      dotColor = 'bg-[#0D9488]';
      break;
    case 'neutral':
    default:
      variantClasses = 'bg-[#F8FAFC] text-[#334155] border border-[#CBD5E1]';
      dotColor = 'bg-[#64748B]';
      break;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium rounded-[2px] select-none ${sizeClasses} ${variantClasses} ${className}`}
      {...props}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />}
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{children}</span>
    </span>
  );
};
