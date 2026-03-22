import * as React from 'react';
import { EmptyState } from './empty-state';
import { LoadingSpinner } from './loading-spinner';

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
      <div className="w-full border border-gray-200 rounded-md bg-white shadow-sm overflow-hidden">
        <div className="bg-gray-50/75 border-b border-gray-200 h-12 w-full flex data-table-skeleton-header">
           {columns.map((_, i) => <div key={i} className="flex-1 px-4 py-3"><div className="h-4 bg-slate-200 rounded w-1/3" /></div>)}
        </div>
        <div className="divide-y divide-gray-100">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center w-full">
              {columns.map((_, cIdx) => (
                <div key={cIdx} className="flex-1 px-4 py-4">
                  <div className={`h-4 bg-slate-100 rounded animate-pulse ${cIdx === 0 ? 'w-16' : cIdx === 1 ? 'w-3/4' : 'w-1/2'}`} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!data?.length) {
    return <EmptyState title={emptyTitle} description={emptyDesc} action={emptyAction} />;
  }

  return (
    <div className="w-full overflow-hidden border border-gray-200 rounded-md bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left align-middle text-gray-700">
          <thead className="bg-gray-50/75 border-b border-gray-200 text-gray-500 font-semibold uppercase tracking-wider text-xs">
            <tr>
              {columns.map((col, idx) => (
                <th key={idx} className={`px-4 py-3 h-12 align-middle font-semibold ${col.className || ''}`}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.map((row, rIdx) => {
              const rowId = row.id ?? rIdx;
              return (
                <tr 
                  key={rowId} 
                  onClick={() => onRowClick && onRowClick(row)}
                  className={`transition-colors hover:bg-slate-50 ${onRowClick ? 'cursor-pointer' : ''} ${rowClassName ? rowClassName(row) : ''}`}
                >
                  {columns.map((col, cIdx) => (
                    <td key={cIdx} className={`px-4 py-3 align-middle ${col.className || ''}`}>
                      {col.cell ? col.cell(row) : (col.accessorKey ? String(row[col.accessorKey] || '') : '')}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
