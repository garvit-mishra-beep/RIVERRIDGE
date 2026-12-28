import React from 'react';

export interface TrendDataPoint {
  label: string;
  value: number;
}

export interface TrendLineChartProps {
  data: TrendDataPoint[];
  title?: string;
  lineColor?: string;
  height?: number;
  className?: string;
}

export const TrendLineChart: React.FC<TrendLineChartProps> = ({
  data,
  title = 'EFFICIENCY & THROUGHPUT TREND',
  lineColor = '#7A1C30',
  height = 140,
  className = '',
}) => {
  if (data.length < 2) return null;

  const maxValue = Math.max(...data.map(d => d.value), 1);
  const minValue = Math.min(...data.map(d => d.value), 0);
  const range = maxValue - minValue || 1;

  const width = 360;
  const paddingX = 20;
  const paddingY = 20;
  const usableWidth = width - paddingX * 2;
  const usableHeight = height - paddingY * 2;

  // Calculate coordinates
  const points = data.map((d, i) => {
    const x = paddingX + (i / (data.length - 1)) * usableWidth;
    const y = height - paddingY - ((d.value - minValue) / range) * usableHeight;
    return { x, y, label: d.label, value: d.value };
  });

  const pathD = points.reduce((acc, p, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`, '');

  return (
    <div className={`bg-white border border-[#CBD5E1] p-4 rounded-[4px] shadow-sm flex flex-col ${className}`}>
      {title && (
        <h4 className="text-xs uppercase font-semibold text-[#64748B] tracking-wider mb-2">
          {title}
        </h4>
      )}

      <div className="relative w-full overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
          {/* Hairline Gridlines */}
          <line x1={paddingX} y1={paddingY} x2={width - paddingX} y2={paddingY} stroke="#F1F5F9" strokeWidth="1" />
          <line x1={paddingX} y1={height / 2} x2={width - paddingX} y2={height / 2} stroke="#F1F5F9" strokeWidth="1" />
          <line x1={paddingX} y1={height - paddingY} x2={width - paddingX} y2={height - paddingY} stroke="#CBD5E1" strokeWidth="1" />

          {/* Solid Line (Zero Gradients) */}
          <path
            d={pathD}
            fill="none"
            stroke={lineColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data Points */}
          {points.map((p, idx) => (
            <circle
              key={idx}
              cx={p.x}
              cy={p.y}
              r="3.5"
              fill="white"
              stroke={lineColor}
              strokeWidth="2"
            />
          ))}
        </svg>

        {/* X-axis labels */}
        <div className="flex justify-between text-[10px] text-[#64748B] uppercase px-2 mt-1">
          {data.map(d => (
            <span key={d.label}>{d.label}</span>
          ))}
        </div>
      </div>
    </div>
  );
};
