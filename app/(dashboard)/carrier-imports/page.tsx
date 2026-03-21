'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { EntityHeader } from '@/components/ui/entity-header';
import { DataTable, ColumnDef } from '@/components/ui/data-table';
import { PaginationFooter } from '@/components/ui/pagination-footer';
import { SidePanel } from '@/components/ui/side-panel';
import { UploadForm } from '@/components/carrier-imports/upload-form';
import { Plus } from 'lucide-react';
import { ErrorState } from '@/components/ui/error-state';

export default function ImportsListPage() {
    const router = useRouter();
    const [page, setPage] = React.useState(1);
    const [pageSize] = React.useState(20);
    const [isCreateOpen, setIsCreateOpen] = React.useState(false);

    const queryFilters = { page, pageSize };

    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.carrierImports.list(queryFilters),
        queryFn: () => {
            const params = new URLSearchParams(queryFilters as any);
            return apiClient<any>(`/api/carrier-imports?${params.toString()}`);
        }
    });

    const columns: ColumnDef<any>[] = [
        { header: 'Job ID', cell: (r) => <span className="font-mono text-xs text-slate-500">{r.id.split('-')[0]}</span> },
        { header: 'Carrier', accessorKey: 'carrier', className: 'text-slate-900 font-semibold' },
        { header: 'Status', cell: (r) => (
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                r.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' :
                r.status === 'FAILED' ? 'bg-red-100 text-red-800' :
                r.status === 'PROCESSING' ? 'bg-blue-100 text-blue-800' :
                'bg-amber-100 text-amber-800'
            }`}>
                {r.status}
            </span>
        )},
        { header: 'Rows Parsed', cell: (r) => <span className="font-mono">{r.rows_parsed}</span> },
        { header: 'Created', cell: (r) => <span className="text-slate-500 font-mono text-sm">{new Date(r.created_at).toLocaleString()}</span> }
    ];

    if (isError) return <ErrorState message={error.message} />;

    const jobs = response?.data?.items || [];
    const meta = response?.meta || { page: 1, pageSize: 20, total: 0 };

    return (
        <div className="w-full">
            <EntityHeader 
                title="Carrier Import Ledger" 
                subtitle="Upload raw commission and status queues mapped to automated reconciliation handlers."
                actions={
                    <button 
                        onClick={() => setIsCreateOpen(true)}
                        className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 transition-colors"
                    >
                        <Plus className="mr-1.5 h-4 w-4" />
                        New Import Job
                    </button>
                }
            />

            <DataTable 
                data={jobs}
                columns={columns}
                isLoading={isLoading}
                onRowClick={(row) => router.push(`/carrier-imports/${row.id}`)}
                emptyTitle="No import jobs run yet."
            />

            <PaginationFooter 
                page={meta.page}
                pageSize={meta.pageSize}
                total={meta.total}
                onPageChange={setPage}
            />

            <SidePanel 
                isOpen={isCreateOpen} 
                onClose={() => setIsCreateOpen(false)} 
                title="Initialize Carrier Extract"
            >
                <UploadForm 
                    onSuccess={(id) => {
                        setIsCreateOpen(false);
                        router.push(`/carrier-imports/${id}`);
                    }} 
                    onCancel={() => setIsCreateOpen(false)} 
                />
            </SidePanel>
        </div>
    );
}
