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
import { LeadForm } from '@/components/leads/lead-form';
import { Plus } from 'lucide-react';
import { ErrorState } from '@/components/ui/error-state';

export default function LeadsListPage() {
    const router = useRouter();
    const [page, setPage] = React.useState(1);
    const [pageSize] = React.useState(50);
    const [statusFilter, setStatusFilter] = React.useState('');
    const [isCreateOpen, setIsCreateOpen] = React.useState(false);

    const queryFilters = {
        page,
        pageSize,
        ...(statusFilter ? { status: statusFilter } : {})
    };

    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.leads.list(queryFilters),
        queryFn: () => {
            const params = new URLSearchParams(queryFilters as any);
            return apiClient<any>(`/api/leads?${params.toString()}`);
        }
    });

    const columns: ColumnDef<any>[] = [
        { header: 'Name', cell: (r) => <span className="font-semibold text-slate-900">{r.first_name} {r.last_name}</span> },
        { header: 'Status', cell: (r) => (
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                r.status === 'NEW' ? 'bg-blue-100 text-blue-700' :
                r.status === 'CONVERTED' ? 'bg-emerald-100 text-emerald-700' :
                r.status === 'DISQUALIFIED' ? 'bg-slate-100 text-slate-600' :
                'bg-amber-100 text-amber-700'
            }`}>
                {r.status}
            </span>
        )},
        { header: 'Email', accessorKey: 'email', className: 'text-slate-500' },
        { header: 'Phone', accessorKey: 'phone', className: 'text-slate-500' },
        { header: 'State', accessorKey: 'state', className: 'text-slate-500 uppercase' },
        { header: 'Created', cell: (r) => <span className="text-slate-500 font-mono text-xs">{new Date(r.created_at).toLocaleDateString()}</span> }
    ];

    if (isError) return <ErrorState message={error.message} />;

    const leads = response?.data?.items || [];
    const meta = response?.meta || { page: 1, pageSize: 50, total: 0 };

    return (
        <div className="w-full">
            <EntityHeader 
                title="Leads" 
                subtitle="Manage raw prospects and initial intakes."
                actions={
                    <button 
                        onClick={() => setIsCreateOpen(true)}
                        className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 transition-colors"
                    >
                        <Plus className="mr-1.5 h-4 w-4" />
                        New Lead
                    </button>
                }
            />

            <FilterBar 
                searchPlaceholder="Search leads... (Not implemented in backend)"
                searchValue=""
                onSearchChange={() => {}} // Disabled locally per backend boundary limits
                filters={[
                    {
                        label: 'Status',
                        value: statusFilter,
                        onChange: (val) => { setStatusFilter(val); setPage(1); },
                        options: [
                            { label: 'New', value: 'NEW' },
                            { label: 'Contacted', value: 'CONTACTED' },
                            { label: 'Qualified', value: 'QUALIFIED' },
                            { label: 'Disqualified', value: 'DISQUALIFIED' },
                            { label: 'Converted', value: 'CONVERTED' }
                        ]
                    }
                ]}
            />

            <DataTable 
                data={leads}
                columns={columns}
                isLoading={isLoading}
                onRowClick={(row) => router.push(`/leads/${row.id}`)}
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
                title="Create New Lead"
            >
                <LeadForm 
                    onSuccess={(l) => {
                        setIsCreateOpen(false);
                        router.push(`/leads/${l.id}`);
                    }} 
                    onCancel={() => setIsCreateOpen(false)} 
                />
            </SidePanel>
        </div>
    );
}
