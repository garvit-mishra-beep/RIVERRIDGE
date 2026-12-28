import React from 'react';

export interface TabItem {
  id: string;
  label: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  variant?: 'underline' | 'pill' | 'segmented';
  context?: 'storefront' | 'worker';
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  tabs,
  activeTab,
  onChange,
  variant = 'underline',
  context: _context = 'storefront',
  className = '',
}) => {
  return (
    <div 
      className={`flex items-center gap-1 border-b border-[#E5E0D8] overflow-x-auto max-w-full ${className}`}
      role="tablist"
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;

        let tabClasses = '';
        if (variant === 'underline') {
          tabClasses = `pb-2 px-3 text-sm font-medium transition-colors border-b-2 -mb-[1px] ${
            isActive 
              ? 'border-[#7A1C30] text-[#7A1C30]' 
              : 'border-transparent text-[#64748B] hover:text-[#0F172A] hover:border-[#CBD5E1]'
          }`;
        } else if (variant === 'pill') {
          tabClasses = `py-1.5 px-3 text-xs font-medium rounded-[2px] transition-colors ${
            isActive
              ? 'bg-[#7A1C30] text-white'
              : 'bg-transparent text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
          }`;
        } else if (variant === 'segmented') {
          tabClasses = `py-1 px-3 text-xs font-medium rounded-[2px] transition-colors ${
            isActive
              ? 'bg-white text-[#0F172A] shadow-sm'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`;
        }

        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            disabled={tab.disabled}
            onClick={() => onChange(tab.id)}
            className={`inline-flex items-center gap-1.5 cursor-pointer focus:outline-none ${tabClasses} ${tab.disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-semibold ${
                isActive ? 'bg-[#54111F] text-white' : 'bg-[#E2E8F0] text-[#334155]'
              }`}>
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
