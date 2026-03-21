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
import { ClientForm } from '@/components/clients/client-form';
import { Plus } from 'lucide-react';
import { ErrorState } from '@/components/ui/error-state';

export default function ClientsListPage() {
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
        queryKey: queryKeys.clients.list(queryFilters),
        queryFn: () => {
            const params = new URLSearchParams(queryFilters as any);
            return apiClient<any>(`/api/clients?${params.toString()}`);
        }
    });

    const columns: ColumnDef<any>[] = [
        { header: 'Name', cell: (r) => <span className="font-semibold text-slate-900">{r.first_name} {r.last_name}</span> },
        { header: 'Status', cell: (r) => (
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                r.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' :
                r.status === 'DECEASED' ? 'bg-red-100 text-red-800' :
                'bg-slate-100 text-slate-800'
            }`}>
                {r.status}
            </span>
        )},
        { header: 'Email', accessorKey: 'email', className: 'text-slate-500' },
        { header: 'Phone', accessorKey: 'phone', className: 'text-slate-500' },
        { header: 'State', accessorKey: 'state', className: 'text-slate-500 uppercase' },
        { header: 'Source', cell: (r) => r.source_lead_id ? <span className="text-[10px] font-mono bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded border border-blue-100">Converted</span> : <span className="text-[10px] font-mono text-slate-400">Direct</span> }
    ];

    if (isError) return <ErrorState message={error.message} />;

    const clients = response?.data?.items || [];
    const meta = response?.meta || { page: 1, pageSize: 50, total: 0 };

    return (
        <div className="w-full">
            <EntityHeader 
                title="Clients" 
                subtitle="Active book of business and managed relationships."
                actions={
                    <button 
                        onClick={() => setIsCreateOpen(true)}
                        className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 transition-colors"
                    >
                        <Plus className="mr-1.5 h-4 w-4" />
                        New Client
                    </button>
                }
            />

            <FilterBar 
                searchPlaceholder="Search clients..."
                searchValue=""
                onSearchChange={() => {}}
                filters={[
                    {
                        label: 'Status',
                        value: statusFilter,
                        onChange: (val) => { setStatusFilter(val); setPage(1); },
                        options: [
                            { label: 'Active', value: 'ACTIVE' },
                            { label: 'Inactive', value: 'INACTIVE' },
                            { label: 'Deceased', value: 'DECEASED' }
                        ]
                    }
                ]}
            />

            <DataTable 
                data={clients}
                columns={columns}
                isLoading={isLoading}
                onRowClick={(row) => router.push(`/clients/${row.id}`)}
                emptyTitle="No clients found."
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
                title="Create Direct Client"
            >
                <div className="p-4 mb-4 text-sm text-blue-800 bg-blue-50 rounded-md border border-blue-100">
                    <strong>Note:</strong> Usually clients are converted directly from successful Leads. Use this form only for direct physical imports or manual overrides.
                </div>
                <ClientForm 
                    onSuccess={(c) => {
                        setIsCreateOpen(false);
                        router.push(`/clients/${c.id}`);
                    }} 
                    onCancel={() => setIsCreateOpen(false)} 
                />
            </SidePanel>
        </div>
    );
}
