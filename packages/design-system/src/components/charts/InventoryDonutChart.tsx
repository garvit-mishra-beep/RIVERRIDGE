import React from 'react';

export interface DonutSegment {
  label: string;
  value: number; // units
  color: string;
}

export interface InventoryDonutChartProps {
  segments: DonutSegment[];
  title?: string;
  centerLabel?: string;
  centerValue?: string | number;
  size?: number;
  className?: string;
}

/**
 * 3-Segment Inventory Allocation Donut Chart (matches worker-dashboard.png).
 * Strictly zero gradients, clear segmented circumference, center unit total.
 */
export const InventoryDonutChart: React.FC<InventoryDonutChartProps> = ({
  segments,
  title = 'INVENTORY ALLOCATION',
  centerLabel = 'TOTAL UNITS',
  centerValue,
  size = 180,
  className = '',
}) => {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const displayTotal = centerValue !== undefined ? centerValue : total.toLocaleString();

  const radius = 65;
  const circumference = 2 * Math.PI * radius;
  let accumulatedOffset = 0;

  return (
    <div className={`bg-white border border-[#CBD5E1] p-5 rounded-[4px] shadow-sm flex flex-col justify-between ${className}`}>
      {/* Title */}
      <h3 className="text-xs uppercase font-semibold text-[#64748B] tracking-wider mb-4">
        {title}
      </h3>

      {/* Chart & Legend Grid */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
        {/* SVG Donut */}
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg width={size} height={size} viewBox="0 0 160 160" className="transform -rotate-90">
            {/* Background Track */}
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke="#F1F5F9"
              strokeWidth="18"
            />

            {/* Segments */}
            {segments.map((seg, idx) => {
              const segPct = total > 0 ? seg.value / total : 0;
              const strokeDasharray = `${segPct * circumference} ${circumference}`;
              const strokeDashoffset = -accumulatedOffset;
              accumulatedOffset += segPct * circumference;

              return (
                <circle
                  key={idx}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="18"
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-300"
                />
              );
            })}
          </svg>

          {/* Center Callout */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-base font-bold text-[#0F172A] tnum leading-tight">
              {displayTotal}
            </span>
            <span className="text-[9px] uppercase tracking-wider text-[#64748B] font-medium">
              {centerLabel}
            </span>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-col gap-2.5 w-full sm:w-auto">
          {segments.map((seg, idx) => {
            const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;

            return (
              <div key={idx} className="flex items-center justify-between sm:justify-start gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-[1px] shrink-0" style={{ backgroundColor: seg.color }} />
                  <span className="font-medium text-[#0F172A]">{seg.label}</span>
                </div>
                <span className="text-[#64748B] tnum">
                  <strong className="text-[#0F172A]">{seg.value.toLocaleString()}</strong> ({pct}%)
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
            <th scope="col">Pool Category</th>
            <th scope="col">Units</th>
            <th scope="col">Percentage</th>
          </tr>
        </thead>
        <tbody>
          {segments.map((s) => (
            <tr key={s.label}>
              <td>{s.label}</td>
              <td>{s.value}</td>
              <td>{total > 0 ? Math.round((s.value / total) * 100) : 0}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
