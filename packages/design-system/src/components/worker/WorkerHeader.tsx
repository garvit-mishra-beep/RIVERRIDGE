import React from 'react';
import { Search, Bell } from 'lucide-react';

export interface WorkerHeaderProps {
  greeting?: string;
  facilityName?: string;
  onSearchClick?: () => void;
  onNotificationsClick?: () => void;
  unreadNotifications?: number;
  workerName?: string;
  className?: string;
}

export const WorkerHeader: React.FC<WorkerHeaderProps> = ({
  greeting = 'Good afternoon, Meera',
  facilityName = 'Central Bangalore Manufacturing & Fulfillment Hub',
  onSearchClick,
  onNotificationsClick,
  unreadNotifications = 2,
  workerName = 'Meera Patel',
  className = '',
}) => {
  return (
    <header className={`h-14 w-full bg-white border-b border-[#CBD5E1] px-6 flex items-center justify-between select-none ${className}`}>
      {/* Left: Operational Context */}
      <div className="flex flex-col">
        <h1 className="text-sm font-semibold text-[#0F172A] leading-tight">
          {greeting}
        </h1>
        <span className="text-[11px] text-[#64748B] truncate">
          {facilityName}
        </span>
      </div>

      {/* Right: Actions & Tools */}
      <div className="flex items-center gap-4">
        {/* Search Pill */}
        <button
          type="button"
          onClick={onSearchClick}
          className="hidden sm:flex items-center gap-2 h-8 px-3 bg-[#F8FAFC] border border-[#CBD5E1] rounded-[2px] text-xs text-[#64748B] hover:border-[#94A3B8] transition-colors cursor-pointer"
        >
          <Search size={13} />
          <span>Search orders, SKUs, batches...</span>
          <kbd className="ml-2 px-1.5 py-0.5 text-[10px] bg-white border border-[#CBD5E1] rounded text-[#64748B] font-mono">
            Ctrl K
          </kbd>
        </button>

        {/* Notifications */}
        <button
          type="button"
          aria-label="View notifications"
          onClick={onNotificationsClick}
          className="relative p-1.5 text-[#64748B] hover:text-[#0F172A] transition-colors focus:outline-none cursor-pointer"
        >
          <Bell size={16} />
          {unreadNotifications > 0 && (
            <span className="absolute top-1 right-1 w-2 h-2 bg-[#7A1C30] rounded-full" />
          )}
        </button>

        {/* Avatar */}
        <div 
          className="w-7 h-7 rounded-full bg-[#1A1A1A] text-white flex items-center justify-center text-xs font-semibold"
          title={workerName}
        >
          {workerName.charAt(0)}
        </div>
      </div>
    </header>
  );
};
