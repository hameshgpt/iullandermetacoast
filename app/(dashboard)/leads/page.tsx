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
import { Badge } from '@/components/ui/badge';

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
        { header: 'Name', cell: (r) => <span className="font-semibold text-slate-100">{r.first_name} {r.last_name}</span> },
        { header: 'Status', cell: (r) => (
            <Badge variant={
                r.status === 'NEW' ? 'info' :
                r.status === 'CONVERTED' ? 'active' :
                r.status === 'DISQUALIFIED' ? 'neutral' :
                'pending'
            }>
                {r.status}
            </Badge>
        )},
        { header: 'Email', accessorKey: 'email', className: 'text-slate-400' },
        { header: 'Phone', accessorKey: 'phone', className: 'text-slate-400' },
        { header: 'State', accessorKey: 'state', className: 'text-slate-400 uppercase' },
        { header: 'Created', cell: (r) => <span className="text-slate-400 font-mono text-xs">{new Date(r.created_at).toLocaleDateString()}</span> }
    ];

    if (isError) return <ErrorState message={error.message} />;

    const leads = response?.data || [];
    const meta = response?.meta || { page: 1, pageSize: 50, total: 0 };

    return (
        <div className="w-full">
            <EntityHeader 
                title="Leads" 
                subtitle="Manage raw prospects and initial intakes."
                actions={
                    <button 
                        onClick={() => setIsCreateOpen(true)}
                        className="inline-flex items-center justify-center rounded-md bg-brand-navy px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-slate transition-colors border border-brand-slate transform duration-200 hover:shadow-md active:scale-[0.98]"
                    >
                        <Plus className="mr-1.5 h-4 w-4" />
                        New Lead
                    </button>
                }
            />

            <FilterBar 
                searchPlaceholder="Search leads..."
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
                emptyTitle="No active pipeline prospects found."
                emptyAction={
                    <button 
                        onClick={() => setIsCreateOpen(true)} 
                        className="px-4 py-2 bg-brand-navy text-white rounded-md text-sm font-semibold hover:bg-brand-slate transition-colors shadow-sm flex items-center gap-2 transform duration-200 hover:shadow-md active:scale-[0.98]"
                    >
                        <Plus className="w-4 h-4" /> Create Initial Lead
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
