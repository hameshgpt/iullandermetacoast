import * as React from 'react';
import { EmptyState } from './empty-state';

export interface ColumnDef<T> {
  header: React.ReactNode;
  accessorKey?: keyof T;
  cell?: (row: T) => React.ReactNode;
  className?: string; // e.g. w-12 or text-right
}

interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  isLoading?: boolean;
  emptyTitle?: string;
  emptyDesc?: string;
  emptyAction?: React.ReactNode;
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string;
}

export function DataTable<T extends { id?: string | number }>({
  data,
  columns,
  isLoading,
  emptyTitle = 'No data available',
  emptyDesc,
  emptyAction,
  onRowClick,
  rowClassName
}: DataTableProps<T>) {

  if (isLoading) {
    return (
      <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden">
        <div className="bg-slate-950/60 border-b border-slate-800 h-11 w-full flex">
           {columns.map((_, i) => <div key={i} className="flex-1 px-6 py-3"><div className="h-3 bg-slate-700/40 rounded w-1/3" /></div>)}
        </div>
        <div className="divide-y divide-slate-800">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center w-full">
              {columns.map((_, cIdx) => (
                <div key={cIdx} className="flex-1 px-6 py-5">
                  <div className={`h-2.5 bg-slate-800 rounded animate-pulse ${cIdx === 0 ? 'w-16' : cIdx === 1 ? 'w-3/4' : 'w-1/2'}`} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!data?.length) {
    return (
      <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-2xl py-16 px-6">
        <EmptyState title={emptyTitle} description={emptyDesc} action={emptyAction} />
      </div>
    );
  }

  return (
    <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left align-middle text-slate-300">
          <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-medium tracking-wide text-[12px]">
            <tr>
              {columns.map((col, idx) => (
                <th key={idx} className={`px-6 py-3.5 align-middle whitespace-nowrap ${col.className || ''}`}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-transparent divide-y divide-slate-800">
            {data.map((row, rIdx) => {
              const rowId = row.id ?? rIdx;
              return (
                <tr 
                  key={rowId} 
                  onClick={() => onRowClick && onRowClick(row)}
                  onKeyDown={(e) => {
                    if (onRowClick && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      onRowClick(row);
                    }
                  }}
                  tabIndex={onRowClick ? 0 : undefined}
                  className={`transition-colors hover:bg-slate-800/40 ${onRowClick ? 'cursor-pointer focus:outline-none focus:bg-slate-800 focus:ring-2 focus:ring-inset focus:ring-emerald-500' : ''} ${rowClassName ? rowClassName(row) : ''}`}
                >
                  {columns.map((col, cIdx) => {
                    const val = col.accessorKey ? row[col.accessorKey] : undefined;
                    const displayVal = col.cell ? col.cell(row) : (val === null || val === undefined ? '' : String(val));
                    return (
                      <td key={cIdx} className={`px-6 py-4 align-middle ${col.className || ''}`}>
                        {displayVal}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
