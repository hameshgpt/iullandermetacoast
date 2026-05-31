import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationFooterProps {
    page: number;
    pageSize: number;
    total: number;
    onPageChange: (newPage: number) => void;
}

export function PaginationFooter({ page, pageSize, total, onPageChange }: PaginationFooterProps) {
    const maxPage = Math.ceil(total / pageSize);
    const hasNext = page < maxPage;
    const hasPrev = page > 1;

    const startItem = total === 0 ? 0 : ((page - 1) * pageSize) + 1;
    const endItem = Math.min(page * pageSize, total);

    return (
        <div className="flex items-center justify-between px-4 py-3 border-t bg-slate-900 border-slate-800 sm:px-6 rounded-b-md">
            <div className="flex flex-1 items-center justify-between">
                <div>
                    <p className="text-sm text-slate-400">
                        Showing <span className="font-semibold text-slate-200">{startItem}</span> to <span className="font-semibold text-slate-200">{endItem}</span> of{' '}
                        <span className="font-semibold text-slate-200">{total}</span> results
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => onPageChange(page - 1)}
                        disabled={!hasPrev}
                        className="relative inline-flex items-center rounded-md px-3 py-2 text-sm font-semibold text-slate-300 ring-1 ring-inset ring-slate-700 bg-slate-800 hover:bg-slate-700 focus:z-10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        <ChevronLeft className="h-4 w-4 mr-1 text-slate-500" />
                        Prev
                    </button>
                    <button
                        onClick={() => onPageChange(page + 1)}
                        disabled={!hasNext}
                        className="relative inline-flex items-center rounded-md px-3 py-2 text-sm font-semibold text-slate-300 ring-1 ring-inset ring-slate-700 bg-slate-800 hover:bg-slate-700 focus:z-10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        Next
                        <ChevronRight className="h-4 w-4 ml-1 text-slate-500" />
                    </button>
                </div>
            </div>
        </div>
    );
}
