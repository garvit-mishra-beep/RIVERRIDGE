'use client';

import React from 'react';
import { Calendar, ChevronDown } from 'lucide-react';

interface DateRangeSelectorProps {
  currentPeriod: string;
  onPeriodChange: (period: string) => void;
}

export const PERIOD_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'last-7-days', label: 'Last 7 Days' },
  { value: 'last-30-days', label: 'Last 30 Days' },
  { value: 'month-to-date', label: 'Month to Date' },
  { value: 'quarter-to-date', label: 'Quarter to Date' },
  { value: 'year-to-date', label: 'Year to Date' },
];

export function DateRangeSelector({
  currentPeriod,
  onPeriodChange,
}: DateRangeSelectorProps) {
  return (
    <div className="flex items-center gap-2">
      <div className="relative inline-flex items-center">
        <Calendar size={14} className="absolute left-3 text-[#7A1C30] pointer-events-none" />
        <select
          value={currentPeriod}
          onChange={(e) => onPeriodChange(e.target.value)}
          aria-label="Filter dashboard by date range"
          className="appearance-none bg-white border border-[#CBD5E1] rounded-[4px] pl-8 pr-8 py-1.5 text-xs font-medium text-[#141414] hover:border-[#7A1C30] focus:outline-none focus:border-[#7A1C30] cursor-pointer shadow-none"
        >
          {PERIOD_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown size={14} className="absolute right-2.5 text-[#8A8A8A] pointer-events-none" />
      </div>
    </div>
  );
}
