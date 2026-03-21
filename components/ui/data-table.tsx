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
  onRowClick?: (row: T) => void;
}

export function DataTable<T extends { id?: string | number }>({
  data,
  columns,
  isLoading,
  emptyTitle = 'No data available',
  emptyDesc,
  onRowClick
}: DataTableProps<T>) {

  if (isLoading) {
    return (
      <div className="w-full h-64 border rounded-md bg-white flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (!data?.length) {
    return <EmptyState title={emptyTitle} description={emptyDesc} />;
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
                  className={`transition-colors hover:bg-slate-50 ${onRowClick ? 'cursor-pointer' : ''}`}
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
