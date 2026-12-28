import React from 'react';
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';

export interface KPICardProps {
  title: string;
  value: string | number;
  trend?: {
    value: string;
    isPositive?: boolean;
    isNeutral?: boolean;
    label?: string;
  };
  icon?: React.ReactNode;
  subtext?: string;
  className?: string;
}

export const KPICard: React.FC<KPICardProps> = ({
  title,
  value,
  trend,
  icon,
  subtext,
  className = '',
}) => {
  return (
    <div className={`bg-white border border-[#CBD5E1] p-5 rounded-[4px] shadow-sm flex flex-col justify-between ${className}`}>
      {/* Card Header */}
      <div className="flex items-center justify-between text-[#64748B]">
        <span className="text-xs uppercase tracking-wider font-semibold text-[#64748B]">
          {title}
        </span>
        {icon && <span className="text-[#64748B] shrink-0">{icon}</span>}
      </div>

      {/* Metric Value */}
      <div className="my-3">
        <span className="text-2xl font-bold tracking-tight text-[#0F172A] tnum font-sans">
          {value}
        </span>
      </div>

      {/* Trend & Subtext */}
      <div className="flex items-center gap-2 text-xs">
        {trend && (
          <span className={`inline-flex items-center font-semibold gap-0.5 ${
            trend.isNeutral 
              ? 'text-[#64748B]' 
              : trend.isPositive 
              ? 'text-[#2D5A27]' 
              : 'text-[#A61B1B]'
          }`}>
            {trend.isNeutral ? (
              <Minus size={12} />
            ) : trend.isPositive ? (
              <ArrowUpRight size={13} />
            ) : (
              <ArrowDownRight size={13} />
            )}
            <span>{trend.value}</span>
          </span>
        )}

        {(trend?.label || subtext) && (
          <span className="text-[#64748B] truncate">
            {trend?.label || subtext}
          </span>
        )}
      </div>
    </div>
  );
};
