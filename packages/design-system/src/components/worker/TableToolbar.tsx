import React from 'react';
import { Search, Download, RefreshCw, Filter } from 'lucide-react';
import { Button } from '../../primitives/Button';

export interface TableToolbarProps {
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  filterOptions?: Array<{ label: string; value: string }>;
  selectedFilter?: string;
  onFilterChange?: (val: string) => void;
  onExport?: () => void;
  onRefresh?: () => void;
  isLoading?: boolean;
  children?: React.ReactNode;
}

export const TableToolbar: React.FC<TableToolbarProps> = ({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Filter records...',
  filterOptions,
  selectedFilter,
  onFilterChange,
  onExport,
  onRefresh,
  isLoading = false,
  children,
}) => {
  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-3">
      {/* Search & Filter region */}
      <div className="flex flex-wrap items-center gap-2 flex-1">
        {onSearchChange && (
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none">
              <Search size={13} />
            </span>
            <input
              type="text"
              value={searchValue || ''}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full h-8 pl-8 pr-3 text-xs bg-white border border-[#CBD5E1] rounded-[2px] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#7A1C30]"
            />
          </div>
        )}

        {filterOptions && filterOptions.length > 0 && (
          <div className="relative shrink-0">
            <select
              value={selectedFilter}
              onChange={(e) => onFilterChange?.(e.target.value)}
              className="h-8 pl-7 pr-6 text-xs bg-white border border-[#CBD5E1] rounded-[2px] text-[#0F172A] appearance-none cursor-pointer focus:outline-none focus:border-[#7A1C30]"
            >
              {filterOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none">
              <Filter size={11} />
            </span>
          </div>
        )}

        {children}
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-2 self-end sm:self-auto">
        {onRefresh && (
          <Button
            size="sm"
            variant="outline"
            context="worker"
            onClick={onRefresh}
            isLoading={isLoading}
            leadingIcon={<RefreshCw size={12} />}
          >
            Refresh
          </Button>
        )}

        {onExport && (
          <Button
            size="sm"
            variant="outline"
            context="worker"
            onClick={onExport}
            leadingIcon={<Download size={12} />}
          >
            Export CSV
          </Button>
        )}
      </div>
    </div>
  );
};
