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
import { Badge } from '@/components/ui/badge';

const formatPhone = (phone?: string) => {
    if (!phone) return '-';
    const cleaned = ('' + phone).replace(/\D/g, '');
    const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);
    if (match) return `(${match[1]}) ${match[2]}-${match[3]}`;
    return phone;
};

export default function ClientsListPage() {
    const router = useRouter();
    const [page, setPage] = React.useState(1);
    const [pageSize] = React.useState(50);
    const [statusFilter, setStatusFilter] = React.useState('');
    const [searchTerm, setSearchTerm] = React.useState('');
    const [isCreateOpen, setIsCreateOpen] = React.useState(false);

    const queryFilters = {
        page,
        pageSize,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(searchTerm ? { search: searchTerm } : {})
    };

    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.clients.list(queryFilters),
        queryFn: () => {
            const params = new URLSearchParams(queryFilters as any);
            return apiClient<any>(`/api/clients?${params.toString()}`);
        }
    });

    const columns: ColumnDef<any>[] = [
        { header: 'Name', cell: (r) => <span className="font-bold text-slate-900 tracking-tight">{r.first_name} {r.last_name}</span> },
        { header: 'Status', cell: (r) => (
            <span className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded-[4px] text-[10px] font-semibold uppercase tracking-wider ${
                r.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700/80 border border-emerald-100/50' :
                r.status === 'DECEASED' ? 'bg-slate-100 text-slate-500 border border-slate-200' :
                'bg-slate-50 text-slate-500 border border-slate-100'
            }`}>
                {r.status}
            </span>
        )},
        { header: 'Email', cell: (r) => <span className="text-xs text-slate-400">{r.email || '-'}</span> },
        { header: 'Phone', cell: (r) => <span className="font-mono text-xs font-medium text-slate-400">{formatPhone(r.phone)}</span> },
        { header: 'State', cell: (r) => <span className="text-xs text-slate-400 uppercase">{r.state || '-'}</span> },
        { header: 'Source', cell: (r) => r.source_lead_id ? <span className="text-[10px] font-mono bg-blue-50/50 text-blue-600/70 px-1.5 py-0.5 rounded border border-blue-100/50">Converted</span> : <span className="text-[10px] font-mono text-slate-300/80 uppercase tracking-wider">Direct</span> }
    ];

    if (isError) return <ErrorState message={error.message} />;

    const clients = response?.data || [];
    const meta = response?.meta || { page: 1, pageSize: 50, total: 0 };

    return (
        <div className="w-full">
            <EntityHeader 
                title="Clients" 
                subtitle="Active book of business and managed relationships."
                actions={
                    <button 
                        onClick={() => setIsCreateOpen(true)}
                        className="inline-flex items-center justify-center rounded-md bg-brand-navy px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-slate transition-colors border border-brand-slate transform duration-200 hover:shadow-md active:scale-[0.98]"
                    >
                        <Plus className="mr-1.5 h-4 w-4" />
                        New Client
                    </button>
                }
            />

            <FilterBar 
                searchPlaceholder="Search clients by name, email, phone..."
                searchValue={searchTerm}
                onSearchChange={(val) => { setSearchTerm(val); setPage(1); }}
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
                emptyTitle={statusFilter ? "No clients matching current filters." : "No clients logged in the system yet."}
                emptyAction={
                    <button 
                        onClick={() => setIsCreateOpen(true)} 
                        className="px-4 py-2 bg-brand-navy text-white rounded-md text-sm font-semibold hover:bg-brand-slate transition-colors shadow-sm flex items-center gap-2 transform duration-200 hover:shadow-md active:scale-[0.98]"
                    >
                        <Plus className="w-4 h-4" /> Import Client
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
