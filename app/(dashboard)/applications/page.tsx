'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { EntityHeader } from '@/components/ui/entity-header';
import { DataTable, ColumnDef } from '@/components/ui/data-table';
import { FilterBar } from '@/components/ui/filter-bar';
import { PaginationFooter } from '@/components/ui/pagination-footer';
import { SidePanel } from '@/components/ui/side-panel';
import { ApplicationForm } from '@/components/applications/application-form';
import { Plus } from 'lucide-react';
import { ErrorState } from '@/components/ui/error-state';

export default function ApplicationsListPage() {
    const router = useRouter();
    const [page, setPage] = React.useState(1);
    const [pageSize] = React.useState(50);
    const [statusFilter, setStatusFilter] = React.useState('');
    const [productFilter, setProductFilter] = React.useState('');
    const [isCreateOpen, setIsCreateOpen] = React.useState(false);

    const queryFilters = {
        page,
        pageSize,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(productFilter ? { product_type: productFilter } : {})
    };

    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.applications.list(queryFilters),
        queryFn: () => {
            const params = new URLSearchParams(queryFilters as any);
            return apiClient<any>(`/api/applications?${params.toString()}`);
        }
    });

    const columns: ColumnDef<any>[] = [
        { header: 'App ID', cell: (r) => <span className="font-mono text-xs text-slate-500">{r.id.split('-')[0]}</span> },
        { header: 'Status', cell: (r) => (
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                r.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' :
                r.status === 'DECLINED' ? 'bg-red-100 text-red-800' :
                r.status === 'SUBMITTED' ? 'bg-blue-100 text-blue-800' :
                'bg-amber-100 text-amber-800'
            }`}>
                {r.status}
            </span>
        )},
        { header: 'Underwriting', cell: (r) => r.referred_to_underwriting ? <span className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider bg-purple-100 text-purple-700 rounded-md border border-purple-200">Referred</span> : <span className="text-slate-300">-</span> },
        { header: 'Product', accessorKey: 'product_type', className: 'text-slate-600 font-medium' },
        { header: 'Face Amount', cell: (r) => <span className="text-slate-700">${Number(r.face_amount || 0).toLocaleString()}</span> },
        { header: 'Target Premium', cell: (r) => <span className="text-slate-700 text-sm">${Number(r.premium_amount || 0).toLocaleString()}</span> },
        { header: 'Submitted', cell: (r) => <span className="text-slate-500 font-mono text-xs">{r.submitted_at ? new Date(r.submitted_at).toLocaleDateString() : 'N/A'}</span> }
    ];

    if (isError) return <ErrorState message={error.message} />;

    const apps = response?.data?.items || [];
    const meta = response?.meta || { page: 1, pageSize: 50, total: 0 };

    return (
        <div className="w-full">
            <EntityHeader 
                title="Applications Workflow" 
                subtitle="Track drafting, submissions, and active underwriting reviews."
                actions={
                    <button 
                        onClick={() => setIsCreateOpen(true)}
                        className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 transition-colors"
                    >
                        <Plus className="mr-1.5 h-4 w-4" />
                        Draft Application
                    </button>
                }
            />

            <FilterBar 
                searchPlaceholder="Search via App ID / Policy Number..."
                searchValue=""
                onSearchChange={() => {}}
                filters={[
                    {
                        label: 'Status',
                        value: statusFilter,
                        onChange: (val) => { setStatusFilter(val); setPage(1); },
                        options: [
                            { label: 'Started', value: 'STARTED' },
                            { label: 'Submitted', value: 'SUBMITTED' },
                            { label: 'Approved', value: 'APPROVED' },
                            { label: 'Declined', value: 'DECLINED' }
                        ]
                    },
                    {
                        label: 'Product',
                        value: productFilter,
                        onChange: (val) => { setProductFilter(val); setPage(1); },
                        options: [
                            { label: 'Term Life', value: 'TERM_LIFE' },
                            { label: 'IUL', value: 'IUL' },
                            { label: 'Annuity', value: 'FIANNUITY' }
                        ]
                    }
                ]}
            />

            <DataTable 
                data={apps}
                columns={columns}
                isLoading={isLoading}
                onRowClick={(row) => router.push(`/applications/${row.id}`)}
                emptyTitle="No applications found matching criteria."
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
                title="Draft New Application"
            >
                <div className="p-4 mb-4 text-sm text-blue-800 bg-blue-50 rounded-md border border-blue-100">
                    <strong>Notice:</strong> Applications must link to a valid <code>client_id</code>. Usually you create drafts directly from the Client Profile page.
                </div>
                <ApplicationForm 
                    onSuccess={(a) => {
                        setIsCreateOpen(false);
                        router.push(`/applications/${a.id}`);
                    }} 
                    onCancel={() => setIsCreateOpen(false)} 
                />
            </SidePanel>
        </div>
    );
}
