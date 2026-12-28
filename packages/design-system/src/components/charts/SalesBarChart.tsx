import React from 'react';
import { formatINR } from '../storefront/ProductPrice';

export interface BarChartDataPoint {
  label: string;
  value: number; // in paise
}

export interface SalesBarChartProps {
  data: BarChartDataPoint[];
  title?: string;
  description?: string;
  height?: number;
  className?: string;
}

/**
 * 6-Month Sales Performance Bar Chart (matches worker-dashboard.png).
 * Strictly zero gradients, solid Deep Burgundy bars, clean hairline grid.
 */
export const SalesBarChart: React.FC<SalesBarChartProps> = ({
  data,
  title = 'SALES PERFORMANCE (6-MONTH VIEW)',
  description = 'Direct-to-consumer and wholesale monthly sales in INR',
  height = 200,
  className = '',
}) => {
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);

  const maxValue = Math.max(...data.map(d => d.value), 1);

  return (
    <div className={`bg-white border border-[#CBD5E1] p-5 rounded-[4px] shadow-sm flex flex-col ${className}`}>
      {/* Header */}
      <div className="flex flex-col mb-4">
        <h3 className="text-xs uppercase font-semibold text-[#64748B] tracking-wider">
          {title}
        </h3>
        {description && <p className="text-xs text-[#94A3B8]">{description}</p>}
      </div>

      {/* SVG Chart Area */}
      <div className="relative w-full" style={{ height: `${height}px` }}>
        {/* Hairline Gridlines */}
        <div className="absolute inset-0 flex flex-col justify-between pointer-events-none pb-6">
          <div className="w-full border-b border-[#F1F5F9]" />
          <div className="w-full border-b border-[#F1F5F9]" />
          <div className="w-full border-b border-[#CBD5E1]" />
        </div>

        {/* Bars Container */}
        <div className="relative h-full flex items-end justify-between gap-4 px-2 pb-6">
          {data.map((item, idx) => {
            const barHeightPct = Math.round((item.value / maxValue) * 100);
            const isHovered = hoveredIdx === idx;

            return (
              <div
                key={item.label}
                className="flex-1 flex flex-col items-center h-full justify-end group cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {/* Tooltip */}
                {isHovered && (
                  <div className="absolute -top-3 px-2 py-1 bg-[#141414] text-white text-[11px] font-mono rounded-[2px] shadow-md pointer-events-none z-10 whitespace-nowrap">
                    {item.label}: {formatINR(item.value)}
                  </div>
                )}

                {/* Solid Deep Burgundy Bar */}
                <div
                  className={`w-full max-w-[48px] bg-[#7A1C30] rounded-none transition-all duration-200 ${
                    isHovered ? 'bg-[#54111F] opacity-100' : 'hover:bg-[#631425]'
                  }`}
                  style={{ height: `${barHeightPct}%` }}
                />

                {/* X-Axis Label */}
                <span className={`text-[11px] font-medium mt-2 select-none uppercase ${
                  isHovered ? 'text-[#7A1C30] font-bold' : 'text-[#64748B]'
                }`}>
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Accessible Screen Reader Table */}
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Sales (INR)</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <td>{d.label}</td>
              <td>{formatINR(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
