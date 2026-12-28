import React from 'react';

export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
  position?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  position = 'top',
  className = '',
}) => {
  const [isVisible, setIsVisible] = React.useState(false);
  const id = React.useId();

  let positionClasses = '-top-8 left-1/2 -translate-x-1/2';
  if (position === 'bottom') positionClasses = '-bottom-8 left-1/2 -translate-x-1/2';
  if (position === 'left') positionClasses = 'top-1/2 -translate-y-1/2 -left-2 -translate-x-full';
  if (position === 'right') positionClasses = 'top-1/2 -translate-y-1/2 -right-2 translate-x-full';

  return (
    <div 
      className="relative inline-flex items-center"
      onMouseEnter={() => setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
      onFocus={() => setIsVisible(true)}
      onBlur={() => setIsVisible(false)}
    >
      {React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
        'aria-describedby': isVisible ? id : undefined,
      })}

      {isVisible && (
        <div
          id={id}
          role="tooltip"
          className={`absolute z-50 px-2 py-1 text-[11px] font-medium text-white bg-[#141414] rounded-[2px] whitespace-nowrap shadow-md pointer-events-none transition-opacity ${positionClasses} ${className}`}
        >
          {content}
        </div>
      )}
    </div>
  );
};
