'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { EntityHeader } from '@/components/ui/entity-header';
import { DataTable, ColumnDef } from '@/components/ui/data-table';
import { PaginationFooter } from '@/components/ui/pagination-footer';
import { FilterBar } from '@/components/ui/filter-bar';
import { SidePanel } from '@/components/ui/side-panel';
import { UploadForm } from '@/components/carrier-imports/upload-form';
import { Plus } from 'lucide-react';
import { ErrorState } from '@/components/ui/error-state';
import { Badge } from '@/components/ui/badge';

export default function ImportsListPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const initialStatus = searchParams.get('status') || '';
    const [page, setPage] = React.useState(1);
    const [pageSize] = React.useState(20);
    const [statusFilter, setStatusFilter] = React.useState(initialStatus);
    const [isCreateOpen, setIsCreateOpen] = React.useState(false);

    React.useEffect(() => {
        const queryParams = new URLSearchParams();
        if (statusFilter) queryParams.set('status', statusFilter);
        router.replace(`/carrier-imports?${queryParams.toString()}`, { scroll: false });
    }, [statusFilter, router]);

    const queryFilters = {
        page,
        pageSize,
        ...(statusFilter ? { status: statusFilter } : {})
    };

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
            <Badge variant={
                r.status === 'COMPLETED' ? 'active' :
                r.status === 'FAILED' ? 'issue' :
                r.status === 'PROCESSING' ? 'info' :
                'pending'
            }>
                {r.status}
            </Badge>
        )},
        { header: 'Rows Parsed', cell: (r) => <span className="font-mono">{r.total_records}</span> },
        { header: 'Uploaded', cell: (r) => <span className="text-slate-500 font-mono text-sm">{new Date(r.upload_date).toLocaleString()}</span> }
    ];

    if (isError) return <ErrorState message={error.message} />;

    const jobs = response?.data || [];
    const meta = response?.meta || { page: 1, pageSize: 20, total: 0 };

    return (
        <div className="w-full">
            <EntityHeader 
                title="Carrier Import Ledger" 
                subtitle="Upload raw commission and status queues mapped to automated reconciliation handlers."
                actions={
                    <button 
                        onClick={() => setIsCreateOpen(true)}
                        className="inline-flex items-center justify-center rounded-md bg-brand-navy px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-slate transition-colors border border-brand-slate transform duration-200 hover:shadow-md active:scale-[0.98]"
                    >
                        <Plus className="mr-1.5 h-4 w-4" />
                        New Import Job
                    </button>
                }
            />

            <FilterBar 
                searchPlaceholder="Search statements..."
                searchValue=""
                onSearchChange={() => {}}
                filters={[
                    {
                        label: 'Reconciliation Status',
                        value: statusFilter,
                        onChange: (val) => { setStatusFilter(val); setPage(1); },
                        options: [
                            { label: 'Pending Processing', value: 'PENDING' },
                            { label: 'Processing', value: 'PROCESSING' },
                            { label: 'Action Required', value: 'RECONCILIATION_REQUIRED' },
                            { label: 'Cleared', value: 'CLEARED' },
                            { label: 'Failed', value: 'FAILED' }
                        ]
                    }
                ]}
            />

            <DataTable 
                data={jobs}
                columns={columns}
                isLoading={isLoading}
                onRowClick={(row) => router.push(`/carrier-imports/${row.id}`)}
                emptyTitle="No import jobs found matching criteria."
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
