'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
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
import { Badge } from '@/components/ui/badge';

export default function ApplicationsListPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const queueParam = searchParams.get('queue') || undefined;
    const agentIdParam = searchParams.get('agentId') || undefined;
    
    const [page, setPage] = React.useState(1);
    const [pageSize] = React.useState(50);
    const [statusFilter, setStatusFilter] = React.useState('');
    const [productFilter, setProductFilter] = React.useState('');
    const [isCreateOpen, setIsCreateOpen] = React.useState(false);

    // Syncing explicit queue states optionally
    React.useEffect(() => {
        if (!queueParam) return;
        setStatusFilter(''); // Queues typically span multiple open states natively
    }, [queueParam]);

    const queryFilters = {
        page,
        pageSize,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(productFilter ? { product_type: productFilter } : {}),
        ...(queueParam ? { queue: queueParam } : {}),
        ...(agentIdParam ? { agent_id: agentIdParam } : {})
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
        { header: 'Agent', cell: (r) => <Link href={`/applications?agentId=${r.agent_id}`} className="font-mono text-xs text-blue-600 hover:underline">{r.agent_id.split('-')[0]}</Link> },
        { header: 'Status', cell: (r) => (
            <Badge variant={
                r.status === 'APPROVED' ? 'active' :
                r.status === 'DECLINED' ? 'issue' :
                r.status === 'SUBMITTED' ? 'info' :
                'pending'
            }>
                {r.status}
            </Badge>
        )},
        { header: 'Underwriting', cell: (r) => r.referred_to_underwriting ? <Badge variant="info">Referred</Badge> : <span className="text-slate-300">-</span> },
        { header: 'Product', accessorKey: 'product_type', className: 'text-slate-600 font-medium' },
        { header: 'Face Amount', cell: (r) => <span className="text-slate-700">${Number(r.face_amount || 0).toLocaleString()}</span> },
        { header: 'Target Premium', cell: (r) => <span className="text-slate-700 text-sm">${Number(r.annual_premium || 0).toLocaleString()}</span> },
        { header: 'Submitted', cell: (r) => <span className="text-slate-500 font-mono text-xs">{r.submission_date ? new Date(r.submission_date).toLocaleDateString() : 'N/A'}</span> }
    ];

    if (isError) return <ErrorState message={error.message} />;

    const apps = response?.data || [];
    const meta = response?.meta || { page: 1, pageSize: 50, total: 0 };

    return (
        <div className="w-full">
            <EntityHeader 
                title="Deal Activity" 
                subtitle="Track submissions and active underwriting reviews."
                actions={
                    <button 
                        onClick={() => setIsCreateOpen(true)}
                        className="inline-flex items-center justify-center rounded-md bg-brand-navy px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-slate transition-colors border border-brand-slate transform duration-200 hover:shadow-md active:scale-[0.98]"
                    >
                        <Plus className="mr-1.5 h-4 w-4" />
                        Log Closed Deal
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
                            { label: 'Started', value: 'DRAFT' },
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
                            { label: 'Term Life', value: 'TERM' },
                            { label: 'IUL', value: 'IUL' },
                            { label: 'Whole Life', value: 'WHOLE_LIFE' },
                            { label: 'Final Expense', value: 'FINAL_EXPENSE' },
                            { label: 'Guaranteed Issue', value: 'GUARANTEED_ISSUE' },
                            { label: 'Annuity', value: 'ANNUITY' }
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
                emptyAction={
                    <button 
                        onClick={() => setIsCreateOpen(true)} 
                        className="px-4 py-2 bg-brand-navy text-white rounded-md text-sm font-semibold hover:bg-brand-slate transition-colors shadow-sm flex items-center gap-2 transform duration-200 hover:shadow-md active:scale-[0.98]"
                    >
                        <Plus className="w-4 h-4" /> Log Closed Deal
                    </button>
                }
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
                title="Log Closed Deal"
            >
                <div className="p-4 mb-4 text-sm text-blue-800 bg-blue-50 rounded-md border border-blue-100">
                    <strong>Notice:</strong> Applications must link to a valid <code>client_id</code>. Usually you map production directly from the Client Profile page.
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
