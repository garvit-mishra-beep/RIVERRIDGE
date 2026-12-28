import React from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

export interface ColumnDef<T> {
  key: string;
  header: React.ReactNode;
  width?: string;
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
  render?: (row: T, index: number) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
  sortKey?: string;
  sortDirection?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  selectedIds?: string[];
  onSelectRow?: (id: string) => void;
  onSelectAll?: (selectAll: boolean) => void;
  isLoading?: boolean;
  emptyMessage?: string;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  sortKey,
  sortDirection,
  onSort,
  selectedIds = [],
  onSelectRow,
  onSelectAll,
  isLoading = false,
  emptyMessage = 'No records found matching criteria.',
  className = '',
}: DataTableProps<T>) {
  const isAllSelected = data.length > 0 && data.every(row => selectedIds.includes(keyExtractor(row)));

  return (
    <div className={`w-full overflow-x-auto border border-[#CBD5E1] bg-white rounded-[4px] shadow-sm ${className}`}>
      <table className="w-full text-left border-collapse text-xs">
        {/* Table Header */}
        <thead className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[#475569] uppercase tracking-wider font-semibold select-none">
          <tr>
            {onSelectRow && (
              <th className="w-10 px-3 py-2.5 text-center">
                <input
                  type="checkbox"
                  aria-label="Select all rows"
                  checked={isAllSelected}
                  onChange={(e) => onSelectAll?.(e.target.checked)}
                  className="rounded-[2px] border-[#CBD5E1] text-[#7A1C30] focus:ring-[#7A1C30] cursor-pointer"
                />
              </th>
            )}

            {columns.map((col) => {
              const isSorted = sortKey === col.key;
              let alignClass = 'text-left';
              if (col.align === 'center') alignClass = 'text-center';
              if (col.align === 'right') alignClass = 'text-right';

              return (
                <th
                  key={col.key}
                  style={{ width: col.width }}
                  className={`px-3 py-2.5 ${alignClass} ${col.sortable ? 'cursor-pointer hover:bg-[#F1F5F9]' : ''}`}
                  onClick={() => col.sortable && onSort?.(col.key)}
                >
                  <div className={`inline-flex items-center gap-1.5 ${col.align === 'right' ? 'justify-end' : col.align === 'center' ? 'justify-center' : 'justify-start'}`}>
                    <span>{col.header}</span>
                    {col.sortable && (
                      <span className="text-[#94A3B8]">
                        {isSorted ? (
                          sortDirection === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />
                        ) : (
                          <ArrowUpDown size={11} />
                        )}
                      </span>
                    )}
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>

        {/* Table Body */}
        <tbody className="divide-y divide-[#E2E8F0]">
          {isLoading ? (
            <tr>
              <td colSpan={columns.length + (onSelectRow ? 1 : 0)} className="py-12 text-center text-[#64748B]">
                <div className="flex flex-col items-center justify-center gap-2">
                  <div className="w-5 h-5 border-2 border-[#7A1C30] border-t-transparent rounded-full animate-spin" />
                  <span>Loading data...</span>
                </div>
              </td>
            </tr>
          ) : data.length === 0 ? (
            <tr>
              <td colSpan={columns.length + (onSelectRow ? 1 : 0)} className="py-12 text-center text-[#64748B]">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, idx) => {
              const rowId = keyExtractor(row);
              const isSelected = selectedIds.includes(rowId);

              return (
                <tr
                  key={rowId}
                  className={`transition-colors hover:bg-[#F8FAFC] ${
                    isSelected ? 'bg-[#F7EAEF]/40' : idx % 2 === 1 ? 'bg-[#FCFDFD]' : 'bg-white'
                  }`}
                >
                  {onSelectRow && (
                    <td className="w-10 px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Select row ${rowId}`}
                        checked={isSelected}
                        onChange={() => onSelectRow(rowId)}
                        className="rounded-[2px] border-[#CBD5E1] text-[#7A1C30] focus:ring-[#7A1C30] cursor-pointer"
                      />
                    </td>
                  )}

                  {columns.map((col) => {
                    let alignClass = 'text-left';
                    if (col.align === 'center') alignClass = 'text-center';
                    if (col.align === 'right') alignClass = 'text-right tnum';

                    return (
                      <td key={col.key} className={`px-3 py-2 text-sm text-[#0F172A] ${alignClass}`}>
                        {col.render ? col.render(row, idx) : (row as Record<string, unknown>)[col.key] as React.ReactNode}
                      </td>
                    );
                  })}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
